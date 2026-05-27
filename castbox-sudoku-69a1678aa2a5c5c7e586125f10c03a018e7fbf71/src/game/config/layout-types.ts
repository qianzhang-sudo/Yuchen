/**
 * UI布局配置类型定义
 * 
 * 定义统一的UI布局配置接口和类型
 * 支持横竖屏分离配置
 * 
 * @author 开发者
 * @date 2025-09-03
 */

/**
 * 位置坐标接口
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * 缩放比例接口
 */
export interface Scale {
  x: number;
  y: number;
}

/**
 * 尺寸接口
 */
export interface Size {
  width: number;
  height: number;
}

/**
 * 文字样式配置接口
 */
export interface TextStyleConfig {
  /** 字体大小 */
  fontSize?: string | number;
  /** 字体族 */
  fontFamily?: string;
  /** 字体颜色 */
  color?: string;
  /** 字体样式 */
  fontStyle?: string;
  /** 字体粗细 */
  fontWeight?: string | number;
  /** 对齐方式 */
  align?: 'left' | 'center' | 'right';
  /** 文字内容 */
  text?: string;
}

/**
 * UI元素配置接口
 */
export interface UIElementConfig {
  /** 位置坐标 */
  position: Position;
  /** 缩放比例（可以是数字或对象） */
  scale?: Scale | number;
  /** 字体大小（适用于文字元素） */
  fontSize?: number;
  /** 透明度 */
  alpha?: number;
  /** 旋转角度 */
  rotation?: number;
  /** 元素尺寸 */
  size?: Size;
  /** 是否可见 */
  visible?: boolean;
  /** 深度层级 */
  depth?: number;
  /** 文字样式配置（适用于文字元素） */
  textStyle?: TextStyleConfig;
}

/**
 * 方向布局配置接口
 */
export interface OrientationLayout {
  [elementName: string]: UIElementConfig;
}

/**
 * 完整UI布局配置接口
 */
export interface UILayoutConfig {
  /** 横屏布局 */
  landscape: OrientationLayout;
  /** 竖屏布局 */
  portrait: OrientationLayout;
}

/**
 * 棋盘配置接口
 */
export interface BoardLayoutConfig {
  /** 3x3棋盘配置 */
  board3x3: UIElementConfig;
  /** 9x9棋盘配置 */
  board9x9: UIElementConfig;
  /** 单元格尺寸 */
  cellSize: Size;
  /** 单元格间距 */
  cellSpacing: number;
  /** 网格偏移 */
  gridOffset: Position;
}

/**
 * 网格线样式配置接口
 */
export interface GridLineStyle {
  /** 线宽 */
  width: number;
  /** 颜色 */
  color: number;
  /** 透明度 */
  alpha: number;
}

/**
 * 网格样式配置接口
 */
export interface GridStyleConfig {
  /** 普通网格线样式 */
  normalLine: GridLineStyle;
  /** 分组线样式（3x3分组） */
  groupLine: GridLineStyle;
  /** 外边框样式 */
  border: GridLineStyle;
}

/**
 * 棋盘网格配置接口（扩展原有配置）
 */
export interface ExtendedBoardLayoutConfig extends BoardLayoutConfig {
  /** 网格样式配置 */
  gridStyle: GridStyleConfig;
}

/**
 * 数字选择器配置接口
 */
export interface NumberSelectorLayoutConfig {
  /** 位置配置 */
  position: Position;
  /** 整体尺寸 */
  totalSize: Size;
  /** 单个数字尺寸 */
  singleSize: Size;
  /** 数字间距 */
  spacing: number;
  /** 数字数量 */
  count: number;
  /** 布局类型 */
  layout?: 'horizontal' | 'grid';
  /** 整体缩放 */
  scale?: number;
  /** 数字缩放 */
  numberScale?: number;
  /** 字体大小 */
  fontSize?: number;
  /** 深度层级 */
  depth?: number;
  /** 是否可见 */
  visible?: boolean;
  /** 是否启用拖拽 */
  enableDrag?: boolean;
  /** 动画配置 */
  animationConfig?: {
    enableEntrance?: boolean;
    enableStateChange?: boolean;
    duration?: number;
  };
}

/**
 * 方向特殊配置接口
 */
export interface OrientationSpecialConfig {
  /** 棋盘特殊配置 */
  boardConfig?: BoardLayoutConfig;
  /** 数字选择器特殊配置 */
  numberSelectorConfig?: NumberSelectorLayoutConfig;
}

/**
 * 扩展的UI布局配置（包含特殊元素）
 */
export interface ExtendedUILayoutConfig extends UILayoutConfig {
  landscape: OrientationLayout;
  portrait: OrientationLayout;
  /** 特殊配置（已废弃，配置已合并到主配置中） */
  specialConfigs?: {
    landscape: OrientationSpecialConfig;
    portrait: OrientationSpecialConfig;
  };
}

