/**
 * Game场景游戏流程相关方法
 * 从Game.ts拆分出来，负责游戏流程控制
 */

import { Scene } from 'phaser';
import { GameLevel } from '../types/GameTypes';
import { GameFlowController } from '../controllers/GameFlowController';
import { SudokuGame } from '../logic/SudokuGame';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { Phaser } from 'phaser';

/**
 * Game场景游戏流程辅助类
 */
export class GameFlow {
  /**
   * 启动游戏流程
   */
  static async startGameFlow(
    scene: Scene,
    gameFlowController: GameFlowController,
    loadCurrentLevel: () => void,
    startGuideAndTutorial: () => void
  ): Promise<void> {
    try {
      loadCurrentLevel();
      await gameFlowController.startGame();
      
      // 延迟启动引导系统，等待布局自然完成
      scene.time.delayedCall(500, () => {
        startGuideAndTutorial();
      });
    } catch (error) {
      console.error('[Game] 游戏流程启动失败:', error);
    }
  }

  /**
   * 启动引导和教程系统
   */
  static startGuideAndTutorial(
    twoStepGuideController: TwoStepGuideController | undefined
  ): void {
    // 只使用新的两步式引导系统
    if (twoStepGuideController) {
      twoStepGuideController.startGuide();
    }
  }

  /**
   * 加载当前关卡
   */
  static loadCurrentLevel(
    sudokuGame: SudokuGame,
    currentBoard: any
  ): void {
    const levelConfig = sudokuGame.getCurrentLevelConfig();
    
    if (!levelConfig || !currentBoard) {
      return;
    }

    // 设置棋盘解答和预设数字
    if (levelConfig.solution) {
      currentBoard.setSolutionGrid(levelConfig.solution);
    }
    
    currentBoard.setPresetNumbers(levelConfig.initialGrid);
  }

  /**
   * 获取需要淡出淡入的游戏元素
   */
  static getGameElementsForFade(
    currentBoard: Phaser.GameObjects.GameObject | undefined,
    currentTitle: Phaser.GameObjects.GameObject | undefined,
    numberSelector: Phaser.GameObjects.GameObject[],
    starBoard: Phaser.GameObjects.GameObject | undefined
  ): Phaser.GameObjects.GameObject[] {
    const elements: Phaser.GameObjects.GameObject[] = [];
    
    // 添加当前棋盘
    if (currentBoard) {
      elements.push(currentBoard);
    }
    
    // 添加当前标题
    if (currentTitle) {
      elements.push(currentTitle);
    }
    
    // 添加数字选择器
    numberSelector.forEach(sprite => {
      if (sprite && (sprite as any).active) {
        elements.push(sprite);
      }
    });
    
    // 添加计分板（与棋盘一起淡出）
    if (starBoard) {
      elements.push(starBoard);
    }
    
    return elements;
  }
}
