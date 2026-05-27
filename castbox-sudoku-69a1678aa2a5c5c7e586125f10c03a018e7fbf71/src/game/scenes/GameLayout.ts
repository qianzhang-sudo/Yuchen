/**
 * Game场景布局更新相关方法
 * 从Game.ts拆分出来，负责所有布局更新逻辑
 */

import { Scene } from 'phaser';
import { GameLevel, ScreenOrientation, CellPosition } from '../types/GameTypes';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { OrientationManager } from '../managers/OrientationManager';
import { SudokuBoard } from '../components/SudokuBoard';
import { NumberSprite } from '../components/NumberSprite';
import {
  TitleElement,
  StarBoardElement,
  FingerGuideElement,
  InteractiveButtonElement,
  ProductInfoElement
} from '../components/UIComponents';
import { UIManager } from '../components/UIComponents';
import { getElementConfig, getNumberSelectorConfig } from '../config/ui-layout-config';
import { getBoardCellPosition } from '../config/layout-utils';
import { gameStateManager } from '../logic/GameState';
import { SudokuGame } from '../logic/SudokuGame';
import { getBoardOffset } from '../config/progressive-render-config';

/**
 * Game场景布局更新辅助类
 */
export class GameLayout {
  /**
   * 更新布局
   */
  static updateLayout(
    scene: Scene,
    layoutManager: LayoutManager,
    orientationManager: OrientationManager,
    uiManager: UIManager,
    currentOrientation: ScreenOrientation,
    currentLevel: GameLevel,
      currentBoard: SudokuBoard | undefined,
      currentTitle: TitleElement | undefined,
      starBoard: StarBoardElement | undefined,
      fingerGuide: FingerGuideElement | undefined,
      jumpButton: InteractiveButtonElement | undefined,
      productInfo: ProductInfoElement | undefined,
      numberSelector: NumberSprite[],
      gameInitialized: boolean,
      isSystemsReady: boolean,
      sudokuGame: SudokuGame,
      skipBoardPositionUpdate: boolean = false
  ): void {
    if (!gameInitialized || !isSystemsReady) {
      return;
    }
    
    const updateStartTime = Date.now();
    
    try {
      // 1. 注册所有UI元素到横竖屏管理器
      GameLayout.registerUIElementsForOrientation(
        orientationManager,
        currentTitle,
        starBoard,
        fingerGuide,
        jumpButton,
        productInfo,
        currentBoard,
        numberSelector
      );
      
      // 2. 通过横竖屏管理器进行平滑切换
      orientationManager.transitionToOrientation(currentOrientation);
      
      // 3. 更新所有UI元素通过UIManager（使用新配置系统）
      uiManager.updateLayout(currentOrientation);
      
      // 4. 更新棋盘位置（使用配置集成系统）
      GameLayout.updateBoardLayout(
        scene,
        layoutManager,
        currentBoard,
        currentLevel,
        currentOrientation,
        skipBoardPositionUpdate
      );
      
      // 🔧 修复：在棋盘位置更新后，立即更新计分板位置，确保一开始就居中对齐
      if (starBoard && currentBoard) {
        // 确保棋盘引用已设置
        starBoard.setBoardReference(currentBoard);
        // 立即刷新计分板位置，基于棋盘的新位置
        if (starBoard.refreshPosition) {
          starBoard.refreshPosition();
        }
      }
      
      // 5. 更新数字选择器布局（使用配置集成系统）
      GameLayout.updateNumberSelectorLayout(
        layoutManager,
        numberSelector,
        currentOrientation,
        currentLevel
      );
      
      // 6. 更新引导元素布局
      GameLayout.updateGuideLayout(
        scene,
        layoutManager,
        fingerGuide,
        currentLevel,
        currentOrientation,
        sudokuGame
      );
      
      // 7. 验证布局有效性
      if (!layoutManager.validateLayoutNew()) {
        console.warn('[Game] 新配置系统布局验证失败，使用兼容性验证');
        layoutManager.validateLayout();
      }
      
      // 8. 记录性能统计
      const updateTime = Date.now() - updateStartTime;
      
    } catch (error) {
      console.error('[Game] 布局更新失败:', error);
    }
  }

