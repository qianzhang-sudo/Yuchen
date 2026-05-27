# CrossMath 数字填充游戏技术设计文档

## 1. 技术架构

### 1.1 技术栈
- **游戏引擎**: Phaser 3.88.2
- **UI框架**: React 18.2.0
- **开发语言**: TypeScript 5.2.2
- **构建工具**: Vite 5.3.1
- **打包策略**: vite-plugin-singlefile (输出单文件HTML)

### 1.2 项目结构
```
crossmath-hq-interact/
├── src/
│   ├── game/                 # Phaser游戏核心
│   │   ├── scenes/           # 游戏场景
│   │   │   ├── Boot.ts      # 启动场景
│   │   │   ├── Preloader.ts # 预加载场景
│   │   │   ├── Game.ts      # 主游戏场景
│   │   │   └── GameOver.ts  # 游戏结束场景
│   │   ├── config/          # 游戏配置
│   │   ├── assets/          # 游戏资源
│   │   ├── utils/           # 工具函数
│   │   └── EventBus.ts     # 事件总线
│   ├── utils/               # 通用工具
│   ├── types/               # TypeScript类型定义
│   ├── App.tsx             # React主组件
│   ├── sound.tsx           # 音效管理
│   └── viewable-handler.ts # 可视性处理
├── docs/                    # 文档目录
├── vite/                    # Vite配置
└── scripts/                 # 构建脚本
```

### 1.3 模块设计

#### 核心模块
1. **GameCore**: 游戏核心逻辑模块
2. **GridSystem**: 网格系统模块
3. **DragDropManager**: 拖拽管理模块
4. **ValidationEngine**: 等式验证引擎
5. **UIManager**: UI管理模块
6. **SoundManager**: 音效管理模块
7. **AdapterManager**: 屏幕适配模块

## 2. 详细设计

### 2.1 游戏场景设计

#### Boot场景
```typescript
class Boot extends Phaser.Scene {
    constructor() {
        super('Boot');
    }

    preload() {
        // 加载基础资源
    }

    create() {
        // 初始化游戏设置
        // 设置屏幕方向
        // 跳转到Preloader场景
        this.scene.start('Preloader');
    }
}
```

#### Preloader场景
```typescript
class Preloader extends Phaser.Scene {
    constructor() {
        super('Preloader');
    }

    preload() {
        // 加载所有游戏资源
        // 显示加载进度条
        this.loadGameAssets();
        this.loadSounds();
    }

    create() {
        // 资源加载完成，跳转到游戏场景
        this.scene.start('Game');
    }

    private loadGameAssets() {
        // 加载图片资源
        // 加载音频资源
    }
}
```

#### Game场景（主游戏场景）
```typescript
class Game extends Phaser.Scene {
    private gridSystem: GridSystem;
    private dragDropManager: DragDropManager;
    private validationEngine: ValidationEngine;
    private uiManager: UIManager;
    private numberPool: NumberPool;

    create() {
        // 初始化游戏系统
        this.initSystems();
        // 创建游戏界面
        this.createGameUI();
        // 设置交互监听
        this.setupInteractions();
        // 开始引导
        this.startTutorial();
    }

    update() {
        // 更新游戏逻辑
        this.dragDropManager.update();
    }
}
```

### 2.2 网格系统设计

#### GridSystem类
```typescript
interface GridCell {
    x: number;
    y: number;
    value: string | number | null;
    type: 'number' | 'operator' | 'result' | 'empty';
    isFixed: boolean;
    sprite?: Phaser.GameObjects.Sprite;
}

class GridSystem {
    private grid: GridCell[][];
    private cellSize: number;
    private gridContainer: Phaser.GameObjects.Container;

    constructor(scene: Phaser.Scene) {
        this.initGrid();
        this.createVisualGrid();
    }

    initGrid() {
        // 初始化网格数据结构
        // 解析关卡数据
    }

    createVisualGrid() {
        // 创建可视化网格
        // 绘制格子边框
        // 显示固定数字和运算符
    }

    getCellAt(x: number, y: number): GridCell | null {
        // 获取指定位置的格子
    }

    setCellValue(x: number, y: number, value: number) {
        // 设置格子的值
    }

    clearCell(x: number, y: number) {
        // 清除格子的值
    }
}
```

