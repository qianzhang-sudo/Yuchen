/**
 * 选关页配置 - 与 ballsort Config.UI_CONFIG.LEVEL_SELECT 结构一致
 * 从 output-config.json 的 levelSelect 节点加载
 */

export interface LevelSelectConfigType {
  /** 选关页 Game Icon 图片路径，相对于 src/assets/，如 "icon.png" */
  ICON_PATH?: string;
  LOGO_SCALE?: number;
  LOGO_OFFSET_X?: number;
  LOGO_OFFSET_Y?: number;
  /** left-section 整体水平偏移 px（竖屏） */
  LEFT_SECTION_OFFSET_X_PORTRAIT?: number;
  /** left-section 整体水平偏移，0-1 小数，landscape 屏宽比例（横屏） */
  LEFT_SECTION_OFFSET_X_LANDSCAPE?: number;
  /** @deprecated 旧版，仅作用于 landscape，0-1 屏宽比例 */
  LEFT_SECTION_OFFSET_X?: number;
  /** right-section 整体水平偏移 px（竖屏，正值向右） */
  RIGHT_SECTION_OFFSET_X_PORTRAIT?: number;
  /** right-section 整体水平偏移 px（横屏，正值向右） */
  RIGHT_SECTION_OFFSET_X_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  RIGHT_SECTION_OFFSET_X?: number;
  PREVIEW_WIDTH_RATIO_PORTRAIT?: number;
  PREVIEW_WIDTH_RATIO_LANDSCAPE?: number;
  /** 0-1 小数，预览高度 = 屏幕高度 × 此值 */
  PREVIEW_HEIGHT_PORTRAIT?: number;
  /** 0-1 小数，预览高度 = 屏幕高度 × 此值 */
  PREVIEW_HEIGHT_LANDSCAPE?: number;
  PREVIEW_BORDER_WIDTH?: number;
  PREVIEW_BORDER_COLOR?: string;
  PREVIEW_BORDER_RADIUS?: number;
  /** 游戏标题（如 Arrow Puzzle）文字颜色 */
  GAME_TITLE_COLOR?: string;
  /** PLAY NOW 按钮文字颜色 */
  PLAY_NOW_TEXT_COLOR?: string;
  /** Choose the next level 文字颜色 */
  CHOOSE_TEXT_COLOR?: string;
  /** 游戏标题（如 Arrow Puzzle）字号 vmin */
  GAME_TITLE_FONT_SIZE?: number;
  /** 游戏标题竖屏字号 vmin */
  GAME_TITLE_FONT_SIZE_PORTRAIT?: number;
  /** 游戏标题字体 */
  GAME_TITLE_FONT_FAMILY?: string;
  /** Choose the next level 字号 vmin */
  CHOOSE_TEXT_FONT_SIZE?: number;
  /** Choose the next level 字体 */
  CHOOSE_TEXT_FONT_FAMILY?: string;
  /** Choose the next level 图片宽度 vmin（竖屏） */
  CHOOSE_IMAGE_WIDTH_PORTRAIT?: number;
  /** Choose the next level 图片宽度 vmin（横屏） */
  CHOOSE_IMAGE_WIDTH_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  CHOOSE_IMAGE_WIDTH?: number;
  /** Choose the next level Y 偏移 px（竖屏，正值向下） */
  CHOOSE_OFFSET_Y_PORTRAIT?: number;
  /** Choose the next level Y 偏移 px（横屏，正值向下） */
  CHOOSE_OFFSET_Y_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  CHOOSE_OFFSET_Y?: number;
  /** PLAY NOW 字号 vmin（竖屏） */
  PLAY_NOW_TEXT_FONT_SIZE_PORTRAIT?: number;
  /** PLAY NOW 字号 vmin（横屏） */
  PLAY_NOW_TEXT_FONT_SIZE_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  PLAY_NOW_TEXT_FONT_SIZE?: number;
  /** PLAY NOW 按钮宽度，0-1 小数，屏宽比例（竖屏） */
  PLAY_NOW_BUTTON_WIDTH_PORTRAIT?: number;
  /** PLAY NOW 按钮宽度，0-1 小数，屏宽比例（横屏） */
  PLAY_NOW_BUTTON_WIDTH_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  PLAY_NOW_BUTTON_WIDTH?: number;
  /** PLAY NOW 按钮 Y 偏移 px（竖屏，正值向下） */
  PLAY_NOW_OFFSET_Y_PORTRAIT?: number;
  /** PLAY NOW 按钮 Y 偏移 px（横屏，正值向下） */
  PLAY_NOW_OFFSET_Y_LANDSCAPE?: number;
  /** @deprecated 旧版，迁移时用作 portrait/landscape 的 fallback */
  PLAY_NOW_OFFSET_Y?: number;
  /** PLAY NOW 字体 */
  PLAY_NOW_TEXT_FONT_FAMILY?: string;
  /** PLAY NOW 按钮放大缩小循环动画 */
  PLAY_NOW_BREATH?: {
    enabled?: boolean;
    scale?: number;
    durationMs?: number;
  };
  HAND_ANIMATION?: {
    moveDuration?: number;
    waitAfterMove?: number;
    tapDuration?: number;
    idleDuration?: number;
    handTapDuration?: number;
    handMoveTransition?: number;
    offsetX?: number;
    offsetY?: number;
  };
}

