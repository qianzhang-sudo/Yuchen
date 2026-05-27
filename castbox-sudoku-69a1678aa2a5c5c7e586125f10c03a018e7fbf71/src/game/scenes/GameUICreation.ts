/**
 * Game场景UI创建相关方法
 * 从Game.ts拆分出来，负责所有UI元素的创建
 */

import { Scene } from 'phaser';
import { GameLevel, ScreenOrientation } from '../types/GameTypes';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { NumberState } from '../managers/AssetManager';
import { SudokuBoard, BoardConfig } from '../components/SudokuBoard';
import { NumberSprite, NumberSpriteConfig } from '../components/NumberSprite';
import { DragHandler, DragConfig } from '../components/DragHandler';
import { 
  UIManager, 
  TitleType, 
  TitleElement,
  StarBoardElement,
  FingerGuideElement,
  InteractiveButtonElement,
  ProductInfoElement,
  UIElementType 
} from '../components/UIComponents';
import { HighlightSystem, DEFAULT_HIGHLIGHT_CONFIG } from '../components/HighlightSystem';
import { getElementConfig } from '../config/ui-layout-config';
import { EventBus } from '../EventBus';
import { gameStateManager } from '../logic/GameState';
import { SudokuGame } from '../logic/SudokuGame';
import { SudokuValidator } from '../logic/SudokuValidator';
import download from './constants/download';

/**
 * Game场景UI创建辅助类
 */
export class GameUICreation {
  /**
   * 创建标题
   */
  static createTitle(
    scene: Scene,
    uiManager: UIManager,
    currentLevel: GameLevel
  ): TitleElement {
    const titleType = currentLevel === GameLevel.LEVEL_1 
      ? TitleType.LEVEL1 
      : TitleType.LEVEL2;
    
    return uiManager.createTitle(titleType, {
      type: UIElementType.TITLE,
      visible: true,
      interactive: false,
      depth: 600,
      animationConfig: {
        entrance: true,
        duration: 500,
        delay: 0
      }
    });
  }

  /**
   * 创建星星显示板
   */
  static createStarBoard(
    scene: Scene,
    uiManager: UIManager,
    layoutManager: LayoutManager,
    currentBoard: SudokuBoard | undefined,
    onScoreUpdate: () => void,
    currentLevel?: GameLevel
  ): StarBoardElement {
    const isLandscape = layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
    const starBoardConfig = getElementConfig('starBoard', isLandscape) as any;
    
    const starBoard = uiManager.createStarBoard({
      type: UIElementType.STAR_BOARD,
      visible: true,
      interactive: false,
      depth: 650,
      initialStars: starBoardConfig?.initialStars || 1,
      maxStars: starBoardConfig?.maxStars || 1,
      showScore: starBoardConfig?.showScore !== false,
      initialScore: starBoardConfig?.initialScore || 0,
      starScale: starBoardConfig?.starScale || 0.8,
      spacing: starBoardConfig?.spacing || 35,
      scoreTextStyle: starBoardConfig?.scoreTextStyle || {
        fontSize: '28px',
        color: '#000000',
        fontFamily: 'Arial Black',
        fontStyle: 'bold'
      },
      textOffset: starBoardConfig?.textOffset || {
        x: 35,
        y: -2
      },
      animationConfig: starBoardConfig?.animationConfig || {
        entrance: true,
        duration: 500,
        delay: 200
      }
    });
    
    // 设置棋盘引用，使StarBoard相对于棋盘定位
    if (currentBoard) {
      starBoard.setBoardReference(currentBoard);
    }
    
    // 根据当前关卡设置正确的星级阈值
    if (currentLevel !== undefined) {
      try {
        const scoreConfig = gameStateManager.getScoreConfig();
        const levelConfig = currentLevel === GameLevel.LEVEL_1 
          ? scoreConfig.level1 
          : scoreConfig.level2;
        starBoard.updateStarThresholds(levelConfig.starThresholds);
      } catch (err) {
        console.error('[GameUICreation] 无法获取关卡配置:', err);
      }
    }
    
    return starBoard;
  }

  /**
   * 创建游戏棋盘
   */
  static createGameBoard(
    scene: Scene,
    currentLevel: GameLevel
  ): SudokuBoard {
    const boardType = currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
    const boardConfig: BoardConfig = {
      boardType,
      interactive: true,
      showHighlights: true,
      depth: 100
    };
    
    try {
      return new SudokuBoard(scene, boardConfig);
    } catch (error) {
      console.error(`[ERROR][Game] SudokuBoard创建失败:`, error);
      throw error;
    }
  }

  /**
   * 创建数字选择器
   */
  static createNumberSelector(
    scene: Scene,
    layoutManager: LayoutManager,
    onNumberClick: (number: number) => void,
    currentLevel: GameLevel
  ): { sprites: NumberSprite[]; spritesMap: Map<number, NumberSprite> } {
    const sprites: NumberSprite[] = [];
    const spritesMap = new Map<number, NumberSprite>();
    
    // 根据关卡确定数字范围
    const maxNumber = currentLevel === GameLevel.LEVEL_1 ? 4 : 9;
    
    for (let i = 1; i <= maxNumber; i++) {
      const position = layoutManager.getNumberButtonPosition(i - 1, currentLevel);
      
      const numberConfig: NumberSpriteConfig = {
        number: i,
        initialState: NumberState.SELECTED,
        interactive: true,
        depth: 550,
        animationConfig: {
          enableEntrance: true,
          enableStateChange: true,
          duration: 300
        }
      };

      const numberSprite = new NumberSprite(scene, position.x, position.y, numberConfig);
      scene.add.existing(numberSprite);
      
      // 维护数字到精灵的映射
      spritesMap.set(i, numberSprite);
      
      // 添加点击事件处理
      numberSprite.addEventListener('click', (event: any) => {
        if (event.data?.action === 'up') {
          onNumberClick(i);
        }
      });
      
      sprites.push(numberSprite);
    }
    
    return { sprites, spritesMap };
  }

