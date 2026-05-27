/**
 * 数字精灵组件
 * 
 * 负责渲染不同状态的数字（默认、待选、正确、错误）
 * 支持动画效果和状态切换
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { Scene, GameObjects } from 'phaser';
import { AssetManager, NumberState } from '../managers/AssetManager';

/**
 * 数字精灵配置接口
 */
export interface NumberSpriteConfig {
  /** 数字值 (1-9) */
  number: number;
  /** 初始状态 */
  initialState: NumberState;
  /** 是否可交互 */
  interactive: boolean;
  /** 深度层级 */
  depth: number;
  /** 动画配置 */
  animationConfig?: {
    enableEntrance?: boolean;
    enableStateChange?: boolean;
    duration?: number;
  };
}

/**
 * 数字精灵事件接口
 */
export interface NumberSpriteEvent {
  type: 'click' | 'stateChange' | 'animationComplete';
  sprite: NumberSprite;
  data?: any;
}

/**
 * 数字精灵类
 */
export class NumberSprite extends GameObjects.Container {
  private assetManager: AssetManager;
  private config: NumberSpriteConfig;
  private currentState: NumberState;
  private currentNumber: number;
  
  // 视觉元素
  private numberImage: GameObjects.Image;
  private backgroundGlow?: GameObjects.Image;
  
  // 动画状态
  private isAnimating: boolean = false;
  private animationTween?: Phaser.Tweens.Tween;
  
  // 拖拽状态（用于区分点击和拖拽）
  private isDragging: boolean = false;
  private dragStartTime: number = 0;
  private dragStartPosition?: { x: number; y: number };
  
  // 事件
  private eventListeners: Map<string, Function[]> = new Map();

  /**
   * 构造函数 - 配置对象版本
   * @param scene Phaser场景
   * @param x X坐标
   * @param y Y坐标
   * @param config 数字精灵配置
   */
  constructor(scene: Scene, x: number, y: number, config: NumberSpriteConfig);
  
  /**
   * 构造函数 - 简化版本
   * @param scene Phaser场景
   * @param x X坐标
   * @param y Y坐标
   * @param number 数字值
   * @param state 数字状态
   */
  constructor(scene: Scene, x: number, y: number, number: number, state: NumberState);
  
  constructor(scene: Scene, x: number, y: number, configOrNumber: NumberSpriteConfig | number, state?: NumberState) {
    super(scene, x, y);
    
    
    
    // 根据参数类型确定配置
    if (typeof configOrNumber === 'number') {
      // 简化构造函数
      this.config = {
        number: configOrNumber,
        initialState: state || NumberState.DEFAULT,
        interactive: false,
        depth: 0
      };
      
    } else {
      // 完整配置构造函数
      this.config = { ...configOrNumber };
      
    }
    
    this.currentState = this.config.initialState;
    this.currentNumber = this.config.number;
    this.assetManager = AssetManager.getInstance();
    
    
    
    try {
      this.validateConfig();
      
      
      this.createNumberImage();
      
      
      this.setupInteractions();
      
      
      this.setDepth(this.config.depth);
      
      
      // NumberSprite将作为Container添加到其他Container中，不需要直接添加到场景
      
      // 入场动画
      if (this.config.animationConfig?.enableEntrance) {
        
        this.playEntranceAnimation();
      }
      
      
    } catch (error) {
      console.error(`[ERROR][NumberSprite] NumberSprite创建失败:`, error);
      throw error;
    }
  }

  /**
   * 验证配置
   */
  private validateConfig(): void {
    if (this.config.number < 1 || this.config.number > 9) {
      throw new Error('数字必须在1-9之间');
    }
  }

  /**
   * 创建数字图像
   */
  private createNumberImage(): void {
    // 检查 scene 是否存在
    if (!this.scene) {
      console.error(`[ERROR][NumberSprite] scene 未定义，无法创建数字图像`);
      throw new Error(`scene 未定义，无法创建数字图像`);
    }
    
    const imageKey = this.assetManager.getNumberKey(this.currentNumber, this.currentState);
    
    // 检查纹理是否存在
    if (!this.scene.textures.exists(imageKey)) {
      console.error(`[ERROR][NumberSprite] 纹理不存在: ${imageKey}`);
      throw new Error(`数字纹理不存在: ${imageKey}`);
    }
    
    this.numberImage = this.scene.add.image(0, 0, imageKey);
    this.numberImage.setOrigin(0.5, 0.5);
    this.add(this.numberImage);
  }

