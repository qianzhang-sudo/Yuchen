import { Scene, GameObjects } from 'phaser';
import { ORIENTATION_CONFIG, PORTRAIT_STYLE_CONFIG, LANDSCAPE_STYLE_CONFIG, StyleConfig, OrientationConfig } from '../config/crossmath-config';
import { GameGrid, GridCell, LevelData } from '../config/levelConfig';
import {
    CELL_VALUE_IMAGE_NAME,
    CELL_VALUE_TEXT_NAME,
    OPERATOR_IMAGE_NAME,
    OPERATOR_TEXT_NAME,
    applyUniformFitToImage,
    getNumberImageMaxBox,
    getBlackBoardNumberImageTextureScale,
    getNumberImageTextureScale,
    getNumberTextureKey,
    getOperatorImageMaxBox,
    getOperatorTextureKey,
    hasTexture,
    normalizeOperatorSymbol
} from '../utils/numberTextures';

// 棋盘状态接口
export interface BoardState {
    filledCells: { row: number; col: number; value: number; bgColor?: number; textColor?: string }[];
    completedEquations: { row: number; col: number; direction: 'horizontal' | 'vertical' }[];
}

/**
 * Crossmath 棋盘组件
 * 负责渲染和管理游戏棋盘
 * 基于二维数组配置，空字符串不渲染，0表示空格
 */
export class CrossmathBoard {
    private scene: Scene;
    private container: GameObjects.Container;
    private gridCells: (GameObjects.Container | null)[][];
    private levelData: LevelData;
    private currentOrientation: 'portrait' | 'landscape';
    private styleConfig: StyleConfig;
    private cellSize: number;  // 每个格子的大小
    private emptyCellClickHandler: ((row: number, col: number, bg: GameObjects.Image) => void) | null = null;
    private rows: number;
    private cols: number;
    private filledCells: boolean[][] = [];  // 标记已填入的格子
    private filledCellsData: Map<string, { value: number; bgColor?: number; textColor?: string }> = new Map();  // 存储填入的数据
    private completedEquations: Set<string> = new Set();  // 存储已完成的算式 "row-col-direction"

    /** dev：磁盘 output-config 合并后的布局，优先于静态 import 的 ORIENTATION_CONFIG */
    private orientationLayoutFromDisk: { portrait: OrientationConfig; landscape: OrientationConfig } | null = null;

    private getCanvasSize(orientation: 'portrait' | 'landscape'): { width: number; height: number } {
        return orientation === 'portrait'
            ? { width: 1080, height: 1920 }
            : { width: 1920, height: 1080 };
    }

    private resolvePositionValue(value: number, axisSize: number): number {
        // 支持 normalized(0~1) 与旧像素值（>1）两种写法
        if (value >= 0 && value <= 1) {
            return value * axisSize;
        }
        return value;
    }

    private isEquationBoundary(cell: GameGrid[number][number] | undefined): boolean {
        return cell === '' || cell === undefined || cell === null;
    }

    /** 当前网格在棋盘容器内的几何中心（局部坐标），用于把 boardPosition 解释为「棋盘区域中心」 */
    private getBoardLocalCenterForOrientation(orientation: 'portrait' | 'landscape'): { x: number; y: number } {
        const style = orientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
        const borderWidth = style.cell.borderWidth;
        const cellSize = style.cell.size;

        const getCellWidth = (colIndex: number): number => {
            const fullSize = cellSize - borderWidth;
            return colIndex % 2 === 0 ? fullSize : fullSize / 2;
        };
        const getCellHeight = (rowIndex: number): number => {
            const fullSize = cellSize - borderWidth;
            return rowIndex % 2 === 0 ? fullSize : fullSize / 2;
        };
        const calculateCellX = (colIndex: number): number => {
            let xOffset = borderWidth;
            for (let col = 0; col < colIndex; col++) {
                xOffset += getCellWidth(col);
            }
            return xOffset;
        };
        const calculateCellY = (rowIndex: number): number => {
            let yOffset = borderWidth;
            for (let row = 0; row < rowIndex; row++) {
                yOffset += getCellHeight(row);
            }
            return yOffset;
        };

        const left = calculateCellX(0);
        const top = calculateCellY(0);
        const right = calculateCellX(this.cols - 1) + getCellWidth(this.cols - 1);
        const bottom = calculateCellY(this.rows - 1) + getCellHeight(this.rows - 1);
        return { x: (left + right) / 2, y: (top + bottom) / 2 };
    }