  /**
   * 创建拖拽处理器
   */
  static createDragHandler(
    scene: Scene,
    currentBoard: SudokuBoard,
    numberSelector: NumberSprite[],
    feedbackController: any,
    onDropSuccess: (data: any) => void,
    onDropFailed: (data: any) => void,
    audioSystem?: any
  ): DragHandler {
    if (!currentBoard) {
      throw new Error('无法创建拖拽处理器：数独棋盘未初始化');
    }
    
    try {
      const dragConfig: DragConfig = {
        enabled: true,
        snapThreshold: 30,
        dragAlpha: 0.8,
        animationDuration: 300,
        dragScale: 1.1,
        ghostActivationDistance: 30
      };
      
      const dragHandler = new DragHandler(scene, currentBoard, dragConfig, feedbackController, audioSystem);
      
      // 为现有数字选择器启用拖拽功能
      numberSelector.forEach((numberSprite, index) => {
        const number = index + 1;
        dragHandler.enableDrag(numberSprite, number);
      });
      
      // 监听拖拽事件
      dragHandler.addEventListener('dragStart', () => {
        // 拖拽开始处理
      });
      
      dragHandler.addEventListener('dropSuccess', (event: any) => {
        onDropSuccess(event.data);
      });
      
      dragHandler.addEventListener('dropFailed', (event: any) => {
        onDropFailed(event.data);
      });
      
      return dragHandler;
    } catch (error) {
      console.error(`[ERROR][Game] 拖拽处理器创建失败:`, error);
      throw error;
    }
  }

  /**
   * 创建UI按钮
   */
  static createUIButtons(
    uiManager: UIManager
  ): { jumpButton: InteractiveButtonElement; productInfo: ProductInfoElement } {
    // 跳转按钮
    const jumpButton = uiManager.createInteractiveButton({
      type: UIElementType.JUMP_BUTTON,
      visible: true,
      interactive: true,
      depth: 550,
      animationConfig: {
        entrance: true,
        duration: 500,
        delay: 800
      }
    });
    
    // 监听按钮点击事件，触发下载
    if (jumpButton) {
      jumpButton.addEventListener('click', () => {
        download();
      });
    }

    // 产品信息
    const productInfo = uiManager.createProductInfo({
      type: UIElementType.PRODUCT_INFO,
      visible: true,
      interactive: true,
      depth: 500,
      animationConfig: {
        entrance: true,
        duration: 500,
        delay: 600
      }
    });
    
    return { jumpButton: jumpButton!, productInfo: productInfo! };
  }

  /**
   * 初始化高亮系统
   */
  static initializeHighlightSystem(
    scene: Scene,
    currentLevel: GameLevel
  ): HighlightSystem {
    const boardType = currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
    return new HighlightSystem(scene, boardType, DEFAULT_HIGHLIGHT_CONFIG);
  }

  /**
   * 处理成功的数字放置
   */
  static handleSuccessfulNumberPlacement(
    data: any,
    sudokuGame: SudokuGame,
    dragHandler: DragHandler | undefined,
    gameFlowController: any,
    currentLevel: GameLevel
  ): void {
    if (sudokuGame && data.targetCell) {
      try {
        sudokuGame.fillNumber(data.targetCell.row, data.targetCell.col, data.number);
        
        // 检查游戏是否完成
        const isComplete = GameUICreation.checkGameComplete(sudokuGame);
        if (isComplete) {
          GameUICreation.handleGameComplete(dragHandler, gameFlowController, currentLevel);
        }
        
        // 更新分数
        gameStateManager.updateScore(10, '正确填入数字');
      } catch (error) {
        console.error(`[ERROR][Game] 更新游戏状态失败:`, error);
      }
    }
  }

  /**
   * 处理失败的数字放置
   */
  static handleFailedNumberPlacement(data: any): void {
    // 扣除分数
    gameStateManager.updateScore(-5, '错误填入数字');
  }

  /**
   * 处理游戏完成
   */
  static handleGameComplete(
    dragHandler: DragHandler | undefined,
    gameFlowController: any,
    currentLevel: GameLevel
  ): void {
    // 禁用拖拽
    if (dragHandler) {
      dragHandler.disable();
    }
    
    // 播放胜利音效
    try {
      EventBus.emit('audioAction', {
        type: 'playSound',
        data: { trigger: 'victory' }
      });
    } catch (error) {
      // 播放胜利音效失败
    }
    
    // 触发游戏流程控制器处理
    if (gameFlowController) {
      try {
        EventBus.emit('gameFlow', {
          type: 'levelComplete',
          data: { level: currentLevel }
        });
      } catch (error) {
        // 处理关卡完成失败
      }
    }
  }

  /**
   * 检查游戏是否完成
   */
  static checkGameComplete(sudokuGame: SudokuGame): boolean {
    if (!sudokuGame) {
      return false;
    }
    
    try {
      const currentGrid = sudokuGame.getCurrentGrid();
      if (!currentGrid) {
        return false;
      }
      
      const size = currentGrid.length;
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          if (currentGrid[row][col] === 0) {
            return false;
          }
        }
      }
      
      return SudokuValidator.isGridValid(currentGrid);
    } catch (error) {
      console.error(`[Game] 检查游戏完成状态时出错:`, error);
      return false;
    }
  }
}
