import { Scene, GameObjects } from 'phaser';
import {
    ORIENTATION_CONFIG,
    STYLE_CONFIG,
    PORTRAIT_STYLE_CONFIG,
    LANDSCAPE_STYLE_CONFIG,
    StyleConfig,
    OrientationConfig,
    mergeOrientationConfig,
    PLAY_NUMBER_POOL_INTRO
} from '../config/crossmath-config';
import {
    POOL_VALUE_IMAGE_NAME,
    POOL_VALUE_TEXT_NAME,
    applyUniformFitToImage,
    getNumberImageMaxBox,
    getNumberImageTextureScale,
    getNumberTextureKey,
    hasTexture
} from '../utils/numberTextures';
import { EventBus } from '../EventBus';

const NUMBER_POOL_INTRO_COMPLETE = 'number-pool-intro-complete';

/** 鼠标悬停时咖方背景的乘色（略变暗） */
const NUMBER_BLOCK_HOVER_TINT = 0xcccccc;

function isMouseLikeHoverPointer(pointer: Phaser.Input.Pointer): boolean {
    const e = pointer.event as PointerEvent | undefined;
    if (e && typeof e.pointerType === 'string') {
        return e.pointerType === 'mouse' || e.pointerType === 'pen';
    }
    return true;
}

/**
 * 数字块组件
 */
export class NumberBlock {
    public sprite: GameObjects.Container;
    public background: GameObjects.Image;  // 改为 Image 类型
    private valueDisplay: GameObjects.Image | GameObjects.Text;
    private number: number;
    private originalX: number;
    private originalY: number;
    private isUsed: boolean = false;
    private clickHandler: ((number: number, block: NumberBlock) => void) | null = null;

    constructor(scene: Scene, x: number, y: number, number: number, styleConfig?: StyleConfig, skipInitialAnimation: boolean = false) {
        this.number = number;

        // 使用传入的样式配置或默认配置
        const config = styleConfig || STYLE_CONFIG;

        // 计算实际大小
        const actualSize = config.cell.size - config.cell.borderWidth;
        
        // 调整容器位置到中心，使缩放从中心开始
        const centerX = x + actualSize / 2;
        const centerY = y + actualSize / 2;
        
        this.originalX = centerX;
        this.originalY = centerY;

        // 创建容器（位置为中心点）
        this.sprite = scene.add.container(centerX, centerY);

        // 使用咖方.png图片作为背景（在容器中心）
        this.background = scene.add.image(0, 0, 'brown-cell');
        this.background.setDisplaySize(actualSize, actualSize);
        this.background.setInteractive({ useHandCursor: true });

        const textureKey = getNumberTextureKey(number);
        if (hasTexture(scene, textureKey)) {
            this.valueDisplay = scene.add.image(0, 0, textureKey);
            const { maxW, maxH } = getNumberImageMaxBox(actualSize, actualSize);
            applyUniformFitToImage(
                this.valueDisplay,
                maxW,
                maxH,
                getNumberImageTextureScale(config.numberImageScales, textureKey)
            );
            this.valueDisplay.setName(POOL_VALUE_IMAGE_NAME);
        } else {
            this.valueDisplay = scene.add.text(0, 0, number.toString(), {
                fontSize: config.fonts.numberSize,
                color: config.fonts.numberPoolColor,
                fontFamily: config.fonts.fontFamily,
                fontStyle: config.fonts.fontStyle
            });
            this.valueDisplay.setOrigin(0.5);
            this.valueDisplay.setName(POOL_VALUE_TEXT_NAME);
        }

        // 添加到容器
        this.sprite.add([this.background, this.valueDisplay]);

        // 仅在首次创建时设置初始状态（用于淡入和缩放动画）
        if (!skipInitialAnimation) {
            this.sprite.setAlpha(0);
            this.sprite.setScale(0.5); // 从0.5倍大小开始
            this.sprite.setAngle(0); // 设置初始旋转角度
        }

        // 设置交互
        this.setupInteraction();
    }

