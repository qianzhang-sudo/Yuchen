/**
 * SudokuBoard 完成状态和动画处理
 * 从 SudokuBoard.ts 拆分出来
 */

import { Scene } from 'phaser';
import { CellPosition, CellState, GameLevel } from '../types/GameTypes';
import { COMPLETION_ANIMATION_CONFIG, initializeCompletionColors, getCompletionAnimationConfig } from '../config/completion-animation-config';
import { CellView, BoardMetrics, BoardConfig } from './SudokuBoardTypes';
import { AssetManager } from '../managers/AssetManager';

// 标记是否已初始化颜色
let colorsInitialized = false;

export class SudokuBoardCompletion {
  /**
   * 检查一组单元格是否完成
   */
  static isGroupComplete(
    cells: CellPosition[],
    gridData: any[][]
  ): boolean {
    if (cells.length === 0) {
      return false;
    }

    for (const { row, col } of cells) {
      const cell = gridData[row]?.[col];
      if (!cell) {
        return false;
      }

      if (cell.value === 0) {
        return false;
      }

      if (cell.state === CellState.ERROR || cell.state === CellState.EMPTY) {
        return false;
      }

      if (cell.solution && cell.solution !== 0 && cell.value !== cell.solution) {
        return false;
      }
    }

    return true;
  }

  /**
   * 获取行单元格
   */
  static getRowCells(row: number, gridSize: number): CellPosition[] {
    const positions: CellPosition[] = [];
    for (let col = 0; col < gridSize; col++) {
      positions.push({ row, col });
    }
    return positions;
  }

  /**
   * 获取列单元格
   */
  static getColumnCells(col: number, gridSize: number): CellPosition[] {
    const positions: CellPosition[] = [];
    for (let row = 0; row < gridSize; row++) {
      positions.push({ row, col });
    }
    return positions;
  }

  /**
   * 获取子网格单元格
   */
  static getSubgridCells(
    row: number,
    col: number,
    subGridSize: number
  ): CellPosition[] {
    const startRow = Math.floor(row / subGridSize) * subGridSize;
    const startCol = Math.floor(col / subGridSize) * subGridSize;
    const positions: CellPosition[] = [];

    for (let r = startRow; r < startRow + subGridSize; r++) {
      for (let c = startCol; c < startCol + subGridSize; c++) {
        positions.push({ row: r, col: c });
      }
    }

    return positions;
  }

  /**
   * 获取盒子键
   */
  static getBoxKey(row: number, col: number, subGridSize: number): string {
    const boxRow = Math.floor(row / subGridSize);
    const boxCol = Math.floor(col / subGridSize);
    return `${boxRow}-${boxCol}`;
  }