  /**
   * 设置交互
   */
  private setupInteractions(): void {
    if (!this.config.interactive) {
      return;
    }
    
    // 设置可交互区域
    this.setSize(this.numberImage.width, this.numberImage.height);
    super.setInteractive();
    
    // 点击事件
    this.on('pointerdown', this.onPointerDown, this);
    this.on('pointerup', this.onPointerUp, this);
    
    // 监听拖拽事件，用于标记拖拽状态
    this.on('dragstart', () => {
      this.isDragging = true;
    });
    this.on('dragend', () => {
      this.isDragging = false;
      this.dragStartPosition = undefined;
    });
    
    // 悬停效果
    this.on('pointerover', this.onPointerOver, this);
    this.on('pointerout', this.onPointerOut, this);
  }

  /**
   * 鼠标按下处理
   */
  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.isAnimating) {
      return;
    }
    
    // 记录按下位置和时间，用于区分点击和拖拽
    this.dragStartTime = Date.now();
    this.dragStartPosition = { x: pointer.x, y: pointer.y };
    this.isDragging = false;
    
    // 按下效果
    this.numberImage.setScale(0.95);
    this.emitEvent('click', { action: 'down' });
  }

  /**
   * 鼠标抬起处理
   */
  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.isAnimating) {
      return;
    }
    
    // 恢复尺寸
    this.numberImage.setScale(1.0);
    
    // 检查是否是拖拽操作：如果移动距离超过阈值，认为是拖拽，不触发点击事件
    if (this.dragStartPosition) {
      const dx = pointer.x - this.dragStartPosition.x;
      const dy = pointer.y - this.dragStartPosition.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const dragThreshold = 10; // 10像素阈值
      
      // 如果移动距离超过阈值，或者正在拖拽，不触发点击事件
      if (distance > dragThreshold || this.isDragging) {
        this.isDragging = false;
        this.dragStartPosition = undefined;
        return;
      }
    }
    
    // 只有真正的点击（没有拖拽）才触发点击事件
    this.emitEvent('click', { action: 'up', number: this.currentNumber });
    this.dragStartPosition = undefined;
  }

  /**
   * 鼠标悬停处理
   */
  private onPointerOver(): void {
    if (this.isAnimating) {
      return;
    }
    
    // 悬停效果
    this.numberImage.setTint(0xdddddd);
  }

  /**
   * 鼠标离开处理
   */
  private onPointerOut(): void {
    if (this.isAnimating) {
      return;
    }
    
    // 清除悬停效果
    this.numberImage.clearTint();
    this.numberImage.setScale(1.0);
  }

  /**
   * 设置数字值
   * @param number 新的数字值
   * @param animate 是否播放动画
   */
  public setNumber(number: number, animate: boolean = false): void {
    // 检查 scene 是否存在
    if (!this.scene) {
      console.error(`[ERROR][NumberSprite] scene 未定义，无法设置数字`);
      return;
    }
    
    if (number < 1 || number > 9) {
      throw new Error('数字必须在1-9之间');
    }
    
    if (number === this.currentNumber) {
      return;
    }
    
    const oldNumber = this.currentNumber;
    this.currentNumber = number;
    
    if (animate && this.config.animationConfig?.enableStateChange) {
      this.playNumberChangeAnimation(oldNumber);
    } else {
      this.updateNumberImageInternal();
    }
  }

  /**
   * 设置数字状态
   * @param state 新状态
   * @param animate 是否播放动画
   */
  public setNumberState(state: NumberState, animate: boolean = false): void {
    // 检查 scene 是否存在
    if (!this.scene) {
      console.error(`[ERROR][NumberSprite] scene 未定义，无法设置数字状态`);
      return;
    }
    
    if (state === this.currentState) {
      return;
    }
    
    const oldState = this.currentState;
    this.currentState = state;
    
    if (animate && this.config.animationConfig?.enableStateChange) {
      this.playStateChangeAnimation(oldState);
    } else {
      this.updateNumberImageInternal();
    }
    
    this.emitEvent('stateChange', { oldState, newState: state });
  }

  /**
   * 设置状态（别名方法）
   * @param state 新状态
   */
  public setNumberStateSimple(state: NumberState): void {
    this.setNumberState(state, false);
  }

  /**
   * 更新数字图像
   */
  private updateNumberImageInternal(): void {
    // 检查 scene 是否存在
    if (!this.scene) {
      console.error(`[ERROR][NumberSprite] scene 未定义，无法更新数字图像`);
      return;
    }
    
    const newImageKey = this.assetManager.getNumberKey(this.currentNumber, this.currentState);
    
    // 检查新纹理是否存在
    if (!this.scene.textures.exists(newImageKey)) {
      console.error(`[ERROR][NumberSprite] 新纹理不存在: ${newImageKey}`);
      return;
    }
    
    this.numberImage.setTexture(newImageKey);
  }

  /**
   * 更新数字图像和状态
   * @param number 数字值
   * @param state 数字状态
   */
  public updateNumberImage(number?: number, state?: NumberState): void {
    if (number !== undefined && number !== this.currentNumber) {
      this.setNumber(number, false);
      return;
    }
    if (state !== undefined && state !== this.currentState) {
      this.setNumberState(state, false);
      return;
    }
    // 仅更新图像纹理
    this.updateNumberImageInternal();
  }

  /**
   * 播放入场动画
   */
  private playEntranceAnimation(): void {
    if (this.isAnimating) {
      return;
    }
    
    this.isAnimating = true;
    
    // 初始状态：透明且稍大
    this.setAlpha(0);
    this.setScale(1.2);
    
    const duration = this.config.animationConfig?.duration || 500;
    
    this.animationTween = this.scene.tweens.add({
      targets: this,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: duration,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.isAnimating = false;
        this.animationTween = undefined;
        this.emitEvent('animationComplete', { type: 'entrance' });
      }
    });
  }

  /**
   * 播放数字变化动画
   */
  private playNumberChangeAnimation(oldNumber: number): void {
    if (this.isAnimating) {
      return;
    }
    
    this.isAnimating = true;
    const duration = (this.config.animationConfig?.duration || 500) / 2;
    
    // 先缩小到0
    this.animationTween = this.scene.tweens.add({
      targets: this.numberImage,
      scaleX: 0,
      scaleY: 0,
      duration: duration,
      ease: 'Power2.easeIn',
      onComplete: () => {
        // 更新图像
        this.updateNumberImageInternal();
        
        // 再放大到正常尺寸
        this.animationTween = this.scene.tweens.add({
          targets: this.numberImage,
          scaleX: 1,
          scaleY: 1,
          duration: duration,
          ease: 'Back.easeOut',
          onComplete: () => {
            this.isAnimating = false;
            this.animationTween = undefined;
            this.emitEvent('animationComplete', { type: 'numberChange', oldNumber });
          }
        });
      }
    });
  }

  /**
   * 播放状态变化动画
   */
  private playStateChangeAnimation(oldState: NumberState): void {
    if (this.isAnimating) {
      return;
    }
    
    this.isAnimating = true;
    const duration = this.config.animationConfig?.duration || 300;
    
    // 闪烁效果
    this.animationTween = this.scene.tweens.add({
      targets: this.numberImage,
      alpha: 0.3,
      duration: duration / 2,
      yoyo: true,
      repeat: 1,
      ease: 'Power2.easeInOut',
      onStart: () => {
        // 在动画中途更新图像
        this.scene.time.delayedCall(duration / 4, () => {
          this.updateNumberImageInternal();
        });
      },
      onComplete: () => {
        this.isAnimating = false;
        this.animationTween = undefined;
        this.emitEvent('animationComplete', { type: 'stateChange', oldState });
      }
    });
  }

  /**
   * 播放高亮动画
   */
  public playHighlightAnimation(): void {
    if (this.isAnimating) {
      return;
    }
    
    const originalScale = this.numberImage.scaleX;
    
    this.scene.tweens.add({
      targets: this.numberImage,
      scaleX: originalScale * 1.1,
      scaleY: originalScale * 1.1,
      duration: 150,
      yoyo: true,
      ease: 'Power1.easeInOut'
    });
  }

  /**
   * 播放错误动画（摇晃效果）
   */
  public playErrorAnimation(): void {
    if (this.isAnimating) {
      return;
    }
    
    const originalX = this.x;
    
    this.scene.tweens.add({
      targets: this,
      x: originalX - 5,
      duration: 100,
      yoyo: true,
      repeat: 2,
      ease: 'Power2.easeInOut',
      onComplete: () => {
        this.setX(originalX);
      }
    });
  }

  /**
   * 播放成功动画（弹跳效果）
   */
  public playSuccessAnimation(): void {
    if (this.isAnimating) {
      return;
    }
    
    this.scene.tweens.add({
      targets: this.numberImage,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 200,
      yoyo: true,
      ease: 'Back.easeOut'
    });
  }

  /**
   * 更新精灵位置
   * @param x 新的X坐标
   * @param y 新的Y坐标
   * @param animate 是否播放动画
   */
  public updatePosition(x: number, y: number, animate: boolean = false): void {
    
    
    if (!animate) {
      this.setPosition(x, y);
      
      return;
    }
    
    // 播放位置变化动画
    if (this.isAnimating) {
      // 如果正在动画中，停止当前动画
      this.stopAnimation();
    }
    
    this.isAnimating = true;
    const duration = this.config.animationConfig?.duration || 300;
    
    this.animationTween = this.scene.tweens.add({
      targets: this,
      x: x,
      y: y,
      duration: duration,
      ease: 'Power2.easeOut',
      onComplete: () => {
        this.isAnimating = false;
        this.animationTween = undefined;
        
        this.emitEvent('animationComplete', { type: 'positionChange' });
      }
    });
  }

  /**
   * 获取当前数字
   */
  public getNumber(): number {
    return this.currentNumber;
  }

  /**
   * 获取当前状态
   */
  public getState(): NumberState {
    return this.currentState;
  }

  /**
   * 检查是否正在动画
   */
  public isPlayingAnimation(): boolean {
    return this.isAnimating;
  }

  /**
   * 停止当前动画
   */
  public stopAnimation(): void {
    if (this.animationTween) {
      this.animationTween.stop();
      this.animationTween = undefined;
    }
    this.isAnimating = false;
    
    // 恢复默认状态
    this.setAlpha(1);
    this.setScale(1);
    this.numberImage.setScale(1);
    this.numberImage.setAlpha(1);
    this.numberImage.clearTint();
  }

  /**
   * 设置可见性
   * @param visible 是否可见
   * @param animate 是否播放动画
   */
  public setVisible(visible: boolean, animate: boolean = false): this {
    if (animate) {
      if (visible && !this.visible) {
        this.setAlpha(0);
        super.setVisible(true);
        this.scene.tweens.add({
          targets: this,
          alpha: 1,
          duration: 200,
          ease: 'Power1.easeOut'
        });
      } else if (!visible && this.visible) {
        this.scene.tweens.add({
          targets: this,
          alpha: 0,
          duration: 200,
          ease: 'Power1.easeIn',
          onComplete: () => {
            super.setVisible(false);
            this.setAlpha(1);
          }
        });
      }
    } else {
      super.setVisible(visible);
    }
    
    return this;
  }

  /**
   * 设置交互性
   * @param interactive 是否可交互
   */
  public setInteractive(interactive: boolean = true): this {
    this.config.interactive = interactive;
    
    if (interactive) {
      this.setupInteractions();
    } else {
      this.removeInteractive();
    }
    
    return this;
  }

  /**
   * 添加事件监听器
   */
  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  /**
   * 移除事件监听器
   */
  public removeEventListener(eventType: string, callback: Function): void {
    if (this.eventListeners.has(eventType)) {
      const callbacks = this.eventListeners.get(eventType)!;
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(eventType: string, data?: any): void {
    if (this.eventListeners.has(eventType)) {
      const callbacks = this.eventListeners.get(eventType)!;
      callbacks.forEach(callback => callback({ 
        type: eventType, 
        sprite: this, 
        data 
      } as NumberSpriteEvent));
    }
  }

  /**
   * 销毁组件
   */
  public destroy(): void {
    this.stopAnimation();
    this.eventListeners.clear();
    super.destroy();
  }
}