### 2.3 拖拽系统设计

#### DragDropManager类
```typescript
class DragDropManager {
    private scene: Phaser.Scene;
    private draggedNumber: DragNumber | null;
    private validDropZones: GridCell[];

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
        this.setupDragEvents();
    }

    setupDragEvents() {
        // 设置拖拽事件监听
        this.scene.input.on('dragstart', this.onDragStart, this);
        this.scene.input.on('drag', this.onDrag, this);
        this.scene.input.on('dragend', this.onDragEnd, this);
    }

    onDragStart(pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject) {
        // 开始拖拽
        // 放大数字，添加阴影
        // 高亮可放置的格子
    }

    onDrag(pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject, dragX: number, dragY: number) {
        // 拖拽中
        // 更新数字位置
        // 检测悬停格子
    }

    onDragEnd(pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject) {
        // 结束拖拽
        // 检查是否有效放置
        // 触发验证逻辑
    }

    private highlightValidZones() {
        // 高亮显示可放置的空格
    }

    private checkDropZone(x: number, y: number): GridCell | null {
        // 检查放置区域是否有效
    }
}
```

### 2.4 验证引擎设计

#### ValidationEngine类
```typescript
interface Equation {
    cells: GridCell[];
    operator: string;
    result: number;
    isValid: boolean;
}

class ValidationEngine {
    private equations: Equation[];

    constructor(gridSystem: GridSystem) {
        this.parseEquations(gridSystem);
    }

    parseEquations(gridSystem: GridSystem) {
        // 解析所有横向等式
        // 解析所有纵向等式
    }

    validateEquation(equation: Equation): boolean {
        // 验证单个等式
        // 支持 +, -, ×, ÷ 运算
    }

    validateAll(): boolean {
        // 验证所有等式
        return this.equations.every(eq => this.validateEquation(eq));
    }

    getInvalidEquations(): Equation[] {
        // 获取所有无效的等式
        return this.equations.filter(eq => !eq.isValid);
    }

    checkGameComplete(): boolean {
        // 检查游戏是否完成
        return this.validateAll();
    }
}
```

### 2.5 数字池设计

#### NumberPool类
```typescript
class NumberPool {
    private availableNumbers: number[];
    private numberSprites: Map<number, Phaser.GameObjects.Sprite>;
    private container: Phaser.GameObjects.Container;

    constructor(scene: Phaser.Scene, numbers: number[]) {
        this.availableNumbers = numbers;
        this.createNumberPool();
    }

    createNumberPool() {
        // 创建数字池UI
        // 两行显示，每行7个数字
    }

    useNumber(value: number) {
        // 标记数字为已使用
        // 更新视觉效果（变灰）
    }

    returnNumber(value: number) {
        // 返回数字到池中
        // 恢复视觉效果
    }

    isNumberAvailable(value: number): boolean {
        // 检查数字是否可用
    }
}
```

### 2.6 UI管理器设计

#### UIManager类
```typescript
class UIManager {
    private scene: Phaser.Scene;
    private logo: Phaser.GameObjects.Image;
    private installButton: Phaser.GameObjects.Container;
    private hintText: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
        this.createUI();
    }

    createUI() {
        // 创建Logo
        // 创建Install按钮
        // 创建提示文字
        this.createLogo();
        this.createInstallButton();
        this.createHintText();
    }

    private createInstallButton() {
        // 创建Install按钮
        // 添加点击事件
        // 添加脉冲动画
    }

    showSuccess() {
        // 显示成功界面
        // 播放成功动画
        // 强化Install按钮
    }

    updateLayout(orientation: 'landscape' | 'portrait') {
        // 更新UI布局
        // 适配横竖屏
    }
}
```

