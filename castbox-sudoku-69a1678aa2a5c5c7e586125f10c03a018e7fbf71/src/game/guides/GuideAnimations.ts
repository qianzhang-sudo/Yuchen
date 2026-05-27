import { Scene } from 'phaser';
import { CellPosition } from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';

/**
 * 动画类型枚举
 */
export enum AnimationType {
  /** 缩放动画 */
  SCALE = 'scale',
  /** 淡入淡出 */
  FADE = 'fade',
  /** 闪烁动画 */
  BLINK = 'blink',
  /** 弹跳动画 */
  BOUNCE = 'bounce',
  /** 摇摆动画 */
  WOBBLE = 'wobble',
  /** 旋转动画 */
  ROTATE = 'rotate',
  /** 滑动动画 */
  SLIDE = 'slide'
}

/**
 * 缓动类型枚举
 */
export enum EasingType {
  LINEAR = 'Linear',
  QUAD_IN = 'Quad.easeIn',
  QUAD_OUT = 'Quad.easeOut',
  QUAD_IN_OUT = 'Quad.easeInOut',
  CUBIC_IN = 'Cubic.easeIn',
  CUBIC_OUT = 'Cubic.easeOut',
  CUBIC_IN_OUT = 'Cubic.easeInOut',
  QUART_IN = 'Quart.easeIn',
  QUART_OUT = 'Quart.easeOut',
  QUART_IN_OUT = 'Quart.easeInOut',
  SINE_IN = 'Sine.easeIn',
  SINE_OUT = 'Sine.easeOut',
  SINE_IN_OUT = 'Sine.easeInOut',
  BACK_IN = 'Back.easeIn',
  BACK_OUT = 'Back.easeOut',
  BACK_IN_OUT = 'Back.easeInOut',
  BOUNCE_IN = 'Bounce.easeIn',
  BOUNCE_OUT = 'Bounce.easeOut',
  BOUNCE_IN_OUT = 'Bounce.easeInOut',
  ELASTIC_IN = 'Elastic.easeIn',
  ELASTIC_OUT = 'Elastic.easeOut',
  ELASTIC_IN_OUT = 'Elastic.easeInOut'
}

/**
 * 动画配置接口
 */
export interface AnimationConfig {
  /** 动画类型 */
  type: AnimationType;
  /** 持续时间（毫秒） */
  duration: number;
  /** 缓动函数 */
  easing: EasingType;
  /** 是否循环 */
  loop: boolean;
  /** 是否往返 */
  yoyo: boolean;
  /** 延迟时间（毫秒） */
  delay: number;
  /** 重复次数（-1为无限） */
  repeat: number;
  /** 动画参数 */
  params: { [key: string]: any };
}

/**
 * 入场动画配置
 */
export interface EntranceAnimationConfig {
  /** 透明度变化 */
  alpha: { from: number; to: number };
  /** 缩放变化 */
  scale: { from: number; to: number };
  /** 位置偏移 */
  offset: { x: number; y: number };
  /** 动画持续时间 */
  duration: number;
  /** 缓动函数 */
  easing: EasingType;
  /** 延迟时间 */
  delay: number;
}

/**
 * 手指引导动画配置
 */
export interface FingerGuideConfig {
  /** 缩放范围 */
  scaleRange: { min: number; max: number };
  /** 动画持续时间 */
  duration: number;
  /** 缓动函数 */
  easing: EasingType;
  /** 是否循环 */
  loop: boolean;
  /** 点击模拟 */
  clickSimulation: {
    enabled: boolean;
    scaleDown: number;
    duration: number;
  };
}

/**
 * 默认动画配置
 */
