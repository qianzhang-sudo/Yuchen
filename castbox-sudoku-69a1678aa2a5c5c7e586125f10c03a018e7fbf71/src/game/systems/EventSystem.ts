import { Scene } from 'phaser';
import { GameEventType, GameEventData } from '../types/GameTypes';
import { EventBus, EVENT_NAMES } from '../EventBus';

/**
 * 事件优先级枚举
 */
export enum EventPriority {
  /** 最低优先级 */
  LOWEST = 0,
  /** 低优先级 */
  LOW = 1,
  /** 正常优先级 */
  NORMAL = 2,
  /** 高优先级 */
  HIGH = 3,
  /** 最高优先级 */
  HIGHEST = 4
}

/**
 * 事件传播类型枚举
 */
export enum EventPropagation {
  /** 正常传播 */
  NORMAL = 'normal',
  /** 立即停止传播 */
  STOP_IMMEDIATE = 'stop_immediate',
  /** 停止传播到其他监听器 */
  STOP_PROPAGATION = 'stop_propagation'
}

/**
 * 事件监听器接口
 */
export interface EventListener {
  id: string;
  callback: Function;
  priority: EventPriority;
  once: boolean;
  context?: any;
  filter?: (event: any) => boolean;
}

/**
 * 事件分发信息接口
 */
export interface EventDispatchInfo {
  eventName: string;
  eventData: any;
  timestamp: number;
  propagation: EventPropagation;
  listenerCount: number;
  processedCount: number;
  errorCount: number;
  duration: number;
}

/**
 * 事件队列项接口
 */
export interface EventQueueItem {
  eventName: string;
  eventData: any;
  priority: EventPriority;
  timestamp: number;
  delay?: number;
  repeat?: number;
  interval?: number;
}

/**
 * 事件系统配置接口
 */
export interface EventSystemConfig {
  enableQueue: boolean;
  maxQueueSize: number;
  enablePriority: boolean;
  enableFiltering: boolean;
  enableMetrics: boolean;
  debugMode: boolean;
  maxListenersPerEvent: number;
  warningThreshold: number;
}

/**
 * 事件指标接口
 */
export interface EventMetrics {
  totalEvents: number;
  eventsPerSecond: number;
  averageProcessingTime: number;
  errorRate: number;
  listenerCount: Map<string, number>;
  eventHistory: EventDispatchInfo[];
}

/**
 * 默认事件系统配置
 */
const DEFAULT_EVENT_CONFIG: EventSystemConfig = {
  enableQueue: true,
  maxQueueSize: 1000,
  enablePriority: true,
  enableFiltering: true,
  enableMetrics: true,
  debugMode: false,
  maxListenersPerEvent: 50,
  warningThreshold: 100
};

/**
 * 事件系统
 * 
 * 提供高级事件管理功能，包括：
 * - 事件优先级管理
 * - 事件队列和延迟调度
 * - 事件过滤和条件监听
 * - 事件指标和性能监控
 * - 错误处理和恢复
 * - 与现有EventBus的集成
 */
export class EventSystem {
  private scene: Scene;
  private config: EventSystemConfig;
  
  // 事件监听器管理
  private listeners: Map<string, EventListener[]> = new Map();
  private listenerId: number = 0;
  
  // 事件队列
  private eventQueue: EventQueueItem[] = [];
  private isProcessingQueue: boolean = false;
  private queueTimer: number | null = null;
  
  // 事件指标
  private metrics: EventMetrics = {
    totalEvents: 0,
    eventsPerSecond: 0,
    averageProcessingTime: 0,
    errorRate: 0,
    listenerCount: new Map(),
    eventHistory: []
  };
  
  // 性能监控
  private metricsTimer: number | null = null;
  private lastMetricsUpdate: number = 0;
  private eventTimes: number[] = [];
  private errorCount: number = 0;