### 2.7 屏幕适配系统

#### AdapterManager类
```typescript
class AdapterManager {
    private scene: Phaser.Scene;
    private baseWidth: number = 1920;
    private baseHeight: number = 1080;
    private currentOrientation: 'landscape' | 'portrait';

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
        this.setupResizeListener();
    }

    setupResizeListener() {
        // 监听窗口大小变化
        window.addEventListener('resize', () => this.handleResize());
        // 监听方向变化
        window.addEventListener('orientationchange', () => this.handleOrientationChange());
    }

    handleResize() {
        // 处理窗口大小变化
        // 调整游戏缩放
        // 重新布局UI
    }

    handleOrientationChange() {
        // 处理屏幕方向变化
        // 切换布局模式
    }

    getScaleFactor(): number {
        // 计算缩放因子
    }

    getGameBounds(): Phaser.Geom.Rectangle {
        // 获取游戏边界
    }
}
```

### 2.8 音效管理系统

#### SoundManager类
```typescript
class SoundManager {
    private scene: Phaser.Scene;
    private sounds: Map<string, Phaser.Sound.BaseSound>;
    private isMuted: boolean = false;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
        this.loadSounds();
    }

    loadSounds() {
        // 加载所有音效
        this.sounds.set('pickup', this.scene.sound.add('pickup'));
        this.sounds.set('place', this.scene.sound.add('place'));
        this.sounds.set('success', this.scene.sound.add('success'));
        this.sounds.set('error', this.scene.sound.add('error'));
        this.sounds.set('complete', this.scene.sound.add('complete'));
        this.sounds.set('bgm', this.scene.sound.add('bgm', { loop: true, volume: 0.5 }));
    }

    playSound(key: string) {
        if (!this.isMuted && this.sounds.has(key)) {
            this.sounds.get(key)?.play();
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.isMuted) {
            this.scene.sound.pauseAll();
        } else {
            this.scene.sound.resumeAll();
        }
    }
}
```

### 2.9 引导系统设计

#### TutorialManager类
```typescript
class TutorialManager {
    private scene: Phaser.Scene;
    private hand: Phaser.GameObjects.Image;
    private isActive: boolean = true;
    private tutorialStep: number = 0;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
    }

    startTutorial() {
        if (!this.isActive) return;

        // 显示手势引导
        this.showHandGesture();
        // 高亮第一个数字
        this.highlightNumber();
        // 指示目标格子
        this.indicateTargetCell();
    }

    private showHandGesture() {
        // 创建手势动画
        // 从数字池拖到目标格子
    }

    private createDragAnimation() {
        // 创建拖拽动画轨迹
        this.scene.tweens.add({
            targets: this.hand,
            x: targetX,
            y: targetY,
            duration: 2000,
            ease: 'Power2',
            repeat: -1
        });
    }

    completeTutorial() {
        // 完成引导
        this.isActive = false;
        this.hand.destroy();
    }
}
```

## 3. 关卡数据设计

### 3.1 谜题配置规则

#### 网格数据表示法
游戏区域使用二维数组来描述，每个元素代表一个格子的内容：