const DEFAULT_ANIMATION_CONFIGS = {
  entrance: {
    alpha: { from: 0, to: 1 },
    scale: { from: 0.8, to: 1.0 },
    offset: { x: 0, y: -20 },
    duration: 500,
    easing: EasingType.BACK_OUT,
    delay: 0
  } as EntranceAnimationConfig,
  
  fingerGuide: {
    scaleRange: { min: 1.0, max: 1.2 },
    duration: 1000,
    easing: EasingType.SINE_IN_OUT,
    loop: true,
    clickSimulation: {
      enabled: true,
      scaleDown: 0.9,
      duration: 150
    }
  } as FingerGuideConfig,
  
  scoreBonus: {
    type: AnimationType.SCALE,
    duration: 300,
    easing: EasingType.BACK_OUT,
    loop: false,
    yoyo: true,
    delay: 0,
    repeat: 0,
    params: { scale: 1.2 }
  } as AnimationConfig,
  
  levelTransition: {
    type: AnimationType.FADE,
    duration: 500,
    easing: EasingType.QUAD_IN_OUT,
    loop: false,
    yoyo: false,
    delay: 0,
    repeat: 0,
    params: { alpha: 0 }
  } as AnimationConfig
};

/**
 * 引导动画效果系统
 * 
 * 负责管理所有引导相关的动画效果：
 * - 手指引导动画
 * - 入场动画效果
 * - 计分动画效果
 * - 关卡切换动画
 */
export class GuideAnimations {
  private scene: Scene;
  private layoutManager: LayoutManager;
  
  // 动画实例存储
  private activeAnimations: Map<string, Phaser.Tweens.Tween[]> = new Map();
  private animationGroups: Map<string, Phaser.Tweens.TweenManager> = new Map();
  
  // 配置
  private configs: typeof DEFAULT_ANIMATION_CONFIGS;
  
  constructor(scene: Scene, customConfigs?: Partial<typeof DEFAULT_ANIMATION_CONFIGS>) {
    this.scene = scene;
    this.layoutManager = LayoutManager.getInstance();
    this.configs = { ...DEFAULT_ANIMATION_CONFIGS, ...customConfigs };
  }

  /**
   * 创建入场动画
   */
  public createEntranceAnimation(
    target: Phaser.GameObjects.GameObject, 
    config?: Partial<EntranceAnimationConfig>
  ): Promise<void> {
    return new Promise((resolve) => {
      const animConfig = { ...this.configs.entrance, ...config };
      const animationId = this.generateAnimationId('entrance');
      
      // 设置初始状态
      if (target instanceof Phaser.GameObjects.Image || target instanceof Phaser.GameObjects.Sprite) {
        target.setAlpha(animConfig.alpha.from);
        target.setScale(animConfig.scale.from);
        target.setPosition(
          target.x + animConfig.offset.x,
          target.y + animConfig.offset.y
        );
      }
      
      // 创建动画序列
      const animations: Phaser.Tweens.Tween[] = [];
      
      // 透明度动画
      const alphaAnim = this.scene.tweens.add({
        targets: target,
        alpha: animConfig.alpha.to,
        duration: animConfig.duration,
        ease: animConfig.easing,
        delay: animConfig.delay,
        onComplete: () => {
          this.cleanupAnimation(animationId);
          resolve();
        }
      });
      
      // 缩放动画
      const scaleAnim = this.scene.tweens.add({
        targets: target,
        scaleX: animConfig.scale.to,
        scaleY: animConfig.scale.to,
        duration: animConfig.duration,
        ease: animConfig.easing,
        delay: animConfig.delay
      });
      
      // 位置动画
      if (animConfig.offset.x !== 0 || animConfig.offset.y !== 0) {
        const targetWithPosition = target as any;
        const positionAnim = this.scene.tweens.add({
          targets: target,
          x: targetWithPosition.x - animConfig.offset.x,
          y: targetWithPosition.y - animConfig.offset.y,
          duration: animConfig.duration,
          ease: animConfig.easing,
          delay: animConfig.delay
        });
        animations.push(positionAnim);
      }
      
      animations.push(alphaAnim, scaleAnim);
      this.activeAnimations.set(animationId, animations);
    });
  }

