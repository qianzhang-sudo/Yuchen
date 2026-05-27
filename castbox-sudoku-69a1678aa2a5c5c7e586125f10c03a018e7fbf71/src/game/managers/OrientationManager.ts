/**
 * 横竖屏切换管理器
 * 
 * 增强的横竖屏切换响应机制
 * 提供平滑过渡、防抖处理、动画支持等功能
 * 
 * @author 开发者
 * @date 2025-09-03
 */

import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { ScreenOrientation } from '../types/GameTypes';
import { LayoutManager } from './LayoutManager';
import {
  LayoutConfigIntegration,
  UI_ELEMENT_KEY_MAPPING
} from '../config/layout-config-integration';
import {
  applyLayoutConfigAnimated,
  applyBatchLayoutConfigAnimated,
  applyLayoutConfigSmart,
  getConfigDiff
} from '../config/layout-utils';
import {
  getCurrentLayoutConfig,
  getCanvasConfig
} from '../config/ui-layout-config';

/**
 * 切换配置接口
 */
interface OrientationTransitionConfig {
  /** 过渡动画持续时间（毫秒） */
  duration: number;
  /** 缓动函数 */
  easing: string;
  /** 是否启用动画 */
  enableAnimation: boolean;
  /** 防抖延迟（毫秒） */
  debounceDelay: number;
  /** 是否预加载配置 */
  preloadConfigs: boolean;
  /** 错误恢复尝试次数 */
  maxRetries: number;
}

/**
 * 切换状态枚举
 */
enum TransitionState {
  IDLE = 'idle',
  PREPARING = 'preparing',
  TRANSITIONING = 'transitioning',
  COMPLETING = 'completing',
  ERROR = 'error'
}

/**
 * 切换事件接口
 */
interface OrientationTransitionEvent {
  type: 'start' | 'progress' | 'complete' | 'error';
  fromOrientation: ScreenOrientation;
  toOrientation: ScreenOrientation;
  progress?: number;
  error?: string;
  duration?: number;
}

/**
 * 横竖屏切换管理器
 */
export class OrientationManager {
  private static instance: OrientationManager;
  
  private layoutManager: LayoutManager;
  private game: Scene | null = null;
  private currentState: TransitionState = TransitionState.IDLE;
  private currentOrientation: ScreenOrientation;
  private targetOrientation: ScreenOrientation;
  
  private config: OrientationTransitionConfig = {
    duration: 400,
    easing: 'Power2.easeInOut',
    enableAnimation: true,
    debounceDelay: 100,
    preloadConfigs: true,
    maxRetries: 3
  };
  
  private debounceTimer: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private retryCount: number = 0;
  private registeredElements: Map<string, any> = new Map();
  private configCache: Map<string, any> = new Map();
  
  // 引导系统控制器引用
  private guideController: any = null;
  
  // 切换超时定时器
  private transitionTimeoutTimer: number | null = null;
  private transitionStartTime: number = 0;
  private readonly TRANSITION_TIMEOUT = 3000; // 3秒超时
  
  // 标志：表示正在由 OrientationManager 控制切换，Game.onResize 应该忽略
  private isControllingTransition: boolean = false;
  
  /**
   * 获取单例实例
   */
  public static getInstance(): OrientationManager {
    if (!OrientationManager.instance) {
      OrientationManager.instance = new OrientationManager();
    }
    return OrientationManager.instance;
  }

  private constructor() {
    this.layoutManager = LayoutManager.getInstance();
    this.currentOrientation = this.detectOrientation();
    this.targetOrientation = this.currentOrientation;
    
    this.initialize();
  }

  /**
   * 初始化管理器
   */
  private initialize(): void {
    this.setupOrientationDetection();
    this.preloadConfigurations();
    
    
  }