- **空字符串 (`''`)**: 不渲染格子（空白区域）
- **数字 `0`**: 需要玩家填写的空格子
- **其他数字 (`1-99`)**: 预先填写的数字
- **运算符 (`'+', '-', '×', '÷', '=')**: 数学运算符号

#### 配置示例
```typescript
// 使用二维数组描述整个游戏网格
type GridCell = '' | '0' | string | number;
type GameGrid = GridCell[][];

const puzzleGrid: GameGrid = [
    ['24', '+', '0',  '',  '=', '36', '',   '',   ''],
    ['',   '÷', '',   '',  '÷', '',   '',   '',   ''],
    ['0',  '',  '+',  '0', '',  '=',  '4',  '',   '0'],
    ['×',  '',  '',   '=', '',  '',   '=',  '',   ''],
    ['',   '',  '0',  '',  '6', '',   '0',  '',   '+'],
    ['',   '',  '',   '',  '',  '=',  '',   '',   ''],
    ['=',  '',  '20', '-', '9', '',   '=',  '0',  ''],
    ['56', '',  '+',  '',  '×', '',   '',   '',   '×'],
    ['',   '84','÷',  '0', '',  '=',  '0',  '',   '23'],
    ['',   '',  '=',  '',  '=', '',   '',   '',   '='],
    ['',   '',  '0',  '',  '63','+',  '0',  '=',  '69']
];
```

### 3.2 关卡数据结构
```typescript
interface LevelData {
    id: string;
    difficulty: 'easy' | 'medium' | 'hard';
    grid: GameGrid;  // 二维数组表示的游戏网格
    availableNumbers: number[];  // 可用的数字池
    solution?: GameGrid;  // 可选的答案网格，用于验证
}

// 解析网格数据的辅助函数
class GridParser {
    static parseGrid(grid: GameGrid): ParsedGrid {
        const cells: GridCell[] = [];
        const emptyPositions: Position[] = [];
        const fixedNumbers: Map<string, number> = new Map();
        const operators: Map<string, string> = new Map();

        for (let row = 0; row < grid.length; row++) {
            for (let col = 0; col < grid[row].length; col++) {
                const value = grid[row][col];
                const key = `${row},${col}`;

                if (value === '') {
                    // 空白区域，不渲染
                    continue;
                } else if (value === '0' || value === 0) {
                    // 需要填写的格子
                    emptyPositions.push({ row, col });
                    cells.push({
                        row,
                        col,
                        type: 'empty',
                        value: null,
                        isFixed: false
                    });
                } else if (['+', '-', '×', '÷', '='].includes(String(value))) {
                    // 运算符
                    operators.set(key, String(value));
                    cells.push({
                        row,
                        col,
                        type: 'operator',
                        value: String(value),
                        isFixed: true
                    });
                } else {
                    // 预填充的数字
                    const numValue = typeof value === 'number' ? value : parseInt(value);
                    fixedNumbers.set(key, numValue);
                    cells.push({
                        row,
                        col,
                        type: 'number',
                        value: numValue,
                        isFixed: true
                    });
                }
            }
        }

        return {
            cells,
            emptyPositions,
            fixedNumbers,
            operators,
            gridSize: {
                rows: grid.length,
                cols: Math.max(...grid.map(row => row.length))
            }
        };
    }

    // 从解析后的网格中提取等式
    static extractEquations(grid: GameGrid): Equation[] {
        const equations: Equation[] = [];

        // 提取横向等式
        for (let row = 0; row < grid.length; row++) {
            const rowEquations = this.extractRowEquations(grid[row], row);
            equations.push(...rowEquations);
        }

        // 提取纵向等式
        for (let col = 0; col < grid[0].length; col++) {
            const column = grid.map(row => row[col] || '');
            const colEquations = this.extractColumnEquations(column, col);
            equations.push(...colEquations);
        }

        return equations;
    }

    private static extractRowEquations(row: GridCell[], rowIndex: number): Equation[] {
        const equations: Equation[] = [];
        let currentEquation: GridCell[] = [];
        let startCol = -1;

        for (let col = 0; col < row.length; col++) {
            const cell = row[col];

            if (cell !== '') {
                if (startCol === -1) startCol = col;
                currentEquation.push(cell);

                // 检查是否遇到等号（等式结束）
                if (cell === '=') {
                    // 继续收集等号后的结果
                    if (col + 1 < row.length && row[col + 1] !== '') {
                        currentEquation.push(row[col + 1]);

                        equations.push({
                            type: 'horizontal',
                            startPos: { row: rowIndex, col: startCol },
                            cells: [...currentEquation],
                            positions: currentEquation.map((_, idx) => ({
                                row: rowIndex,
                                col: startCol + idx
                            }))
                        });

                        currentEquation = [];
                        startCol = -1;
                        col++; // 跳过结果格子
                    }
                }
            } else {
                // 遇到空格，重置当前等式
                if (currentEquation.length > 0) {
                    currentEquation = [];
                    startCol = -1;
                }
            }
        }

        return equations;
    }

    private static extractColumnEquations(column: GridCell[], colIndex: number): Equation[] {
        // 类似extractRowEquations，但处理纵向
        // 实现略...
        return [];
    }
}
```

### 3.3 示例关卡配置
```typescript
const sampleLevel: LevelData = {
    id: 'level_1',
    difficulty: 'medium',
    // 使用二维数组直接定义整个游戏网格
    grid: [
        ['24', '+', '0',  '',  '=', '36', '',   '',   ''],
        ['',   '÷', '',   '',  '÷', '',   '',   '',   ''],
        ['0',  '',  '+',  '0', '',  '=',  '4',  '',   '0'],
        ['×',  '',  '',   '=', '',  '',   '=',  '',   ''],
        ['',   '',  '0',  '',  '6', '',   '0',  '',   '+'],
        ['',   '',  '',   '',  '',  '=',  '',   '',   ''],
        ['=',  '',  '20', '-', '9', '',   '=',  '0',  ''],
        ['56', '',  '+',  '',  '×', '',   '',   '',   '×'],
        ['',   '84','÷',  '0', '',  '=',  '0',  '',   '23'],
        ['',   '',  '=',  '',  '=', '',   '',   '',   '='],
        ['',   '',  '0',  '',  '63','+',  '0',  '=',  '69']
    ],
    availableNumbers: [7, 32, 6, 11, 2, 2, 28, 9, 6, 27, 4, 12, 3, 12],
    // 可选：提供答案用于验证
    solution: [
        ['24', '+', '12', '',  '=', '36', '',   '',   ''],
        ['',   '÷', '',   '',  '÷', '',   '',   '',   ''],
        ['2',  '',  '+',  '2', '',  '=',  '4',  '',   '11'],
        ['×',  '',  '',   '=', '',  '',   '=',  '',   ''],
        ['',   '',  '3',  '',  '6', '',   '9',  '',   '+'],
        ['',   '',  '',   '',  '',  '=',  '',   '',   ''],
        ['=',  '',  '20', '-', '9', '',   '=',  '11', ''],
        ['56', '',  '+',  '',  '×', '',   '',   '',   '×'],
        ['',   '84','÷',  '28','',  '=',  '3',  '',   '23'],
        ['',   '',  '=',  '',  '=', '',   '',   '',   '='],
        ['',   '',  '6',  '',  '63','+',  '6',  '=',  '69']
    ]
};
```

### 3.4 网格渲染逻辑
```typescript
class GridRenderer {
    private scene: Phaser.Scene;
    private cellSize: number = 80;
    private gridContainer: Phaser.GameObjects.Container;

    renderGrid(levelData: LevelData) {
        const { grid } = levelData;
        const parsed = GridParser.parseGrid(grid);

        for (let row = 0; row < grid.length; row++) {
            for (let col = 0; col < grid[row].length; col++) {
                const cellValue = grid[row][col];

                // 空字符串不渲染
                if (cellValue === '') {
                    continue;
                }

                const x = col * this.cellSize;
                const y = row * this.cellSize;

                // 创建格子背景
                const cellBg = this.scene.add.rectangle(
                    x, y,
                    this.cellSize - 2,
                    this.cellSize - 2,
                    0xFFF8DC
                );
                cellBg.setStrokeStyle(2, 0x000000);

                // 根据内容渲染
                if (cellValue === '0' || cellValue === 0) {
                    // 空格子，可以接受拖拽
                    this.createDropZone(x, y, row, col);
                } else if (['+', '-', '×', '÷', '='].includes(String(cellValue))) {
                    // 渲染运算符
                    this.createOperatorText(x, y, String(cellValue));
                } else {
                    // 渲染固定数字
                    this.createNumberText(x, y, String(cellValue));
                }

                this.gridContainer.add(cellBg);
            }
        }
    }

    private createDropZone(x: number, y: number, row: number, col: number) {
        const dropZone = this.scene.add.zone(x, y, this.cellSize - 4, this.cellSize - 4);
        dropZone.setDropZone();
        dropZone.setData('row', row);
        dropZone.setData('col', col);

        // 添加视觉反馈
        const graphics = this.scene.add.graphics();
        graphics.lineStyle(2, 0x00ff00, 0);
        graphics.strokeRect(
            x - this.cellSize / 2 + 2,
            y - this.cellSize / 2 + 2,
            this.cellSize - 4,
            this.cellSize - 4
        );

        dropZone.setData('graphics', graphics);
    }

    private createOperatorText(x: number, y: number, operator: string) {
        const text = this.scene.add.text(x, y, operator, {
            fontSize: '32px',
            color: '#000000',
            fontFamily: 'Arial'
        });
        text.setOrigin(0.5);
        this.gridContainer.add(text);
    }

    private createNumberText(x: number, y: number, number: string) {
        const text = this.scene.add.text(x, y, number, {
            fontSize: '36px',
            color: '#000000',
            fontFamily: 'Arial',
            fontStyle: 'bold'
        });
        text.setOrigin(0.5);
        this.gridContainer.add(text);
    }
}
```

## 4. 动画系统

### 4.1 动画配置
```typescript
const AnimationConfig = {
    // 拖拽动画
    drag: {
        scale: 1.2,
        shadowOffset: 5,
        duration: 200
    },
    // 放置动画
    place: {
        scale: [1.3, 1.0],
        duration: 300,
        ease: 'Back.easeOut'
    },
    // 错误动画
    error: {
        shake: { x: [-5, 5, -5, 5, 0] },
        tint: 0xff0000,
        duration: 400
    },
    // 成功动画
    success: {
        scale: [1.0, 1.2, 1.0],
        tint: 0x00ff00,
        duration: 600
    },
    // 完成动画
    complete: {
        stagger: 100,
        scale: 1.5,
        rotation: 360,
        duration: 1000
    }
};
```

### 4.2 动画实现
```typescript
class AnimationManager {
    static playPlaceAnimation(sprite: Phaser.GameObjects.Sprite, scene: Phaser.Scene) {
        scene.tweens.add({
            targets: sprite,
            scaleX: AnimationConfig.place.scale,
            scaleY: AnimationConfig.place.scale,
            duration: AnimationConfig.place.duration,
            ease: AnimationConfig.place.ease
        });
    }

    static playErrorAnimation(sprite: Phaser.GameObjects.Sprite, scene: Phaser.Scene) {
        // 晃动效果
        scene.tweens.add({
            targets: sprite,
            x: sprite.x + AnimationConfig.error.shake.x,
            duration: AnimationConfig.error.duration,
            ease: 'Linear'
        });

        // 红色闪烁
        sprite.setTint(AnimationConfig.error.tint);
        scene.time.delayedCall(AnimationConfig.error.duration, () => {
            sprite.clearTint();
        });
    }

    static playCompleteAnimation(sprites: Phaser.GameObjects.Sprite[], scene: Phaser.Scene) {
        // 逐个播放完成动画
        sprites.forEach((sprite, index) => {
            scene.time.delayedCall(index * AnimationConfig.complete.stagger, () => {
                scene.tweens.add({
                    targets: sprite,
                    scaleX: AnimationConfig.complete.scale,
                    scaleY: AnimationConfig.complete.scale,
                    angle: AnimationConfig.complete.rotation,
                    duration: AnimationConfig.complete.duration,
                    ease: 'Power2',
                    yoyo: true
                });
            });
        });
    }
}
```

## 5. 性能优化

### 5.1 资源优化
- 使用纹理图集(TextureAtlas)减少draw calls
- 图片压缩：使用WebP格式，fallback到PNG
- 音频压缩：使用OGG/MP3格式，按需加载
- 字体优化：使用Web字体子集化

### 5.2 代码优化
- 使用对象池管理频繁创建的对象
- 延迟加载非关键资源
- 使用requestAnimationFrame优化动画
- 避免在update循环中创建新对象

### 5.3 渲染优化
```typescript
class RenderOptimizer {
    static optimizeScene(scene: Phaser.Scene) {
        // 设置渲染模式
        scene.game.renderer.setPixelArt(false);

        // 批量渲染相同纹理的对象
        scene.add.batchContainer();

        // 剔除视野外的对象
        scene.cameras.main.setRenderToTexture();
    }

    static createObjectPool<T>(factory: () => T, size: number): ObjectPool<T> {
        // 创建对象池
        return new ObjectPool(factory, size);
    }
}
```

## 6. 打包配置

### 6.1 Vite配置
```typescript
// vite.config.prod.mjs
import { viteSingleFile } from "vite-plugin-singlefile";

export default {
    plugins: [
        viteSingleFile({
            removeViteModuleLoader: true,
            inlinePattern: [/\.js$/, /\.css$/]
        })
    ],
    build: {
        outDir: 'dist',
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true,
                drop_debugger: true
            }
        },
        rollupOptions: {
            output: {
                manualChunks: undefined,
                inlineDynamicImports: true
            }
        }
    }
};
```

### 6.2 资源内联处理
```typescript
// 将所有资源转换为base64
function inlineAssets() {
    return {
        name: 'inline-assets',
        transform(src: string, id: string) {
            if (id.endsWith('.png') || id.endsWith('.jpg')) {
                const base64 = convertToBase64(src);
                return `export default "${base64}"`;
            }
        }
    };
}
```

## 7. 集成与部署

### 7.1 广告平台集成
```typescript
class AdPlatformIntegration {
    static initMRAID() {
        if (typeof mraid !== 'undefined') {
            if (mraid.getState() === 'loading') {
                mraid.addEventListener('ready', this.onMraidReady);
            } else {
                this.onMraidReady();
            }
        }
    }

