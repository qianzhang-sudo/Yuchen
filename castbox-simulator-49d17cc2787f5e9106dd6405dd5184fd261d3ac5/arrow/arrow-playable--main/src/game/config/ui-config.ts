/**
 * UI/动画配置 - 从 output-config.json 的 ui 节点读取
 */

import { getOutputConfigAsync, getOutputConfigValue } from '../../utils/outputConfigLoader';

export interface UIAnimationConfig {
  flyOutDurationMs: number;
  arrowShineRedDurationMs: number;
  ctaBreathScale: number;
  ctaBreathDurationMs: number;
  ctaHoverScale: number;
  guideHandScale: number;
  guideHandEntranceDurationMs: number;
  guideHandPressDurationMs: number;
  guideHandPressScale: number;
  guideHandRestoreDurationMs: number;
  guideHandRestoreScale: number;
  guideHandLoopDelayMs: number;
  guideHandOffsetY: number;
  guideHandPressOffsetY: number;
}

export interface UIWinOverlayConfig {
  alpha: number;
  fontSize: string;
  color: string;
  stroke: string;
  strokeThickness: number;
}

export interface UILayoutConfig {
  paddingX: number;
  paddingTop: number;
  paddingBottom: number;
  maxCellSize: number;
  minCellSize: number;
  landscapeArrowAreaHeight: number;
  landscapePuzzleWidthRatio: number;
  zoomBarWidth: number;
  zoomStep: number;
}

export interface UIZoomBarConfig {
  barX: number;
  barHeight: number;
  btnSize: number;
  btnMargin: number;
  trackGap: number;
  thumbR: number;
}

export interface UIConfig {
  animation: UIAnimationConfig;
  winOverlay: UIWinOverlayConfig;
  layout: UILayoutConfig;
  zoomBar: UIZoomBarConfig;
}

const DEFAULT_ANIMATION: UIAnimationConfig = {
  flyOutDurationMs: 500,
  arrowShineRedDurationMs: 100,
  ctaBreathScale: 1.08,
  ctaBreathDurationMs: 1200,
  ctaHoverScale: 1.05,
  guideHandScale: 0.8,
  guideHandEntranceDurationMs: 600,
  guideHandPressDurationMs: 280,
  guideHandPressScale: 0.75,
  guideHandRestoreDurationMs: 180,
  guideHandRestoreScale: 0.8,
  guideHandLoopDelayMs: 600,
  guideHandOffsetY: -80,
  guideHandPressOffsetY: 25,
};

const DEFAULT_WIN_OVERLAY: UIWinOverlayConfig = {
  alpha: 0.4,
  fontSize: '64px',
  color: '#FFD700',
  stroke: '#000000',
  strokeThickness: 4,
};

const DEFAULT_LAYOUT: UILayoutConfig = {
  paddingX: 40,
  paddingTop: 160,
  paddingBottom: 140,
  maxCellSize: 100,
  minCellSize: 16,
  landscapeArrowAreaHeight: 900,
  landscapePuzzleWidthRatio: 2 / 3,
  zoomBarWidth: 56,
  zoomStep: 0.25,
};

const DEFAULT_ZOOM_BAR: UIZoomBarConfig = {
  barX: 1700,
  barHeight: 720,
  btnSize: 48,
  btnMargin: 12,
  trackGap: 24,
  thumbR: 14,
};

function mergeAnimation(raw: unknown): UIAnimationConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ANIMATION };
  const o = raw as Record<string, unknown>;
  return {
    flyOutDurationMs: typeof o.flyOutDurationMs === 'number' ? o.flyOutDurationMs : DEFAULT_ANIMATION.flyOutDurationMs,
    arrowShineRedDurationMs: typeof o.arrowShineRedDurationMs === 'number' ? o.arrowShineRedDurationMs : DEFAULT_ANIMATION.arrowShineRedDurationMs,
    ctaBreathScale: typeof o.ctaBreathScale === 'number' ? o.ctaBreathScale : DEFAULT_ANIMATION.ctaBreathScale,
    ctaBreathDurationMs: typeof o.ctaBreathDurationMs === 'number' ? o.ctaBreathDurationMs : DEFAULT_ANIMATION.ctaBreathDurationMs,
    ctaHoverScale: typeof o.ctaHoverScale === 'number' ? o.ctaHoverScale : DEFAULT_ANIMATION.ctaHoverScale,
    guideHandScale: typeof o.guideHandScale === 'number' ? o.guideHandScale : DEFAULT_ANIMATION.guideHandScale,
    guideHandEntranceDurationMs: typeof o.guideHandEntranceDurationMs === 'number' ? o.guideHandEntranceDurationMs : DEFAULT_ANIMATION.guideHandEntranceDurationMs,
    guideHandPressDurationMs: typeof o.guideHandPressDurationMs === 'number' ? o.guideHandPressDurationMs : DEFAULT_ANIMATION.guideHandPressDurationMs,
    guideHandPressScale: typeof o.guideHandPressScale === 'number' ? o.guideHandPressScale : DEFAULT_ANIMATION.guideHandPressScale,
    guideHandRestoreDurationMs: typeof o.guideHandRestoreDurationMs === 'number' ? o.guideHandRestoreDurationMs : DEFAULT_ANIMATION.guideHandRestoreDurationMs,
    guideHandRestoreScale: typeof o.guideHandRestoreScale === 'number' ? o.guideHandRestoreScale : DEFAULT_ANIMATION.guideHandRestoreScale,
    guideHandLoopDelayMs: typeof o.guideHandLoopDelayMs === 'number' ? o.guideHandLoopDelayMs : DEFAULT_ANIMATION.guideHandLoopDelayMs,
    guideHandOffsetY: typeof o.guideHandOffsetY === 'number' ? o.guideHandOffsetY : DEFAULT_ANIMATION.guideHandOffsetY,
    guideHandPressOffsetY: typeof o.guideHandPressOffsetY === 'number' ? o.guideHandPressOffsetY : DEFAULT_ANIMATION.guideHandPressOffsetY,
  };
}