    /**
     * 设置交互
     */
    private setupInteraction(): void {
        this.background.on('pointerover', (pointer: Phaser.Input.Pointer) => {
            if (this.isUsed || !isMouseLikeHoverPointer(pointer)) {
                return;
            }
            this.background.setTint(NUMBER_BLOCK_HOVER_TINT);
        });

        this.background.on('pointerdown', () => {
            this.onPress();
            this.onClick();
        });

        this.background.on('pointerup', () => this.onRelease());
        this.background.on('pointerout', () => {
            if (!this.isUsed) {
                this.background.clearTint();
            }
            this.onRelease();
        });
    }
    private onPress(): void {
        if (this.isUsed) return;
    
        this.sprite.scene.tweens.killTweensOf(this.sprite);
        this.sprite.scene.tweens.add({
            targets: this.sprite,
            scaleX: 1.3,
            scaleY: 1.3,
            duration: 100,
            ease: 'Power2'
        });
    }
    
    private onRelease(): void {
        if (this.isUsed) return;
    
        this.sprite.scene.tweens.killTweensOf(this.sprite);
        this.sprite.scene.tweens.add({
            targets: this.sprite,
            scaleX: 1,
            scaleY: 1,
            duration: 100,
            ease: 'Power2'
        });
    }
    /**
     * 设置点击处理器
     */
    public setClickHandler(handler: (number: number, block: NumberBlock) => void): void {
        this.clickHandler = handler;
    }

    /**
     * 点击事件
     */
    private onClick(): void {
        if (this.isUsed) return;
    
    
        if (this.clickHandler) {
            this.clickHandler(this.number, this);
        }
    }

    /**
     * 设置选中状态
     */
    public setSelected(_selected: boolean): void {
        // number pool 不再展示持续选中态；保留空方法以兼容现有调用
    }

    /**
     * 获取当前样式配置
     */
    private getCurrentStyleConfig(): StyleConfig {
        const width = window.innerWidth;
        const height = window.innerHeight;
        return width > height ? LANDSCAPE_STYLE_CONFIG : PORTRAIT_STYLE_CONFIG;
    }

    /**
     * 获取数字值
     */
    public getNumber(): number {
        return this.number;
    }

    /**
     * 设置使用状态
     */
    public setUsed(used: boolean): void {
        this.isUsed = used;
        const config = this.getCurrentStyleConfig();
        if (used) {
            this.background.clearTint();
            // 已使用的数字方块完全透明且不可交互
            this.sprite.setAlpha(config.colors.disabledAlpha);
            this.background.setInteractive(false);
            // 如果完全透明，也可以选择完全隐藏
            this.sprite.setVisible(config.colors.disabledAlpha > 0);
        } else {
            this.background.clearTint();
            // 恢复可见和交互
            this.sprite.setAlpha(1);
            this.background.setInteractive({ useHandCursor: true });
            this.sprite.setVisible(true);
        }
    }

    /**
     * 重置到原始位置
     */
    public resetPosition(): void {
        this.sprite.setPosition(this.originalX, this.originalY);
    }
}

/**
 * 数字池组件
 * 管理待选数字区域
 */
export class NumberPool {
    private scene: Scene;
    private container: GameObjects.Container;
    private numberBlocks: NumberBlock[] = [];
    private currentOrientation: 'portrait' | 'landscape';
    private styleConfig: StyleConfig;
    private numberBlockClickHandler: ((number: number, block: NumberBlock) => void) | null = null;
    private availableNumbers: number[] = [];
    private isFirstRender: boolean = true;  // 是否首次渲染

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

    /** 数字块网格在容器内的几何中心（与 NumberBlock 以块中心为锚一致） */
    private getPoolLocalCenterForOrientation(orientation: 'portrait' | 'landscape'): { x: number; y: number } {
        const style = orientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
        const { columns, rows, horizontalGap, verticalGap } = style.numberPool;
        const cellSize = style.cell.size;
        const actualSize = cellSize - style.cell.borderWidth;
        const width = (columns - 1) * (cellSize + horizontalGap) + actualSize;
        const height = (rows - 1) * (cellSize + verticalGap) + actualSize;
        return { x: width / 2, y: height / 2 };
    }

