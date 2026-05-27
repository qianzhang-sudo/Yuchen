import { parseEncodedConfig } from '@/utils/configLoader';
import { generateRandomPuzzle } from '@/utils/puzzleGenerator';
import { getPersistentSelectedLevel } from '@/game/levelSelection';

export interface GameplayConfig {
  stepLimit: number;
  downloadOnLimit: boolean;
}

export interface StepLimitPopupConfig {
  enabled: boolean;
}

export interface SplashScreenConfig {
  enabled: boolean;
}

export interface GuideConfig {
  displayInterval: number;
}

export interface PourPositionConfig {
  x: number;
  y: number;
}

export interface AnimationConfig {
  // 按层配置瓶口位置（数组索引0-3对应第1-4层，从底层开始）
  pourPositionRight?: PourPositionConfig[]; // 向右倒水时各层的瓶口位置
  pourPositionLeft?: PourPositionConfig[];  // 向左倒水时各层的瓶口位置
}

export interface UIConfig {
  stepLimitPopup: StepLimitPopupConfig;
  splashScreen?: SplashScreenConfig;
  guide?: GuideConfig;
  animation?: AnimationConfig;
}

export interface ConfigInstructions {
  gameplay: string;
  layout: string;
  [key: string]: string;
}

export interface PuzzleConfig {
  rows?: number;        // 行数（默认3）
  cols?: number;        // 列数（默认6）
  emptyBottles?: number; // 空瓶子数（默认3）
  bottleScale?: number; // 瓶子缩放比例（默认1.0），相对于当前displaySize的倍数
  rowGap?: number;      // 行间距比例（默认0.037），相对于屏幕高度的比例
}

export interface LayoutConfig {
  bottles: string[][][];
  puzzle?: PuzzleConfig; // 随机谜题配置
}

export interface OutputConfig {
  instructions?: ConfigInstructions;
  gameplay: GameplayConfig;
  ui: UIConfig;
  layout: LayoutConfig;
}

declare global {
  interface Window {
    EMBEDDED_CONFIG?: Record<string, string>;
  }
}

let cachedConfig: OutputConfig | null = null;
let pendingConfigPromise: Promise<OutputConfig> | null = null;

function assertOutputConfig(config: unknown): asserts config is OutputConfig {
  if (!config || typeof config !== 'object') {
    throw new Error('output-config.json 加载失败：未找到配置对象');
  }

  const cfg = config as Record<string, unknown>;

  if (!cfg.gameplay || typeof cfg.gameplay !== 'object') {
    throw new Error('output-config.json 配置无效：缺少 gameplay 配置');
  }

  const gameplay = cfg.gameplay as Record<string, unknown>;
  if (typeof gameplay.stepLimit !== 'number' || Number.isNaN(gameplay.stepLimit)) {
    throw new Error('output-config.json 配置无效：gameplay.stepLimit 必须为数字');
  }
  if (typeof gameplay.downloadOnLimit !== 'boolean') {
    throw new Error('output-config.json 配置无效：gameplay.downloadOnLimit 必须为布尔值');
  }

  if (!cfg.ui || typeof cfg.ui !== 'object') {
    throw new Error('output-config.json 配置无效：缺少 ui 配置');
  }

  const ui = cfg.ui as Record<string, unknown>;
  if (!ui.stepLimitPopup || typeof ui.stepLimitPopup !== 'object') {
    throw new Error('output-config.json 配置无效：缺少 ui.stepLimitPopup 配置');
  }

  const stepLimitPopup = ui.stepLimitPopup as Record<string, unknown>;
  if (typeof stepLimitPopup.enabled !== 'boolean') {
    throw new Error('output-config.json 配置无效：ui.stepLimitPopup.enabled 必须为布尔值');
  }

  if (!cfg.layout || typeof cfg.layout !== 'object') {
    throw new Error('output-config.json 配置无效：缺少 layout 配置');
  }

  const layout = cfg.layout as Record<string, unknown>;
  if (!Array.isArray(layout.bottles)) {
    throw new Error('output-config.json 配置无效：layout.bottles 必须为数组');
  }
}

function loadConfigFromEmbedded(): OutputConfig {
  if (typeof window === 'undefined') {
    throw new Error('output-config.json 加载失败：window 未定义');
  }

  const encoded = window.EMBEDDED_CONFIG;
  if (!encoded) {
    throw new Error('output-config.json 加载失败：未检测到 window.EMBEDDED_CONFIG');
  }

  const parsed = parseEncodedConfig(encoded, 'output-config.json');
  if (!parsed) {
    throw new Error('output-config.json 加载失败：无法解析嵌入配置');
  }

  assertOutputConfig(parsed);
  return parsed;
}

