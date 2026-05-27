/**
 * 放置动画配置文件
 * 
 * 提供针对不同设备性能的动画配置
 * 包含性能优化和用户体验平衡
 * 
 * @author 开发者
 * @date 2025-09-04
 */

import { PlacementAnimationConfig } from '../animations/PlacementAnimations';

/**
 * 设备性能等级
 */
export enum DevicePerformance {
  LOW = 'low',      // 低性能设备
  MEDIUM = 'medium', // 中等性能设备
  HIGH = 'high'     // 高性能设备
}

/**
 * 动画质量等级
 */
export enum AnimationQuality {
  MINIMAL = 'minimal',   // 最小动画
  BALANCED = 'balanced', // 平衡模式
  PREMIUM = 'premium'    // 高质量动画
}

/**
 * 低性能设备动画配置
 * 减少动画时长和复杂度，确保流畅性
 */
export const LOW_PERFORMANCE_CONFIG: PlacementAnimationConfig = {
  success: {
    fadeInDuration: 200,     // 缩短淡入时间
    shrinkDuration: 150,     // 缩短缩放时间
    bounceDuration: 250,     // 缩短弹跳时间
    maxScale: 1.15,          // 减小最大缩放
    bounceAmplitude: 0.05    // 减小弹跳幅度
  },
  failure: {
    returnDuration: 300,     // 缩短回弹时间
    shakeDuration: 200,      // 缩短晃动时间
    shakeAmplitude: 8,       // 减小晃动幅度
    shakeRepeats: 2          // 减少晃动次数
  }
};

/**
 * 中等性能设备动画配置
 * 标准动画效果，平衡性能和体验
 */
export const MEDIUM_PERFORMANCE_CONFIG: PlacementAnimationConfig = {
  success: {
    fadeInDuration: 250,
    shrinkDuration: 180,
    bounceDuration: 320,
    maxScale: 1.2,
    bounceAmplitude: 0.08
  },
  failure: {
    returnDuration: 350,
    shakeDuration: 250,
    shakeAmplitude: 10,
    shakeRepeats: 3
  }
};

/**
 * 高性能设备动画配置
 * 完整动画效果，提供最佳视觉体验
 */
export const HIGH_PERFORMANCE_CONFIG: PlacementAnimationConfig = {
  success: {
    fadeInDuration: 300,
    shrinkDuration: 200,
    bounceDuration: 400,
    maxScale: 1.25,
    bounceAmplitude: 0.1
  },
  failure: {
    returnDuration: 400,
    shakeDuration: 300,
    shakeAmplitude: 12,
    shakeRepeats: 4
  }
};

/**
 * 最小动画配置
 * 仅保留基本反馈，适用于极低性能设备
 */
export const MINIMAL_ANIMATION_CONFIG: PlacementAnimationConfig = {
  success: {
    fadeInDuration: 150,
    shrinkDuration: 100,
    bounceDuration: 0,       // 禁用弹跳动画
    maxScale: 1.1,
    bounceAmplitude: 0
  },
  failure: {
    returnDuration: 250,
    shakeDuration: 150,
    shakeAmplitude: 5,
    shakeRepeats: 1
  }
};

/**
 * 动画配置管理器
 */
export class PlacementAnimationConfigManager {
  private static currentConfig: PlacementAnimationConfig = MEDIUM_PERFORMANCE_CONFIG;
  private static currentPerformance: DevicePerformance = DevicePerformance.MEDIUM;
  private static currentQuality: AnimationQuality = AnimationQuality.BALANCED;

  /**
   * 根据设备性能获取配置
   * @param performance 设备性能等级
   */
  public static getConfigByPerformance(performance: DevicePerformance): PlacementAnimationConfig {
    switch (performance) {
      case DevicePerformance.LOW:
        return { ...LOW_PERFORMANCE_CONFIG };
      case DevicePerformance.MEDIUM:
        return { ...MEDIUM_PERFORMANCE_CONFIG };
      case DevicePerformance.HIGH:
        return { ...HIGH_PERFORMANCE_CONFIG };
      default:
        return { ...MEDIUM_PERFORMANCE_CONFIG };
    }
  }

  /**
   * 根据动画质量获取配置
   * @param quality 动画质量等级
   */
  public static getConfigByQuality(quality: AnimationQuality): PlacementAnimationConfig {
    switch (quality) {
      case AnimationQuality.MINIMAL:
        return { ...MINIMAL_ANIMATION_CONFIG };
      case AnimationQuality.BALANCED:
        return { ...MEDIUM_PERFORMANCE_CONFIG };
      case AnimationQuality.PREMIUM:
        return { ...HIGH_PERFORMANCE_CONFIG };
      default:
        return { ...MEDIUM_PERFORMANCE_CONFIG };
    }
  }

  /**
   * 自动检测设备性能并设置配置
   */
  public static autoDetectAndSetConfig(): PlacementAnimationConfig {
    const performance = this.detectDevicePerformance();
    const config = this.getConfigByPerformance(performance);
    
    this.currentConfig = config;
    this.currentPerformance = performance;
    
    
    
    
    return config;
  }

