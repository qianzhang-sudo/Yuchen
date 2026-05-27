/**
 * SudokuBoard 指标计算辅助类
 * 从 SudokuBoard.ts 拆分出来
 */

import { LayoutManager } from '../managers/LayoutManager';
import { BoardConfig, BoardMetrics, DEFAULT_LINE_STYLE, SUBGRID_UNIT } from './SudokuBoardTypes';

type LayoutBoardSpecs = ReturnType<LayoutManager['getBoardSpecs']>;

export class SudokuBoardMetricsCalculator {
  /**
   * 计算棋盘指标
   */
  static computeMetrics(
    layoutManager: LayoutManager,
    config: BoardConfig
  ): BoardMetrics {
    const specs: LayoutBoardSpecs = layoutManager.getBoardSpecs(config.boardType);
    const gridSize = specs.gridSize ?? (config.boardType === '3x3' ? 3 : config.boardType === '4x4' ? 4 : 9);

    const cellSize = {
      width: specs.cellSize?.width ?? (config.boardType === '3x3' ? 224 : config.boardType === '4x4' ? 200 : 101),
      height: specs.cellSize?.height ?? (config.boardType === '3x3' ? 222 : config.boardType === '4x4' ? 200 : 100)
    };

    const cellSpacing = specs.cellSpacing ?? (config.boardType === '3x3' ? 4 : config.boardType === '4x4' ? 4 : 2);

    const padding = specs.interactionPadding ?? {
      width: config.boardType === '3x3' ? 20 : config.boardType === '4x4' ? 20 : 0,
      height: config.boardType === '3x3' ? 20 : config.boardType === '4x4' ? 20 : 0
    };

    const clickableSize = {
      width: cellSize.width + padding.width,
      height: cellSize.height + padding.height
    };

    const hitPadding = {
      x: padding.width / 2,
      y: padding.height / 2
    };

    const totalSize = {
      width: gridSize * cellSize.width + (gridSize - 1) * cellSpacing,
      height: gridSize * cellSize.height + (gridSize - 1) * cellSpacing
    };

    // 从配置中读取线条样式，如果配置不存在则使用默认值
    let lineStyles: {
      border: { width: number; color: number; alpha: number };
      normal: { width: number; color: number; alpha: number };
      group: { width: number; color: number; alpha: number };
    };

    if (specs.gridStyle) {
      // 使用配置文件中的样式
      lineStyles = {
        border: { ...specs.gridStyle.border },
        normal: { ...specs.gridStyle.normalLine },
        group: { ...specs.gridStyle.groupLine }
      };
    } else {
      // 使用默认样式
      lineStyles = {
        border: { ...DEFAULT_LINE_STYLE.border },
        normal: { ...DEFAULT_LINE_STYLE.normal },
        group: { ...DEFAULT_LINE_STYLE.group }
      };
      
      // 如果只有 borderWidth，则只更新边框宽度（向后兼容）
      if (specs.borderWidth) {
        lineStyles.border.width = specs.borderWidth;
      }
    }

    return {
      gridSize,
      cellSize,
      cellSpacing,
      clickableSize,
      hitPadding,
      interactionPadding: padding,
      totalSize,
      lineStyles,
      subGridSize: SUBGRID_UNIT[config.boardType]
    };
  }

  /**
   * 计算单元格的左上角位置
   */
  static calculateCellTopLeft(
    row: number,
    col: number,
    metrics: BoardMetrics
  ): { x: number; y: number } {
    return {
      x: col * (metrics.cellSize.width + metrics.cellSpacing),
      y: row * (metrics.cellSize.height + metrics.cellSpacing)
    };
  }
}