    constructor(
        scene: Scene,
        levelData: LevelData,
        initialOrientation?: 'portrait' | 'landscape',
        orientationFromDisk?: { portrait: OrientationConfig; landscape: OrientationConfig } | null
    ) {
        this.scene = scene;
        this.levelData = levelData;
        this.orientationLayoutFromDisk = orientationFromDisk ?? null;


        // 创建棋盘容器
        this.container = scene.add.container(0, 0);

        // 初始化网格数组
        this.rows = levelData.grid.length;
        this.cols = levelData.grid[0].length;
        this.gridCells = Array(this.rows).fill(null).map(() => Array(this.cols).fill(null));

        // 初始化已填入格子的标记数组
        this.filledCells = Array(this.rows).fill(null).map(() => Array(this.cols).fill(false));

        // 使用传入的方向或检测初始方向
        if (initialOrientation) {
            this.currentOrientation = initialOrientation;
            this.styleConfig = initialOrientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
            this.cellSize = this.styleConfig.cell.size;
        } else {
            this.detectInitialOrientation();
        }

        // 渲染网格
        this.renderGrid();

        // 初始化位置
        this.updatePosition(this.currentOrientation);
    }

    /**
     * 检测初始方向
     */
    private detectInitialOrientation(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.currentOrientation = width > height ? 'landscape' : 'portrait';
        this.styleConfig = this.currentOrientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
        this.cellSize = this.styleConfig.cell.size;
    }

    /**
     * 获取格子的宽度（交替模式：偶数列1倍，奇数列0.5倍）
     */
    private getCellWidth(colIndex: number): number {
        const borderWidth = this.styleConfig.cell.borderWidth;
        const fullSize = this.cellSize - borderWidth;
        return colIndex % 2 === 0 ? fullSize : fullSize / 2;
    }

    /**
     * 获取格子的高度（交替模式：偶数行1倍，奇数行0.5倍）
     */
    private getCellHeight(rowIndex: number): number {
        const borderWidth = this.styleConfig.cell.borderWidth;
        const fullSize = this.cellSize - borderWidth;
        return rowIndex % 2 === 0 ? fullSize : fullSize / 2;
    }

    /**
     * 计算格子的X位置（固定交替模式）
     */
    private calculateCellX(colIndex: number): number {
        const borderWidth = this.styleConfig.cell.borderWidth;
       let xOffset = borderWidth;

        for (let col = 0; col < colIndex; col++) {
            xOffset += this.getCellWidth(col);
        }

        return xOffset;
    }

    /**
     * 计算格子的Y位置（固定交替模式）
     */
    private calculateCellY(rowIndex: number): number {
        const borderWidth = this.styleConfig.cell.borderWidth;
        let yOffset = borderWidth;

        for (let row = 0; row < rowIndex; row++) {
            yOffset += this.getCellHeight(row);
        }

        return yOffset;
    }

    /**
     * 渲染网格内容
     */
    private renderGrid(): void {
        const { grid } = this.levelData;

        // 先渲染所有格子的背景
        grid.forEach((row, rowIndex) => {
            row.forEach((cell, colIndex) => {
                // 计算格子位置（固定交替模式）
                const x = this.calculateCellX(colIndex);
                const y = this.calculateCellY(rowIndex);
                const width = this.getCellWidth(colIndex);
                const height = this.getCellHeight(rowIndex);

                // 根据格子类型渲染
                if (cell === '') {
                    // 空字符串：占据空间但不渲染内容（透明格子）
                    const cellContainer = this.scene.add.container(x, y);
                    this.container.add(cellContainer);
                    this.gridCells[rowIndex][colIndex] = cellContainer;
                } else if (cell === '0' || cell === 0) {
                    // 需要填写的空格
                    this.createEmptyCell(x, y, width, height, rowIndex, colIndex);
                } else if (this.isOperator(cell)) {
                    // 运算符
                    this.createOperator(x, y, width, height, cell as string, rowIndex, colIndex);
                } else {
                    // 固定数字 - 直接使用，不需要 parseInt
                    this.createFixedNumber(x, y, width, height, cell, rowIndex, colIndex);
                }
            });
        });

        // 不再绘制网格线，使用图片背景
        // this.drawGridLines(grid);

    }

    /**
     * 判断是否为运算符
     */
    private isOperator(cell: GridCell): boolean {
        if (typeof cell !== 'string') {
            return false;
        }
        
        // 支持标准运算符和配置文件中的安全字符（x, d）
        const operators = ['+', '-', '×', '÷', '=', 'x', 'd'];
        return operators.includes(cell);
    }
    
    /**
     * 标准化运算符显示
     * 将配置文件中的安全字符转换为实际显示的运算符
     */
    private normalizeOperator(operator: string): string {
        return normalizeOperatorSymbol(operator);
    }

    /**
     * board 优先使用黑色数字贴图（board-num-*），不存在时回退普通 num-*。
     */
    private getBoardNumberTextureKey(value: string | number): string | null {
        const baseKey = getNumberTextureKey(value);
        if (!baseKey) {
            return null;
        }
        const boardKey = `board-${baseKey}`;
        return hasTexture(this.scene, boardKey) ? boardKey : baseKey;
    }

    private createTextFallback(
        x: number,
        y: number,
        content: string,
        style: Phaser.Types.GameObjects.Text.TextStyle,
        name: string
    ): GameObjects.Text {
        const text = this.scene.add.text(x, y, content, style);
        text.setOrigin(0.5);
        text.setName(name);
        return text;
    }