    constructor(
        scene: Scene,
        availableNumbers: number[],
        initialOrientation?: 'portrait' | 'landscape',
        orientationFromDisk?: ReturnType<typeof mergeOrientationConfig> | null
    ) {
        this.scene = scene;
        this.availableNumbers = availableNumbers;
        this.orientationLayoutFromDisk = orientationFromDisk ?? null;


        // 使用传入的方向或检测初始方向
        if (initialOrientation) {
            this.currentOrientation = initialOrientation;
            this.styleConfig = initialOrientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
        } else {
            this.detectInitialOrientation();
        }

        // 创建容器
        this.container = scene.add.container(0, 0);

        // 渲染待选数字
        this.renderNumbers(availableNumbers);

        // 初始化位置
        this.updatePosition(this.currentOrientation);

        // 播放初始化动画
        this.playIntroAnimation();
        this.scheduleIntroCompleteEmitter();
    }

    /**
     * 数字池 intro 结束（或跳过）后发出事件，供引导系统等订阅
     */
    private scheduleIntroCompleteEmitter(): void {
        if (!PLAY_NUMBER_POOL_INTRO) {
            this.scene.time.delayedCall(0, () => EventBus.emit(NUMBER_POOL_INTRO_COMPLETE));
            return;
        }
        const n = this.numberBlocks.length;
        const initialDelay = 1000;
        const delayBetweenBlocks = 80;
        const animationDuration = 400;
        const total =
            initialDelay + Math.max(0, n - 1) * delayBetweenBlocks + animationDuration * 2 + 200;
        this.scene.time.delayedCall(total, () => EventBus.emit(NUMBER_POOL_INTRO_COMPLETE));
    }

    /**
     * 检测初始方向
     */
    private detectInitialOrientation(): void {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.currentOrientation = width > height ? 'landscape' : 'portrait';
        this.styleConfig = this.currentOrientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;
    }

    /**
     * 渲染待选数字
     */
    private renderNumbers(numbers: number[]): void {
        // 使用配置的行列数
        const { columns, horizontalGap, verticalGap } = this.styleConfig.numberPool;
        const cellSize = this.styleConfig.cell.size;

        numbers.forEach((num, index) => {
            const col = index % columns;
            const row = Math.floor(index / columns);

            // 计算位置，包含间距
            const x = col * (cellSize + horizontalGap);
            const y = row * (cellSize + verticalGap);

            // 横竖屏切换、或配置关闭 intro 时，数字块直接为最终显隐状态
            const skipBlockIntro = !this.isFirstRender || !PLAY_NUMBER_POOL_INTRO;
            const block = new NumberBlock(this.scene, x, y, num, this.styleConfig, skipBlockIntro);
            this.container.add(block.sprite);
            this.numberBlocks.push(block);

            // 如果已经有处理器，设置它
            if (this.numberBlockClickHandler) {
                block.setClickHandler(this.numberBlockClickHandler);
            }
        });

    }

    /**
     * 更新位置（横竖屏切换）
     */
    public updatePosition(orientation: 'portrait' | 'landscape'): void {
        const config =
            this.orientationLayoutFromDisk?.[orientation] ??
            (orientation === 'portrait' ? ORIENTATION_CONFIG.portrait : ORIENTATION_CONFIG.landscape);
        const canvas = this.getCanvasSize(orientation);
        // numberPoolPosition：整块数字池包围盒中心在屏幕上的目标点
        const anchorX = this.resolvePositionValue(config.numberPoolPosition.x, canvas.width);
        const anchorY = this.resolvePositionValue(config.numberPoolPosition.y, canvas.height);
        const center = this.getPoolLocalCenterForOrientation(orientation);

        const s = config.numberPoolScale;
        this.container.setScale(s);
        this.container.setPosition(anchorX - center.x * s, anchorY - center.y * s);

        this.currentOrientation = orientation;
    }