  /**
   * 检测设备性能
   */
  private static detectDevicePerformance(): DevicePerformance {
    try {
      // 检测可用内存
      const memory = (navigator as any).deviceMemory;
      
      // 检测CPU核心数
      const cores = navigator.hardwareConcurrency || 2;
      
      // 检测用户代理字符串
      const userAgent = navigator.userAgent.toLowerCase();
      const isMobile = /mobile|android|iphone|ipad/.test(userAgent);
      
      // 简单的性能评分
      let performanceScore = 0;
      
      if (memory) {
        performanceScore += memory * 2; // 内存权重
      } else {
        performanceScore += 4; // 默认值
      }
      
      performanceScore += cores; // CPU核心数
      
      if (!isMobile) {
        performanceScore += 2; // 桌面设备加分
      }
      
      
      
      // 根据评分确定性能等级
      if (performanceScore <= 4) {
        return DevicePerformance.LOW;
      } else if (performanceScore <= 8) {
        return DevicePerformance.MEDIUM;
      } else {
        return DevicePerformance.HIGH;
      }
      
    } catch (error) {
      console.warn(`[PlacementAnimationConfigManager] 设备性能检测失败，使用默认配置:`, error);
      return DevicePerformance.MEDIUM;
    }
  }

  /**
   * 设置动画配置
   * @param config 动画配置
   */
  public static setConfig(config: PlacementAnimationConfig): void {
    this.currentConfig = { ...config };
    
  }

  /**
   * 获取当前配置
   */
  public static getCurrentConfig(): PlacementAnimationConfig {
    return { ...this.currentConfig };
  }

  /**
   * 获取当前性能等级
   */
  public static getCurrentPerformance(): DevicePerformance {
    return this.currentPerformance;
  }

  /**
   * 获取当前质量等级
   */
  public static getCurrentQuality(): AnimationQuality {
    return this.currentQuality;
  }

  /**
   * 根据FPS动态调整配置
   * @param currentFPS 当前FPS
   * @param targetFPS 目标FPS
   */
  public static adjustConfigByFPS(currentFPS: number, targetFPS: number = 60): void {
    if (currentFPS < targetFPS * 0.8) { // FPS低于目标的80%
      
      
      // 降低动画质量
      const reducedConfig = this.reduceAnimationQuality(this.currentConfig);
      this.setConfig(reducedConfig);
      
    } else if (currentFPS > targetFPS * 0.95 && this.currentPerformance !== DevicePerformance.HIGH) {
      
      
      // 可以适当提升质量
      const enhancedConfig = this.enhanceAnimationQuality(this.currentConfig);
      this.setConfig(enhancedConfig);
    }
  }

  /**
   * 降低动画质量
   */
  private static reduceAnimationQuality(config: PlacementAnimationConfig): PlacementAnimationConfig {
    return {
      success: {
        fadeInDuration: Math.max(100, config.success.fadeInDuration * 0.8),
        shrinkDuration: Math.max(80, config.success.shrinkDuration * 0.8),
        bounceDuration: Math.max(0, config.success.bounceDuration * 0.7),
        maxScale: Math.max(1.05, config.success.maxScale * 0.9),
        bounceAmplitude: Math.max(0, config.success.bounceAmplitude * 0.7)
      },
      failure: {
        returnDuration: Math.max(200, config.failure.returnDuration * 0.8),
        shakeDuration: Math.max(100, config.failure.shakeDuration * 0.8),
        shakeAmplitude: Math.max(3, config.failure.shakeAmplitude * 0.8),
        shakeRepeats: Math.max(1, config.failure.shakeRepeats - 1)
      }
    };
  }

  /**
   * 提升动画质量
   */
  private static enhanceAnimationQuality(config: PlacementAnimationConfig): PlacementAnimationConfig {
    return {
      success: {
        fadeInDuration: Math.min(400, config.success.fadeInDuration * 1.1),
        shrinkDuration: Math.min(250, config.success.shrinkDuration * 1.1),
        bounceDuration: Math.min(500, config.success.bounceDuration * 1.2),
        maxScale: Math.min(1.3, config.success.maxScale * 1.05),
        bounceAmplitude: Math.min(0.15, config.success.bounceAmplitude * 1.2)
      },
      failure: {
        returnDuration: Math.min(500, config.failure.returnDuration * 1.1),
        shakeDuration: Math.min(400, config.failure.shakeDuration * 1.1),
        shakeAmplitude: Math.min(15, config.failure.shakeAmplitude * 1.1),
        shakeRepeats: Math.min(5, config.failure.shakeRepeats + 1)
      }
    };
  }

  /**
   * 重置为自动检测的配置
   */
  public static resetToAutoConfig(): PlacementAnimationConfig {
    return this.autoDetectAndSetConfig();
  }
}

/**
 * 导出默认配置管理器实例
 */
export const animationConfigManager = PlacementAnimationConfigManager;