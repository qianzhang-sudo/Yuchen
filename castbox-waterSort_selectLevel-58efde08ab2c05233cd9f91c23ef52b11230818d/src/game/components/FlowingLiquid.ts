import { AssetKeys } from '@/constants/assets';

/**
 * 流动液体动画组件
 * 实现循环流动效果，支持横竖屏不同的动画参数
 */
export class FlowingLiquid extends Phaser.GameObjects.Container {
    private liquidSprite: Phaser.GameObjects.Image;
    private flowTween: Phaser.Tweens.Tween | null = null;
    private isLandscape: boolean;
    private animationConfig: {
        duration: number;
        yoyo: boolean;
        repeat: number;
        ease: string;
    };

    constructor(scene: Phaser.Scene, x: number, y: number, isLandscape: boolean = false) {
        super(scene, x, y);
        
        this.isLandscape = isLandscape;
        this.animationConfig = {
            duration: 2000, // 2秒一个循环
            yoyo: true,     // 往返动画
            repeat: -1,     // 无限循环
            ease: 'Sine.easeInOut' // 平滑缓动
        };

        this.init();
        scene.add.existing(this);
    }

    /**
     * 初始化液体精灵
     */
    private init(): void {
        // 根据屏幕方向选择对应的液体流动图片
        const assetKey = this.isLandscape 
            ? AssetKeys.LIQUID_FLOW_LANDSCAPE 
            : AssetKeys.LIQUID_FLOW_PORTRAIT;

        this.liquidSprite = this.scene.add.image(0, 0, assetKey);
        this.liquidSprite.setOrigin(0.5, 0.5);
        
        // 设置初始透明度
        this.liquidSprite.setAlpha(0.8);
        
        this.add(this.liquidSprite);
    }

    /**
     * 开始流动动画
     */
    public startFlowAnimation(): void {
        if (this.flowTween) {
            this.flowTween.destroy();
        }

        // 根据屏幕方向设置不同的动画效果
        if (this.isLandscape) {
            this.startLandscapeAnimation();
        } else {
            this.startPortraitAnimation();
        }
    }

    /**
     * 横屏流动动画
     */
    private startLandscapeAnimation(): void {
        // 横屏时液体左右流动
        this.flowTween = this.scene.tweens.add({
            targets: this.liquidSprite,
            x: { from: -20, to: 20 },
            scaleX: { from: 0.95, to: 1.05 },
            alpha: { from: 0.7, to: 0.9 },
            duration: this.animationConfig.duration,
            yoyo: this.animationConfig.yoyo,
            repeat: this.animationConfig.repeat,
            ease: this.animationConfig.ease
        });
    }

    /**
     * 竖屏流动动画
     */
    private startPortraitAnimation(): void {
        // 竖屏时液体上下流动
        this.flowTween = this.scene.tweens.add({
            targets: this.liquidSprite,
            y: { from: -15, to: 15 },
            scaleY: { from: 0.95, to: 1.05 },
            alpha: { from: 0.7, to: 0.9 },
            duration: this.animationConfig.duration,
            yoyo: this.animationConfig.yoyo,
            repeat: this.animationConfig.repeat,
            ease: this.animationConfig.ease
        });
    }

    /**
     * 停止流动动画
     */
    public stopFlowAnimation(): void {
        if (this.flowTween) {
            this.flowTween.destroy();
            this.flowTween = null;
        }

        // 重置液体精灵状态
        this.liquidSprite.setPosition(0, 0);
        this.liquidSprite.setScale(1, 1);
        this.liquidSprite.setAlpha(0.8);
    }

    /**
     * 暂停动画
     */
    public pauseAnimation(): void {
        if (this.flowTween && this.flowTween.isPlaying()) {
            this.flowTween.pause();
        }
    }

    /**
     * 恢复动画
     */
    public resumeAnimation(): void {
        if (this.flowTween && this.flowTween.isPaused()) {
            this.flowTween.resume();
        }
    }

    /**
     * 切换屏幕方向
     */
    public switchOrientation(isLandscape: boolean): void {
        if (this.isLandscape !== isLandscape) {
            this.isLandscape = isLandscape;
            
            // 停止当前动画
            this.stopFlowAnimation();
            
            // 更新液体图片
            const assetKey = this.isLandscape 
                ? AssetKeys.LIQUID_FLOW_LANDSCAPE 
                : AssetKeys.LIQUID_FLOW_PORTRAIT;
            
            this.liquidSprite.setTexture(assetKey);
            
            // 重新开始动画
            this.startFlowAnimation();
        }
    }

    /**
     * 设置动画速度
     */
    public setAnimationSpeed(speedMultiplier: number): void {
        this.animationConfig.duration = 2000 / speedMultiplier;
        
        // 如果动画正在播放，重新启动以应用新速度
        if (this.flowTween && this.flowTween.isPlaying()) {
            this.stopFlowAnimation();
            this.startFlowAnimation();
        }
    }

    /**
     * 设置透明度
     */
    public setLiquidAlpha(alpha: number): void {
        this.liquidSprite.setAlpha(alpha);
    }

    /**
     * 获取液体精灵
     */
    public getLiquidSprite(): Phaser.GameObjects.Image {
        return this.liquidSprite;
    }

    /**
     * 销毁组件
     */
    public destroy(fromScene?: boolean): void {
        this.stopFlowAnimation();
        super.destroy(fromScene);
    }
}