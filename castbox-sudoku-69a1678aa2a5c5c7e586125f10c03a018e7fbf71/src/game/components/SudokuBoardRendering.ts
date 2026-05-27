/**
 * SudokuBoard 渲染相关
 * 从 SudokuBoard.ts 拆分出来
 */

import { GameObjects } from 'phaser';
import { BoardMetrics } from './SudokuBoardTypes';
import { isCellVisibleAtStage, ProgressiveRenderConfig, PROGRESSIVE_RENDER_CONFIG } from '../config/progressive-render-config';

export class SudokuBoardRendering {
  /**
   * 重绘棋盘基础（网格线）
   */
  static redrawBoardBase(
    gridGraphics: GameObjects.Graphics,
    metrics: BoardMetrics
  ): void {
    gridGraphics.clear();
    
    const stepX = metrics.cellSize.width + metrics.cellSpacing;
    const stepY = metrics.cellSize.height + metrics.cellSpacing;

    // 步骤1：先绘制普通网格线（细线）
    for (let i = 1; i < metrics.gridSize; i++) {
      // 只绘制非宫格边界的线
      if (!(metrics.subGridSize > 1 && i % metrics.subGridSize === 0)) {
        const lineStyle = metrics.lineStyles.normal;
        
        // 绘制垂直线
        const x = i * stepX - metrics.cellSpacing / 2;
        gridGraphics.lineStyle(lineStyle.width, lineStyle.color, lineStyle.alpha);
        gridGraphics.beginPath();
        gridGraphics.moveTo(x, 0);
        gridGraphics.lineTo(x, metrics.totalSize.height);
        gridGraphics.strokePath();
        
        // 绘制水平线
        const y = i * stepY - metrics.cellSpacing / 2;
        gridGraphics.beginPath();
        gridGraphics.moveTo(0, y);
        gridGraphics.lineTo(metrics.totalSize.width, y);
        gridGraphics.strokePath();
      }
    }

    // 步骤2：绘制3x3宫格边框（对于9x9棋盘）在外部绘制
    if (metrics.subGridSize > 1) {
      const groupStyle = metrics.lineStyles.group;
      const borderWidth = groupStyle.width;
      const subGridCellCount = metrics.subGridSize; // 3
      const subGridWidth = subGridCellCount * stepX - metrics.cellSpacing;
      const subGridHeight = subGridCellCount * stepY - metrics.cellSpacing;
      
      // 绘制9个3x3宫格的边框（在外部绘制，与外边框使用相同原理）
      for (let row = 0; row < metrics.gridSize; row += subGridCellCount) {
        for (let col = 0; col < metrics.gridSize; col += subGridCellCount) {
          const x = col * stepX;
          const y = row * stepY;
          
          gridGraphics.lineStyle(groupStyle.width, groupStyle.color, groupStyle.alpha);
          // 在外部绘制：起始位置偏移-borderWidth/2，尺寸增加borderWidth
          gridGraphics.strokeRect(
            x - borderWidth / 2,
            y - borderWidth / 2,
            subGridWidth + borderWidth,
            subGridHeight + borderWidth
          );
        }
      }
    }

    // 步骤3：在外部绘制完整边框矩形（避免角落断点）
    const borderStyle = metrics.lineStyles.border;
    const borderWidth = borderStyle.width;

    // 绘制完整的外部边框矩形
    gridGraphics.lineStyle(borderStyle.width, borderStyle.color, borderStyle.alpha);
    gridGraphics.strokeRect(
      -borderWidth / 2,                    // x: 在网格左侧
      -borderWidth / 2,                    // y: 在网格上方
      metrics.totalSize.width + borderWidth,   // width: 完整宽度
      metrics.totalSize.height + borderWidth   // height: 完整高度
    );
  }