  /**
   * 注册UI元素到横竖屏管理器
   */
  static registerUIElementsForOrientation(
    orientationManager: OrientationManager,
    currentTitle: TitleElement | undefined,
    starBoard: StarBoardElement | undefined,
    fingerGuide: FingerGuideElement | undefined,
    jumpButton: InteractiveButtonElement | undefined,
    productInfo: ProductInfoElement | undefined,
    currentBoard: SudokuBoard | undefined,
    numberSelector: NumberSprite[]
  ): void {
    const elementsMap = new Map<string, any>();
    
    // 注册主要UI元素
    if (currentTitle) elementsMap.set('title', currentTitle);
    if (starBoard) elementsMap.set('starBoard', starBoard);
    if (fingerGuide) elementsMap.set('fingerGuide', fingerGuide);
    if (jumpButton) elementsMap.set('interactiveButton', jumpButton);
    if (productInfo) elementsMap.set('productInfo', productInfo);
    if (currentBoard) elementsMap.set('board', currentBoard);
    
    // 注册数字选择器
    numberSelector.forEach((numberSprite, index) => {
      elementsMap.set(`number-${index}`, numberSprite);
    });
    
    // 批量注册到横竖屏管理器
    orientationManager.registerElements(elementsMap);
  }

  /**
   * 更新棋盘布局
   */
  static updateBoardLayout(
    scene: Scene,
    layoutManager: LayoutManager,
    currentBoard: SudokuBoard | undefined,
    currentLevel: GameLevel,
    currentOrientation: ScreenOrientation,
    skipPositionUpdate: boolean = false
  ): void {
    if (!currentBoard) return;
    
    const boardType = currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
    const isLandscape = currentOrientation === ScreenOrientation.LANDSCAPE;
    
    try {
      // 使用新配置系统获取棋盘配置
      const elementName = boardType === '3x3' ? 'board3x3' : boardType === '4x4' ? 'board4x4' : 'board9x9';
      const config = getElementConfig(elementName, isLandscape);
      
      // 只有在不需要跳过位置更新时才更新位置和缩放
      // 这样可以避免在淡入动画完成后重复设置位置导致闪烁
      if (!skipPositionUpdate) {
        if (config?.position) {
          // 获取渐进式渲染的偏移量（仅用于4x4棋盘）
          const controller = currentBoard.getProgressiveRenderController?.();
          let progressiveOffset = { x: 0, y: 0 };
          
          if (controller?.isEnabled()) {
            const metrics = (currentBoard as any).metrics;
            if (metrics) {
              const stage = controller.getCurrentStage();
              progressiveOffset = getBoardOffset(
                stage,
                metrics.cellSize.width,
                metrics.cellSize.height,
                metrics.cellSpacing
              );
            }
          }
          
          // 检查位置是否已经正确设置，避免不必要的更新
          const currentX = currentBoard.x;
          const currentY = currentBoard.y;
          const targetX = config.position.x + progressiveOffset.x;
          const targetY = config.position.y + progressiveOffset.y;
          
          // 只有在位置不同时才更新（允许1像素的误差）
          if (Math.abs(currentX - targetX) > 1 || Math.abs(currentY - targetY) > 1) {
            currentBoard.setPosition(targetX, targetY);
          }
          
          // 如果有缩放配置，应用缩放
          if (config.scale !== undefined) {
            const targetScale = typeof config.scale === 'number' ? config.scale : config.scale.x;
            const currentScale = currentBoard.scaleX;
            
            // 只有在缩放不同时才更新（允许0.01的误差）
            if (Math.abs(currentScale - targetScale) > 0.01) {
              if (typeof config.scale === 'number') {
                currentBoard.setScale(config.scale);
              } else {
                currentBoard.setScale(config.scale.x, config.scale.y);
              }
            }
          }
        } else {
          // 兼容性：使用原有方法
          const boardElement = boardType === '3x3' ? LayoutElement.BOARD_3X3 : boardType === '4x4' ? LayoutElement.BOARD_4X4 : LayoutElement.BOARD_9X9;
          const position = layoutManager.getElementPosition(boardElement);
          currentBoard.setPosition(position.x, position.y);
        }
      }
      
      // 更新SudokuBoard内部的数字精灵位置
      // 注意：只在棋盘数据已加载时调用 updateLayout，避免在数据加载前触发初始化
      if (currentBoard && typeof currentBoard.updateLayout === 'function') {
        // 检查棋盘是否已有数据（通过检查是否有单元格数据）
        const hasData = currentBoard && (currentBoard as any).gridData && 
                       (currentBoard as any).gridData.length > 0;
        if (hasData) {
          currentBoard.updateLayout(currentOrientation, false);
        } else {
          console.warn('[GameLayout] 棋盘数据尚未加载，跳过 updateLayout');
        }
      } else {
        console.warn(`[Game] currentBoard没有updateLayout方法，可能是类型不匹配`);
      }
    } catch (error) {
      console.error('[Game] 更新棋盘布局失败:', error);
    }
  }