  /**
   * 设置横竖屏检测
   */
  private setupOrientationDetection(): void {
    // 监听窗口大小变化
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        this.handleOrientationChange();
      });
      this.resizeObserver.observe(document.body);
    }

    // 兼容性：监听传统的resize事件
    window.addEventListener('resize', () => {
      this.handleOrientationChange();
    });

    // 监听设备方向变化（移动设备）
    if ('orientation' in screen) {
      screen.orientation.addEventListener('change', () => {
        this.handleOrientationChange();
      });
    }

    // 兼容性：监听orientationchange事件
    window.addEventListener('orientationchange', () => {
      // orientationchange事件可能在尺寸变化之前触发，需要延迟检测
      setTimeout(() => {
        this.handleOrientationChange();
      }, 100);
    });
  }

  /**
   * 处理方向变化
   */
  private handleOrientationChange(): void {
    const newOrientation = this.detectOrientation();
    
    // 🔧 修复：如果正在切换中，检查是否需要中断
    if (this.currentState === TransitionState.TRANSITIONING || 
        this.currentState === TransitionState.PREPARING ||
        this.currentState === TransitionState.COMPLETING) {
      
      // 检查是否超时
      if (this.transitionStartTime > 0) {
        const elapsed = Date.now() - this.transitionStartTime;
        if (elapsed > this.TRANSITION_TIMEOUT) {
          console.warn('[OrientationManager] 切换超时，强制重置状态');
          this.forceResetState();
        }
      }
      
      // 如果新方向与目标方向不同，或者当前方向已经改变，允许中断并重新切换
      if (newOrientation !== this.targetOrientation && newOrientation !== this.currentOrientation) {
        console.log('[OrientationManager] 检测到方向变化，中断当前切换');
        this.forceResetState();
        // 继续执行后续的切换逻辑（不return）
      } else {
        // 方向未改变或正在切换中，忽略
        return;
      }
    }

    // 防抖处理
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      const detectedOrientation = this.detectOrientation();
      
      // 🔧 修复：只在方向真正改变时才进行切换，避免重复处理
      // 同时检查状态，确保不在切换中
      if (detectedOrientation !== this.currentOrientation && 
          this.currentState === TransitionState.IDLE) {
        this.transitionToOrientation(detectedOrientation);
      }
    }, this.config.debounceDelay);
  }

  /**
   * 检测当前屏幕方向
   */
  private detectOrientation(): ScreenOrientation {
    const width = window.innerWidth;
    const height = window.innerHeight;
    
    return width > height ? ScreenOrientation.LANDSCAPE : ScreenOrientation.PORTRAIT;
  }

  /**
   * 预加载配置
   */
  private preloadConfigurations(): void {
    if (!this.config.preloadConfigs) return;

    
    
    // 预加载两个方向的配置
    [ScreenOrientation.PORTRAIT, ScreenOrientation.LANDSCAPE].forEach(orientation => {
      const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
      const layout = getCurrentLayoutConfig(isLandscape);
      const canvasConfig = getCanvasConfig(isLandscape);
      
      this.configCache.set(`layout_${orientation}`, layout);
      this.configCache.set(`canvas_${orientation}`, canvasConfig);
    });
    
    
  }

  /**
   * 切换到指定方向
   */
  public async transitionToOrientation(newOrientation: ScreenOrientation): Promise<void> {
    // 🔧 修复：如果方向没有改变，直接返回，避免无效的切换
    if (newOrientation === this.currentOrientation && this.currentState === TransitionState.IDLE) {
      return;
    }

    // 🔧 修复：如果正在切换中，但新方向与目标方向不同，允许中断并重新切换
    if (this.currentState !== TransitionState.IDLE) {
      if (newOrientation === this.targetOrientation) {
        // 目标方向相同，忽略重复请求
        return;
      } else {
        // 目标方向不同，强制重置并开始新切换
        console.log('[OrientationManager] 中断当前切换，开始新切换');
        this.forceResetState();
      }
    }

    this.targetOrientation = newOrientation;
    this.retryCount = 0;

    try {
      await this.performTransition();
    } catch (error) {
      console.error('[OrientationManager] 切换失败:', error);
      await this.handleTransitionError(error as Error);
    }
  }

  /**
   * 执行切换
   */
  private async performTransition(): Promise<void> {
    const fromOrientation = this.currentOrientation;
    const toOrientation = this.targetOrientation;
    
    // 记录开始时间并设置超时定时器
    this.transitionStartTime = Date.now();
    this.setupTransitionTimeout();
    
    // 发送开始事件
    this.emitTransitionEvent('start', fromOrientation, toOrientation);
    
    try {
      // 准备阶段
      this.currentState = TransitionState.PREPARING;
      await this.prepareTransition(toOrientation);
      
      // 过渡阶段
      this.currentState = TransitionState.TRANSITIONING;
      const startTime = Date.now();
      
      await this.executeTransition(fromOrientation, toOrientation);
      
      // 完成阶段
      this.currentState = TransitionState.COMPLETING;
      await this.completeTransition(toOrientation);
      
      const duration = Date.now() - startTime;
      
      // 更新状态
      this.currentOrientation = toOrientation;
      this.currentState = TransitionState.IDLE;
      
      // 清除超时定时器
      this.clearTransitionTimeout();
      
      // 发送完成事件
      this.emitTransitionEvent('complete', fromOrientation, toOrientation, undefined, undefined, duration);
    } catch (error) {
      // 清除超时定时器
      this.clearTransitionTimeout();
      throw error;
    }
  }

  /**
   * 准备切换
   */
  private async prepareTransition(newOrientation: ScreenOrientation): Promise<void> {
    // 设置标志，防止 Game.onResize 循环调用
    this.isControllingTransition = true;
    
    try {
      // 1. 隐藏引导系统
      if (this.guideController?.hideGuideForTransition) {
        this.guideController.hideGuideForTransition();
        
      }
      
      // 2. 更新LayoutManager方向
      this.layoutManager.setOrientation(newOrientation);
      
      // 3. 更新画布尺寸
      const canvasConfig = this.configCache.get(`canvas_${newOrientation}`) ||
                          getCanvasConfig(newOrientation === ScreenOrientation.LANDSCAPE);
      
      // 🔧 修复：应用Canvas尺寸配置到game.scale
      // 由于设置了 isControllingTransition 标志，Game.onResize 会忽略此次 resize 事件
      if (this.game?.scale) {
        this.game.scale.setGameSize(canvasConfig.size.width, canvasConfig.size.height);
      }
    } finally {
      // 延迟清除标志，确保 resize 事件处理完成
      setTimeout(() => {
        this.isControllingTransition = false;
      }, 100);
    }
  }

  /**
   * 执行切换
   */
  private async executeTransition(
    fromOrientation: ScreenOrientation, 
    toOrientation: ScreenOrientation
  ): Promise<void> {
    if (!this.config.enableAnimation) {
      // 无动画模式：直接应用配置
      await this.applyConfigurationsSync(toOrientation);
      return;
    }

    // 动画模式：平滑过渡
    await this.applyConfigurationsAnimated(fromOrientation, toOrientation);
  }

  /**
   * 同步应用配置
   */
  private async applyConfigurationsSync(orientation: ScreenOrientation): Promise<void> {
    const layout = this.configCache.get(`layout_${orientation}`) ||
                  getCurrentLayoutConfig(orientation === ScreenOrientation.LANDSCAPE);
    const starBoardKeys = ['starBoard', 'star-board', 'starBoardElement']; // 计分板相关的键名

    this.registeredElements.forEach((element, key) => {
      // 🔧 修复：计分板特殊处理，不应用位置配置
      if (starBoardKeys.includes(key)) {
        const config = LayoutConfigIntegration.getConfigByElementKey(key, orientation);
        if (config) {
          // 只应用非位置属性
          if (config.scale !== undefined) {
            if (typeof config.scale === 'number') {
              element.setScale(config.scale);
            } else {
              element.setScale(config.scale.x, config.scale.y);
            }
          }
          
          if (config.depth !== undefined) {
            element.setDepth(config.depth);
          }
          
          if (config.alpha !== undefined) {
            element.setAlpha(config.alpha);
          }
          
          if (config.visible !== undefined) {
            element.setVisible(config.visible);
          }
          
          // 触发 updateResponsiveLayout 来更新其他配置
          if (element.updateResponsiveLayout) {
            element.updateResponsiveLayout(orientation);
          }
        }
      } else {
        // 其他元素正常应用配置
        const success = LayoutConfigIntegration.applyConfigToElement(element, key, orientation);
        if (!success) {
          console.warn(`[OrientationManager] 应用配置失败: ${key}`);
        }
      }
    });
  }

  /**
   * 动画应用配置
   */
  private async applyConfigurationsAnimated(
    fromOrientation: ScreenOrientation,
    toOrientation: ScreenOrientation
  ): Promise<void> {
    const elementsToAnimate: Array<{ element: any; config: any }> = [];
    const starBoardKeys = ['starBoard', 'star-board', 'starBoardElement']; // 计分板相关的键名
    
    // 🔧 修复：先更新计分板的其他属性（缩放、深度等），但不更新位置
    // 位置由 updatePosition() 基于棋盘位置计算，确保一开始就居中对齐
    this.registeredElements.forEach((element, key) => {
      if (starBoardKeys.includes(key)) {
        // 获取配置但不应用位置
        const config = LayoutConfigIntegration.getConfigByElementKey(key, toOrientation);
        if (config) {
          // 只应用非位置属性
          if (config.scale !== undefined) {
            if (typeof config.scale === 'number') {
              element.setScale(config.scale);
            } else {
              element.setScale(config.scale.x, config.scale.y);
            }
          }
          
          if (config.depth !== undefined) {
            element.setDepth(config.depth);
          }
          
          if (config.alpha !== undefined) {
            element.setAlpha(config.alpha);
          }
          
          if (config.visible !== undefined) {
            element.setVisible(config.visible);
          }
          
          // 触发 updateResponsiveLayout 来更新其他配置（样式、星星等）
          // 但不应用位置，位置由 updatePosition() 处理
          if (element.updateResponsiveLayout) {
            element.updateResponsiveLayout(toOrientation);
          }
        }
      }
    });
    
    // 其他元素使用动画
    this.registeredElements.forEach((element, key) => {
      // 跳过计分板，已经同步更新了
      if (starBoardKeys.includes(key)) {
        return;
      }
      
      const newConfig = LayoutConfigIntegration.getConfigByElementKey(key, toOrientation);
      if (newConfig) {
        elementsToAnimate.push({ element, config: newConfig });
      }
    });

    if (elementsToAnimate.length > 0) {
      await applyBatchLayoutConfigAnimated(elementsToAnimate, this.config.duration);
    }
  }

  /**
   * 完成切换
   */
  private async completeTransition(newOrientation: ScreenOrientation): Promise<void> {
    // 1. 验证切换结果
    const isValid = this.layoutManager.validateLayoutNew();
    if (!isValid) {
      console.warn('[OrientationManager] 切换后布局验证失败');
    }

    // 2. 通知其他系统
    this.layoutManager.notifyLayoutChange();
    
    // 🔧 修复：延迟更新计分板位置，确保棋盘位置已更新
    // 使用微任务确保在布局更新完成后再更新计分板位置
    await Promise.resolve();
    
    // 更新计分板位置（基于棋盘位置）
    const starBoardKeys = ['starBoard', 'star-board', 'starBoardElement'];
    this.registeredElements.forEach((element, key) => {
      if (starBoardKeys.includes(key) && element.refreshPosition) {
        element.refreshPosition();
      }
    });
    
    // 3. 重新显示引导系统
    if (this.guideController?.showGuideAfterTransition) {
      this.guideController.showGuideAfterTransition(newOrientation);
      
    }
    
    // 清理缓存（可选）
    // this.clearOldCache();
  }

  /**
   * 处理切换错误
   */
  private async handleTransitionError(error: Error): Promise<void> {
    console.error('[OrientationManager] 切换错误:', error);
    
    this.currentState = TransitionState.ERROR;
    
    if (this.retryCount < this.config.maxRetries) {
      this.retryCount++;
      
      
      // 延迟重试
      await new Promise(resolve => setTimeout(resolve, 200 * this.retryCount));
      
      this.currentState = TransitionState.IDLE;
      await this.performTransition();
    } else {
      console.error('[OrientationManager] 切换失败，已达最大重试次数');
      
      // 发送错误事件
      this.emitTransitionEvent('error', this.currentOrientation, this.targetOrientation, undefined, error.message);
      
      // 重置状态
      this.currentState = TransitionState.IDLE;
      this.targetOrientation = this.currentOrientation;
    }
  }

  /**
   * 发送切换事件
   */
  private emitTransitionEvent(
    type: OrientationTransitionEvent['type'],
    fromOrientation: ScreenOrientation,
    toOrientation: ScreenOrientation,
    progress?: number,
    error?: string,
    duration?: number
  ): void {
    const event: OrientationTransitionEvent = {
      type,
      fromOrientation,
      toOrientation,
      progress,
      error,
      duration
    };
    
    EventBus.emit('orientation:transition', event);
  }

  /**
   * 注册需要响应横竖屏切换的元素
   */
  public registerElement(key: string, element: any): void {
    this.registeredElements.set(key, element);
    
  }

  /**
   * 取消注册元素
   */
  public unregisterElement(key: string): void {
    this.registeredElements.delete(key);
    
  }

  /**
   * 批量注册元素
   */
  public registerElements(elements: Map<string, any>): void {
    elements.forEach((element, key) => {
      this.registerElement(key, element);
    });
  }

  /**
   * 设置GameScene引用
   */
  public setScene(scene: Scene): void {
    this.game = scene;
    
  }

  /**
   * 设置引导控制器引用
   */
  public setGuideController(controller: any): void {
    this.guideController = controller;
    
  }

  /**
   * 更新切换配置
   */
  public updateConfig(newConfig: Partial<OrientationTransitionConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
  }

  /**
   * 获取当前状态
   */
  public getState(): {
    currentOrientation: ScreenOrientation;
    targetOrientation: ScreenOrientation;
    transitionState: TransitionState;
    registeredElementsCount: number;
  } {
    return {
      currentOrientation: this.currentOrientation,
      targetOrientation: this.targetOrientation,
      transitionState: this.currentState,
      registeredElementsCount: this.registeredElements.size
    };
  }

  /**
   * 检查是否正在控制切换
   */
  public isControlling(): boolean {
    return this.isControllingTransition;
  }

  /**
   * 强制刷新
   */
  public async forceRefresh(): Promise<void> {
    
    const currentOrientation = this.detectOrientation();
    
    if (currentOrientation !== this.currentOrientation) {
      await this.transitionToOrientation(currentOrientation);
    } else {
      // 即使方向未变化，也重新应用配置
      await this.applyConfigurationsSync(this.currentOrientation);
    }
  }

  /**
   * 设置切换超时定时器
   */
  private setupTransitionTimeout(): void {
    this.clearTransitionTimeout();
    
    this.transitionTimeoutTimer = window.setTimeout(() => {
      if (this.currentState !== TransitionState.IDLE) {
        console.warn('[OrientationManager] 切换超时，强制重置状态');
        this.forceResetState();
      }
    }, this.TRANSITION_TIMEOUT);
  }

  /**
   * 清除切换超时定时器
   */
  private clearTransitionTimeout(): void {
    if (this.transitionTimeoutTimer) {
      clearTimeout(this.transitionTimeoutTimer);
      this.transitionTimeoutTimer = null;
    }
    this.transitionStartTime = 0;
  }

  /**
   * 强制重置状态
   */
  private forceResetState(): void {
    this.clearTransitionTimeout();
    
    // 设置标志，防止 Game.onResize 循环调用
    this.isControllingTransition = true;
    
    try {
      // 如果正在切换，尝试完成当前切换（使用同步方式）
      if (this.currentState !== TransitionState.IDLE) {
        try {
          // 同步应用配置，避免卡住
          const targetOrientation = this.targetOrientation || this.detectOrientation();
          this.layoutManager.setOrientation(targetOrientation);
          
          // 更新Canvas尺寸
          const canvasConfig = getCanvasConfig(targetOrientation === ScreenOrientation.LANDSCAPE);
          if (this.game?.scale) {
            this.game.scale.setGameSize(canvasConfig.size.width, canvasConfig.size.height);
          }
          
          // 同步应用配置
          this.applyConfigurationsSync(targetOrientation);
          
          // 更新状态
          this.currentOrientation = targetOrientation;
          this.layoutManager.notifyLayoutChange();
        } catch (error) {
          console.error('[OrientationManager] 强制重置时出错:', error);
        }
      }
      
      this.currentState = TransitionState.IDLE;
      this.targetOrientation = this.currentOrientation;
    } finally {
      // 延迟清除标志，确保 resize 事件处理完成
      setTimeout(() => {
        this.isControllingTransition = false;
      }, 100);
    }
  }

  /**
   * 销毁管理器
   */
  public destroy(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    
    this.clearTransitionTimeout();
    
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    
    window.removeEventListener('resize', this.handleOrientationChange);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    
    this.registeredElements.clear();
    this.configCache.clear();
    
    
  }
}

// 导出单例实例
export const orientationManager = OrientationManager.getInstance();