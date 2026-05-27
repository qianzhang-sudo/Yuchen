import { Scene, GameObjects } from 'phaser';
import download from '../scenes/constants/download';
import { AssetKeys } from '@/constants/assets';
import { LayoutConfig } from '@/constants/layout';

export default class StepLimitPopup {
    private scene: Scene;
    private container: GameObjects.Container;
    private background: GameObjects.Rectangle;
    private popup: GameObjects.Image;
    private isVisible: boolean = false;

    constructor(scene: Scene) {
        this.scene = scene;
        this.createPopup();
    }

    private createPopup() {
        // 创建容器
        this.container = this.scene.add.container(0, 0);
        this.container.setDepth(999); // 确保在最上层
        this.container.setVisible(false);

        // 创建半透明背景
        const gameSize = this.scene.scale.gameSize;
        this.background = this.scene.add.rectangle(
            gameSize.width / 2,
            gameSize.height / 2,
            gameSize.width,
            gameSize.height,
            0x000000,
            0.7
        );
        this.background.setInteractive();
        this.container.add(this.background);

        // 根据横竖屏选择不同的弹窗图片
        const isLandscape = window.innerWidth > window.innerHeight;
        const popupKey = isLandscape
            ? AssetKeys.UI_STEP_POPUP_LANDSCAPE
            : AssetKeys.UI_STEP_POPUP_PORTRAIT;

        // 创建弹窗图片
        this.popup = this.scene.add.image(
            gameSize.width / 2,
            gameSize.height / 2,
            popupKey
        );

        // 设置适当的缩放
        const scale = isLandscape ? 0.5 : 0.8;
        this.popup.setScale(scale);

        // 设置为可交互，点击时调用下载
        this.popup.setInteractive();
        this.popup.on('pointerup', () => {
            this.hide();
            // 通知游戏场景弹窗已关闭，恢复引导系统状态
            this.scene.events.emit('step-popup-closed');
            download();
        });

        this.container.add(this.popup);

        // 背景点击也触发下载
        this.background.on('pointerup', () => {
            this.hide();
            // 通知游戏场景弹窗已关闭，恢复引导系统状态
            this.scene.events.emit('step-popup-closed');
            download();
        });
    }

    public show() {
        if (this.isVisible) return;

        this.isVisible = true;
        this.container.setVisible(true);

        // 添加淡入动画
        this.container.setAlpha(0);
        this.scene.tweens.add({
            targets: this.container,
            alpha: 1,
            duration: 300,
            ease: 'Power2'
        });

        // 弹窗缩放动画
        this.popup.setScale(0);
        const isLandscape = window.innerWidth > window.innerHeight;
        const targetScale = isLandscape ? 0.5 : 0.8;

        this.scene.tweens.add({
            targets: this.popup,
            scaleX: targetScale,
            scaleY: targetScale,
            duration: 400,
            ease: 'Back.easeOut'
        });
    }

    public hide() {
        if (!this.isVisible) return;

        this.isVisible = false;

        // 淡出动画
        this.scene.tweens.add({
            targets: this.container,
            alpha: 0,
            duration: 200,
            ease: 'Power2',
            onComplete: () => {
                this.container.setVisible(false);
            }
        });
    }

    public updateLayout(isLandscape: boolean) {
        const gameSize = this.scene.scale.gameSize;

        // 更新背景尺寸
        this.background.setSize(gameSize.width, gameSize.height);
        this.background.setPosition(gameSize.width / 2, gameSize.height / 2);

        // 更新弹窗图片
        const popupKey = isLandscape
            ? AssetKeys.UI_STEP_POPUP_LANDSCAPE
            : AssetKeys.UI_STEP_POPUP_PORTRAIT;

        this.popup.setTexture(popupKey);
        this.popup.setPosition(gameSize.width / 2, gameSize.height / 2);

        // 更新缩放
        const scale = isLandscape ? 0.5 : 0.8;
        this.popup.setScale(scale);
    }

    public destroy() {
        if (this.container) {
            this.container.destroy();
        }
    }
}