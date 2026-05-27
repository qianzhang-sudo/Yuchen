/**
 * SudokuBoard 单元格管理
 * 从 SudokuBoard.ts 拆分出来
 */

import { Scene, GameObjects } from 'phaser';
import { CellData, CellState } from '../types/GameTypes';
import { NumberSprite } from './NumberSprite';
import { NumberState } from '../managers/AssetManager';
import {
  CellView,
  CellColorConfig,
  BoardMetrics,
  BoardConfig,
  CELL_VALUE_MIN,
  CELL_VALUE_MAX,
  NUMBER_STATE_BY_CELL_STATE,
  HIGHLIGHT_STYLE
} from './SudokuBoardTypes';
import { HighlightType } from '../types/GameTypes';

export class SudokuBoardCellManagement {
  /**
   * 解析RGBA颜色字符串
   */
  static parseRGBAColor(rgbaString: string): { color: number; alpha: number } {
    try {
      const colorObj = Phaser.Display.Color.RGBStringToColor(rgbaString);
      return {
        color: colorObj.color,
        alpha: colorObj.alpha
      };
    } catch (error) {
      console.warn(`[SudokuBoard] 无法解析RGBA颜色: ${rgbaString}`, error);
      return {
        color: 0xffffff,
        alpha: 1
      };
    }
  }

  /**
   * 获取单元格的基础颜色
   */
  static getBaseColorForCell(
    cell: CellData,
    cellColorConfig: CellColorConfig
  ): string {
    switch (cell.state) {
      case CellState.PRESET:
        return cellColorConfig.preset;
      case CellState.CORRECT:
        return cellColorConfig.correct;
      case CellState.ERROR:
        return cellColorConfig.error;
      case CellState.EMPTY:
      case CellState.SELECTED:
      default:
        return cellColorConfig.empty;
    }
  }

  /**
   * 解析数字状态
   */
  static resolveNumberState(cell: CellData): NumberState {
    if (cell.isPreset) {
      return NumberState.DEFAULT;
    }
    if (cell.state === CellState.EMPTY) {
      return NumberState.DEFAULT;
    }
    return NUMBER_STATE_BY_CELL_STATE[cell.state] ?? NumberState.DEFAULT;
  }

  /**
   * 更新单元格背景
   */
  static updateCellBackground(
    row: number,
    col: number,
    cell: CellData,
    view: CellView,
    cellColorConfig: CellColorConfig
  ): void {
    if (!cell || !view) return;

    const rgbaColor = SudokuBoardCellManagement.getBaseColorForCell(cell, cellColorConfig);
    const { color, alpha } = SudokuBoardCellManagement.parseRGBAColor(rgbaColor);
    view.background.setFillStyle(color, alpha);
    
    // 注意：白格子遮罩的显示/隐藏由完成动画控制，这里不修改
    // 所有格子（包括预设数字）初始都有白格子遮罩，只有在完成时才消失
  }

  /**
   * 更新单元格数字
   */
  static updateCellNumber(
    scene: Scene,
    row: number,
    col: number,
    cell: CellData,
    view: CellView,
    metrics: BoardMetrics,
    depth: number,
    animate: boolean = false,
    fitNumberSpriteToCell: (view: CellView, spriteOverride?: NumberSprite) => void
  ): void {
    // 检查 scene 是否存在
    if (!scene) {
      console.error('[SudokuBoardCellManagement] updateCellNumber: scene 未定义');
      return;
    }
    
    if (!cell || !view) return;

    if (cell.value < CELL_VALUE_MIN || cell.value > CELL_VALUE_MAX) {
      if (view.numberSprite) {
        view.numberSprite.destroy();
        view.numberSprite = undefined;
      }
      return;
    }

    if (!view.numberSprite) {
      const numberSprite = new NumberSprite(
        scene,
        metrics.cellSize.width / 2,
        metrics.cellSize.height / 2,
        {
          number: cell.value,
          initialState: SudokuBoardCellManagement.resolveNumberState(cell),
          interactive: false,
          depth: depth + 5
        }
      );

      // 确保数字精灵在 whiteOverlay 之上：直接添加到 container 末尾即可
      // Phaser Container 按添加顺序渲染，后添加的元素在上层
      view.container.add(numberSprite);
      view.numberSprite = numberSprite;
      numberSprite.setAlpha(animate ? 0 : 1);
      fitNumberSpriteToCell(view);

      if (animate) {
        scene.tweens.add({
          targets: numberSprite,
          alpha: 1,
          duration: 180,
          ease: 'Sine.easeOut'
        });
      }
    } else {
      // 检查 NumberSprite 是否仍然有效（scene 是否存在）
      if (!view.numberSprite.scene) {
        // 如果 scene 已被销毁，重新创建 NumberSprite
        view.numberSprite.destroy();
        view.numberSprite = undefined;
        
        const numberSprite = new NumberSprite(
          scene,
          metrics.cellSize.width / 2,
          metrics.cellSize.height / 2,
          {
            number: cell.value,
            initialState: SudokuBoardCellManagement.resolveNumberState(cell),
            interactive: false,
            depth: depth + 5
          }
        );

        // 确保数字精灵在 whiteOverlay 之上：直接添加到 container 末尾即可
        // Phaser Container 按添加顺序渲染，后添加的元素在上层
        view.container.add(numberSprite);
        view.numberSprite = numberSprite;
        numberSprite.setAlpha(animate ? 0 : 1);
        fitNumberSpriteToCell(view);

        if (animate) {
          scene.tweens.add({
            targets: numberSprite,
            alpha: 1,
            duration: 180,
            ease: 'Sine.easeOut'
          });
        }
        return;
      }
      
      view.numberSprite.setPosition(
        metrics.cellSize.width / 2,
        metrics.cellSize.height / 2
      );
      view.numberSprite.setNumber(cell.value, false);
      view.numberSprite.setNumberStateSimple(SudokuBoardCellManagement.resolveNumberState(cell));
      fitNumberSpriteToCell(view);

      if (animate) {
        view.numberSprite.setAlpha(0);
        scene.tweens.add({
          targets: view.numberSprite,
          alpha: 1,
          duration: 180,
          ease: 'Sine.easeOut'
        });
      }
    }
  }

