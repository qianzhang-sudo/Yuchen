import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { AssetKeys } from '@/constants/assets';
import { FlowingLiquid } from '../components/FlowingLiquid';
import { DynamicSizeManager, ResponsiveHelper, LayoutConfig } from '@/constants/layout';

/**
 * 开屏场景
 * 实现完整的开屏功能，包括背景显示、流动液体动画、文字提示和交互逻辑
 */
export class Splash extends Scene {
    private background!: Phaser.GameObjects.Image;
    private liquidFlow!: FlowingLiquid;
    private titleText!: Phaser.GameObjects.Image;
    private instructionText!: Phaser.GameObjects.Image;
    private clickArea!: Phaser.GameObjects.Rectangle;
    private isLandscape: boolean = false;
    private bgmSound!: Phaser.Sound.BaseSound;
    private clickSound!: Phaser.Sound.BaseSound;
    
    // 动态尺寸管理器
    private sizeManager!: DynamicSizeManager;

    constructor() {
        super('Splash');
    }

    init() {
        // 初始化动态尺寸管理器
        this.sizeManager = new DynamicSizeManager(this);
        
        // 检测屏幕方向
        this.detectOrientation();
        
        // 监听窗口大小变化
        this.scale.on('resize', this.handleResize, this);
    }

    create() {
        // 设置相机背景色
        this.cameras.main.setBackgroundColor('rgba(0, 0, 0, 1)');
        
        // 创建场景元素
        this.createBackground();
        this.createLiquidFlow();
        this.createTexts();
        this.createInteraction();
        this.setupAudio();
        
        // 启动入场动画
        this.startEntranceAnimation();
        
        // 发送场景就绪事件
        EventBus.emit('current-scene-ready', this);
    }

    /**
     * 检测屏幕方向
     */
    private detectOrientation(): void {
        const { width, height } = this.cameras.main;
        this.isLandscape = width > height;
    }

    /**
     * 处理窗口大小变化
     */
    private handleResize(gameSize: Phaser.Structs.Size): void {
        const { width, height } = gameSize;
        const newIsLandscape = width > height;
        
        if (newIsLandscape !== this.isLandscape) {
            this.isLandscape = newIsLandscape;
            this.updateLayout();
        }
    }

    /**
     * 创建背景
     */
    private createBackground(): void {
        const assetKey = this.isLandscape
            ? AssetKeys.SPLASH_LANDSCAPE
            : AssetKeys.SPLASH_PORTRAIT;
        
        const layout = this.sizeManager.getSplashLayout();
        
        this.background = this.add.image(layout.background.x, layout.background.y, assetKey);
        this.background.setOrigin(0.5, 0.5);
        this.background.setDepth(0);
        
        // 确保背景填满屏幕
        this.scaleToFitScreen(this.background);
    }

    /**
     * 创建流动液体动画
     */
    private createLiquidFlow(): void {
        const layout = this.sizeManager.getSplashLayout();
        
        this.liquidFlow = new FlowingLiquid(
            this,
            layout.liquidFlow.x,
            layout.liquidFlow.y,
            this.isLandscape
        );
        this.liquidFlow.setDepth(1);
        
        // 启动流动动画
        this.liquidFlow.startFlowAnimation();
    }

    /**
     * 创建文字元素
     */
    private createTexts(): void {
        const layout = this.sizeManager.getSplashLayout();
        
        // 创建游戏标题
        this.titleText = this.add.image(layout.title.x, layout.title.y, AssetKeys.TEXT_TITLE_MAIN);
        this.titleText.setOrigin(0.5, 0.5);
        this.titleText.setDepth(2);
        this.titleText.setAlpha(0); // 初始透明，用于入场动画
        
        // 创建操作提示
        this.instructionText = this.add.image(layout.instruction.x, layout.instruction.y, AssetKeys.TEXT_INSTRUCTION);
        this.instructionText.setOrigin(0.5, 0.5);
        this.instructionText.setDepth(2);
        this.instructionText.setAlpha(0); // 初始透明，用于入场动画
        
        // 添加提示文字的闪烁效果
        this.addInstructionBlinkEffect();
    }

    /**
     * 创建交互区域
     */
    private createInteraction(): void {
        const { width, height } = this.cameras.main;
        
        // 创建全屏点击区域
        this.clickArea = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0);
        this.clickArea.setInteractive();
        this.clickArea.setDepth(10);
        
        // 添加点击事件
        this.clickArea.on('pointerdown', this.handleClick, this);
        