function loadConfigFromDevFileSync(): OutputConfig {
  const request = new XMLHttpRequest();
  request.open('GET', '/src/config/output-config.json', false);
  request.send(null);

  if (request.status < 200 || request.status >= 300) {
    throw new Error(`output-config.json 加载失败：HTTP ${request.status}`);
  }

  try {
    const parsed = JSON.parse(request.responseText);
    assertOutputConfig(parsed);
    return parsed;
  } catch (error) {
    throw new Error(`output-config.json 加载失败：JSON 解析错误 ${(error as Error).message}`);
  }
}

function loadConfigSync(): OutputConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  cachedConfig = import.meta.env.DEV ? loadConfigFromDevFileSync() : loadConfigFromEmbedded();
  return cachedConfig;
}

export function getOutputConfig(): OutputConfig {
  return loadConfigSync();
}

export async function getOutputConfigAsync(): Promise<OutputConfig> {
  if (cachedConfig) {
    return cachedConfig;
  }

  if (pendingConfigPromise) {
    return pendingConfigPromise;
  }

  if (import.meta.env.DEV) {
    pendingConfigPromise = fetch('/src/config/output-config.json')
      .then(response => {
        if (!response.ok) {
          throw new Error(`output-config.json 加载失败：HTTP ${response.status}`);
        }
        return response.json() as Promise<unknown>;
      })
      .then(data => {
        assertOutputConfig(data);
        cachedConfig = data;
        pendingConfigPromise = null;
        return data;
      })
      .catch(error => {
        pendingConfigPromise = null;
        throw error;
      });

    return pendingConfigPromise;
  }

  return loadConfigSync();
}

export function getGameplayConfig(): GameplayConfig {
  return getOutputConfig().gameplay;
}

export function getStepLimitPopupConfig(): StepLimitPopupConfig {
  return getOutputConfig().ui.stepLimitPopup;
}

/** 难度 1/5/9 对应的 puzzle 参数 (rows, cols, emptyBottles) */
const DIFFICULTY_PUZZLE: Record<number, { rows: number; cols: number; emptyBottles: number }> = {
  1: { rows: 2, cols: 3, emptyBottles: 2 },
  5: { rows: 3, cols: 6, emptyBottles: 6 },
  9: { rows: 4, cols: 6, emptyBottles: 4 },
};

export function getLayoutConfig(): LayoutConfig {
  const config = getOutputConfig();
  const puzzleConfig = config.layout?.puzzle || {};
  const difficulty = getPersistentSelectedLevel();
  const diffParams = DIFFICULTY_PUZZLE[difficulty] ?? DIFFICULTY_PUZZLE[5];

  const rows = diffParams.rows;
  const cols = diffParams.cols;
  const emptyBottles = diffParams.emptyBottles;
  const maxLayers = 4;

  const randomPuzzle = generateRandomPuzzle(rows, cols, emptyBottles, maxLayers);

  return {
    bottles: randomPuzzle,
    puzzle: { ...puzzleConfig, rows, cols, emptyBottles },
  };
}

export function getSplashScreenConfig(): SplashScreenConfig {
  const config = getOutputConfig();
  // 默认值为 true，保持向后兼容
  return config.ui.splashScreen || { enabled: true };
}

export function getGuideConfig(): GuideConfig {
  try {
    const config = getOutputConfig();
    return config.ui?.guide || { displayInterval: 5000 };
  } catch (error) {
    console.warn('获取引导配置失败，使用默认值', error);
    return { displayInterval: 5000 };
  }
}

export function getAnimationConfig(): AnimationConfig {
  try {
    const config = getOutputConfig();
    return config.ui?.animation || {};
  } catch (error) {
    console.warn('获取动画配置失败，使用默认值', error);
    return {};
  }
}

export function getPuzzleConfig(): PuzzleConfig {
  try {
    const config = getOutputConfig();
    const puzzleConfig = config.layout?.puzzle || {};
    const difficulty = getPersistentSelectedLevel();
    const diffParams = DIFFICULTY_PUZZLE[difficulty] ?? DIFFICULTY_PUZZLE[5];
    return {
      rows: diffParams.rows,
      cols: diffParams.cols,
      emptyBottles: diffParams.emptyBottles,
      bottleScale: puzzleConfig.bottleScale ?? 1.0,
      rowGap: puzzleConfig.rowGap ?? 0.037,
    };
  } catch (error) {
    console.warn('获取谜题配置失败，使用默认值', error);
    return {
      rows: 3,
      cols: 6,
      emptyBottles: 6,
      bottleScale: 1.0,
      rowGap: 0.037,
    };
  }
}
