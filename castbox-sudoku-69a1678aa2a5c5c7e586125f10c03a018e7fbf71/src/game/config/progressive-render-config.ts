/**
 * 第一关渐进式渲染配置
 * 
 * 定义4×4棋盘的渐进式渲染规则和动画参数
 * 按照2×2区域逐步显示棋盘内容
 */

/**
 * 区域定义接口
 */
export interface RegionDefinition {
  /** 起始行（包含） */
  startRow: number;
  /** 起始列（包含） */
  startCol: number;
  /** 结束行（包含） */
  endRow: number;
  /** 结束列（包含） */
  endCol: number;
}

/**
 * 边框线延伸动画配置
 */
export interface BorderExtensionAnimConfig {
  /** 边框线延伸持续时间（毫秒） */
  duration: number;
  /** 缓动函数 */
  ease: string;
}

/**
 * 内容淡入动画配置
 */
export interface ContentFadeInAnimConfig {
  /** 内容淡入持续时间（毫秒） */
  duration: number;
  /** 缓动函数 */
  ease: string;
  /** 延迟时间（在边框线延伸完成后延迟多少毫秒开始） */
  delay: number;
}

/**
 * 动画配置
 */
export interface AnimationConfig {
  /** 边框线延伸动画配置 */
  borderExtension: BorderExtensionAnimConfig;
  /** 内容淡入动画配置 */
  contentFadeIn: ContentFadeInAnimConfig;
}

/**
 * 网格线样式配置
 */
export interface GridLineStyleConfig {
  /** 线宽 */
  width: number;
  /** 颜色 */
  color: number;
  /** 透明度 */
  alpha: number;
}

/**
 * 网格线样式配置集合
 */
export interface GridLineStyles {
  /** 边框线样式 */
  border: GridLineStyleConfig;
  /** 内部网格线样式 */
  internal: GridLineStyleConfig;
}

/**
 * 扩展方向枚举
 */
export enum ExtensionDirection {
  /** 水平方向（从左到右） */
  HORIZONTAL = 'horizontal',
  /** 垂直方向（从上到下） */
  VERTICAL = 'vertical'
}

/**
 * 阶段过渡信息
 */
export interface StageTransition {
  /** 过渡发生在哪个阶段（从此阶段过渡到下一个阶段） */
  fromStage: number;
  /** 目标阶段 */
  toStage: number;
  /** 扩展方向 */
  direction: ExtensionDirection;
  /** 新显示的区域编号 */
  newRegion: number;
}

/**
 * 渐进式渲染完整配置
 */
export interface ProgressiveRenderConfig {
  /** 是否启用渐进式渲染 */
  enabled: boolean;
  /** 动画配置 */
  animation: AnimationConfig;
  /** 区域定义（1-4阶段） */
  regions: Record<number, RegionDefinition>;
  /** 网格线样式配置 */
  gridLineStyles: GridLineStyles;
  /** 阶段过渡信息 */
  stageTransitions: StageTransition[];
}

/**
 * 默认渐进式渲染配置
 */
export const PROGRESSIVE_RENDER_CONFIG: ProgressiveRenderConfig = {
  enabled: true,
  
  animation: {
    // 边框线延伸动画配置
    borderExtension: {
      duration: 350,           // 边框线延伸持续时间（毫秒）
      ease: 'Power2.easeOut'   // 缓动函数
    },
    // 内容淡入动画配置
    contentFadeIn: {
      duration: 250,           // 内容淡入持续时间（毫秒）
      ease: 'Power2.easeOut',  // 缓动函数
      delay: 0                 // 延迟时间（在边框线延伸完成后延迟多少毫秒开始）
    }
  },
  
  // 区域定义 - 4×4棋盘分为4个2×2区域
  regions: {
    1: { startRow: 0, startCol: 0, endRow: 1, endCol: 1 }, // 左上
    2: { startRow: 0, startCol: 2, endRow: 1, endCol: 3 }, // 右上
    3: { startRow: 2, startCol: 0, endRow: 3, endCol: 1 }, // 左下
    4: { startRow: 2, startCol: 2, endRow: 3, endCol: 3 }  // 右下
  },
  
  // 网格线样式配置
  gridLineStyles: {
    border: {
      width: 6,                // 边框线宽度
      color: 0x0000,         // 边框线颜色
      alpha: 1.0               // 边框线透明度
    },
    internal: {
      width: 4,                // 内部网格线宽度
      color: 0x9aa6c2,         // 内部网格线颜色
      alpha: 1.0               // 内部网格线透明度
    }
  },
  
  // 阶段过渡信息
  stageTransitions: [
    {
      fromStage: 1,
      toStage: 2,
      direction: ExtensionDirection.HORIZONTAL, // 从左到右
      newRegion: 2
    },
    {
      fromStage: 2,
      toStage: 3,
      direction: ExtensionDirection.VERTICAL,   // 从上到下
      newRegion: 3
    },
    {
      fromStage: 3,
      toStage: 4,
      direction: ExtensionDirection.HORIZONTAL, // 从左到右
      newRegion: 4
    }
  ]
};