interface StoredConfig {
  LEVEL_SELECT: LevelSelectConfigType;
  HAND_ANIMATION: NonNullable<LevelSelectConfigType['HAND_ANIMATION']>;
}

const defaultConfig: StoredConfig = {
  LEVEL_SELECT: {
    LOGO_SCALE: 1.08,
    LOGO_OFFSET_X: 0,
    LOGO_OFFSET_Y: 0,
    LEFT_SECTION_OFFSET_X_PORTRAIT: 0,
    LEFT_SECTION_OFFSET_X_LANDSCAPE: 0,
    RIGHT_SECTION_OFFSET_X_PORTRAIT: 0,
    RIGHT_SECTION_OFFSET_X_LANDSCAPE: 0,
    PREVIEW_WIDTH_RATIO_PORTRAIT: 0.25,
    PREVIEW_WIDTH_RATIO_LANDSCAPE: 0.15,
    PREVIEW_HEIGHT_PORTRAIT: 0.15,
    PREVIEW_HEIGHT_LANDSCAPE: 0.23,
    PREVIEW_BORDER_WIDTH: 4,
    PREVIEW_BORDER_COLOR: '#ffffff',
    PREVIEW_BORDER_RADIUS: 8,
    GAME_TITLE_COLOR: '#000000',
    PLAY_NOW_TEXT_COLOR: '#ffffff',
    CHOOSE_TEXT_COLOR: '#000000',
    GAME_TITLE_FONT_SIZE: 7,
    GAME_TITLE_FONT_SIZE_PORTRAIT: 6,
    GAME_TITLE_FONT_FAMILY: 'system-ui, sans-serif',
    CHOOSE_TEXT_FONT_SIZE: 3.5,
    CHOOSE_TEXT_FONT_FAMILY: 'system-ui, sans-serif',
    CHOOSE_IMAGE_WIDTH_PORTRAIT: 45,
    CHOOSE_IMAGE_WIDTH_LANDSCAPE: 35,
    CHOOSE_OFFSET_Y_PORTRAIT: 0,
    CHOOSE_OFFSET_Y_LANDSCAPE: 0,
    PLAY_NOW_TEXT_FONT_SIZE_PORTRAIT: 6,
    PLAY_NOW_TEXT_FONT_SIZE_LANDSCAPE: 4,
    PLAY_NOW_BUTTON_WIDTH_PORTRAIT: 0.45,
    PLAY_NOW_BUTTON_WIDTH_LANDSCAPE: 0.25,
    PLAY_NOW_OFFSET_Y_PORTRAIT: 0,
    PLAY_NOW_OFFSET_Y_LANDSCAPE: 0,
    PLAY_NOW_TEXT_FONT_FAMILY: 'system-ui, sans-serif',
    PLAY_NOW_BREATH: { enabled: true, scale: 1.08, durationMs: 1200 },
  },
  HAND_ANIMATION: {
    moveDuration: 600,
    waitAfterMove: 400,
    tapDuration: 500,
    idleDuration: 500,
    handTapDuration: 0.32,
    handMoveTransition: 0.9,
    offsetX: 0.82,
    offsetY: 0.78,
  },
};