  /**
   * 播放完成序列动画
   */
  static playCompletionSequence(
    scene: Scene,
    cells: CellPosition[],
    type: 'row' | 'column' | 'box',
    flashCell: (row: number, col: number) => void,
    level: GameLevel = GameLevel.LEVEL_1,
    playFragmentAnimation?: (cells: CellPosition[]) => void
  ): void {
    let groups: CellPosition[][] = [];

    switch (type) {
      case 'row':
        groups = cells
          .slice()
          .sort((a, b) => a.col - b.col)
          .map(cell => [cell]);
        break;
      case 'column':
        groups = cells
          .slice()
          .sort((a, b) => a.row - b.row)
          .map(cell => [cell]);
        break;
      case 'box': {
        const minRow = Math.min(...cells.map(cell => cell.row));
        const minCol = Math.min(...cells.map(cell => cell.col));
        const maxDiag = Math.max(...cells.map(cell => (cell.row - minRow) + (cell.col - minCol)));
        groups = Array.from({ length: maxDiag + 1 }, () => []);
        cells.forEach(cell => {
          const diag = (cell.row - minRow) + (cell.col - minCol);
          groups[diag].push(cell);
        });
        break;
      }
    }

    // 根据关卡获取配置
    const config = getCompletionAnimationConfig(level);

    // 如果是3x3区域完成，与白格子消失同时播放破碎动画（无延迟）
    if (type === 'box' && config.fragment?.enabled && playFragmentAnimation) {
      console.log(`[SudokuBoardCompletion] 3x3区域完成，准备播放破碎动画，cells数量: ${cells.length}`);
      scene.time.delayedCall(0, () => {
        if (playFragmentAnimation) {
          playFragmentAnimation(cells);
        } else {
          console.warn(`[SudokuBoardCompletion] playFragmentAnimation 回调不存在`);
        }
      });
    } else {
      if (type === 'box') {
        console.log(`[SudokuBoardCompletion] 3x3完成但破碎动画未启用或回调不存在`, {
          enabled: config.fragment?.enabled,
          hasCallback: !!playFragmentAnimation
        });
      }
    }

    // 只有 3x3 格子完成时才去掉白色格子；一行一列完成时不执行白格子淡出
    const effectiveFlashCell = type === 'box' ? flashCell : () => {};

    // 3x3：动画开始瞬间让该区域所有白格子同时消失，并同时开始数字缩放动画
    if (type === 'box') {
      scene.time.delayedCall(0, () => {
        cells.forEach(cell => effectiveFlashCell(cell.row, cell.col));
      });
    }

    // 实现加速延迟效果：前面慢，后面快（仅对行/列按格子依次闪；3x3 已在上面一次性处理）
    let currentDelay = config.sequence.stepDelay;
    groups.forEach((group, index) => {
      if (!group.length) {
        return;
      }

      const delay = index * currentDelay;
      scene.time.delayedCall(delay, () => {
        if (type !== 'box') {
          group.forEach(cell => effectiveFlashCell(cell.row, cell.col));
        }
      });

      // 每次迭代后降低延迟，但不低于最小值
      currentDelay = Math.max(
        currentDelay * config.sequence.accelerationFactor,
        config.sequence.minStepDelay
      );
    });
  }

  /**
   * 闪烁单元格（新逻辑：白格子遮罩直接消失，露出背景；数字仍做缩放动画）
   */
  static flashCell(
    scene: Scene,
    row: number,
    col: number,
    cellView: CellView,
    cellOriginalStates: Map<string, {
      highlightVisible: boolean;
      highlightAlpha: number;
      highlightColor: number;
      backgroundColor: number;
      scale: number;
    }>,
    level: GameLevel = GameLevel.LEVEL_1
  ): void {
    if (!cellView) {
      return;
    }

    // 确保颜色已初始化（延迟初始化，只在第一次使用时初始化）
    if (!colorsInitialized) {
      try {
        const assetManager = AssetManager.getInstance();
        initializeCompletionColors(scene, assetManager);
        colorsInitialized = true;
      } catch (error) {
        console.warn('[SudokuBoardCompletion] 颜色初始化失败，使用默认颜色:', error);
      }
    }

    // 根据关卡获取配置
    const config = getCompletionAnimationConfig(level);

    const whiteOverlay = cellView.whiteOverlay;
    const whiteOverlayPadding = cellView.whiteOverlayPadding;
    const numberSprite = cellView.numberSprite;

    // 如果没有白色遮罩，说明已经完成过，跳过
    if (!whiteOverlay || !whiteOverlay.visible || whiteOverlay.alpha <= 0) {
      return;
    }

    // 从缓存获取原始状态（如果没有缓存则使用当前状态）
    const key = `${row}-${col}`;
    const cachedState = cellOriginalStates.get(key);
    const originalScale = cachedState?.scale ?? (numberSprite ? numberSprite.scale : 1);

    // 白格子直接消失（不渐变），露出下面的背景图
    whiteOverlay.setVisible(false);
    whiteOverlay.setAlpha(0);
    if (whiteOverlayPadding) {
      whiteOverlayPadding.setVisible(false);
      whiteOverlayPadding.setAlpha(0);
    }

    // 数字缩放动画（如果有数字精灵）- 第二关不播放
    if (numberSprite && level !== GameLevel.LEVEL_2) {
      const restoreScale = () => {
        if (numberSprite && !numberSprite.destroyed) {
          numberSprite.setScale(originalScale);
        }
      };

      scene.tweens.add({
        targets: numberSprite,
        scale: {
          from: originalScale,
          to: originalScale * config.scale.to
        },
        duration: config.scale.duration,
        ease: config.scale.ease,
        yoyo: true,
        hold: config.flash.holdDuration,
        yoyoEase: config.flash.yoyoEase,
        onComplete: restoreScale,
        onStop: restoreScale
      });
    }
  }
}
