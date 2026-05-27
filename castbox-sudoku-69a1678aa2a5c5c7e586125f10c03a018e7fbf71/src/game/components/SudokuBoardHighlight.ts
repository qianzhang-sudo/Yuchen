/**
 * SudokuBoard 高亮系统
 * 从 SudokuBoard.ts 拆分出来
 */

import { Scene } from 'phaser';
import { CellPosition, HighlightType } from '../types/GameTypes';
import { CellView, HIGHLIGHT_STYLE, BoardMetrics, BoardConfig } from './SudokuBoardTypes';

export class SudokuBoardHighlight {
  /**
   * 更新高亮显示
   */
  static updateHighlights(
    scene: Scene,
    selectedCell: CellPosition | null,
    gridData: any[][],
    cells: CellView[][],
    metrics: BoardMetrics,
    config: BoardConfig,
    highlightTweens: Map<string, Phaser.Tweens.Tween>,
    highlightedCells: Set<string>,
    markHighlight: (row: number, col: number, type: HighlightType) => void,
    clearHighlights: () => void
  ): void {
    clearHighlights();

    if (!selectedCell) {
      return;
    }

    const { row, col } = selectedCell;
    const selectedCellData = gridData[row]?.[col];
    
    // 检查选中的格子是否有数字（预设或已填入）
    const hasNumber = selectedCellData && selectedCellData.value > 0;
    
    if (hasNumber) {
      // 如果点击的是有数字的格子，高亮所有相同数字的格子
      SudokuBoardHighlight.highlightSameNumbers(
        scene,
        selectedCellData.value,
        gridData,
        cells,
        metrics,
        config,
        highlightTweens,
        highlightedCells,
        markHighlight
      );
    } else {
      // 如果点击的是空格，显示选中格子高亮和行列子区域高亮
      markHighlight(row, col, HighlightType.SELECTED);

      // 支持4x4和9x9棋盘的行列和子区域高亮
      if (config.boardType === '4x4' || config.boardType === '9x9') {
        const { gridSize, subGridSize } = metrics;

        // 高亮同行
        for (let c = 0; c < gridSize; c++) {
          if (c === col) continue;
          markHighlight(row, c, HighlightType.RELATED);
        }

        // 高亮同列
        for (let r = 0; r < gridSize; r++) {
          if (r === row) continue;
          markHighlight(r, col, HighlightType.RELATED);
        }

        // 高亮同子区域（4x4是2x2，9x9是3x3）
        const startRow = Math.floor(row / subGridSize) * subGridSize;
        const startCol = Math.floor(col / subGridSize) * subGridSize;

        for (let r = startRow; r < startRow + subGridSize; r++) {
          for (let c = startCol; c < startCol + subGridSize; c++) {
            if (r === row && c === col) continue;
            markHighlight(r, c, HighlightType.RELATED);
          }
        }
      }
    }
  }

  /**
   * 高亮相同数字
   */
  static highlightSameNumbers(
    scene: Scene,
    number: number,
    gridData: any[][],
    cells: CellView[][],
    metrics: BoardMetrics,
    config: BoardConfig,
    highlightTweens: Map<string, Phaser.Tweens.Tween>,
    highlightedCells: Set<string>,
    markHighlight: (row: number, col: number, type: HighlightType) => void
  ): void {
    // 支持4x4和9x9棋盘的相同数字高亮
    if (config.boardType !== '4x4' && config.boardType !== '9x9') {
      return;
    }

    const { gridSize } = metrics;
    
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = gridData[r]?.[c];
        if (cell && cell.value === number) {
          markHighlight(r, c, HighlightType.SAME_NUMBER);
        }
      }
    }
  }

  /**
   * 标记高亮
   */
  static markHighlight(
    scene: Scene,
    row: number,
    col: number,
    type: HighlightType,
    cells: CellView[][],
    highlightTweens: Map<string, Phaser.Tweens.Tween>,
    highlightedCells: Set<string>
  ): void {
    const cellView = cells[row]?.[col];
    const style = HIGHLIGHT_STYLE[type];
    if (!cellView || !style) {
      return;
    }

    // 如果是相关格子（RELATED），检查是否已经完成（白格子已消失）
    // 如果白格子不可见或透明度为0，说明已经完成，不显示高亮
    if (type === HighlightType.RELATED) {
      const whiteOverlay = cellView.whiteOverlay;
      if (whiteOverlay && (!whiteOverlay.visible || whiteOverlay.alpha <= 0)) {
        // 格子已经完成（露出背景），不显示高亮
        return;
      }
    }

    const key = `${row},${col}`;
    SudokuBoardHighlight.stopHighlightTween(key, highlightTweens);

    cellView.highlight.setFillStyle(style.color, style.alpha);
    cellView.highlight.setAlpha(0);
    cellView.highlight.setVisible(true);

    const tween = scene.tweens.add({
      targets: cellView.highlight,
      alpha: style.alpha,
      duration: 180,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (highlightTweens.get(key) === tween) {
          highlightTweens.delete(key);
        }
      }
    });

    highlightTweens.set(key, tween);
    highlightedCells.add(`${row},${col}`);
  }

  /**
   * 清除所有高亮
   */
  static clearHighlights(
    cells: CellView[][],
    highlightTweens: Map<string, Phaser.Tweens.Tween>,
    highlightedCells: Set<string>
  ): void {
    highlightTweens.forEach((tween) => {
      tween.stop();
    });
    highlightTweens.clear();

    for (const row of cells) {
      for (const cell of row) {
        cell.highlight.setVisible(false);
        cell.highlight.setAlpha(0);
      }
    }
    highlightedCells.clear();
  }

  /**
   * 停止高亮Tween
   */
  static stopHighlightTween(
    key: string,
    highlightTweens: Map<string, Phaser.Tweens.Tween>
  ): void {
    const tween = highlightTweens.get(key);
    if (tween) {
      tween.stop();
      highlightTweens.delete(key);
    }
  }
}