let _cfg = { ...defaultConfig };

function deepMerge<T extends object>(target: T, source: Partial<T>): T {
  const result = { ...target };
  for (const key in source) {
    if (source[key] !== undefined) {
      const targetVal = (target as Record<string, unknown>)[key];
      const sourceVal = source[key];
      if (
        sourceVal !== null &&
        typeof sourceVal === 'object' &&
        !Array.isArray(sourceVal) &&
        targetVal !== null &&
        typeof targetVal === 'object' &&
        !Array.isArray(targetVal)
      ) {
        (result as Record<string, unknown>)[key] = deepMerge(
          targetVal as object,
          sourceVal as object
        );
      } else {
        (result as Record<string, unknown>)[key] = sourceVal;
      }
    }
  }
  return result;
}

/** 运行时初始化配置，LevelSelect 加载 output-config 后调用 */
export function initLevelSelectConfig(config: LevelSelectConfigType | null | undefined): void {
  if (!config) return;
  const { HAND_ANIMATION: handAnim, ...levelSelect } = config;
  _cfg = deepMerge(_cfg, {
    LEVEL_SELECT: deepMerge(_cfg.LEVEL_SELECT, levelSelect),
    HAND_ANIMATION: handAnim ? deepMerge(_cfg.HAND_ANIMATION, handAnim) : _cfg.HAND_ANIMATION,
  });
  // 当 config 未提供 PORTRAIT/LANDSCAPE 时，用 fallback。LEFT_SECTION_OFFSET_X 仅作用于 landscape，portrait 保持 0
  const ls = _cfg.LEVEL_SELECT as Record<string, unknown>;
  const leftFallback = levelSelect.LEFT_SECTION_OFFSET_X;
  if (leftFallback !== undefined && !('LEFT_SECTION_OFFSET_X_LANDSCAPE' in levelSelect)) {
    ls.LEFT_SECTION_OFFSET_X_LANDSCAPE = leftFallback;
  }
  const rightFallback = levelSelect.RIGHT_SECTION_OFFSET_X;
  if (rightFallback !== undefined) {
    if (!('RIGHT_SECTION_OFFSET_X_PORTRAIT' in levelSelect)) ls.RIGHT_SECTION_OFFSET_X_PORTRAIT = rightFallback;
    if (!('RIGHT_SECTION_OFFSET_X_LANDSCAPE' in levelSelect)) ls.RIGHT_SECTION_OFFSET_X_LANDSCAPE = rightFallback;
  }
  const chooseOffsetYFallback = levelSelect.CHOOSE_OFFSET_Y;
  if (chooseOffsetYFallback !== undefined) {
    if (!('CHOOSE_OFFSET_Y_PORTRAIT' in levelSelect)) ls.CHOOSE_OFFSET_Y_PORTRAIT = chooseOffsetYFallback;
    if (!('CHOOSE_OFFSET_Y_LANDSCAPE' in levelSelect)) ls.CHOOSE_OFFSET_Y_LANDSCAPE = chooseOffsetYFallback;
  }
  const playNowWidthFallback = levelSelect.PLAY_NOW_BUTTON_WIDTH;
  if (playNowWidthFallback !== undefined) {
    if (!('PLAY_NOW_BUTTON_WIDTH_PORTRAIT' in levelSelect)) ls.PLAY_NOW_BUTTON_WIDTH_PORTRAIT = playNowWidthFallback;
    if (!('PLAY_NOW_BUTTON_WIDTH_LANDSCAPE' in levelSelect)) ls.PLAY_NOW_BUTTON_WIDTH_LANDSCAPE = playNowWidthFallback;
  }
}

/** 选关页配置（与 ballsort Config.UI_CONFIG 结构一致） */
export const Config = {
  get UI_CONFIG() {
    return {
      get LEVEL_SELECT() {
        return _cfg.LEVEL_SELECT;
      },
      get HAND_ANIMATION() {
        return _cfg.HAND_ANIMATION;
      },
    };
  },
};