  /**
   * 重绘棋盘部分网格线（用于渐进式渲染）
   * @param gridGraphics Graphics对象
   * @param metrics 棋盘度量信息
   * @param visibleBounds 可见范围（矩形边界）
   * @param stage 当前阶段
   * @param config 渐进式渲染配置
   */
  static redrawBoardBasePartial(
    gridGraphics: GameObjects.Graphics,
    metrics: BoardMetrics,
    visibleBounds: { minRow: number; maxRow: number; minCol: number; maxCol: number },
    stage: number,
    config: ProgressiveRenderConfig = PROGRESSIVE_RENDER_CONFIG
  ): void {
    gridGraphics.clear();
    // 确保 alpha 值重置为 1（防止淡入动画后 alpha 值不是 1）
    gridGraphics.setAlpha(1);
    
    const stepX = metrics.cellSize.width + metrics.cellSpacing;
    const stepY = metrics.cellSize.height + metrics.cellSpacing;

    // 步骤1：绘制2×2区域内部的普通网格线（细线）
    // 只绘制在2×2区域内部的网格线，区域边界使用宫格边框（粗线）
    const normalStyle = metrics.lineStyles.normal;
    const subGridSize = metrics.subGridSize > 1 ? metrics.subGridSize : 2;
    
    // 收集所有可见的宫格区域
    const visibleRegions: Array<{startRow: number, endRow: number, startCol: number, endCol: number}> = [];
    if (metrics.subGridSize > 1) {
      const minSubGridRow = Math.floor(visibleBounds.minRow / subGridSize) * subGridSize;
      const maxSubGridRow = Math.floor(visibleBounds.maxRow / subGridSize) * subGridSize;
      const minSubGridCol = Math.floor(visibleBounds.minCol / subGridSize) * subGridSize;
      const maxSubGridCol = Math.floor(visibleBounds.maxCol / subGridSize) * subGridSize;
      
      for (let row = minSubGridRow; row <= maxSubGridRow; row += subGridSize) {
        for (let col = minSubGridCol; col <= maxSubGridCol; col += subGridSize) {
          if (row < metrics.gridSize && col < metrics.gridSize &&
              isCellVisibleAtStage(row, col, stage, config)) {
            visibleRegions.push({
              startRow: row,
              endRow: Math.min(row + subGridSize - 1, metrics.gridSize - 1),
              startCol: col,
              endCol: Math.min(col + subGridSize - 1, metrics.gridSize - 1)
            });
          }
        }
      }
    }
    
    // 为每个可见区域绘制内部网格线（排除区域边界）
    for (const region of visibleRegions) {
      // 绘制区域内部的垂直线（排除区域边界）
      for (let col = region.startCol + 1; col <= region.endCol; col++) {
        const x = col * stepX - metrics.cellSpacing / 2;
        const yStart = region.startRow * stepY;
        const yEnd = (region.endRow + 1) * stepY - metrics.cellSpacing;
        
        gridGraphics.lineStyle(normalStyle.width, normalStyle.color, normalStyle.alpha);
        gridGraphics.beginPath();
        gridGraphics.moveTo(x, yStart);
        gridGraphics.lineTo(x, yEnd);
        gridGraphics.strokePath();
      }
      
      // 绘制区域内部的水平线（排除区域边界）
      for (let row = region.startRow + 1; row <= region.endRow; row++) {
        const y = row * stepY - metrics.cellSpacing / 2;
        const xStart = region.startCol * stepX;
        const xEnd = (region.endCol + 1) * stepX - metrics.cellSpacing;
        
        gridGraphics.lineStyle(normalStyle.width, normalStyle.color, normalStyle.alpha);
        gridGraphics.beginPath();
        gridGraphics.moveTo(xStart, y);
        gridGraphics.lineTo(xEnd, y);
        gridGraphics.strokePath();
      }
    }

    // 步骤2：绘制可见区域的宫格边框（对于4x4棋盘的2x2宫格）
    // 使用config中的边框样式（粗的黑色边框）
    if (metrics.subGridSize > 1) {
      const borderStyle = config.gridLineStyles.border;
      const borderWidth = borderStyle.width;
      const subGridCellCount = metrics.subGridSize;
      const subGridWidth = subGridCellCount * stepX - metrics.cellSpacing;
      const subGridHeight = subGridCellCount * stepY - metrics.cellSpacing;
      
      // 计算需要绘制的宫格范围
      const minSubGridRow = Math.floor(visibleBounds.minRow / subGridCellCount) * subGridCellCount;
      const maxSubGridRow = Math.floor(visibleBounds.maxRow / subGridCellCount) * subGridCellCount;
      const minSubGridCol = Math.floor(visibleBounds.minCol / subGridCellCount) * subGridCellCount;
      const maxSubGridCol = Math.floor(visibleBounds.maxCol / subGridCellCount) * subGridCellCount;
      
      for (let row = minSubGridRow; row <= maxSubGridRow; row += subGridCellCount) {
        for (let col = minSubGridCol; col <= maxSubGridCol; col += subGridCellCount) {
          // 检查这个宫格的左上角单元格是否可见
          if (row < metrics.gridSize && col < metrics.gridSize &&
              isCellVisibleAtStage(row, col, stage, config)) {
            const x = col * stepX;
            const y = row * stepY;
            
            // 绘制这个宫格的边框（使用粗的黑色边框样式）
            gridGraphics.lineStyle(borderStyle.width, borderStyle.color, borderStyle.alpha);
            gridGraphics.strokeRect(
              x - borderWidth / 2,
              y - borderWidth / 2,
              subGridWidth + borderWidth,
              subGridHeight + borderWidth
            );
          }
        }
      }
    }
    
    // 步骤3：不需要额外的外边框
    // 步骤2已经为每个可见的2×2宫格绘制了边框
  }
}
