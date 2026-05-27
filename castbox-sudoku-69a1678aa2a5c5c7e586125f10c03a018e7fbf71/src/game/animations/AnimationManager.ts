import { Scene } from 'phaser';

/**
 * 动画管理器
 * 
 * 提供统一的动画管理接口：
 * - 入场动画
 * - 计分动画
 * - 关卡切换动画
 * - 错误反馈动画
 */
export class AnimationManager {
  private scene: Scene;
  private activeAnimations: Map<string, Phaser.Tweens.Tween[]> = new Map();

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /**
   * 创建入场动画
   */
  public createEntranceAnimation(
    target: Phaser.GameObjects.GameObject,
    delay: number = 0,
    duration: number = 500
  ): Promise<void> {
    return new Promise((resolve) => {
      const targetObj = target as any;
      
      // 设置初始状态
      targetObj.setAlpha(0);
      targetObj.setScale(0.8);
      
      const animId = this.generateAnimId();
      const animations: Phaser.Tweens.Tween[] = [];
      
      // 透明度动画
      const alphaAnim = this.scene.tweens.add({
        targets: target,
        alpha: 1,
        duration: duration,
        delay: delay,
        ease: 'Back.easeOut'
      });
      
      // 缩放动画
      const scaleAnim = this.scene.tweens.add({
        targets: target,
        scaleX: 1,
        scaleY: 1,
        duration: duration,
        delay: delay,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.cleanupAnimation(animId);
          resolve();
        }
      });
      
      animations.push(alphaAnim, scaleAnim);
      this.activeAnimations.set(animId, animations);
    });
  }

  /**
   * 创建计分动画
   */
  public createScoreAnimation(target: Phaser.GameObjects.GameObject): Promise<void> {
    return new Promise((resolve) => {
      const animId = this.generateAnimId();
      
      const anim = this.scene.tweens.add({
        targets: target,
        scaleX: 1.2,
        scaleY: 1.2,
        duration: 300,
        ease: 'Back.easeOut',
        yoyo: true,
        onComplete: () => {
          this.cleanupAnimation(animId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animId, [anim]);
    });
  }

  /**
   * 创建关卡切换动画
   */
  public createLevelTransition(
    targets: Phaser.GameObjects.GameObject[],
    direction: 'out' | 'in' = 'out'
  ): Promise<void> {
    return new Promise((resolve) => {
      const animId = this.generateAnimId();
      const animations: Phaser.Tweens.Tween[] = [];
      const targetAlpha = direction === 'out' ? 0 : 1;
      
      let completedCount = 0;
      
      targets.forEach((target, index) => {
        const anim = this.scene.tweens.add({
          targets: target,
          alpha: targetAlpha,
          duration: 500,
          delay: index * 100,
          ease: 'Quad.easeInOut',
          onComplete: () => {
            completedCount++;
            if (completedCount === targets.length) {
              this.cleanupAnimation(animId);
              resolve();
            }
          }
        });
        animations.push(anim);
      });
      
      this.activeAnimations.set(animId, animations);
    });
  }

  /**
   * 创建错误震动动画
   */
  public createErrorShake(target: Phaser.GameObjects.GameObject): Promise<void> {
    return new Promise((resolve) => {
      const animId = this.generateAnimId();
      const originalX = (target as any).x;
      
      const anim = this.scene.tweens.add({
        targets: target,
        x: originalX + 10,
        duration: 50,
        ease: 'Power2',
        yoyo: true,
        repeat: 5,
        onComplete: () => {
          (target as any).x = originalX;
          this.cleanupAnimation(animId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animId, [anim]);
    });
  }

  /**
   * 对游戏元素执行淡出动画（只影响棋盘和游戏UI，不影响背景）
   * @param elements 需要淡出的游戏对象数组
   * @param duration 动画持续时间（毫秒）
   * @returns Promise，在动画完成时resolve
   */
  public fadeOutGameElements(elements: Phaser.GameObjects.GameObject[], duration: number = 400): Promise<void> {
    return new Promise((resolve) => {
      const animId = this.generateAnimId();
      const validElements = elements.filter(el => el && el.active);
      
      if (validElements.length === 0) {
        
        resolve();
        return;
      }
      
      
      
      // 对所有元素执行淡出动画
      const anim = this.scene.tweens.add({
        targets: validElements,
        alpha: 0,
        duration: duration,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          
          this.cleanupAnimation(animId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animId, [anim]);
    });
  }

  /**
   * 对游戏元素执行淡入动画（只影响棋盘和游戏UI，不影响背景）
   * @param elements 需要淡入的游戏对象数组
   * @param duration 动画持续时间（毫秒）
   * @returns Promise，在动画完成时resolve
   */
  public fadeInGameElements(elements: Phaser.GameObjects.GameObject[], duration: number = 400): Promise<void> {
    return new Promise((resolve) => {
      const animId = this.generateAnimId();
      const validElements = elements.filter(el => el && el.active);
      
      if (validElements.length === 0) {
        
        resolve();
        return;
      }
      
      
      
      // 先将所有元素设为完全透明（如果它们还不是透明的话）
      // 注意：如果元素已经是透明的（比如新创建的棋盘），就不需要再次设置
      validElements.forEach(el => {
        if ('setAlpha' in el) {
          const currentAlpha = (el as any).alpha ?? 1;
          // 只有当元素不是完全透明时才设置为0，避免重复设置导致闪烁
          if (currentAlpha > 0.01) {
            (el as any).setAlpha(0);
          }
        }
      });
      
      // 对所有元素执行淡入动画
      const anim = this.scene.tweens.add({
        targets: validElements,
        alpha: 1,
        duration: duration,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          
          this.cleanupAnimation(animId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animId, [anim]);
    });
  }

  /**
   * 停止所有动画
   */
  public stopAllAnimations(): void {
    this.activeAnimations.forEach((animations) => {
      animations.forEach(anim => {
        if (anim && anim.destroy) {
          anim.destroy();
        }
      });
    });
    this.activeAnimations.clear();
  }

  /**
   * 生成动画ID
   */
  private generateAnimId(): string {
    return `anim_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清理动画
   */
  private cleanupAnimation(animId: string): void {
    this.activeAnimations.delete(animId);
  }

  /**
   * 销毁动画管理器
   */
  public destroy(): void {
    this.stopAllAnimations();
  }
}