function mergeWinOverlay(raw: unknown): UIWinOverlayConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WIN_OVERLAY };
  const o = raw as Record<string, unknown>;
  return {
    alpha: typeof o.alpha === 'number' ? o.alpha : DEFAULT_WIN_OVERLAY.alpha,
    fontSize: typeof o.fontSize === 'string' ? o.fontSize : DEFAULT_WIN_OVERLAY.fontSize,
    color: typeof o.color === 'string' ? o.color : DEFAULT_WIN_OVERLAY.color,
    stroke: typeof o.stroke === 'string' ? o.stroke : DEFAULT_WIN_OVERLAY.stroke,
    strokeThickness: typeof o.strokeThickness === 'number' ? o.strokeThickness : DEFAULT_WIN_OVERLAY.strokeThickness,
  };
}

function mergeLayout(raw: unknown): UILayoutConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_LAYOUT };
  const o = raw as Record<string, unknown>;
  return {
    paddingX: typeof o.paddingX === 'number' ? o.paddingX : DEFAULT_LAYOUT.paddingX,
    paddingTop: typeof o.paddingTop === 'number' ? o.paddingTop : DEFAULT_LAYOUT.paddingTop,
    paddingBottom: typeof o.paddingBottom === 'number' ? o.paddingBottom : DEFAULT_LAYOUT.paddingBottom,
    maxCellSize: typeof o.maxCellSize === 'number' ? o.maxCellSize : DEFAULT_LAYOUT.maxCellSize,
    minCellSize: typeof o.minCellSize === 'number' ? o.minCellSize : DEFAULT_LAYOUT.minCellSize,
    landscapeArrowAreaHeight: typeof o.landscapeArrowAreaHeight === 'number' ? o.landscapeArrowAreaHeight : DEFAULT_LAYOUT.landscapeArrowAreaHeight,
    landscapePuzzleWidthRatio: typeof o.landscapePuzzleWidthRatio === 'number' ? o.landscapePuzzleWidthRatio : DEFAULT_LAYOUT.landscapePuzzleWidthRatio,
    zoomBarWidth: typeof o.zoomBarWidth === 'number' ? o.zoomBarWidth : DEFAULT_LAYOUT.zoomBarWidth,
    zoomStep: typeof o.zoomStep === 'number' ? o.zoomStep : DEFAULT_LAYOUT.zoomStep,
  };
}

function mergeZoomBar(raw: unknown): UIZoomBarConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_ZOOM_BAR };
  const o = raw as Record<string, unknown>;
  return {
    barX: typeof o.barX === 'number' ? o.barX : DEFAULT_ZOOM_BAR.barX,
    barHeight: typeof o.barHeight === 'number' ? o.barHeight : DEFAULT_ZOOM_BAR.barHeight,
    btnSize: typeof o.btnSize === 'number' ? o.btnSize : DEFAULT_ZOOM_BAR.btnSize,
    btnMargin: typeof o.btnMargin === 'number' ? o.btnMargin : DEFAULT_ZOOM_BAR.btnMargin,
    trackGap: typeof o.trackGap === 'number' ? o.trackGap : DEFAULT_ZOOM_BAR.trackGap,
    thumbR: typeof o.thumbR === 'number' ? o.thumbR : DEFAULT_ZOOM_BAR.thumbR,
  };
}

export const DEFAULT_UI_CONFIG: UIConfig = {
  animation: { ...DEFAULT_ANIMATION },
  winOverlay: { ...DEFAULT_WIN_OVERLAY },
  layout: { ...DEFAULT_LAYOUT },
  zoomBar: { ...DEFAULT_ZOOM_BAR },
};

export function getUiConfigSync(): UIConfig {
  const raw = getOutputConfigValue<unknown>('ui');
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UI_CONFIG };
  const o = raw as Record<string, unknown>;
  return {
    animation: mergeAnimation(o.animation),
    winOverlay: mergeWinOverlay(o.winOverlay),
    layout: mergeLayout(o.layout),
    zoomBar: mergeZoomBar(o.zoomBar),
  };
}

export async function getUiConfigAsync(): Promise<UIConfig> {
  const config = await getOutputConfigAsync();
  const raw = config?.ui;
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_UI_CONFIG };
  const o = raw as Record<string, unknown>;
  return {
    animation: mergeAnimation(o.animation),
    winOverlay: mergeWinOverlay(o.winOverlay),
    layout: mergeLayout(o.layout),
    zoomBar: mergeZoomBar(o.zoomBar),
  };
}
