/**
 * 无操作检测器
 * 
 * 检测用户在指定时间内是否有操作
 * 当超过指定时间无操作时触发回调
 * 
 * @author 开发者
 * @date 2025-10-22
 */

import { Scene } from 'phaser';

/**
 * 无操作检测器配置
 */
export interface InactivityDetectorConfig {
  /** 无操作超时时间（毫秒） */
  timeout: number;
  /** 是否启用 */
  enabled: boolean;
  /** 调试模式 */
  debugMode?: boolean;
}

/**
 * 无操作检测器类
 */
export class InactivityDetector {
  private scene: Scene;
  private config: InactivityDetectorConfig;
  
  // 定时器
  private timer: Phaser.Time.TimerEvent | null = null;
  
  // 回调函数，返回 true 表示应继续打印日志，返回 false 表示静默处理
  private onTimeoutCallback: (() => boolean) | null = null;
  
  // 最后一次用户操作时间
  private lastActionTime: number = 0;
  
  // 是否正在计时
  private isActive: boolean = false;
  
  // 上次超时回调的返回值（true 表示应打印日志，false 表示静默）
  private lastCallbackResult: boolean = true;

  /**
   * 构造函数
   * @param scene Phaser场景
   * @param config 配置
   */
  constructor(scene: Scene, config: InactivityDetectorConfig) {
    this.scene = scene;
    this.config = { ...config };
    
    this.log('无操作检测器初始化完成', config);
  }

  /**
   * 启动检测
   * @param callback 超时回调函数，返回 true 表示应继续打印日志，返回 false 表示静默处理
   */
  public start(callback: () => boolean): void {
    if (!this.config.enabled) {
      this.log('检测器未启用，忽略启动请求');
      return;
    }
    
    this.onTimeoutCallback = callback;
    this.resetTimer();
    this.isActive = true;
    
    this.log('检测器已启动');
  }

  /**
   * 停止检测
   */
  public stop(): void {
    this.clearTimer();
    this.onTimeoutCallback = null;
    this.isActive = false;
    
    this.log('检测器已停止');
  }

  /**
   * 暂停检测（保留回调和状态，仅停止计时器）
   */
  public pause(): void {
    if (!this.isActive) {
      return;
    }
    
    this.clearTimer();
    this.log('检测器已暂停');
  }

  /**
   * 恢复检测（从暂停状态恢复）
   */
  public resume(): void {
    if (!this.config.enabled || !this.onTimeoutCallback) {
      return;
    }
    
    this.isActive = true;
    this.resetTimer();
    this.log('检测器已恢复');
  }

  /**
   * 重置定时器（用户有操作时调用）
   */
  public resetTimer(): void {
    if (!this.config.enabled || !this.isActive) {
      return;
    }
    
    const now = Date.now();
    console.log(`[InactivityDetector] resetTimer 被调用，超时时间: ${this.config.timeout}ms，当前时间: ${now}`);
    
    // 清除现有定时器
    this.clearTimer();
    
    // 记录操作时间
    this.lastActionTime = now;
    
    // 创建新的定时器
    const triggerTime = now + this.config.timeout;
    console.log(`[InactivityDetector] startTimer 被调用，超时时间: ${this.config.timeout}ms，将在 ${new Date(triggerTime).toLocaleTimeString()} 触发，当前时间: ${new Date(now).toLocaleTimeString()}`);
    
    this.timer = this.scene.time.delayedCall(
      this.config.timeout,
      () => {
        const timeoutNow = Date.now();
        console.log(`[InactivityDetector] 超时触发！配置超时: ${this.config.timeout}ms，当前时间: ${new Date(timeoutNow).toLocaleTimeString()}`);
        this.handleTimeout();
      },
      [],
      this
    );
    
    // 只在上次回调返回 true 时才打印日志
    if (this.lastCallbackResult) {
      this.log(`定时器已重置，${this.config.timeout}ms 后触发`);
    }
  }

  /**
   * 清除定时器
   */
  public clearTimer(): void {
    if (this.timer) {
      this.timer.destroy();
      this.timer = null;
      // 只在上次回调返回 true 时才打印日志
      if (this.lastCallbackResult) {
        this.log('定时器已清除');
      }
    }
  }

  /**
   * 记录用户操作
   */
  public recordUserAction(actionType?: string): void {
    if (!this.config.enabled || !this.isActive) {
      return;
    }
    
    console.log(`[InactivityDetector] 用户操作: ${actionType || '未知'}，当前时间: ${Date.now()}`);
    this.log('用户操作已记录');
    this.resetTimer();
  }

  /**
   * 处理超时
   */
  private handleTimeout(): void {
    let shouldLog = true;
    
    if (this.onTimeoutCallback) {
      shouldLog = this.onTimeoutCallback();
    }
    
    // 保存回调结果，用于后续定时器操作的日志控制
    this.lastCallbackResult = shouldLog;
    
    // 只在回调返回 true 时才打印日志
    if (shouldLog) {
      this.log('检测到无操作超时');
    }
    
    // 超时后继续监听，准备下一次检测
    this.resetTimer();
  }

  /**
   * 获取距离上次操作的时间（毫秒）
   */
  public getTimeSinceLastAction(): number {
    return Date.now() - this.lastActionTime;
  }

  /**
   * 检查是否正在活动
   */
  public isRunning(): boolean {
    return this.isActive && this.timer !== null;
  }

  /**
   * 更新配置
   * @param config 新配置
   */
  public updateConfig(config: Partial<InactivityDetectorConfig>): void {
    Object.assign(this.config, config);
    
    // 如果正在运行，重置定时器以应用新的超时时间
    if (this.isActive && config.timeout !== undefined) {
      this.resetTimer();
    }
    
    this.log('配置已更新', this.config);
  }

  /**
   * 销毁检测器
   */
  public destroy(): void {
    this.stop();
    this.onTimeoutCallback = null;
    
    this.log('检测器已销毁');
  }

  /**
   * 日志输出
   */
  private log(message: string, data?: any): void {
    if (this.config.debugMode) {
      if (data !== undefined) {
        
      } else {
        
      }
    }
  }
}