    /**
     * 根据索引获取数字块
     */
    public getNumberBlockByIndex(index: number): NumberBlock | null {
        return this.numberBlocks[index] || null;
    }

    /**
     * 获取所有数字块
     */
    public getAllBlocks(): NumberBlock[] {
        return this.numberBlocks;
    }

    /**
     * 根据数字值查找数字块
     */
    public findBlockByNumber(number: number): NumberBlock | null {
        return this.numberBlocks.find(block =>
            block.getNumber() === number && !block['isUsed']
        ) || null;
    }

    /**
     * 获取容器对象
     */
    public getContainer(): GameObjects.Container {
        return this.container;
    }

    /**
     * 获取所有可用（未使用）的数字
     */
    public getAvailableNumbers(): number[] {
        return this.numberBlocks
            .filter(block => !block['isUsed'])
            .map(block => block.getNumber());
    }

    /**
     * 重置所有数字块
     */
    public reset(): void {
        this.numberBlocks.forEach(block => {
            block.setUsed(false);
            block.resetPosition();
        });
    }

    /**
     * 设置数字块点击处理器
     */
    public setNumberBlockClickHandler(handler: (number: number, block: any) => void): void {
        this.numberBlockClickHandler = handler;
        // 为所有数字块设置处理器
        this.numberBlocks.forEach(block => {
            block.setClickHandler(handler);
        });
    }

    /**
     * 更新方向和重建数字池
     */
    public updateOrientation(orientation: 'portrait' | 'landscape'): void {
        if (this.currentOrientation === orientation) {
            return;
        }


        // 保存使用状态
        const usedStates = this.numberBlocks.map(block => ({
            number: block.getNumber(),
            isUsed: (block as any).isUsed || false
        }));

        // 更新方向和样式配置
        this.currentOrientation = orientation;
        this.styleConfig = orientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;

        // 标记为非首次渲染
        this.isFirstRender = false;

        // 清空容器
        this.container.removeAll(true);
        this.numberBlocks = [];

        // 重新渲染数字
        this.renderNumbers(this.availableNumbers);

        // 恢复使用状态
        usedStates.forEach((state, index) => {
            if (this.numberBlocks[index] && state.isUsed) {
                this.numberBlocks[index].setUsed(true);
            }
        });

        // 更新位置
        this.updatePosition(orientation);
    }

    /**
     * 播放初始化动画（数字块依次放大再缩小）
     */
    private playIntroAnimation(): void {
        if (!PLAY_NUMBER_POOL_INTRO) {
            this.numberBlocks.forEach(block => {
                block.sprite.setAlpha(1);
                block.sprite.setScale(1);
            });
            return;
        }

        // 延迟1秒开始播放动画（等待开屏动画结束）
        const initialDelay = 1000;
        const animationDuration = 400; // 单个动画时长（每个方向）
        const delayBetweenBlocks = 80; // 每个块之间的延迟
        
        this.numberBlocks.forEach((block, index) => {
            // 每个数字块在初始延迟基础上再延迟一定时间，创造依次播放的效果
            const delay = initialDelay + index * delayBetweenBlocks;
            
            this.scene.time.delayedCall(delay, () => {
                // 第一阶段：旋转360度 + 从0.5放大到1.2 + 淡入
                this.scene.tweens.add({
                    targets: block.sprite,
                    alpha: 1,
                    scaleX: 1.2,
                    scaleY: 1.2,
                    // angle: 360,  // 旋转360度
                    duration: animationDuration,
                    ease: 'Cubic.easeOut',  // 使用Cubic缓动让旋转更流畅
                    onComplete: () => {
                        // 第二阶段：从1.2缩回到1.0，保持旋转360度
                        this.scene.tweens.add({
                            targets: block.sprite,
                            scaleX: 1.0,
                            scaleY: 1.0,
                            duration: animationDuration,
                            ease: 'Back.easeOut'
                        });
                    }
                });
            });
        });
    }

    /**
     * 销毁数字池
     */
    public destroy(): void {
        this.container.destroy();
    }
}