    private createNumberDisplay(width: number, height: number, value: string | number): GameObjects.Image | GameObjects.Text {
        const textureKey = this.getBoardNumberTextureKey(value);
        if (hasTexture(this.scene, textureKey)) {
            const image = this.scene.add.image(width / 2, height / 2, textureKey);
            const { maxW, maxH } = getNumberImageMaxBox(width, height);
            const numScale = textureKey.startsWith('board-num-')
                ? getBlackBoardNumberImageTextureScale(this.styleConfig.blackNumberImageScales, textureKey)
                : getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey);
            applyUniformFitToImage(image, maxW, maxH, numScale);
            image.setName(CELL_VALUE_IMAGE_NAME);
            return image;
        }

        return this.createTextFallback(
            width / 2,
            height / 2,
            String(value),
            {
                fontSize: this.styleConfig.fonts.numberSize,
                color: this.styleConfig.fonts.fixedColor,
                fontFamily: this.styleConfig.fonts.fontFamily,
                fontStyle: this.styleConfig.fonts.fontStyle
            },
            CELL_VALUE_TEXT_NAME
        );
    }

    private createOperatorDisplay(width: number, height: number, operator: string): GameObjects.Image | GameObjects.Text {
        const normalizedOperator = this.normalizeOperator(operator);
        const textureKey = getOperatorTextureKey(normalizedOperator);

        if (hasTexture(this.scene, textureKey)) {
            const image = this.scene.add.image(width / 2, height / 2, textureKey);
            const { maxW, maxH } = getOperatorImageMaxBox(width, height);
            applyUniformFitToImage(image, maxW, maxH, getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey));
            image.setName(OPERATOR_IMAGE_NAME);
            return image;
        }

        return this.createTextFallback(
            width / 2,
            height / 2,
            normalizedOperator,
            {
                fontSize: this.styleConfig.fonts.operatorSize,
                color: this.styleConfig.fonts.fixedColor,
                fontFamily: this.styleConfig.fonts.fontFamily,
                fontStyle: this.styleConfig.fonts.fontStyle
            },
            OPERATOR_TEXT_NAME
        );
    }

    private findCellValueDisplay(cellContainer: GameObjects.Container): GameObjects.Image | GameObjects.Text | undefined {
        return cellContainer.list.find(obj =>
            (obj instanceof GameObjects.Image && obj.name === CELL_VALUE_IMAGE_NAME) ||
            (obj instanceof GameObjects.Text && obj.name === CELL_VALUE_TEXT_NAME)
        ) as GameObjects.Image | GameObjects.Text | undefined;
    }

    /**
     * 创建空格（需要填写的格子）
     */
    private createEmptyCell(x: number, y: number, width: number, height: number, row: number, col: number): void {
        const cellContainer = this.scene.add.container(x, y);

        // 使用蓝方.png图片作为背景
        const bg = this.scene.add.image(width / 2, height / 2, 'blue-cell');
        bg.setDisplaySize(width, height);
        bg.setInteractive();

        cellContainer.add(bg);
        this.container.add(cellContainer);
        this.gridCells[row][col] = cellContainer;

        // 设置交互
        bg.on('pointerdown', () => this.onEmptyCellClick(row, col, bg));
    }

    /**
     * 创建固定数字
     */
    private createFixedNumber(x: number, y: number, width: number, height: number, value: string | number, row: number, col: number): void {
        const cellContainer = this.scene.add.container(x, y);

        // 使用蓝方.png图片作为背景
        const bg = this.scene.add.image(width / 2, height / 2, 'blue-cell');
        bg.setDisplaySize(width, height);

        const valueDisplay = this.createNumberDisplay(width, height, value);

        cellContainer.add([bg, valueDisplay]);
        this.container.add(cellContainer);
        this.gridCells[row][col] = cellContainer;
    }

    /**
     * 创建运算符
     */
    private createOperator(x: number, y: number, width: number, height: number, operator: string, row: number, col: number): void {
        const cellContainer = this.scene.add.container(x, y);

        const operatorDisplay = this.createOperatorDisplay(width, height, operator);

        cellContainer.add(operatorDisplay);
        this.container.add(cellContainer);
        this.gridCells[row][col] = cellContainer;
    }

    /**
     * 处理空格点击
     */
    private onEmptyCellClick(row: number, col: number, bg: GameObjects.Image): void {
        // 如果格子已经填入了数字，不允许再次点击
        if (this.filledCells[row][col]) {
            return;
        }


        // 如果有外部处理器，调用它
        if (this.emptyCellClickHandler) {
            this.emptyCellClickHandler(row, col, bg);
        } else {
            // 默认行为 - 播放点击动画
            this.scene.tweens.add({
                targets: bg,
                scaleX: 1.05,
                scaleY: 1.05,
                duration: 100,
                yoyo: true,
                ease: 'Power2'
            });
        }
    }

    /**
     * 填充数字到空格
     * @param bgColor 可选，数字方块的背景色
     * @param textColor 可选，数字方块的文字颜色
     */
    public fillCell(row: number, col: number, value: number, bgColor?: number, textColor?: string): void {
        const cellContainer = this.gridCells[row][col];
        if (!cellContainer) return;

        // 标记格子为已填入
        this.filledCells[row][col] = true;
        // 保存填入的数据
        const key = `${row}-${col}`;
        this.filledCellsData.set(key, { value, bgColor, textColor });

        // 如果提供了背景色，设置格子的背景
        if (bgColor !== undefined) {
            const background = cellContainer.list.find(child => child instanceof GameObjects.Image) as GameObjects.Image | undefined;
            if (background) {
                const displayWidth = background.displayWidth;
                const displayHeight = background.displayHeight;

                // 保存原始贴图 key，以便后续可能的恢复
                if (!(background as any)._originalTextureKey) {
                    (background as any)._originalTextureKey = background.texture?.key;
                }

                // 正确填写后，使用与数字池相同的素材（brown-cell）作为格子背景
                background.setTexture('brown-cell');
                background.setDisplaySize(displayWidth, displayHeight);

                // 禁用交互，防止再次点击
                background.disableInteractive();
            }
        }

        // 使用传入的文字颜色，如果没有则使用默认颜色
        const finalTextColor = textColor || this.styleConfig.fonts.filledColor;
        const background = cellContainer.list.find(child => child instanceof GameObjects.Image) as GameObjects.Image | undefined;
        const actualWidth = background?.displayWidth ?? (this.cellSize - this.styleConfig.cell.borderWidth);
        const actualHeight = background?.displayHeight ?? (this.cellSize - this.styleConfig.cell.borderWidth);
        // 填入空格时使用普通 num-*（与数字池一致），不要使用 board-num-* 黑色数字
        const textureKey = getNumberTextureKey(value);
        let valueDisplay = this.findCellValueDisplay(cellContainer);

        if (hasTexture(this.scene, textureKey)) {
            if (valueDisplay instanceof GameObjects.Image) {
                valueDisplay.setTexture(textureKey);
                const { maxW, maxH } = getNumberImageMaxBox(actualWidth, actualHeight);
                applyUniformFitToImage(
                    valueDisplay,
                    maxW,
                    maxH,
                    getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey)
                );
            } else {
                if (valueDisplay) {
                    valueDisplay.destroy();
                }
                const image = this.scene.add.image(actualWidth / 2, actualHeight / 2, textureKey);
                const { maxW, maxH } = getNumberImageMaxBox(actualWidth, actualHeight);
                applyUniformFitToImage(
                    image,
                    maxW,
                    maxH,
                    getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey)
                );
                image.setName(CELL_VALUE_IMAGE_NAME);
                cellContainer.add(image);
            }
        } else if (valueDisplay instanceof GameObjects.Text) {
            valueDisplay.setText(value.toString());
            valueDisplay.setColor(finalTextColor);
        } else {
            if (valueDisplay) {
                valueDisplay.destroy();
            }
            const text = this.createTextFallback(
                actualWidth / 2,
                actualHeight / 2,
                value.toString(),
                {
                    fontSize: this.styleConfig.fonts.numberSize,
                    color: finalTextColor,
                    fontFamily: this.styleConfig.fonts.fontFamily,
                    fontStyle: this.styleConfig.fonts.fontStyle
                },
                CELL_VALUE_TEXT_NAME
            );
            cellContainer.add(text);
        }

    }

    /**
     * 清除格子中的数字
     */
    public clearCell(row: number, col: number): void {
        const cellContainer = this.gridCells[row][col];
        if (!cellContainer) return;

        // 标记格子为未填入
        this.filledCells[row][col] = false;
        // 移除保存的数据
        const key = `${row}-${col}`;
        this.filledCellsData.delete(key);

        // 查找并移除数值内容（图片或文字 fallback）
        const valueDisplay = this.findCellValueDisplay(cellContainer);
        if (valueDisplay) {
            valueDisplay.destroy();
        }

        // 重新启用背景的交互
        const background = cellContainer.list.find(child => child instanceof GameObjects.Image) as GameObjects.Image | undefined;
        if (background) {
            const displayWidth = background.displayWidth;
            const displayHeight = background.displayHeight;
            const originalTextureKey = (background as any)._originalTextureKey as string | undefined;

            background.setTexture(originalTextureKey || 'blue-cell');
            background.setDisplaySize(displayWidth, displayHeight);
            background.setInteractive();
        }

    }

    /**
     * 更新棋盘位置（横竖屏切换）
     */
    public updatePosition(orientation: 'portrait' | 'landscape'): void {
        const config =
            this.orientationLayoutFromDisk?.[orientation] ??
            (orientation === 'portrait' ? ORIENTATION_CONFIG.portrait : ORIENTATION_CONFIG.landscape);
        const canvas = this.getCanvasSize(orientation);
        // boardPosition：棋盘整体包围盒中心在屏幕上的目标点（0~1 为相对画布宽高，x=0.5 即水平居中）
        const anchorX = this.resolvePositionValue(config.boardPosition.x, canvas.width);
        const anchorY = this.resolvePositionValue(config.boardPosition.y, canvas.height);
        const center = this.getBoardLocalCenterForOrientation(orientation);

        // Phaser Container 变换原点在局部 (0,0)：须先 scale 再用 scaled 局部偏移，几何中心才会落在 anchor
        const s = config.boardScale;
        this.container.setScale(s);
        this.container.setPosition(anchorX - center.x * s, anchorY - center.y * s);

        this.currentOrientation = orientation;
    }

    /**
     * 获取容器对象
     */
    public getContainer(): GameObjects.Container {
        return this.container;
    }

    /**
     * 设置空格点击处理器
     */
    public setEmptyCellClickHandler(handler: (row: number, col: number, bg: GameObjects.Image) => void): void {
        this.emptyCellClickHandler = handler;
    }

    /**
     * 获取指定位置的正确答案
     */
    public getCorrectAnswer(row: number, col: number): number | null {
        if (!this.levelData.solution) {
            return null;
        }

        const answer = this.levelData.solution[row]?.[col];
        if (answer !== undefined && answer !== null && answer !== '') {
            // 如果是运算符，返回 null
            if (typeof answer === 'string' && ['+', '-', '×', '÷', '='].includes(answer)) {
                return null;
            }
            // 转换为数字（允许 0 / "0" 作为有效答案）
            const parsed = typeof answer === 'number' ? answer : Number(answer);
            return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
    }

    /**
     * 检查填入的数字是否正确
     */
    public checkAnswer(row: number, col: number, value: number): boolean {
        const correctAnswer = this.getCorrectAnswer(row, col);
        if (correctAnswer === null) {
            return false;
        }
        const isMatch = correctAnswer === value;
        return isMatch;
    }

    /**
     * 获取空格元素
     */
    public getEmptyCell(row: number, col: number): GameObjects.Container | null {
        if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
            return null;
        }

        const cell = this.gridCells[row][col];
        const gridValue = this.levelData.grid[row][col];

        // 检查是否是空格（值为'0'或0）
        if (cell && (gridValue === '0' || gridValue === 0)) {
            return cell;
        }

        return null;
    }

    /**
     * 检查格子是否已填充
     */
    public isCellFilled(row: number, col: number): boolean {
        // 使用 filledCells 数组来判断格子是否已填入
        if (row >= 0 && row < this.rows && col >= 0 && col < this.cols) {
            return this.filledCells[row][col];
        }
        return false;
    }

    /**
     * 获取棋盘当前位置
     */
    public getPosition(): { x: number; y: number } {
        return {
            x: this.container.x,
            y: this.container.y
        };
    }

    /**
     * 获取格子所在算式的边界（用于闪烁效果）
     * @returns 横向和纵向算式的边界矩形信息
     */
    public getEquationBounds(row: number, col: number): { horizontal: Phaser.Geom.Rectangle | null, vertical: Phaser.Geom.Rectangle | null } {
        const result = {
            horizontal: null as Phaser.Geom.Rectangle | null,
            vertical: null as Phaser.Geom.Rectangle | null
        };

        // 横向算式：从当前行找到包含该格子的完整算式（通常是5个格子）
        // 算式格式：数字 运算符 数字 = 结果
        let hStart = -1, hEnd = -1;

        // 向左查找算式起点（遇到空字符串或边界停止）
        for (let c = col; c >= 0; c--) {
            const cell = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cell)) break;
            hStart = c;
        }

        // 向右查找算式终点（遇到空字符串或边界停止）
        for (let c = col; c < this.cols; c++) {
            const cell = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cell)) break;
            hEnd = c;
        }

        // 如果找到有效的横向算式
        if (hStart !== -1 && hEnd !== -1 && hEnd - hStart <= 4) {  // 算式最多5个格子
            const startCell = this.gridCells[row][hStart];
            const endCell = this.gridCells[row][hEnd];

            if (startCell && endCell) {
                // 使用getBounds获取准确的世界坐标
                const startBounds = startCell.getBounds();
                const endBounds = endCell.getBounds();

                result.horizontal = new Phaser.Geom.Rectangle(
                    startBounds.x,
                    startBounds.y,
                    endBounds.x + endBounds.width - startBounds.x,
                    startBounds.height
                );
            }
        }

        // 纵向算式：从当前列找到包含该格子的完整算式
        let vStart = -1, vEnd = -1;

        // 向上查找算式起点
        for (let r = row; r >= 0; r--) {
            const cell = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cell)) break;
            vStart = r;
        }

        // 向下查找算式终点
        for (let r = row; r < this.rows; r++) {
            const cell = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cell)) break;
            vEnd = r;
        }

        // 如果找到有效的纵向算式
        if (vStart !== -1 && vEnd !== -1 && vEnd - vStart <= 4) {  // 算式最多5个格子
            const startCell = this.gridCells[vStart][col];
            const endCell = this.gridCells[vEnd][col];

            if (startCell && endCell) {
                // 使用getBounds获取准确的世界坐标
                const startBounds = startCell.getBounds();
                const endBounds = endCell.getBounds();

                result.vertical = new Phaser.Geom.Rectangle(
                    startBounds.x,
                    startBounds.y,
                    startBounds.width,
                    endBounds.y + endBounds.height - startBounds.y
                );
            }
        }

        return result;
    }

    /**
     * 检查算式是否完成（没有空格子）
     * @returns 横向和纵向算式的完成状态
     */
    public checkEquationComplete(row: number, col: number): { horizontal: boolean; vertical: boolean } {
        const result = { horizontal: false, vertical: false };

        // 检查横向算式
        let hStart = -1, hEnd = -1;

        // 向左查找算式起点
        for (let c = col; c >= 0; c--) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) break;
            hStart = c;
        }

        // 向右查找算式终点
        for (let c = col; c < this.cols; c++) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) break;
            hEnd = c;
        }

        // 检查横向算式是否完整
        if (hStart !== -1 && hEnd !== -1) {
            let isComplete = true;

            for (let c = hStart; c <= hEnd; c++) {
                const cellData = this.levelData.grid[row][c];
                const isFilled = this.filledCells[row][c];

                // 待填格：与 isGridFillableCell / getEmptyCountInEquations 一致（'0' 或数字 0）
                if ((cellData === '0' || cellData === 0) && !isFilled) {
                    isComplete = false;
                    break;
                }
            }
            result.horizontal = isComplete;

            if (isComplete) {
            }
        }

        // 检查纵向算式
        let vStart = -1, vEnd = -1;

        // 向上查找算式起点
        for (let r = row; r >= 0; r--) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) break;
            vStart = r;
        }

        // 向下查找算式终点
        for (let r = row; r < this.rows; r++) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) break;
            vEnd = r;
        }

        // 检查纵向算式是否完整
        if (vStart !== -1 && vEnd !== -1) {
            let isComplete = true;

            for (let r = vStart; r <= vEnd; r++) {
                const cellData = this.levelData.grid[r][col];
                const isFilled = this.filledCells[r][col];

                if ((cellData === '0' || cellData === 0) && !isFilled) {
                    isComplete = false;
                    break;
                }
            }
            result.vertical = isComplete;

            if (isComplete) {
            }
        }

        return result;
    }

    /**
     * 获取算式中的所有格子信息（用于扩散动画）
     * @returns 横向和纵向算式的格子信息数组
     */
    public getEquationCells(row: number, col: number): {
        horizontal: Array<{ row: number; col: number; cell: GameObjects.Container; text: GameObjects.Text | null; distance: number }>;
        vertical: Array<{ row: number; col: number; cell: GameObjects.Container; text: GameObjects.Text | null; distance: number }>;
    } {
        const result = {
            horizontal: [] as Array<{ row: number; col: number; cell: GameObjects.Container; text: GameObjects.Text | null; distance: number }>,
            vertical: [] as Array<{ row: number; col: number; cell: GameObjects.Container; text: GameObjects.Text | null; distance: number }>
        };

        // 横向算式：收集所有格子
        let hStart = -1, hEnd = -1;

        // 向左查找算式起点
        for (let c = col; c >= 0; c--) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) break;
            hStart = c;
        }

        // 向右查找算式终点
        for (let c = col; c < this.cols; c++) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) break;
            hEnd = c;
        }

        // 收集横向算式的所有格子
        if (hStart !== -1 && hEnd !== -1) {
            for (let c = hStart; c <= hEnd; c++) {
                const cellContainer = this.gridCells[row][c];
                if (cellContainer) {
                    // 从容器中获取背景和文字
                    const children = cellContainer.list;
                    const text = children.length > 1 ? children[1] as GameObjects.Text : null;

                    result.horizontal.push({
                        row: row,
                        col: c,
                        cell: cellContainer,
                        text: text,
                        distance: Math.abs(c - col)  // 到中心点的距离
                    });
                }
            }
        }

        // 纵向算式：收集所有格子
        let vStart = -1, vEnd = -1;

        // 向上查找算式起点
        for (let r = row; r >= 0; r--) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) break;
            vStart = r;
        }

        // 向下查找算式终点
        for (let r = row; r < this.rows; r++) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) break;
            vEnd = r;
        }

        // 收集纵向算式的所有格子
        if (vStart !== -1 && vEnd !== -1) {
            for (let r = vStart; r <= vEnd; r++) {
                const cellContainer = this.gridCells[r][col];
                if (cellContainer) {
                    // 从容器中获取背景和文字
                    const children = cellContainer.list;
                    const text = children.length > 1 ? children[1] as GameObjects.Text : null;

                    result.vertical.push({
                        row: r,
                        col: col,
                        cell: cellContainer,
                        text: text,
                        distance: Math.abs(r - row)  // 到中心点的距离
                    });
                }
            }
        }

        return result;
    }

    /** grid 中需玩家填写的空格（与 getAllEmptyCells 一致：0 或 '0'） */
    private isGridFillableCell(row: number, col: number): boolean {
        const cellData = this.levelData.grid[row][col];
        return cellData === '0' || cellData === 0;
    }

    /** 棋盘上待填空格总数 */
    public getFillableCellCount(): number {
        let n = 0;
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (this.isGridFillableCell(row, col)) {
                    n++;
                }
            }
        }
        return n;
    }

    /**
     * 检查所有空格是否都已填满
     * @returns true 如果所有空格都已填满
     */
    public checkAllCellsFilled(): boolean {
        let emptyCellCount = 0;
        let filledCount = 0;

        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (!this.isGridFillableCell(row, col)) {
                    continue;
                }
                emptyCellCount++;
                if (this.filledCells[row][col]) {
                    filledCount++;
                } else {
                }
            }
        }

        return emptyCellCount > 0 && emptyCellCount === filledCount;
    }

    /**
     * 获取棋盘状态（用于保存）
     */
    public getState(): BoardState {
        const filledCells: { row: number; col: number; value: number; bgColor?: number; textColor?: string }[] = [];
        const completedEquations: { row: number; col: number; direction: 'horizontal' | 'vertical' }[] = [];

        this.filledCellsData.forEach((data, key) => {
            const [row, col] = key.split('-').map(Number);
            filledCells.push({ row, col, ...data });
        });

        this.completedEquations.forEach(key => {
            const parts = key.split('-');
            const row = parseInt(parts[0]);
            const col = parseInt(parts[1]);
            const direction = parts[2] as 'horizontal' | 'vertical';
            completedEquations.push({ row, col, direction });
        });

        return { filledCells, completedEquations };
    }

    /**
     * 恢复棋盘状态
     */
    public restoreState(state: BoardState): void {
        // 先清空所有已填充的格子
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (this.filledCells[row][col]) {
                    this.clearCell(row, col);
                }
            }
        }

        // 清空完成算式状态
        this.completedEquations.clear();

        // 恢复填充的格子
        state.filledCells.forEach(({ row, col, value, bgColor, textColor }) => {
            this.fillCell(row, col, value, bgColor, textColor);
        });

        // 恢复完成的算式状态（兼容旧状态格式）
        if (state.completedEquations) {
            state.completedEquations.forEach(({ row, col, direction }) => {
                const key = `${row}-${col}-${direction}`;
                this.completedEquations.add(key);
                this.markEquationCellsCompleteWithoutFlash(row, col, direction);
            });
        }
    }

    /**
     * 更新方向和重建棋盘
     */
    public updateOrientation(orientation: 'portrait' | 'landscape'): void {
        if (this.currentOrientation === orientation) {
            return;
        }


        // 保存当前状态
        const currentState = this.getState();

        // 更新方向和样式配置
        this.currentOrientation = orientation;
        this.styleConfig = orientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
        this.cellSize = this.styleConfig.cell.size;

        // 清空容器
        this.container.removeAll(true);

        // 重新初始化网格数组
        this.gridCells = Array(this.rows).fill(null).map(() => Array(this.cols).fill(null));
        this.filledCells = Array(this.rows).fill(null).map(() => Array(this.cols).fill(false));
        this.filledCellsData.clear();
        // 注意：不要清空 completedEquations，因为需要保留完成状态

        // 重新渲染网格
        this.renderGrid();

        // 恢复状态
        this.restoreState(currentState);

        // 更新位置
        this.updatePosition(orientation);
    }

    /**
     * 标记完成的算式为绿色背景
     * @param row 算式中心格子行
     * @param col 算式中心格子列
     */
    public markEquationComplete(row: number, col: number): void {
        const equationComplete = this.checkEquationComplete(row, col);

        if (equationComplete.horizontal) {
            const key = `${row}-${col}-horizontal`;
            if (!this.completedEquations.has(key)) {
                this.completedEquations.add(key);
                this.markEquationCellsComplete(row, col, 'horizontal');
            }
        }
        if (equationComplete.vertical) {
            const key = `${row}-${col}-vertical`;
            if (!this.completedEquations.has(key)) {
                this.completedEquations.add(key);
                this.markEquationCellsComplete(row, col, 'vertical');
            }
        }
    }

    /**
     * 标记指定方向的算式格子为完成状态（绿色背景）
     * @param row 中心行
     * @param col 中心列
     * @param direction 方向
     */
    private markEquationCellsComplete(_row: number, _col: number, _direction: 'horizontal' | 'vertical'): void {
        // 图片背景不需要闪烁动画，直接跳过
    }

    /**
     * 标记指定方向的算式格子为完成状态（绿色背景）- 无闪烁效果，用于状态恢复
     * @param row 中心行
     * @param col 中心列
     * @param direction 方向
     */
    private markEquationCellsCompleteWithoutFlash(row: number, col: number, direction: 'horizontal' | 'vertical'): void {
        const cells = this.getEquationCells(row, col);
        const targetCells = direction === 'horizontal' ? cells.horizontal : cells.vertical;

        targetCells.forEach(cellInfo => {
            const cellContainer = this.gridCells[cellInfo.row][cellInfo.col];
            if (cellContainer && cellContainer.list.length > 0) {
                // 图片背景不支持 setFillStyle，保留结构供后续扩展
            }
        });

    }

    /**
     * 获取关卡的原始grid数据
     */
    public getLevelGrid(): GameGrid {
        return this.levelData.grid;
    }

    /**
     * 获取关卡的solution数据
     */
    public getLevelSolution(): GameGrid | undefined {
        return this.levelData.solution;
    }

    /**
     * 获取网格的行数和列数
     */
    public getGridSize(): { rows: number; cols: number } {
        return {
            rows: this.rows,
            cols: this.cols
        };
    }

    /**
     * 获取当前的格子尺寸（包含边框）
     */
    public getCellSize(): number {
        return this.cellSize;
    }

    /**
     * 获取指定位置的格子背景
     * @param row 行索引
     * @param col 列索引
     * @returns 格子背景图片，如果不存在则返回 null
     */
    public getCellBackground(row: number, col: number): GameObjects.Image | null {
        const cellContainer = this.gridCells[row]?.[col];
        if (!cellContainer) return null;

        // 查找容器中的背景图片（空格使用的是Image，不是Rectangle）
        const background = cellContainer.list.find(
            child => child instanceof GameObjects.Image
        ) as GameObjects.Image | undefined;

        return background || null;
    }

    /**
     * 获取所有空格（需要填写的格子）的位置
     * @param onlyUnfilled 是否只返回未填写的空格
     */
    public getAllEmptyCells(onlyUnfilled: boolean = true): Array<{ row: number; col: number }> {
        const emptyCells: Array<{ row: number; col: number }> = [];

        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                const originalValue = this.levelData.grid[row][col];
                // 检查是否是空格（需要玩家填写的）
                if (originalValue === '0' || originalValue === 0) {
                    // 如果只要未填写的，检查是否已填写
                    if (onlyUnfilled) {
                        if (!this.isCellFilled(row, col)) {
                            emptyCells.push({ row, col });
                        }
                    } else {
                        emptyCells.push({ row, col });
                    }
                }
            }
        }

        return emptyCells;
    }

    /**
     * 计算指定格子所在算式中剩余的空格子数量
     * @param row 格子的行索引
     * @param col 格子的列索引
     * @returns 返回横向和纵向算式中剩余的空格子数量
     */
    public getEmptyCountInEquations(row: number, col: number): { horizontal: number; vertical: number } {
        const result = { horizontal: 0, vertical: 0 };

        // 计算横向算式中的空格子数量
        let hStart = -1, hEnd = -1;

        // 检查当前格子是否有效
        const currentCellData = this.levelData.grid[row][col];
        if (this.isEquationBoundary(currentCellData)) {
            return { horizontal: 0, vertical: 0 };
        }

        // 向左查找算式起点
        for (let c = col; c >= 0; c--) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) {
                break;
            }
            hStart = c;
        }

        // 向右查找算式终点
        for (let c = col; c < this.cols; c++) {
            const cellData = this.levelData.grid[row][c];
            if (this.isEquationBoundary(cellData)) {
                break;
            }
            hEnd = c;
        }

        // 统计横向算式中的空格子 - 需要至少2个格子才算有效算式
        if (hStart !== -1 && hEnd !== -1 && hEnd > hStart) {
            for (let c = hStart; c <= hEnd; c++) {
                const cellData = this.levelData.grid[row][c];
                const isFilled = this.isCellFilled(row, c);

                // 如果是空格（需要填写的）且尚未填写
                if ((cellData === '0' || cellData === 0) && !isFilled) {
                    result.horizontal++;
                }
            }
        } else {
            result.horizontal = 0; // 明确设置为0
        }

        // 计算纵向算式中的空格子数量
        let vStart = -1, vEnd = -1;

        // 向上查找算式起点
        for (let r = row; r >= 0; r--) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) {
                break;
            }
            vStart = r;
        }

        // 向下查找算式终点
        for (let r = row; r < this.rows; r++) {
            const cellData = this.levelData.grid[r][col];
            if (this.isEquationBoundary(cellData)) {
                break;
            }
            vEnd = r;
        }

        // 统计纵向算式中的空格子 - 需要至少2个格子才算有效算式
        if (vStart !== -1 && vEnd !== -1 && vEnd > vStart) {
            for (let r = vStart; r <= vEnd; r++) {
                const cellData = this.levelData.grid[r][col];
                const isFilled = this.isCellFilled(r, col);

                // 如果是空格（需要填写的）且尚未填写
                if ((cellData === '0' || cellData === 0) && !isFilled) {
                    result.vertical++;
                }
            }
        } else {
            result.vertical = 0; // 明确设置为0
        }
        return result;
    }

    /**
     * 销毁棋盘
     */
    public destroy(): void {
        this.container.destroy();
    }
}