/**
 * 画布配置接口
 */
export interface CanvasConfig {
  /** 画布尺寸 */
  size: Size;
  /** 中心点X坐标 */
  centerX: number;
  /** 中心点Y坐标 */
  centerY?: number;
  /** 安全边距 */
  safeMargin: number;
}

/**
 * 动画配置接口
 */
export interface AnimationConfig {
  /** 缩放动画配置 */
  scale?: {
    from: number;
    to: number;
    duration: number;
    ease?: string;
  };
  /** 淡入淡出动画配置 */
  alpha?: {
    from: number;
    to: number;
    duration: number;
    ease?: string;
  };
  /** 位置移动动画配置 */
  position?: {
    from: Position;
    to: Position;
    duration: number;
    ease?: string;
  };
}

/**
 * 响应式配置接口
 */
export interface ResponsiveConfig {
  /** 是否启用响应式 */
  enabled: boolean;
  /** 响应式断点 */
  breakpoints?: {
    landscape: Size;
    portrait: Size;
  };
  /** 响应式适配规则 */
  adaptationRules?: {
    scaleWithScreen?: boolean;
    maintainAspectRatio?: boolean;
    centerOnResize?: boolean;
  };
}

/**
 * 布局验证配置接口
 */
export interface LayoutValidationConfig {
  /** 是否启用验证 */
  enabled: boolean;
  /** 边界检查 */
  boundaryCheck?: boolean;
  /** 重叠检查 */
  overlapCheck?: boolean;
  /** 最小尺寸检查 */
  minSizeCheck?: boolean;
}

/**
 * 调试配置接口
 */
export interface DebugConfig {
  /** 是否显示调试信息 */
  showDebugInfo?: boolean;
  /** 是否显示边界框 */
  showBounds?: boolean;
  /** 是否显示中心点 */
  showCenterPoints?: boolean;
  /** 调试颜色 */
  debugColor?: string;
}

/**
 * 主布局配置接口
 */
export interface MasterLayoutConfig {
  /** UI元素布局配置 */
  ui: ExtendedUILayoutConfig;
  /** 画布配置 */
  canvas: {
    landscape: CanvasConfig;
    portrait: CanvasConfig;
  };
  /** 动画配置 */
  animations?: {
    [elementName: string]: AnimationConfig;
  };
  /** 响应式配置 */
  responsive?: ResponsiveConfig;
  /** 验证配置 */
  validation?: LayoutValidationConfig;
  /** 调试配置 */
  debug?: DebugConfig;
}

/**
 * 配置选项类型
 */
export type ConfigurationOptions = Partial<MasterLayoutConfig>;

/**
 * 元素标识符类型
 */
export type ElementIdentifier = string;

/**
 * 布局操作类型
 */
export type LayoutOperation = 'create' | 'update' | 'delete' | 'move' | 'resize' | 'scale';

/**
 * 布局事件类型
 */
export interface LayoutEvent {
  type: LayoutOperation;
  elementId: ElementIdentifier;
  config?: UIElementConfig;
  timestamp: number;
}

/**
 * 布局元素类型枚举
 */
export enum LayoutElement {
  // 标题区域
  TITLE_LEVEL1 = 'title-level1',
  TITLE_TRANSITION = 'title-transition',
  TITLE_LEVEL2 = 'title-level2',
  STAR_BOARD = 'star-board',
  
  // 游戏区域
  BOARD_3X3 = 'board-3x3',
  BOARD_4X4 = 'board-4x4',
  BOARD_9X9 = 'board-9x9',
  NUMBER_SELECTOR = 'number-selector',
  
  // UI区域
  PRODUCT_INFO = 'product-info',
  JUMP_BUTTON = 'jump-button',
  
  // 背景
  BACKGROUND = 'background'
}

/**
 * 星星分数系统配置接口
 */
export interface StarBoardConfig extends UIElementConfig {
  // 基础配置
  initialStars: number;
  maxStars: number;
  showScore: boolean;
  initialScore?: number;
  
  // 星星配置
  starScale: number;
  starSpacing?: number;  // 多个星星时的间距（当前设计只有一个星星）
  
  // 分数文本配置
  scoreTextStyle: {
    fontSize: string;
    fontFamily: string;
    color: string;
    fontStyle?: string;
    fontWeight?: string;
  };
  
  // 布局配置
  spacing: number;       // 星星与分数文本的间距
  textOffset: {          // 文本相对星星的偏移
    x: number;
    y: number;
  };
  
  // 动画配置（可选）
  animationConfig?: {
    entrance?: boolean;
    duration?: number;
    delay?: number;
  };
}