        // 添加悬停效果（仅在桌面端）
        if (!this.sys.game.device.input.touch) {
            this.clickArea.on('pointerover', () => {
                this.input.setDefaultCursor('pointer');
            });
            
            this.clickArea.on('pointerout', () => {
                this.input.setDefaultCursor('default');
            });
        }
    }

    /**
     * 设置音频
     */
    private setupAudio(): void {
        // 创建背景音乐
        this.bgmSound = this.sound.add(AssetKeys.SOUND_BGM, {
            loop: true,
            volume: 0.3
        });
        
        // 创建点击音效
        this.clickSound = this.sound.add(AssetKeys.SOUND_GLASS, {
            volume: 0.5
        });
        
        // 播放背景音乐
        this.bgmSound.play();
    }

    /**
     * 启动入场动画
     */
    private startEntranceAnimation(): void {
        // 标题淡入动画
        this.tweens.add({
            targets: this.titleText,
            alpha: 1,
            y: this.titleText.y - ResponsiveHelper.scaleValue(20, this.sizeManager.gameSize),
            duration: LayoutConfig.ANIMATION.DURATION_LONG,
            ease: 'Power2.easeOut',
            delay: LayoutConfig.ANIMATION.DURATION_MEDIUM
        });
        
        // 提示文字淡入动画
        this.tweens.add({
            targets: this.instructionText,
            alpha: 1,
            duration: LayoutConfig.ANIMATION.DURATION_MEDIUM + 300,
            ease: 'Power2.easeOut',
            delay: LayoutConfig.ANIMATION.DURATION_LONG + 200
        });
        
        // 液体流动组件淡入
        this.tweens.add({
            targets: this.liquidFlow,
            alpha: 1,
            duration: LayoutConfig.ANIMATION.DURATION_LONG + 500,
            ease: 'Power2.easeOut',
            delay: 300
        });
    }

    /**
     * 添加提示文字闪烁效果
     */
    private addInstructionBlinkEffect(): void {
        this.time.delayedCall(2000, () => {
            this.tweens.add({
                targets: this.instructionText,
                alpha: { from: 1, to: 0.5 },
                duration: LayoutConfig.ANIMATION.DURATION_MEDIUM + 300,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });
        });
    }

    /**
     * 处理点击事件
     */
    private handleClick(): void {
        // 播放点击音效
        this.clickSound.play();
        
        // 禁用进一步的点击
        this.clickArea.disableInteractive();
        
        // 启动退场动画并切换到游戏场景
        this.startExitAnimation();
    }

    /**
     * 启动退场动画
     */
    private startExitAnimation(): void {
        // 停止背景音乐
        this.bgmSound.stop();
        
        // 停止液体动画
        this.liquidFlow.stopFlowAnimation();
        
        // 创建淡出效果
        const fadeOverlay = this.add.rectangle(
            this.cameras.main.centerX,
            this.cameras.main.centerY,
            this.cameras.main.width,
            this.cameras.main.height,
            0x000000,
            0
        );
        fadeOverlay.setDepth(100);
        
        // 淡出动画
        this.tweens.add({
            targets: fadeOverlay,
            alpha: 1,
            duration: LayoutConfig.ANIMATION.DURATION_MEDIUM,
            ease: 'Power2.easeInOut',
            onComplete: () => {
                this.switchToGameScene();
            }
        });
        
        // 同时让所有元素缩小淡出
        this.tweens.add({
            targets: [this.titleText, this.instructionText, this.liquidFlow],
            alpha: 0,
            scale: 0.8,
            duration: LayoutConfig.ANIMATION.DURATION_SHORT + 200,
            ease: 'Power2.easeIn'
        });
    }

    /**
     * 切换到游戏场景
     */
    private switchToGameScene(): void {
        // 根据屏幕方向决定启动哪个游戏场景
        const gameSceneName = this.isLandscape ? 'Game' : 'Game';
        this.scene.start(gameSceneName);
    }

    /**
     * 更新布局
     */
    private updateLayout(): void {
        const layout = this.sizeManager.getSplashLayout();
        
        // 更新背景
        const assetKey = this.isLandscape
            ? AssetKeys.SPLASH_LANDSCAPE
            : AssetKeys.SPLASH_PORTRAIT;
        this.background.setTexture(assetKey);
        this.background.setPosition(layout.background.x, layout.background.y);
        this.scaleToFitScreen(this.background);
        
        // 更新液体流动动画
        this.liquidFlow.setPosition(layout.liquidFlow.x, layout.liquidFlow.y);
        this.liquidFlow.switchOrientation(this.isLandscape);
        
        // 更新文字位置
        this.titleText.setPosition(layout.title.x, layout.title.y);
        this.instructionText.setPosition(layout.instruction.x, layout.instruction.y);
        
        // 更新点击区域
        const { width, height } = this.cameras.main;
        this.clickArea.setSize(width, height);
        this.clickArea.setPosition(width / 2, height / 2);
    }

    /**
     * 缩放图片以适应屏幕
     */
    private scaleToFitScreen(image: Phaser.GameObjects.Image): void {
        const { width, height } = this.cameras.main;
        const scaleX = width / image.width;
        const scaleY = height / image.height;
        const scale = Math.max(scaleX, scaleY);
        image.setScale(scale);
    }

}