    static onMraidReady() {
        // MRAID初始化完成
        mraid.addEventListener('viewableChange', this.onViewableChange);
    }

    static handleInstallClick() {
        // 处理安装点击
        if (typeof mraid !== 'undefined') {
            mraid.open(STORE_URL);
        } else {
            window.open(STORE_URL, '_blank');
        }

        // 上报转化事件
        this.trackConversion();
    }

    static trackConversion() {
        // Facebook
        if (typeof FbPlayableAd !== 'undefined') {
            FbPlayableAd.onCTAClick();
        }

        // Google Ads
        if (typeof ExitApi !== 'undefined') {
            ExitApi.exit();
        }

        // Unity Ads
        if (typeof unityads !== 'undefined') {
            unityads.OnFinish();
        }
    }
}
```

### 7.2 调试功能
```typescript
class DebugManager {
    private enabled: boolean = false;
    private debugPanel: Phaser.GameObjects.Container;

    constructor(scene: Phaser.Scene) {
        // 开发环境自动启用
        this.enabled = process.env.NODE_ENV === 'development';

        if (this.enabled) {
            this.createDebugPanel(scene);
            this.setupDebugCommands();
        }
    }

    createDebugPanel(scene: Phaser.Scene) {
        // 创建调试面板
        // 显示FPS
        // 显示内存使用
        // 显示当前等式状态
    }

