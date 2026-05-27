/**
 * UI基础类和类型定义
 * 从UIComponents.ts拆分出来
 */

import { Scene, GameObjects } from 'phaser';
import { LayoutManager } from '../managers/LayoutManager';
import { AssetManager } from '../managers/AssetManager';
import { EventBus } from '../EventBus';
import { ScreenOrientation } from '../types/GameTypes';
import { getElementConfig } from '../config/ui-layout-config';
import { LayoutConfigIntegration } from '../config/layout-config-integration';

/**
 * UI元素类型枚举
 */
export enum UIElementType {
  TITLE = 'title',
  STAR_BOARD = 'star-board',
  PRODUCT_INFO = 'product-info',
  JUMP_BUTTON = 'jump-button',
  FINGER_GUIDE = 'finger-guide'
}

/**
 * 标题类型枚举
 */
export enum TitleType {
  LEVEL1 = 'level1',
  TRANSITION = 'transition',
  LEVEL2 = 'level2'
}

/**
 * UI元素配置接口
 */
export interface UIElementConfig {
  type: UIElementType;
  visible: boolean;
  interactive: boolean;
  depth: number;
  animationConfig?: {
    entrance?: boolean;
    duration?: number;
    delay?: number;
  };
}

/**
 * UI事件接口
 */
export interface UIEvent {
  type: 'click' | 'animationComplete' | 'stateChange';
  element: UIElementType;
  data?: any;
}

/**
 * 基础UI元素类
 */
export abstract class BaseUIElement extends GameObjects.Container {
  protected layoutManager: LayoutManager;
  protected assetManager: AssetManager;
  protected config: UIElementConfig;
  protected isAnimating: boolean = false;
  protected eventListeners: Map<string, Function[]> = new Map();
  protected isResponsive: boolean = true;
  private orientationListener?: Function;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, 0, 0);
    
    this.config = config;
    this.layoutManager = LayoutManager.getInstance();
    this.assetManager = AssetManager.getInstance();
    
    this.setDepth(config.depth);
    this.setVisible(config.visible);
    
    scene.add.existing(this);
    
    // 使用微任务确保子类构造函数完成
    Promise.resolve().then(() => {
      this.initialize();
    });
    
    // 注册方向变化监听
    if (this.isResponsive) {
      this.registerOrientationListener();
    }
  }

  /**
   * 初始化方法 - 确保子类完全构造完成后调用
   */
  private initialize(): void {
    this.setupElement();
    
    if (this.config.animationConfig?.entrance) {
      this.playEntranceAnimation();
    }
  }

  protected abstract setupElement(): void;

  protected playEntranceAnimation(): void {
    if (this.isAnimating) return;
    
    this.isAnimating = true;
    const duration = this.config.animationConfig?.duration || 500;
    const delay = this.config.animationConfig?.delay || 0;
    
    // 获取配置的目标scale值
    let targetScale = 1;
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const elementConfig = getElementConfig(configName, isLandscape);
      
      if (elementConfig && elementConfig.scale !== undefined) {
        targetScale = typeof elementConfig.scale === 'number'
          ? elementConfig.scale
          : elementConfig.scale.x || elementConfig.scale.y || targetScale;
      }
    }
    
    this.setAlpha(0);
    this.setScale(1.2);
    
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      scaleX: targetScale,
      scaleY: targetScale,
      duration: duration,
      delay: delay,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.isAnimating = false;
        this.emitEvent('animationComplete', { type: 'entrance' });
      }
    });
  }

  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  protected emitEvent(eventType: string, data?: any): void {
    if (this.eventListeners.has(eventType)) {
      const callbacks = this.eventListeners.get(eventType)!;
      callbacks.forEach(callback => callback({
        type: eventType,
        element: this.config.type,
        data
      } as UIEvent));
    }
  }

  /**
   * 注册方向变化监听
   */
  private registerOrientationListener(): void {
    this.orientationListener = (event: any) => {
      this.onOrientationChanged(event.orientation);
    };
    EventBus.on('layout:orientation-changed', this.orientationListener);
  }

  /**
   * 方向变化处理
   */
  protected onOrientationChanged(newOrientation: ScreenOrientation): void {
    this.updateResponsiveLayout(newOrientation);
  }

  /**
   * 响应式布局更新（子类可重写）
   */
  protected updateResponsiveLayout(orientation: ScreenOrientation): void {
    const elementName = this.getElementConfigName();
    if (elementName) {
      const success = LayoutConfigIntegration.applyConfigToElement(this, elementName, orientation);
      if (!success) {
        this.updatePosition();
      } else {
        const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
        const config = getElementConfig(elementName, isLandscape);
        if (config?.scale !== undefined) {
          // 配置已应用
        }
      }
    } else {
      this.updatePosition();
    }
  }

  /**
   * 获取元素配置名称（子类可重写）
   */
  protected getElementConfigName(): string | null {
    return null;
  }

  /**
   * 位置更新方法（子类必须实现）
   */
  protected abstract updatePosition(): void;

  /**
   * 销毁时清理监听器
   */
  public destroy(): void {
    if (this.orientationListener) {
      EventBus.off('layout:orientation-changed', this.orientationListener);
      this.orientationListener = undefined;
    }
    super.destroy();
  }
}