/**
 * 获取指定阶段应该显示的所有区域
 * @param stage 当前阶段（1-4）
 * @returns 应该显示的区域编号数组
 */
export function getVisibleRegions(stage: number): number[] {
  if (stage < 1) return [];
  if (stage > 4) stage = 4;
  
  const regions: number[] = [];
  for (let i = 1; i <= stage; i++) {
    regions.push(i);
  }
  return regions;
}

/**
 * 检查指定单元格是否在指定区域内
 * @param row 行索引
 * @param col 列索引
 * @param region 区域定义
 * @returns 是否在区域内
 */
export function isCellInRegion(row: number, col: number, region: RegionDefinition): boolean {
  return row >= region.startRow && 
         row <= region.endRow && 
         col >= region.startCol && 
         col <= region.endCol;
}

/**
 * 检查指定单元格是否在当前阶段可见
 * @param row 行索引
 * @param col 列索引
 * @param stage 当前阶段
 * @param config 渐进式渲染配置
 * @returns 是否可见
 */
export function isCellVisibleAtStage(
  row: number, 
  col: number, 
  stage: number, 
  config: ProgressiveRenderConfig = PROGRESSIVE_RENDER_CONFIG
): boolean {
  const visibleRegions = getVisibleRegions(stage);
  
  for (const regionNum of visibleRegions) {
    const region = config.regions[regionNum];
    if (region && isCellInRegion(row, col, region)) {
      return true;
    }
  }
  
  return false;
}

/**
 * 获取指定单元格所属的区域编号
 * @param row 行索引
 * @param col 列索引
 * @param config 渐进式渲染配置
 * @returns 区域编号（1-4），如果不在任何区域则返回0
 */
export function getCellRegion(
  row: number,
  col: number,
  config: ProgressiveRenderConfig = PROGRESSIVE_RENDER_CONFIG
): number {
  for (const [regionNumStr, region] of Object.entries(config.regions)) {
    const regionNum = parseInt(regionNumStr, 10);
    if (isCellInRegion(row, col, region)) {
      return regionNum;
    }
  }
  return 0;
}

/**
 * 获取阶段过渡信息
 * @param fromStage 起始阶段
 * @param config 渐进式渲染配置
 * @returns 阶段过渡信息，如果没有则返回undefined
 */
export function getStageTransition(
  fromStage: number,
  config: ProgressiveRenderConfig = PROGRESSIVE_RENDER_CONFIG
): StageTransition | undefined {
  return config.stageTransitions.find(t => t.fromStage === fromStage);
}

/**
 * 获取指定阶段的显示范围（用于网格线绘制）
 * @param stage 当前阶段
 * @param config 渐进式渲染配置
 * @returns 显示范围 { minRow, maxRow, minCol, maxCol }
 */
export function getVisibleBounds(
  stage: number,
  config: ProgressiveRenderConfig = PROGRESSIVE_RENDER_CONFIG
): { minRow: number; maxRow: number; minCol: number; maxCol: number } {
  const visibleRegions = getVisibleRegions(stage);
  
  if (visibleRegions.length === 0) {
    return { minRow: 0, maxRow: 0, minCol: 0, maxCol: 0 };
  }
  
  let minRow = Infinity;
  let maxRow = -Infinity;
  let minCol = Infinity;
  let maxCol = -Infinity;
  
  for (const regionNum of visibleRegions) {
    const region = config.regions[regionNum];
    if (region) {
      minRow = Math.min(minRow, region.startRow);
      maxRow = Math.max(maxRow, region.endRow);
      minCol = Math.min(minCol, region.startCol);
      maxCol = Math.max(maxCol, region.endCol);
    }
  }
  
  return { minRow, maxRow, minCol, maxCol };
}

/**
 * 获取指定阶段的棋盘偏移量（相对于完整棋盘）
 * @param stage 当前阶段
 * @param cellWidth 单元格宽度
 * @param cellHeight 单元格高度
 * @param cellSpacing 单元格间距
 * @returns 偏移量 { x, y }
 */
export function getBoardOffset(
  stage: number,
  cellWidth: number,
  cellHeight: number,
  cellSpacing: number
): { x: number; y: number } {
  const cellStepX = cellWidth + cellSpacing;
  const cellStepY = cellHeight + cellSpacing;
  
  switch (stage) {
    case 1:
      // 阶段1：向右+1，向下+1
      return { x: cellStepX, y: cellStepY };
    case 2:
      // 阶段2：向右0，向下+1
      return { x: 0, y: cellStepY };
    case 3:
    case 4:
      // 阶段3/4：无偏移
      return { x: 0, y: 0 };
    default:
      return { x: 0, y: 0 };
  }
}