    setupDebugCommands() {
        // 设置调试快捷键
        // W: 直接胜利
        // R: 重置游戏
        // S: 跳过引导
        // M: 切换静音
    }
}
```

## 8. 测试策略

### 8.1 单元测试
```typescript
// 验证引擎测试
describe('ValidationEngine', () => {
    it('应正确验证加法等式', () => {
        const equation = createEquation('2 + 3 = 5');
        expect(ValidationEngine.validate(equation)).toBe(true);
    });

    it('应正确验证除法等式', () => {
        const equation = createEquation('24 ÷ 6 = 4');
        expect(ValidationEngine.validate(equation)).toBe(true);
    });
});
```

### 8.2 集成测试
- 测试完整游戏流程
- 测试跨平台兼容性
- 测试网络延迟情况
- 测试内存泄漏

### 8.3 性能测试
- 加载时间测试：目标 < 3秒
- 帧率测试：目标稳定60fps
- 内存使用测试：目标 < 100MB
- 文件大小测试：目标 < 3MB

## 9. 错误处理

### 9.1 错误捕获
```typescript
class ErrorHandler {
    static init() {
        // 全局错误捕获
        window.addEventListener('error', this.handleError);
        window.addEventListener('unhandledrejection', this.handlePromiseRejection);
    }

