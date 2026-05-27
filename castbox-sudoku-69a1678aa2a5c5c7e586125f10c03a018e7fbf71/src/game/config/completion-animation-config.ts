/**
 * 完成动画配置
 * 用于行、列、3x3方格完成时的庆祝动画
 */

import { Scene } from 'phaser';
import { getCenterPixelColor } from '../utils/ColorExtractor';
import { GameLevel } from '../types/GameTypes';

// 第一关配置（4x4棋盘）
export const COMPLETION_ANIMATION_CONFIG = {
  // 单元格闪烁动画
  flash: {
    duration: 400,           // 淡入时长（ms）
    holdDuration: 200,       // 峰值保持时长（ms）
    fadeOutDuration: 400,    // 淡出时长（ms）
    peakAlpha: 0.95,        // 峰值透明度
    ease: 'Back.easeOut',   // 淡入缓动函数
    yoyoEase: 'Sine.easeIn', // 淡出缓动函数
  },
  
  // 缩放动画
  scale: {
    from: 1.0,              // 起始缩放
    to: 1.15,               // 峰值缩放
    duration: 400,          // 缩放时长（ms）
    ease: 'Back.easeOut',   // 缩放缓动函数
    overshoot: 1.5,         // 弹性过冲参数
  },
  
  // 颜色配置
  colors: {
    start: 0x6B9EFF,        // 起始颜色：中蓝色
    middle: 0xFFD700,       // 中间颜色：金色（默认值，运行时将从cell-highlight.png提取）
    end: 0xFFFFFF,          // 结束颜色：白色
    highlightAlpha: 1.0,    // 高亮层透明度
    backgroundAlpha: 0.6,   // 背景层透明度
  },
  
  // 序列动画
  sequence: {
    stepDelay: 100,         // 基础延迟（ms）
    accelerationFactor: 0.9, // 加速因子（每个格子延迟 × 0.9）
    minStepDelay: 60,       // 最小延迟（ms）
  },
  
  // 后续效果
  afterglow: {
    enabled: true,          // 启用余晖效果
    duration: 1500,         // 余晖持续时长（ms）
    color: 0xFFE4B5,        // 余晖颜色：暖金色
    alpha: 0.3,             // 余晖透明度
    fadeOutDuration: 800,   // 余晖淡出时长（ms）
  },
  
  // 破碎动画配置（3x3区域完成时）
  fragment: {
    enabled: true,          // 启用破碎动画
    scale: 0.8,             // 动画缩放比例（可以调整大小）
    offsetX: 100,             // X轴位置偏移（像素）
    offsetY: -300,             // Y轴位置偏移（像素）
    frameRate: 60,          // 动画帧率（fps）
    repeat: 0,              // 重复次数（0=播放一次）
  }
};

// 第二关配置（9x9棋盘）- 更快的动画
export const COMPLETION_ANIMATION_CONFIG_LEVEL2 = {
  // 单元格闪烁动画 - 减少时长
  flash: {
    duration: 250,           // 淡入时长（ms）- 从400减少到250
    holdDuration: 100,       // 峰值保持时长（ms）- 从200减少到100
    fadeOutDuration: 250,    // 淡出时长（ms）- 从400减少到250
    peakAlpha: 0.95,        // 峰值透明度
    ease: 'Back.easeOut',   // 淡入缓动函数
    yoyoEase: 'Sine.easeIn', // 淡出缓动函数
  },
  
  // 缩放动画 - 减少时长
  scale: {
    from: 1.0,              // 起始缩放
    to: 1.12,               // 峰值缩放 - 从1.15减少到1.12
    duration: 250,          // 缩放时长（ms）- 从400减少到250
    ease: 'Back.easeOut',   // 缩放缓动函数
    overshoot: 1.5,         // 弹性过冲参数
  },
  
  // 颜色配置
  colors: {
    start: 0x6B9EFF,        // 起始颜色：中蓝色
    middle: 0xFFD700,       // 中间颜色：金色（默认值，运行时将从cell-highlight.png提取）
    end: 0xFFFFFF,          // 结束颜色：白色
    highlightAlpha: 1.0,    // 高亮层透明度
    backgroundAlpha: 0.6,   // 背景层透明度
  },
  
  // 序列动画 - 减少延迟
  sequence: {
    stepDelay: 50,          // 基础延迟（ms）- 从100减少到50
    accelerationFactor: 0.85, // 加速因子 - 从0.9改为0.85，加速更快
    minStepDelay: 30,      // 最小延迟（ms）- 从60减少到30
  },
  
  // 后续效果 - 减少时长
  afterglow: {
    enabled: true,          // 启用余晖效果
    duration: 800,          // 余晖持续时长（ms）- 从1500减少到800
    color: 0xFFE4B5,        // 余晖颜色：暖金色
    alpha: 0.3,             // 余晖透明度
    fadeOutDuration: 400,   // 余晖淡出时长（ms）- 从800减少到400
  },
  
  // 破碎动画配置（3x3区域完成时）
  fragment: {
    enabled: true,          // 启用破碎动画
    scale: 1,             // 动画缩放比例（可以调整大小）
    offsetX: 28,             // X轴位置偏移（像素）
    offsetY: 580,             // Y轴位置偏移（像素）
    frameRate: 45,          // 动画帧率（fps）
    repeat: 0,              // 重复次数（0=播放一次）
  }
};

/**
 * 根据关卡获取完成动画配置
 * @param level 关卡等级
 * @returns 完成动画配置对象
 */
export function getCompletionAnimationConfig(level: GameLevel) {
  return level === GameLevel.LEVEL_2 
    ? COMPLETION_ANIMATION_CONFIG_LEVEL2 
    : COMPLETION_ANIMATION_CONFIG;
}

/**
 * 初始化完成动画颜色（从cell-highlight.png提取中间像素颜色）
 * 同时更新第一关和第二关的配置
 * @param scene Phaser场景
 * @param assetManager AssetManager实例
 */
export function initializeCompletionColors(scene: Scene, assetManager: any): void {
  try {
    const highlightKey = assetManager.getHighlightKey('selected');
    const extractedColor = getCenterPixelColor(scene, highlightKey);
    
    if (extractedColor !== null) {
      // 同时更新第一关和第二关的颜色配置
      COMPLETION_ANIMATION_CONFIG.colors.middle = extractedColor;
      COMPLETION_ANIMATION_CONFIG_LEVEL2.colors.middle = extractedColor;
      console.log(`[CompletionAnimation] 从 ${highlightKey} 提取的颜色: 0x${extractedColor.toString(16).toUpperCase()}，已应用到第一关和第二关配置`);
    } else {
      console.warn('[CompletionAnimation] 无法提取颜色，使用默认金色');
    }
  } catch (error) {
    console.error('[CompletionAnimation] 初始化颜色失败:', error);
  }
}