  /**
   * 创建手指引导动画
   */
  public createFingerGuideAnimation(
    fingerSprite: Phaser.GameObjects.Image,
    config?: Partial<FingerGuideConfig>
  ): string {
    const animConfig = { ...this.configs.fingerGuide, ...config };
    const animationId = this.generateAnimationId('finger');
    
    // 主缩放动画
    const scaleAnim = this.scene.tweens.add({
      targets: fingerSprite,
      scaleX: animConfig.scaleRange.max,
      scaleY: animConfig.scaleRange.max,
      duration: animConfig.duration,
      ease: animConfig.easing,
      yoyo: true,
      repeat: animConfig.loop ? -1 : 0
    });
    
    const animations = [scaleAnim];
    
    // 点击模拟动画
    if (animConfig.clickSimulation.enabled) {
      const clickAnim = this.scene.time.addEvent({
        delay: animConfig.duration * 2, // 等待一个完整的缩放周期
        callback: () => {
          this.simulateClick(fingerSprite, animConfig.clickSimulation);
        },
        loop: animConfig.loop
      });
      
      // 将定时器也存储到动画数组中
      animations.push(clickAnim as any);
    }
    
    this.activeAnimations.set(animationId, animations);
    return animationId;
  }

  /**
   * 模拟点击动画
   */
  private simulateClick(
    target: Phaser.GameObjects.Image, 
    clickConfig: FingerGuideConfig['clickSimulation']
  ): void {
    const originalScale = target.scaleX;
    
    // 快速缩小
    this.scene.tweens.add({
      targets: target,
      scaleX: originalScale * clickConfig.scaleDown,
      scaleY: originalScale * clickConfig.scaleDown,
      duration: clickConfig.duration,
      ease: EasingType.QUAD_OUT,
      yoyo: true,
      repeat: 0
    });
  }