  /**
   * 调整数字精灵以适应单元格
   */
  static fitNumberSpriteToCell(
    view: CellView,
    metrics: BoardMetrics,
    spriteOverride?: NumberSprite
  ): void {
    const sprite = spriteOverride ?? view.numberSprite;
    if (!sprite) return;

    const originalScaleX = sprite.scaleX || 1;
    const originalScaleY = sprite.scaleY || 1;

    sprite.setScale(1, 1);

    const bounds = sprite.getBounds();
    if (!bounds.width || !bounds.height) {
      sprite.setScale(originalScaleX, originalScaleY);
      return;
    }

    const targetWidth = metrics.cellSize.width * 0.6;
    const targetHeight = metrics.cellSize.height * 0.6;
    const scaleX = targetWidth / bounds.width;
    const scaleY = targetHeight / bounds.height;
    const scale = Math.min(scaleX, scaleY);

    sprite.setScale(scale);
  }

  /**
   * 创建单元格视图
   */
  static createCellView(
    scene: Scene,
    row: number,
    col: number,
    position: { x: number; y: number },
    metrics: BoardMetrics,
    cellColorConfig: CellColorConfig,
    cellsLayer: GameObjects.Container,
    configureCellInteraction: (container: GameObjects.Container, row: number, col: number) => void
  ): CellView {
    const container = scene.add.container(position.x, position.y);
    container.setName(`cell-${row}-${col}`);

    // 解析空格背景颜色的RGBA值
    const { color: emptyColor, alpha: emptyAlpha } = SudokuBoardCellManagement.parseRGBAColor(cellColorConfig.empty);
    const background = scene.add.rectangle(
      0,
      0,
      metrics.cellSize.width,
      metrics.cellSize.height,
      emptyColor
    ).setOrigin(0, 0).setFillStyle(emptyColor, emptyAlpha);

    const highlight = scene.add.rectangle(
      0,
      0,
      metrics.cellSize.width,
      metrics.cellSize.height,
      HIGHLIGHT_STYLE[HighlightType.SELECTED].color
    )
      .setOrigin(0, 0)
      .setAlpha(0)
      .setVisible(false);

    // 白格子外围 padding：在现有白格子基础上外围加一圈，不缩小白色部分
    const padding = Math.max(0, cellColorConfig.whiteOverlayPadding ?? 0);
    const paddingColorStr = cellColorConfig.whiteOverlayPaddingColor ?? 'rgba(220, 220, 220, 1)';
    const { color: paddingColor, alpha: paddingAlpha } = SudokuBoardCellManagement.parseRGBAColor(paddingColorStr);
    let whiteOverlayPadding: GameObjects.Rectangle | undefined;
    if (padding > 0) {
      whiteOverlayPadding = scene.add.rectangle(
        -padding,
        -padding,
        metrics.cellSize.width + 2 * padding,
        metrics.cellSize.height + 2 * padding,
        paddingColor
      )
        .setOrigin(0, 0)
        .setFillStyle(paddingColor, paddingAlpha)
        .setAlpha(1)
        .setVisible(true);
    }

    // 创建白色遮罩层（初始显示，完成时消失露出背景）
    const whiteOverlay = scene.add.rectangle(
      0,
      0,
      metrics.cellSize.width,
      metrics.cellSize.height,
      0xFFFFFF // 白色
    )
      .setOrigin(0, 0)
      .setAlpha(1)
      .setVisible(true);

    // 添加顺序：background -> whiteOverlayPadding（若有）-> whiteOverlay -> highlight -> numberSprite
    const toAdd: GameObjects.GameObject[] = [background];
    if (whiteOverlayPadding) toAdd.push(whiteOverlayPadding);
    toAdd.push(whiteOverlay, highlight);
    container.add(toAdd);
    configureCellInteraction(container, row, col);

    cellsLayer.add(container);

    return {
      container,
      background,
      highlight,
      whiteOverlayPadding: whiteOverlayPadding ?? undefined,
      whiteOverlay
    };
  }
}
