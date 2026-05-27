/**
 * SudokuBoard 类型定义和常量
 * 从 SudokuBoard.ts 拆分出来
 */

import { CellData, HighlightType } from '../types/GameTypes';
import { NumberState } from '../managers/AssetManager';
import { NumberSprite } from './NumberSprite';
import { GameObjects } from 'phaser';

export interface BoardEvent {
  type: 'cellClick' | 'cellHover' | 'boardReady';
  data?: any;
}

export interface BoardConfig {
  boardType: '3x3' | '4x4' | '9x9';
  interactive: boolean;
  showHighlights: boolean;
  depth: number;
  cellColors?: Partial<CellColorConfig>;
}

export interface LineStyle {
  width: number;
  color: number;
  alpha: number;
}

export interface BoardMetrics {
  gridSize: number;
  cellSize: { width: number; height: number };
  cellSpacing: number;
  clickableSize: { width: number; height: number };
  hitPadding: { x: number; y: number };
  interactionPadding: { width: number; height: number };
  totalSize: { width: number; height: number };
  lineStyles: {
    border: LineStyle;
    normal: LineStyle;
    group: LineStyle;
  };
  subGridSize: number;
}

export interface CellView {
  container: GameObjects.Container;
  background: GameObjects.Rectangle;
  highlight: GameObjects.Rectangle;
  /** 白格子外围 padding 矩形（在 whiteOverlay 下层，完成时一并淡出） */
  whiteOverlayPadding?: GameObjects.Rectangle;
  whiteOverlay?: GameObjects.Rectangle; // 白色遮罩层（初始显示，完成时消失）
  numberSprite?: NumberSprite;
}

export interface CellColorConfig {
  // 空格背景颜色 - RGBA格式
  empty: string;
  // 预填数字背景颜色 - RGBA格式（使用完全透明）
  preset: string;
  // 正确填写背景颜色 - RGBA格式
  correct: string;
  // 错误填写背景颜色 - RGBA格式
  error: string;
  /** 白格子外围 padding 像素（0 表示不加） */
  whiteOverlayPadding?: number;
  /** 白格子外围 padding 颜色 - RGBA 格式 */
  whiteOverlayPaddingColor?: string;
}

export interface CellErrorAnimationOptions {
  colorTransitionDuration: number;
  scaleUpDuration: number;
  scaleDownDuration: number;
  fadeOutDuration: number;
  scaleMultiplier: number;
  shakeCycles: number;
  shakeStepDuration: number;
  shakeOffsetRatio: number;
  shakeRotationDeg: number;
  backgroundTintInDuration: number;
  backgroundTintOutDuration: number;
  backgroundHighlightAlpha: number;
  scaleUpEase: string;
  scaleDownEase: string;
  fadeOutEase: string;
}

export type TweenLike = Phaser.Tweens.Tween;

export interface CellErrorAnimationHandle {
  tweens: TweenLike[];
  timers: Phaser.Time.TimerEvent[];
  resolve: (() => void) | null;
  restore: () => void;
  tempSprite?: NumberSprite | null;
}

export const BOARD_BACKGROUND_COLOR = 0xe6edf7;

export const DEFAULT_CELL_COLOR_CONFIG: CellColorConfig = {
  empty: "rgba(255, 255, 255, 0)",      // 白色，不透明
  preset: "rgba(255, 255, 255, 0)",     // 白色，不透明（遮盖底层淡蓝色背景）
  correct: "rgba(255, 255, 255, 0)",    // 白色，不透明
  error: "rgba(255, 226, 232, 1)",       // 浅红色，不透明
  whiteOverlayPadding: 2,               // 白格子外围 padding 像素
  whiteOverlayPaddingColor: "rgba(220, 220, 220, 1)"  // 浅灰，可调
};

export const DEFAULT_CELL_ERROR_ANIMATION_CONFIG: CellErrorAnimationOptions = {
  colorTransitionDuration: 100,
  scaleUpDuration: 320,
  scaleDownDuration: 280,
  fadeOutDuration: 400,
  scaleMultiplier: 1.5,
  shakeCycles: 4,
  shakeStepDuration: 80,
  shakeOffsetRatio: 0.06,
  shakeRotationDeg: 6,
  backgroundTintInDuration: 260,
  backgroundTintOutDuration: 340,
  backgroundHighlightAlpha: 1,
  scaleUpEase: 'Back.easeOut',
  scaleDownEase: 'Back.easeIn',
  fadeOutEase: 'Sine.easeInOut'
};

import { CellState } from '../types/GameTypes';

export const NUMBER_STATE_BY_CELL_STATE: Record<CellState, NumberState> = {
  [CellState.EMPTY]: NumberState.DEFAULT,
  [CellState.PRESET]: NumberState.DEFAULT,
  [CellState.CORRECT]: NumberState.CORRECT,
  [CellState.ERROR]: NumberState.ERROR,
  [CellState.SELECTED]: NumberState.SELECTED
};

/**
 * 高亮透明度配置
 * 可以在这里调整各种高亮效果的透明度
 */
export const HIGHLIGHT_ALPHA_CONFIG = {
  SELECTED: 0.6,      // 选中格子的高亮透明度（0.0-1.0）
  RELATED: 1,       // 相关格子（同行/列/子区域）的高亮透明度
  SAME_NUMBER: 0.5,   // 相同数字格子的高亮透明度
  ERROR: 0.75         // 错误格子的高亮透明度
} as const;

export const HIGHLIGHT_STYLE: Record<HighlightType, { color: number; alpha: number }> = {
  [HighlightType.SELECTED]: { color: 0xc1d2ff, alpha: HIGHLIGHT_ALPHA_CONFIG.SELECTED },
  [HighlightType.RELATED]: { color: 0xeeeff4, alpha: HIGHLIGHT_ALPHA_CONFIG.RELATED },
  [HighlightType.SAME_NUMBER]: { color: 0xc6cbe1, alpha: HIGHLIGHT_ALPHA_CONFIG.SAME_NUMBER },
  [HighlightType.ERROR]: { color: 0xffc6d4, alpha: HIGHLIGHT_ALPHA_CONFIG.ERROR }
};

export const DEFAULT_LINE_STYLE: { border: LineStyle; normal: LineStyle; group: LineStyle } = {
  border: { width: 4, color: 0x7282a6, alpha: 1 },
  normal: { width: 1, color: 0x9aa6c2, alpha: 1 },
  group: { width: 3, color: 0x7282a6, alpha: 1 }
};

export const SUBGRID_UNIT = {
  '3x3': 3,
  '4x4': 2,
  '9x9': 3
} as const;

export const CELL_VALUE_MIN = 1;
export const CELL_VALUE_MAX = 9;

/**
 * 统一变量的克隆，避免外部修改内部状态
 */
export function cloneCellData(cell: CellData): CellData {
  return {
    position: { ...cell.position },
    value: cell.value,
    solution: cell.solution,
    state: cell.state,
    isPreset: cell.isPreset,
    highlightType: cell.highlightType
  };
}
