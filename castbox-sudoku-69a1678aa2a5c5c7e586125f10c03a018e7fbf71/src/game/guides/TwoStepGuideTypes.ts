/**
 * 两步式引导系统的类型定义
 * 
 * 提取自 TwoStepGuideController.ts
 * 包含所有枚举、接口和类型定义
 */

import { Scene } from 'phaser';
import { CellPosition, Coordinates } from '../types/GameTypes';
import { InactivityDetector } from './InactivityDetector';
import { GuidePositionCalculator } from './GuidePositionCalculator';
import { getGuideGestureInterval } from '../../utils/outputConfigLoader';

/**
 * 两步式引导状态
 */
export enum TwoStepGuideState {
  /** 空闲状态 */
  IDLE = 'IDLE',
  /** 步骤1准备中 */
  STEP1_PREPARING = 'STEP1_PREPARING',
  /** 步骤1显示中 */
  STEP1_SHOWING = 'STEP1_SHOWING',
  /** 步骤1等待用户点击 */
  STEP1_WAITING = 'STEP1_WAITING',
  /** 步骤1隐藏中 */
  STEP1_HIDING = 'STEP1_HIDING',
  /** 步骤2准备中 */
  STEP2_PREPARING = 'STEP2_PREPARING',
  /** 步骤2显示中 */
  STEP2_SHOWING = 'STEP2_SHOWING',
  /** 步骤2等待用户点击 */
  STEP2_WAITING = 'STEP2_WAITING',
  /** 步骤2隐藏中 */
  STEP2_HIDING = 'STEP2_HIDING',
  /** 完成 */
  COMPLETED = 'COMPLETED'
}

/**
 * 步骤1引导数据
 */
export interface Step1GuideData {
  /** 目标格子位置 */
  targetCell: CellPosition;
  /** 气泡位置 */
  bubblePosition: Coordinates;
  /** 手指位置 */
  fingerPosition: Coordinates;
  /** 目标中心位置 */
  targetPosition: Coordinates;
}

/**
 * 步骤2引导数据
 */
export interface Step2GuideData {
  /** 目标数字 */
  targetNumber: number;
  /** 气泡位置 */
  bubblePosition: Coordinates;
  /** 手指位置 */
  fingerPosition: Coordinates;
  /** 目标中心位置 */
  targetPosition: Coordinates;
}

/**
 * 两步式引导上下文
 */
export interface TwoStepGuideContext {
  /** 当前状态 */
  currentState: TwoStepGuideState;
  /** 步骤1数据 */
  step1Data: Step1GuideData | null;
  /** 步骤2数据 */
  step2Data: Step2GuideData | null;
  /** 无操作检测器 */
  inactivityDetector: InactivityDetector;
  /** 位置计算器 */
  positionCalculator: GuidePositionCalculator;
  /** 场景引用 */
  scene: Scene;
  /** 配置 */
  config: TwoStepGuideConfig;
}

/**
 * 两步式引导配置
 */
export interface TwoStepGuideConfig {
  /** 是否在游戏开始时显示 */
  showOnGameStart: boolean;
  /** 无操作超时时间（毫秒） */
  inactivityTimeout: number;
  /** 气泡图片key */
  bubbleImage: string;
  /** 手指图片key */
  fingerImage: string;
  /** 用户操作后是否自动隐藏 */
  autoHideOnAction: boolean;
  /** 无操作后是否自动重新显示 */
  autoReshowOnInactivity: boolean;
  /** 调试模式 */
  debugMode?: boolean;
}

/**
 * 创建默认配置（工厂函数）
 * 在调用时获取配置值，确保配置已加载
 */
export function createDefaultTwoStepGuideConfig(): TwoStepGuideConfig {
  return {
    showOnGameStart: true,
    inactivityTimeout: getGuideGestureInterval(),
    bubbleImage: 'select',
    fingerImage: 'finger',
    autoHideOnAction: true,
    autoReshowOnInactivity: true,
    debugMode: false
  };
}

/**
 * 状态转换映射表
 * 定义每个状态允许转换到的目标状态
 */
export const STATE_TRANSITIONS: { [key in TwoStepGuideState]?: TwoStepGuideState[] } = {
  [TwoStepGuideState.IDLE]: [TwoStepGuideState.STEP1_PREPARING],
  [TwoStepGuideState.STEP1_PREPARING]: [TwoStepGuideState.STEP1_SHOWING, TwoStepGuideState.IDLE],
  [TwoStepGuideState.STEP1_SHOWING]: [TwoStepGuideState.STEP1_WAITING, TwoStepGuideState.STEP2_PREPARING],
  [TwoStepGuideState.STEP1_WAITING]: [TwoStepGuideState.STEP1_HIDING, TwoStepGuideState.IDLE],
  [TwoStepGuideState.STEP1_HIDING]: [TwoStepGuideState.STEP2_PREPARING],
  [TwoStepGuideState.STEP2_PREPARING]: [TwoStepGuideState.STEP2_SHOWING, TwoStepGuideState.IDLE],
  [TwoStepGuideState.STEP2_SHOWING]: [TwoStepGuideState.STEP2_WAITING],
  [TwoStepGuideState.STEP2_WAITING]: [TwoStepGuideState.STEP2_HIDING, TwoStepGuideState.IDLE],
  [TwoStepGuideState.STEP2_HIDING]: [TwoStepGuideState.COMPLETED],
  [TwoStepGuideState.COMPLETED]: [TwoStepGuideState.IDLE]
};