  /**
   * 创建计分动画
   */
  public createScoreBonusAnimation(
    target: Phaser.GameObjects.GameObject,
    config?: Partial<AnimationConfig>
  ): Promise<void> {
    return new Promise((resolve) => {
      const animConfig = { ...this.configs.scoreBonus, ...config };
      const animationId = this.generateAnimationId('score');
      
      const anim = this.scene.tweens.add({
        targets: target,
        scaleX: animConfig.params.scale,
        scaleY: animConfig.params.scale,
        duration: animConfig.duration,
        ease: animConfig.easing,
        yoyo: animConfig.yoyo,
        repeat: animConfig.repeat,
        delay: animConfig.delay,
        onComplete: () => {
          this.cleanupAnimation(animationId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animationId, [anim]);
    });
  }

  /**
   * 创建关卡切换动画
   */
  public createLevelTransitionAnimation(
    targets: Phaser.GameObjects.GameObject[],
    direction: 'out' | 'in' = 'out',
    config?: Partial<AnimationConfig>
  ): Promise<void> {
    return new Promise((resolve) => {
      const animConfig = { ...this.configs.levelTransition, ...config };
      const animationId = this.generateAnimationId('transition');
      
      const targetAlpha = direction === 'out' ? 0 : 1;
      const animations: Phaser.Tweens.Tween[] = [];
      
      let completedCount = 0;
      const totalTargets = targets.length;
      
      targets.forEach((target, index) => {
        const anim = this.scene.tweens.add({
          targets: target,
          alpha: targetAlpha,
          duration: animConfig.duration,
          ease: animConfig.easing,
          delay: animConfig.delay + (index * 100), // 错开动画
          onComplete: () => {
            completedCount++;
            if (completedCount === totalTargets) {
              this.cleanupAnimation(animationId);
              resolve();
            }
          }
        });
        animations.push(anim);
      });
      
      this.activeAnimations.set(animationId, animations);
    });
  }

  /**
   * 创建错误震动动画
   */
  public createErrorShakeAnimation(
    target: Phaser.GameObjects.GameObject,
    intensity: number = 5,
    duration: number = 300
  ): Promise<void> {
    return new Promise((resolve) => {
      const animationId = this.generateAnimationId('shake');
      const originalX = (target as any).x;
      
      const anim = this.scene.tweens.add({
        targets: target,
        x: originalX + intensity,
        duration: duration / 6,
        ease: EasingType.SINE_IN_OUT,
        yoyo: true,
        repeat: 5,
        onComplete: () => {
          (target as any).x = originalX; // 确保回到原位
          this.cleanupAnimation(animationId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animationId, [anim]);
    });
  }

  /**
   * 创建成功高亮动画
   */
  public createSuccessHighlightAnimation(
    target: Phaser.GameObjects.GameObject,
    highlightColor: number = 0x00ff00,
    duration: number = 500
  ): Promise<void> {
    return new Promise((resolve) => {
      const animationId = this.generateAnimationId('highlight');
      
      // 创建高亮层
      const highlight = this.scene.add.rectangle(
        (target as any).x,
        (target as any).y,
        (target as any).width || 64,
        (target as any).height || 64,
        highlightColor,
        0.3
      );
      highlight.setDepth((target as any).depth + 1);
      
      // 高亮动画
      const anim = this.scene.tweens.add({
        targets: highlight,
        alpha: 0,
        scaleX: 1.2,
        scaleY: 1.2,
        duration: duration,
        ease: EasingType.QUAD_OUT,
        onComplete: () => {
          highlight.destroy();
          this.cleanupAnimation(animationId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animationId, [anim]);
    });
  }

  /**
   * 创建轨迹动画
   */
  public createTrailAnimation(
    startPos: { x: number; y: number },
    endPos: { x: number; y: number },
    trailTexture: string = 'finger',
    duration: number = 1000
  ): Promise<void> {
    return new Promise((resolve) => {
      const animationId = this.generateAnimationId('trail');
      
      // 创建轨迹精灵
      const trail = this.scene.add.image(startPos.x, startPos.y, trailTexture);
      trail.setAlpha(0.7);
      trail.setDepth(1000);
      
      // 轨迹移动动画
      const moveAnim = this.scene.tweens.add({
        targets: trail,
        x: endPos.x,
        y: endPos.y,
        duration: duration,
        ease: EasingType.QUAD_IN_OUT
      });
      
      // 淡出动画
      const fadeAnim = this.scene.tweens.add({
        targets: trail,
        alpha: 0,
        duration: duration * 0.3,
        delay: duration * 0.7,
        ease: EasingType.QUAD_IN,
        onComplete: () => {
          trail.destroy();
          this.cleanupAnimation(animationId);
          resolve();
        }
      });
      
      this.activeAnimations.set(animationId, [moveAnim, fadeAnim]);
    });
  }

  /**
   * 停止指定动画
   */
  public stopAnimation(animationId: string): void {
    const animations = this.activeAnimations.get(animationId);
    if (animations) {
      animations.forEach(anim => {
        if (anim && typeof anim.destroy === 'function') {
          anim.destroy();
        }
      });
      this.activeAnimations.delete(animationId);
    }
  }

  /**
   * 停止所有动画
   */
  public stopAllAnimations(): void {
    this.activeAnimations.forEach((animations, animationId) => {
      this.stopAnimation(animationId);
    });
    this.activeAnimations.clear();
  }

  /**
   * 暂停所有动画
   */
  public pauseAllAnimations(): void {
    this.activeAnimations.forEach(animations => {
      animations.forEach(anim => {
        if (anim && typeof anim.pause === 'function') {
          anim.pause();
        }
      });
    });
  }

  /**
   * 恢复所有动画
   */
  public resumeAllAnimations(): void {
    this.activeAnimations.forEach(animations => {
      animations.forEach(anim => {
        if (anim && typeof anim.resume === 'function') {
          anim.resume();
        }
      });
    });
  }

  /**
   * 生成动画ID
   */
  private generateAnimationId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清理动画
   */
  private cleanupAnimation(animationId: string): void {
    this.activeAnimations.delete(animationId);
  }

  /**
   * 获取活动动画数量
   */
  public getActiveAnimationCount(): number {
    return this.activeAnimations.size;
  }

  /**
   * 检查是否有活动动画
   */
  public hasActiveAnimations(): boolean {
    return this.activeAnimations.size > 0;
  }

  /**
   * 更新动画配置
   */
  public updateConfig(configName: keyof typeof DEFAULT_ANIMATION_CONFIGS, newConfig: any): void {
    this.configs[configName] = { ...this.configs[configName], ...newConfig };
  }

  /**
   * 销毁动画系统
   */
  public destroy(): void {
    
    
    // 停止所有动画
    this.stopAllAnimations();
    
    // 清理动画组
    this.animationGroups.clear();
  }
}