/**
 * 手指引导组件
 * 从UIComponents.ts拆分出来
 */

import { Scene, GameObjects } from 'phaser';
import { BaseUIElement, UIElementConfig } from './UIBase';

/**
 * 手指引导配置
 */
export interface FingerGuideConfig extends UIElementConfig {
  targetPosition: { x: number; y: number };
  pulseAnimation: boolean;
  autoHide: boolean;
  hideDelay?: number;
}

/**
 * 手指引导组件
 */
export class FingerGuideElement extends BaseUIElement {
  protected fingerGuideConfig: FingerGuideConfig;
  private fingerImage: GameObjects.Image;
  private pulseTween?: Phaser.Tweens.Tween;

  constructor(scene: Scene, config: FingerGuideConfig) {
    super(scene, config);
    this.fingerGuideConfig = config;
  }

  protected setupElement(): void {
    this.createFingerImage();
    this.setPosition(this.fingerGuideConfig.targetPosition.x, this.fingerGuideConfig.targetPosition.y);
    
    if (this.fingerGuideConfig.pulseAnimation) {
      this.startPulseAnimation();
    }
    
    if (this.fingerGuideConfig.autoHide && this.fingerGuideConfig.hideDelay) {
      this.scene.time.delayedCall(this.fingerGuideConfig.hideDelay, () => {
        this.hide(true);
      });
    }
  }

  protected updatePosition(): void {
    // FingerGuide使用配置中的targetPosition，不使用LayoutManager
    this.setPosition(this.fingerGuideConfig.targetPosition.x, this.fingerGuideConfig.targetPosition.y);
  }

  private createFingerImage(): void {
    const fingerKey = this.assetManager.getUIKey('finger');
    this.fingerImage = this.scene.add.image(0, 0, fingerKey);
    this.fingerImage.setOrigin(0, 0);
    this.add(this.fingerImage);
  }

  private startPulseAnimation(): void {
    this.pulseTween = this.scene.tweens.add({
      targets: this.fingerImage,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Power1.easeInOut'
    });
  }

  public moveToPosition(newPosition: { x: number; y: number }, animate: boolean = false): void {
    this.fingerGuideConfig.targetPosition = newPosition;
    
    if (animate) {
      this.scene.tweens.add({
        targets: this,
        x: newPosition.x,
        y: newPosition.y,
        duration: 500,
        ease: 'Power2.easeInOut'
      });
    } else {
      this.setPosition(newPosition.x, newPosition.y);
    }
  }

  public hide(animate: boolean = false): void {
    if (this.pulseTween) {
      this.pulseTween.stop();
      this.pulseTween = undefined;
    }
    
    if (animate) {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 1000,
        ease: 'Power1.easeOut',
        onComplete: () => {
          this.setVisible(false);
        }
      });
    } else {
      this.setVisible(false);
    }
  }

  public show(animate: boolean = false): void {
    if (animate) {
      this.setAlpha(0);
      this.setVisible(true);
      
      this.scene.tweens.add({
        targets: this,
        alpha: 1,
        duration: 300,
        ease: 'Power1.easeIn',
        onComplete: () => {
          if (this.fingerGuideConfig.pulseAnimation) {
            this.startPulseAnimation();
          }
        }
      });
    } else {
      this.setVisible(true);
      this.setAlpha(1);
      
      if (this.fingerGuideConfig.pulseAnimation) {
        this.startPulseAnimation();
      }
    }
  }
}