  constructor(scene: Scene, config: Partial<EventSystemConfig> = {}) {
    this.scene = scene;
    this.config = { ...DEFAULT_EVENT_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化事件系统
   */
  private initialize(): void {
    this.setupEventBusIntegration();
    this.startMetricsCollection();
    this.startQueueProcessor();
    
    
  }

  /**
   * 与EventBus集成
   */
  private setupEventBusIntegration(): void {
    // 将核心事件转发到EventSystem
    Object.values(EVENT_NAMES).forEach(eventName => {
      EventBus.on(eventName, (data: any) => {
        this.emit(eventName, data, EventPriority.NORMAL);
      });
    });
  }

  /**
   * 开始指标收集
   */
  private startMetricsCollection(): void {
    if (!this.config.enableMetrics) {
      return;
    }

    this.metricsTimer = window.setInterval(() => {
      this.updateMetrics();
    }, 1000); // 每秒更新指标
  }

  /**
   * 开始队列处理器
   */
  private startQueueProcessor(): void {
    if (!this.config.enableQueue) {
      return;
    }

    this.queueTimer = window.setInterval(() => {
      this.processQueue();
    }, 16); // 60fps
  }

  /**
   * 添加事件监听器
   */
  public on(
    eventName: string, 
    callback: Function, 
    priority: EventPriority = EventPriority.NORMAL,
    context?: any,
    filter?: (event: any) => boolean
  ): string {
    const listenerId = `listener_${++this.listenerId}`;
    
    const listener: EventListener = {
      id: listenerId,
      callback,
      priority,
      once: false,
      context,
      filter
    };

    this.addListener(eventName, listener);
    return listenerId;
  }

  /**
   * 添加一次性事件监听器
   */
  public once(
    eventName: string, 
    callback: Function, 
    priority: EventPriority = EventPriority.NORMAL,
    context?: any,
    filter?: (event: any) => boolean
  ): string {
    const listenerId = `listener_${++this.listenerId}`;
    
    const listener: EventListener = {
      id: listenerId,
      callback,
      priority,
      once: true,
      context,
      filter
    };

    this.addListener(eventName, listener);
    return listenerId;
  }

  /**
   * 移除事件监听器
   */
  public off(eventName: string, listenerId?: string): boolean {
    const listeners = this.listeners.get(eventName);
    if (!listeners) {
      return false;
    }

    if (listenerId) {
      // 移除特定监听器
      const index = listeners.findIndex(listener => listener.id === listenerId);
      if (index !== -1) {
        listeners.splice(index, 1);
        this.updateListenerCount(eventName);
        return true;
      }
    } else {
      // 移除所有监听器
      this.listeners.delete(eventName);
      this.updateListenerCount(eventName);
      return true;
    }

    return false;
  }

  /**
   * 立即发送事件
   */
  public emit(
    eventName: string, 
    eventData?: any, 
    priority: EventPriority = EventPriority.NORMAL
  ): EventDispatchInfo {
    const startTime = performance.now();
    
    const dispatchInfo: EventDispatchInfo = {
      eventName,
      eventData,
      timestamp: Date.now(),
      propagation: EventPropagation.NORMAL,
      listenerCount: 0,
      processedCount: 0,
      errorCount: 0,
      duration: 0
    };

    try {
      this.dispatchEvent(eventName, eventData, dispatchInfo);
    } catch (error) {
      console.error(`事件分发失败 [${eventName}]:`, error);
      dispatchInfo.errorCount++;
      this.errorCount++;
    } finally {
      dispatchInfo.duration = performance.now() - startTime;
      this.recordEventMetrics(dispatchInfo);
    }

    return dispatchInfo;
  }

  /**
   * 将事件加入队列
   */
  public enqueue(
    eventName: string, 
    eventData?: any, 
    priority: EventPriority = EventPriority.NORMAL,
    delay: number = 0,
    repeat: number = 1,
    interval: number = 0
  ): boolean {
    if (!this.config.enableQueue) {
      // 如果队列未启用，直接发送
      this.emit(eventName, eventData, priority);
      return true;
    }

    if (this.eventQueue.length >= this.config.maxQueueSize) {
      console.warn('事件队列已满，丢弃事件:', eventName);
      return false;
    }

    const queueItem: EventQueueItem = {
      eventName,
      eventData,
      priority,
      timestamp: Date.now() + delay,
      delay,
      repeat,
      interval
    };

    this.eventQueue.push(queueItem);
    
    // 按优先级和时间戳排序
    if (this.config.enablePriority) {
      this.sortQueue();
    }

    return true;
  }

  /**
   * 分发事件
   */
  private dispatchEvent(
    eventName: string, 
    eventData: any, 
    dispatchInfo: EventDispatchInfo
  ): void {
    const listeners = this.listeners.get(eventName);
    if (!listeners || listeners.length === 0) {
      return;
    }

    dispatchInfo.listenerCount = listeners.length;

    // 按优先级排序监听器
    const sortedListeners = this.config.enablePriority 
      ? [...listeners].sort((a, b) => b.priority - a.priority)
      : listeners;

    for (const listener of sortedListeners) {
      try {
        // 检查过滤条件
        if (this.config.enableFiltering && listener.filter && !listener.filter(eventData)) {
          continue;
        }

        // 调用监听器
        if (listener.context) {
          listener.callback.call(listener.context, eventData);
        } else {
          listener.callback(eventData);
        }

        dispatchInfo.processedCount++;

        // 移除一次性监听器
        if (listener.once) {
          this.off(eventName, listener.id);
        }

        // 检查事件传播
        if (dispatchInfo.propagation !== EventPropagation.NORMAL) {
          break;
        }

      } catch (error) {
        console.error(`事件监听器执行错误 [${eventName}]:`, error);
        dispatchInfo.errorCount++;
        this.errorCount++;
      }
    }
  }

  /**
   * 处理事件队列
   */
  private processQueue(): void {
    if (this.isProcessingQueue || this.eventQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    try {
      const now = Date.now();
      const readyEvents: EventQueueItem[] = [];

      // 找出准备执行的事件
      for (let i = this.eventQueue.length - 1; i >= 0; i--) {
        const item = this.eventQueue[i];
        if (item.timestamp <= now) {
          readyEvents.push(item);
          this.eventQueue.splice(i, 1);
        }
      }

      // 执行准备好的事件
      for (const item of readyEvents) {
        this.emit(item.eventName, item.eventData, item.priority);

        // 处理重复事件
        if (item.repeat && item.repeat > 1) {
          this.enqueue(
            item.eventName,
            item.eventData,
            item.priority,
            item.interval || 0,
            item.repeat - 1,
            item.interval
          );
        }
      }

    } finally {
      this.isProcessingQueue = false;
    }
  }

  /**
   * 添加监听器
   */
  private addListener(eventName: string, listener: EventListener): void {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }

    const listeners = this.listeners.get(eventName)!;
    
    // 检查监听器数量限制
    if (listeners.length >= this.config.maxListenersPerEvent) {
      console.warn(`事件 ${eventName} 的监听器数量超过限制 (${this.config.maxListenersPerEvent})`);
    }

    listeners.push(listener);
    this.updateListenerCount(eventName);

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 排序队列
   */
  private sortQueue(): void {
    this.eventQueue.sort((a, b) => {
      // 首先按时间戳排序
      if (a.timestamp !== b.timestamp) {
        return a.timestamp - b.timestamp;
      }
      // 然后按优先级排序（高优先级在前）
      return b.priority - a.priority;
    });
  }

  /**
   * 更新监听器计数
   */
  private updateListenerCount(eventName: string): void {
    const listeners = this.listeners.get(eventName);
    const count = listeners ? listeners.length : 0;
    this.metrics.listenerCount.set(eventName, count);
  }

  /**
   * 记录事件指标
   */
  private recordEventMetrics(dispatchInfo: EventDispatchInfo): void {
    if (!this.config.enableMetrics) {
      return;
    }

    this.metrics.totalEvents++;
    this.eventTimes.push(dispatchInfo.duration);
    
    // 保留最近的事件历史
    this.metrics.eventHistory.push(dispatchInfo);
    if (this.metrics.eventHistory.length > 100) {
      this.metrics.eventHistory.shift();
    }

    // 限制事件时间数组大小
    if (this.eventTimes.length > 1000) {
      this.eventTimes = this.eventTimes.slice(-500);
    }
  }

  /**
   * 更新指标
   */
  private updateMetrics(): void {
    const now = Date.now();
    const timeDelta = (now - this.lastMetricsUpdate) / 1000;
    
    if (timeDelta > 0) {
      // 计算每秒事件数
      const eventsInPeriod = this.metrics.eventHistory.filter(
        event => event.timestamp > this.lastMetricsUpdate
      ).length;
      
      this.metrics.eventsPerSecond = eventsInPeriod / timeDelta;
      
      // 计算平均处理时间
      if (this.eventTimes.length > 0) {
        const sum = this.eventTimes.reduce((a, b) => a + b, 0);
        this.metrics.averageProcessingTime = sum / this.eventTimes.length;
      }
      
      // 计算错误率
      if (this.metrics.totalEvents > 0) {
        this.metrics.errorRate = (this.errorCount / this.metrics.totalEvents) * 100;
      }
      
      this.lastMetricsUpdate = now;
    }

    // 检查性能警告
    if (this.metrics.eventsPerSecond > this.config.warningThreshold) {
      console.warn(`事件系统负载过高: ${this.metrics.eventsPerSecond.toFixed(1)} events/sec`);
    }
  }

  /**
   * 停止事件传播
   */
  public stopPropagation(eventName: string): void {
    // 这个方法需要在事件分发过程中调用才有效
    // 实际实现需要更复杂的状态管理
    if (this.config.debugMode) {
      
    }
  }

  /**
   * 清除事件队列
   */
  public clearQueue(eventName?: string): void {
    if (eventName) {
      this.eventQueue = this.eventQueue.filter(item => item.eventName !== eventName);
    } else {
      this.eventQueue = [];
    }
  }

  /**
   * 获取事件监听器数量
   */
  public getListenerCount(eventName: string): number {
    const listeners = this.listeners.get(eventName);
    return listeners ? listeners.length : 0;
  }

  /**
   * 获取所有事件名称
   */
  public getEventNames(): string[] {
    return Array.from(this.listeners.keys());
  }

  /**
   * 获取队列状态
   */
  public getQueueStatus(): { size: number; maxSize: number; isProcessing: boolean } {
    return {
      size: this.eventQueue.length,
      maxSize: this.config.maxQueueSize,
      isProcessing: this.isProcessingQueue
    };
  }

  /**
   * 获取事件指标
   */
  public getMetrics(): EventMetrics {
    return { ...this.metrics };
  }

  /**
   * 重置指标
   */
  public resetMetrics(): void {
    this.metrics = {
      totalEvents: 0,
      eventsPerSecond: 0,
      averageProcessingTime: 0,
      errorRate: 0,
      listenerCount: new Map(),
      eventHistory: []
    };
    this.eventTimes = [];
    this.errorCount = 0;
    this.lastMetricsUpdate = Date.now();
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<EventSystemConfig>): void {
    this.config = { ...this.config, ...config };
    
    // 重新初始化相关功能
    if (config.enableMetrics !== undefined) {
      if (config.enableMetrics && !this.metricsTimer) {
        this.startMetricsCollection();
      } else if (!config.enableMetrics && this.metricsTimer) {
        clearInterval(this.metricsTimer);
        this.metricsTimer = null;
      }
    }
    
    if (config.enableQueue !== undefined) {
      if (config.enableQueue && !this.queueTimer) {
        this.startQueueProcessor();
      } else if (!config.enableQueue && this.queueTimer) {
        clearInterval(this.queueTimer);
        this.queueTimer = null;
      }
    }
  }

  /**
   * 获取配置
   */
  public getConfig(): EventSystemConfig {
    return { ...this.config };
  }

  /**
   * 销毁事件系统
   */
  public destroy(): void {
    // 清理定时器
    if (this.metricsTimer) {
      clearInterval(this.metricsTimer);
      this.metricsTimer = null;
    }
    
    if (this.queueTimer) {
      clearInterval(this.queueTimer);
      this.queueTimer = null;
    }
    
    // 清理状态
    this.listeners.clear();
    this.eventQueue = [];
    this.resetMetrics();
    
    
  }
}