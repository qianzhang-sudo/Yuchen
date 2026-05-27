import { AssetKeys } from '@/constants/assets';
import { ResponsiveHelper, LayoutConfig } from '@/constants/layout';

// 弹框配置接口
interface PopupConfig {
  backgroundTexture: string;
  productInfoTexture: string;
  animationDuration: number;
  productInfoY: number;
}

export class PopupSystem {
  private scene: Phaser.Scene;
  private config: PopupConfig;
  private container: Phaser.GameObjects.Container | null = null;
  private background: Phaser.GameObjects.Image | null = null;
  private productInfo: Phaser.GameObjects.Image | null = null;
  private overlay: Phaser.GameObjects.Rectangle | null = null;
  private isVisible: boolean = false;
  private onCloseCallback: (() => void) | null = null;

  constructor(scene: Phaser.Scene, config?: Partial<PopupConfig>) {
    this.scene = scene;
    // 使用动态配置
    const gameSize = scene.scale.gameSize;
    const isLandscape = gameSize.width > gameSize.height;
    const popupConfig = ResponsiveHelper.getPopupConfig(gameSize);
    
    const defaultConfig: PopupConfig = {
      backgroundTexture: isLandscape ? AssetKeys.UI_MODAL_LANDSCAPE : AssetKeys.UI_MODAL_PORTRAIT,
      productInfoTexture: AssetKeys.UI_PRODUCT_INFO,
      animationDuration: popupConfig.animationDuration,
      productInfoY: popupConfig.productInfoY
    };
    
    this.config = { ...defaultConfig, ...config };
  }

  /**
   * 显示弹框
   */
  show(onClose?: () => void): void {
    if (this.isVisible) return;

    this.onCloseCallback = onClose || null;
    this.isVisible = true;

    this.createPopup();
    this.playShowAnimation();
    this.playShowSound();
  }

  /**
   * 隐藏弹框
   */
  hide(): void {
    if (!this.isVisible) return;

    this.isVisible = false;
    this.playHideAnimation();
  }

  /**
   * 更新布局（响应式支持）
   */
  updateLayout(isLandscape: boolean): void {
    // 更新动态配置
    const gameSize = this.scene.scale.gameSize;
    const popupConfig = ResponsiveHelper.getPopupConfig(gameSize);
    
    // 根据屏幕方向选择合适的背景
    const backgroundTexture = isLandscape
      ? AssetKeys.UI_MODAL_LANDSCAPE
      : AssetKeys.UI_MODAL_PORTRAIT;

    this.config.backgroundTexture = backgroundTexture;
    this.config.productInfoY = popupConfig.productInfoY;

    // 如果弹框正在显示，更新布局
    if (this.isVisible && this.background) {
      this.background.setTexture(backgroundTexture);
      this.repositionElements(isLandscape);
    }
  }

  /**
   * 创建弹框元素
   */
  private createPopup(): void {
    const { width, height } = this.scene.scale.gameSize;
    const isLandscape = width > height;

    // 创建半透明遮罩（可点击关闭）
    this.overlay = this.scene.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.5)
      .setDepth(2000)
      .setInteractive()
      .on('pointerup', () => this.handleClose());

    // 创建容器
    this.container = this.scene.add.container(width / 2, height / 2)
      .setDepth(2001);

    // 创建背景
    const backgroundTexture = isLandscape
      ? AssetKeys.UI_MODAL_LANDSCAPE
      : AssetKeys.UI_MODAL_PORTRAIT;

    this.background = this.scene.add.image(0, 0, backgroundTexture)
      .setOrigin(0.5, 0.5)
      .setInteractive()
      .on('pointerup', () => this.handleClose());

    // 创建产品信息
    this.productInfo = this.scene.add.image(0, this.config.productInfoY, this.config.productInfoTexture)
      .setOrigin(0.5, 0.5)
      .setInteractive()
      .on('pointerup', () => this.handleClose());

    // 添加到容器
    this.container.add([this.background, this.productInfo]);

    // 设置初始状态（用于动画）
    this.container.setScale(0.1);
    this.container.setAlpha(0);
    this.overlay.setAlpha(0);
  }

  /**
   * 处理关闭弹窗
   */
  private handleClose(): void {
    // 播放点击音效
    this.playButtonSound();

    // 调用回调函数
    if (this.onCloseCallback) {
      this.onCloseCallback();
    }

    // 隐藏弹框
    this.hide();
  }

  /**
   * 重新定位元素
   */
  private repositionElements(isLandscape: boolean): void {
    if (!this.container || !this.productInfo) return;

    // 调整产品信息位置
    this.productInfo.setY(this.config.productInfoY);
  }

  /**
   * 播放显示动画
   */
  private playShowAnimation(): void {
    if (!this.container || !this.overlay) return;

    // 遮罩淡入
    this.scene.tweens.add({
      targets: this.overlay,
      alpha: 1,
      duration: this.config.animationDuration * 0.6,
      ease: 'Power2.easeOut'
    });

    // 弹框弹性出现
    this.scene.tweens.add({
      targets: this.container,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: this.config.animationDuration,
      ease: 'Back.easeOut',
      delay: this.config.animationDuration * 0.2
    });
  }

  /**
   * 播放隐藏动画
   */
  private playHideAnimation(): void {
    if (!this.container || !this.overlay) return;

    // 弹框缩小消失
    this.scene.tweens.add({
      targets: this.container,
      scaleX: 0.1,
      scaleY: 0.1,
      alpha: 0,
      duration: this.config.animationDuration * 0.8,
      ease: 'Back.easeIn'
    });

    // 遮罩淡出
    this.scene.tweens.add({
      targets: this.overlay,
      alpha: 0,
      duration: this.config.animationDuration * 0.6,
      delay: this.config.animationDuration * 0.2,
      ease: 'Power2.easeOut',
      onComplete: () => {
        this.destroyPopup();
      }
    });
  }

  /**
   * 播放显示音效
   */
  private playShowSound(): void {
    try {
      this.scene.sound.play(AssetKeys.SOUND_COMPLETE_A, { volume: 0.7 });
    } catch (error) {
      console.warn('Failed to play popup show sound:', error);
    }
  }

  /**
   * 播放按钮点击音效
   */
  private playButtonSound(): void {
    try {
      this.scene.sound.play(AssetKeys.SOUND_GLASS, { volume: 0.6 });
    } catch (error) {
      console.warn('Failed to play button sound:', error);
    }
  }

  /**
   * 销毁弹框元素
   */
  private destroyPopup(): void {
    if (this.container) {
      this.container.destroy();
      this.container = null;
    }
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }

    this.background = null;
    this.productInfo = null;
  }

  /**
   * 完全销毁弹框系统
   */
  destroy(): void {
    this.hide();
    this.onCloseCallback = null;
  }

  /**
   * 获取当前是否显示弹框
   */
  get visible(): boolean {
    return this.isVisible;
  }

  /**
   * 设置关闭回调
   */
  setCloseCallback(callback: () => void): void {
    this.onCloseCallback = callback;
  }
}

export default PopupSystem;