    static handleError(event: ErrorEvent) {
        console.error('【错误】', event.error);
        // 上报错误到分析平台
        this.reportError(event.error);
    }

    static handlePromiseRejection(event: PromiseRejectionEvent) {
        console.error('【Promise错误】', event.reason);
        this.reportError(event.reason);
    }

    static reportError(error: Error) {
        // 上报到错误监控平台
        if (typeof window.ga !== 'undefined') {
            window.ga('send', 'exception', {
                'exDescription': error.message,
                'exFatal': false
            });
        }
    }
}
```

## 10. 数据埋点

### 10.1 事件追踪
```typescript
class Analytics {
    static trackEvent(category: string, action: string, label?: string, value?: number) {
        console.log(`【数据埋点】${category} - ${action}`, label, value);

        // Google Analytics
        if (typeof window.ga !== 'undefined') {
            window.ga('send', 'event', category, action, label, value);
        }

        // Facebook Pixel
        if (typeof fbq !== 'undefined') {
            fbq('trackCustom', action, { category, label, value });
        }
    }

    static trackGameEvents() {
        // 游戏开始
        this.trackEvent('Game', 'Start');

        // 首次交互
        this.trackEvent('Game', 'FirstInteraction');

        // 关卡完成
        this.trackEvent('Game', 'LevelComplete', 'Level_1', timeSpent);

        // 点击安装
        this.trackEvent('Game', 'InstallClick');
    }
}
```

## 11. 配置管理

### 11.1 游戏配置
```typescript
const GameConfig = {
    // 游戏基础配置
    game: {
        width: 1920,
        height: 1080,
        backgroundColor: '#87CEEB',
        autoFocus: true,
        disableContextMenu: true
    },

    // UI配置
    ui: {
        fontSize: {
            small: 24,
            medium: 32,
            large: 48
        },
        colors: {
            primary: '#4CAF50',
            secondary: '#2196F3',
            error: '#F44336',
            success: '#8BC34A'
        }
    },

    // 游戏玩法配置
    gameplay: {
        tutorialDelay: 3000,
        animationSpeed: 300,
        autoHintDelay: 5000
    },

    // 音效配置
    sound: {
        enabled: true,
        volume: {
            bgm: 0.3,
            sfx: 0.5
        }
    }
};
```

## 12. 本地化支持

### 12.1 多语言配置
```typescript
const i18n = {
    en: {
        title: 'CrossMath',
        hint: 'Can you solve this level?',
        install: 'Install',
        excellent: 'Excellent!',
        tryAgain: 'Try Again'
    },
    zh: {
        title: 'CrossMath',
        hint: '你能解决这个关卡吗？',
        install: '安装',
        excellent: '太棒了！',
        tryAgain: '再试一次'
    }
};

class Localization {
    static getCurrentLanguage(): string {
        return navigator.language.split('-')[0] || 'en';
    }

    static getText(key: string): string {
        const lang = this.getCurrentLanguage();
        return i18n[lang]?.[key] || i18n.en[key];
    }
}
```

---
*文档版本：1.0*
*更新日期：2025-09-30*