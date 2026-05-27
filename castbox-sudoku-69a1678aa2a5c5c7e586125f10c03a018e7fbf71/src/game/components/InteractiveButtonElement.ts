/**
 * 交互按钮组件
 * 从UIComponents.ts拆分出来
 */

import { Scene, GameObjects } from 'phaser';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { ScreenOrientation } from '../types/GameTypes';
import { getElementConfig } from '../config/ui-layout-config';
import { BaseUIElement, UIElementConfig } from './UIBase';
import download from '../scenes/constants/download';

/**
 * 交互按钮组件
 */
export class InteractiveButtonElement extends BaseUIElement {
  private buttonImage: GameObjects.Image;
  private isPressed: boolean = false;
  private breatheTween?: Phaser.Tweens.Tween;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, config);
  }

  protected setupElement(): void {
    this.updatePosition();
    this.createButtonImage();
    
    // 应用完整的配置（包括scale）
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config) {
        // 应用scale属性到Container
        if (config.scale !== undefined) {
          if (typeof config.scale === 'number') {
            this.setScale(config.scale);
          } else {
            this.setScale(config.scale.x, config.scale.y);
          }
        }
        
        // 应用其他配置属性
        if (config.alpha !== undefined) {
          this.setAlpha(config.alpha);
        }
        if (config.rotation !== undefined) {
          this.setRotation(config.rotation);
        }
        if (config.visible !== undefined) {
          this.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          this.setDepth(config.depth);
        }
      }
    }
    
    this.setupInteractions();
    this.startBreatheAnimation();
  }

  protected updatePosition(): void {
    // 使用新配置系统
    const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('interactiveButton', isLandscape);
    
    if (config?.position) {
      this.setPosition(config.position.x, config.position.y);
    } else {
      // 兼容性：使用原有方法
      const position = this.layoutManager.getElementPosition(LayoutElement.JUMP_BUTTON);
      this.setPosition(position.x, position.y);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    return 'interactiveButton';
  }

  private createButtonImage(): void {
    const buttonKey = this.assetManager.getUIKey('button');
    this.buttonImage = this.scene.add.image(0, 0, buttonKey);
    this.buttonImage.setOrigin(0.5, 0.5);
    this.add(this.buttonImage);
  }

  private startBreatheAnimation(): void {
    this.breatheTween = this.scene.tweens.add({
      targets: this.buttonImage,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  private setupInteractions(): void {
    if (!this.config.interactive) return;
    
    const hitAreaScale = 1.1;
    
    this.buttonImage.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(
        this.buttonImage.width * (1 - hitAreaScale) / 2,
        this.buttonImage.height * (1 - hitAreaScale) / 2,
        this.buttonImage.width * hitAreaScale,
        this.buttonImage.height * hitAreaScale
      ),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true
    });
    
    this.buttonImage.on('pointerdown', this.onPointerDown, this);
    this.buttonImage.on('pointerup', this.onPointerUp, this);
    this.buttonImage.on('pointerout', this.onPointerOut, this);
  }

  private onPointerDown(): void {
    this.isPressed = true;
    if (this.breatheTween) {
      this.breatheTween.pause();
    }
    this.buttonImage.setScale(0.95);
    this.buttonImage.setTint(0xdddddd);
  }

  private onPointerUp(): void {
    if (this.isPressed) {
      this.isPressed = false;
      if (this.breatheTween) {
        this.buttonImage.setScale(1);
        this.breatheTween.resume();
      }
      this.buttonImage.clearTint();
      download();
    }
  }

  private onPointerOut(): void {
    this.isPressed = false;
    if (this.breatheTween) {
      this.buttonImage.setScale(1);
      this.breatheTween.resume();
    }
    this.buttonImage.clearTint();
  }

  public destroy(): void {
    if (this.breatheTween) {
      this.breatheTween.stop();
      this.breatheTween = undefined;
    }
    super.destroy();
  }
}