  /**
   * 更新数字选择器布局
   */
  static updateNumberSelectorLayout(
    layoutManager: LayoutManager,
    numberSelector: NumberSprite[],
    currentOrientation: ScreenOrientation,
    currentLevel?: GameLevel
  ): void {
    if (numberSelector.length === 0) return;
    
    const isLandscape = currentOrientation === ScreenOrientation.LANDSCAPE;
    
    try {
      // 使用新配置系统，传入关卡参数以获取对应关卡的 spacing
      const selectorConfig = getNumberSelectorConfig(isLandscape, currentLevel);
      
      if (selectorConfig) {
        numberSelector.forEach((numberSprite, index) => {
          const x = selectorConfig.position.x + index * selectorConfig.spacing;
          const y = selectorConfig.position.y;
          numberSprite.setPosition(x, y);
          
          // 如果有字体大小配置，应用到文本元素（如果支持的话）
          if (selectorConfig.fontSize && (numberSprite as any).setFontSize) {
            (numberSprite as any).setFontSize(selectorConfig.fontSize);
          }
        });
      } else {
        // 兼容性：使用原有方法
        const specs = layoutManager.getNumberSelectorSpecs();
        const selectorBounds = layoutManager.getElementBounds(LayoutElement.NUMBER_SELECTOR);
        
        numberSelector.forEach((numberSprite, index) => {
          const x = selectorBounds.position.x + index * specs.spacing;
          const y = selectorBounds.position.y;
          numberSprite.setPosition(x, y);
        });
      }
    } catch (error) {
      console.error('[Game] 更新数字选择器布局失败:', error);
    }
  }

  /**
   * 更新引导元素布局
   */
  static updateGuideLayout(
    scene: Scene,
    layoutManager: LayoutManager,
    fingerGuide: FingerGuideElement | undefined,
    currentLevel: GameLevel,
    currentOrientation: ScreenOrientation,
    sudokuGame: SudokuGame
  ): void {
    if (!fingerGuide) return;

    const isLandscape = currentOrientation === ScreenOrientation.LANDSCAPE;

    // 在重新计算位置前隐藏引导，避免方向切换时的位移闪烁
    fingerGuide.hide(false);

    let targetPosition: { x: number; y: number } | null = null;

    try {
      const guideConfig = getElementConfig('fingerGuide', isLandscape);

      if (guideConfig?.position) {
        targetPosition = { x: guideConfig.position.x, y: guideConfig.position.y };
      } else {
        const emptyCell = GameLayout.findFirstEmptyCell(sudokuGame);
        if (emptyCell) {
          const boardType = currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';

          try {
            targetPosition = getBoardCellPosition(boardType, emptyCell.row, emptyCell.col, isLandscape);
          } catch (utilError) {
            const cellPosition = layoutManager.getBoardCellPosition(boardType, emptyCell.row, emptyCell.col);
            targetPosition = {
              x: cellPosition.x,
              y: cellPosition.y
            };
          }
        }
      }
    } catch (error) {
      console.error('[Game] 更新引导元素布局失败:', error);
    }

    if (targetPosition) {
      fingerGuide.moveToPosition(targetPosition, false);
      fingerGuide.show(true);
    }
  }

  /**
   * 处理窗口尺寸变化
   */
  static onResize(
    scene: Scene,
    layoutManager: LayoutManager,
    currentOrientation: ScreenOrientation,
    gameInitialized: boolean,
    isResizing: boolean,
    detectAndSetOrientation: () => ScreenOrientation,
    updateLayout: () => void
  ): { newOrientation: ScreenOrientation; shouldUpdate: boolean } {
    if (!gameInitialized) {
      return { newOrientation: currentOrientation, shouldUpdate: false };
    }
    
    // 🔧 修复：如果正在调整大小，直接返回，避免循环调用
    if (isResizing) {
      return { newOrientation: currentOrientation, shouldUpdate: false };
    }
    
    try {
      // 检测方向变化
      const oldOrientation = currentOrientation;
      const newOrientation = detectAndSetOrientation();
      
      // 只在方向真正改变时才返回 shouldUpdate: true
      // 注意：不在这里调用 setGameSize，避免触发循环，让 Game.onResize 来调用
      if (oldOrientation !== newOrientation) {
        return { newOrientation, shouldUpdate: true };
      }
      
      return { newOrientation, shouldUpdate: false };
    } catch (error) {
      console.error('[Game] 窗口尺寸变化处理失败:', error);
      return { newOrientation: currentOrientation, shouldUpdate: false };
    }
  }

  /**
   * 找到第一个空格
   */
  static findFirstEmptyCell(sudokuGame: SudokuGame): CellPosition | null {
    try {
      const currentGrid = sudokuGame.getCurrentGrid();
      
      for (let row = 0; row < currentGrid.length; row++) {
        for (let col = 0; col < currentGrid[row].length; col++) {
          if (currentGrid[row][col] === 0) {
            return { row, col };
          }
        }
      }
      
      return null;
    } catch (error) {
      console.error('寻找空格失败:', error);
      return null;
    }
  }
}
