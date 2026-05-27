/**
 * Game场景事件处理相关方法
 * 从Game.ts拆分出来，负责所有事件处理逻辑
 */

import { Scene } from 'phaser';
import { GameLevel, GameEventType } from '../types/GameTypes';
import { ScreenOrientation } from '../types/GameTypes';
import { EventBus } from '../EventBus';
import { gameStateManager } from '../logic/GameState';
import { SudokuGame } from '../logic/SudokuGame';
import { SudokuBoard } from '../components/SudokuBoard';
import { StarBoardElement } from '../components/UIComponents';
import { GameFlowController, GameFlowState } from '../controllers/GameFlowController';
import { FeedbackController, FeedbackType } from '../controllers/FeedbackController';
import { NumberSprite } from '../components/NumberSprite';

/**
 * Game场景事件处理辅助类
 */
export class GameEvents {
  /**
   * 处理游戏流程状态变化
   */
  static handleFlowStateChange(
    scene: Scene,
    data: any,
    handlers: {
      onTutorialStart: () => void;
      onGameStart: () => void;
      onLevelComplete: () => void;
      onLevelSwitching: () => void;
      onGameComplete: () => void;
      onAutoRedirect: () => void;
    }
  ): void {
    const { state } = data;
    
    switch (state) {
      case GameFlowState.TUTORIAL:
        handlers.onTutorialStart();
        break;
        
      case GameFlowState.PLAYING:
        handlers.onGameStart();
        break;
        
      case GameFlowState.LEVEL_COMPLETE:
        handlers.onLevelComplete();
        break;
        
      case GameFlowState.LEVEL_SWITCHING:
        handlers.onLevelSwitching();
        break;
        
      case GameFlowState.GAME_COMPLETE:
        handlers.onGameComplete();
        break;
        
      case GameFlowState.AUTO_REDIRECT:
        handlers.onAutoRedirect();
        break;
    }
  }

  /**
   * 处理反馈事件
   */
  static handleFeedbackEvent(
    data: any,
    handlers: {
      onSuccess: (data: any) => void;
      onError: (data: any) => void;
      onLevelComplete: (data: any) => void;
    }
  ): void {
    switch (data.type) {
      case FeedbackType.SUCCESS:
        handlers.onSuccess(data);
        break;
        
      case FeedbackType.ERROR:
        handlers.onError(data);
        break;
        
      case FeedbackType.LEVEL_COMPLETE:
        handlers.onLevelComplete(data);
        break;
    }
  }

  /**
   * 监听分数更新事件
   */
  static setupScoreUpdateListener(
    scene: Scene,
    starBoard: StarBoardElement | undefined,
    currentBoard: SudokuBoard | undefined,
    sudokuGame: SudokuGame,
    onScoreUpdate: (data: any) => void
  ): () => void {
    const handler = (data: any) => {
      // 检查是否为正确移动，如果是则播放粒子动画
      if (data.reason === 'correct_move' && data.position && starBoard && currentBoard) {
        // 1. 确定目标星星索引（当前未满的星星）
        const targetStarIndex = starBoard.getNextUnfilledStarIndex();
        
        // 2. 获取源位置（格子的世界坐标中心）
        const cellWorldPos = currentBoard.getCellWorldCenter(data.position.row, data.position.col);
        
        if (cellWorldPos) {
          // 3. 播放粒子飞行动画，并在完成时更新分数显示
          let particleCount = GameEvents.calculateParticleCount(
            data.position,
            sudokuGame
          );
          
          starBoard.playParticleToStar(
            cellWorldPos.x,
            cellWorldPos.y,
            targetStarIndex,
            particleCount,
            () => {
              // 粒子到达后才更新分数显示和星星
              if (starBoard && typeof data.newScore === 'number') {
                starBoard.updateScore(data.newScore, true);
                const starCount = gameStateManager.getStarCount();
                starBoard.updateStars(starCount, true);
              }
            }
          );
          
          return;
        }
      }
      
      // 非正确移动时立即更新（错误、关卡完成等）
      if (starBoard && typeof data.newScore === 'number') {
        starBoard.updateScore(data.newScore, true);
        const starCount = gameStateManager.getStarCount();
        starBoard.updateStars(starCount, true);
      }
    };
    
    EventBus.on('scoreUpdated', handler);
    
    // 返回清理函数
    return () => {
      EventBus.off('scoreUpdated', handler);
    };
  }

  /**
   * 计算粒子数量
   */
  static calculateParticleCount(
    position: { row: number; col: number },
    sudokuGame: SudokuGame
  ): number {
    let particleCount = 0;

    // 基础分：填写成功就有5分
    particleCount += 5;

    // 检测完成的结构
    if (position && sudokuGame) {
      const { row, col } = position;
      const grid = sudokuGame.getCurrentGrid();
      const solution = sudokuGame.getSolutionGrid();
      const levelConfig = sudokuGame.getCurrentLevelConfig();
      const initialGrid = levelConfig.initialGrid;
      const gridSize = grid.length;
      
      // 检查行是否完成
      let rowComplete = true;
      if (row >= 0 && row < gridSize && initialGrid[row] && grid[row] && solution[row]) {
        for (let c = 0; c < gridSize; c++) {
          const isInitial = initialGrid[row][c] !== 0;
          const isCorrect = grid[row][c] === solution[row][c] && grid[row][c] !== 0;
          if (!isInitial && !isCorrect) {
            rowComplete = false;
            break;
          }
        }
      } else {
        rowComplete = false;
      }
      if (rowComplete) {
        particleCount += 10;
      }
      
      // 检查列是否完成
      let colComplete = true;
      if (col >= 0 && col < gridSize) {
        for (let r = 0; r < gridSize; r++) {
          if (initialGrid[r] && grid[r] && solution[r] && 
              col >= 0 && col < initialGrid[r].length && 
              col < grid[r].length && col < solution[r].length) {
            const isInitial = initialGrid[r][col] !== 0;
            const isCorrect = grid[r][col] === solution[r][col] && grid[r][col] !== 0;
            if (!isInitial && !isCorrect) {
              colComplete = false;
              break;
            }
          } else {
            colComplete = false;
            break;
          }
        }
      } else {
        colComplete = false;
      }
      if (colComplete) {
        particleCount += 10;
      }
      
      // 检查子区域是否完成（根据gridSize动态计算boxSize）
      // 第一关：4×4棋盘，boxSize = 2（2×2子区域）
      // 第二关：9×9棋盘，boxSize = 3（3×3子区域）
      const boxSize = Math.sqrt(gridSize); // 4×4 -> 2, 9×9 -> 3
      const boxRow = Math.floor(row / boxSize) * boxSize;
      const boxCol = Math.floor(col / boxSize) * boxSize;
      let boxComplete = true;
      
      // 检查边界，防止数组越界
      if (boxRow + boxSize <= gridSize && boxCol + boxSize <= gridSize) {
        for (let r = boxRow; r < boxRow + boxSize; r++) {
          for (let c = boxCol; c < boxCol + boxSize; c++) {
            // 检查数组边界
            if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
              const isInitial = initialGrid[r] && initialGrid[r][c] !== 0;
              const isCorrect = grid[r] && grid[r][c] === solution[r][c] && grid[r][c] !== 0;
              if (!isInitial && !isCorrect) {
                boxComplete = false;
                break;
              }
            } else {
              boxComplete = false;
              break;
            }
          }
          if (!boxComplete) break;
        }
      } else {
        boxComplete = false;
      }
      
      if (boxComplete) {
        particleCount += 50;
      }
    }
    
    return particleCount;
  }

  /**
   * 监听关卡切换事件
   */
  static setupLevelChangeListener(
    onLevelChange: (data: any) => void
  ): () => void {
    const handler = (data: any) => {
      if (!data || typeof data.toLevel !== 'number') {
        console.warn('[Game] 关卡切换事件数据无效:', data);
        return;
      }
      
      onLevelChange(data);
    };
    
    gameStateManager.addEventListener(GameEventType.LEVEL_CHANGE, handler);
    
    // 返回清理函数
    return () => {
      gameStateManager.removeEventListener(GameEventType.LEVEL_CHANGE, handler);
    };
  }

  /**
   * 设置全局事件监听
   */
  static setupGlobalEventListeners(
    scene: Scene,
    layoutManager: any,
    currentOrientation: ScreenOrientation,
    handlers: {
      onResize: () => void;
      onGameStateChange: (event: any) => void;
      onOrientationChange: (data: any) => void;
    }
  ): void {
    // 监听屏幕尺寸变化
    scene.scale.on('resize', handlers.onResize);
    
    // 监听游戏状态变化
    gameStateManager.addEventListener('stateChange', handlers.onGameStateChange);
    
    // 监听React的方向变化通知
    EventBus.on('react-orientation-change', handlers.onOrientationChange);
  }

  /**
   * 处理引导数字脉冲
   */
  static handleGuideNumberPulse(
    scene: Scene,
    payload: any,
    numberSelector: NumberSprite[],
    guideNumberButtonStates: Map<number, {
      baseScaleX: number;
      baseScaleY: number;
      baseAlpha: number;
      activeTween?: Phaser.Tweens.Tween;
    }>
  ): void {
    if (!payload || typeof payload.number !== 'number') {
      return;
    }

    const number = Math.floor(payload.number);
    if (number < 1) {
      return;
    }

    const index = number - 1;
    const sprite = numberSelector[index];
    if (!sprite) {
      return;
    }

    const action: 'press' | 'release' = payload.action === 'press' ? 'press' : 'release';
    const pressDuration = typeof payload.pressDuration === 'number' ? payload.pressDuration : 160;
    const releaseDuration = typeof payload.releaseDuration === 'number' ? payload.releaseDuration : 220;

    let state = guideNumberButtonStates.get(number);
    if (!state) {
      if (action === 'release') {
        return;
      }
      state = {
        baseScaleX: sprite.scaleX || 1,
        baseScaleY: sprite.scaleY || 1,
        baseAlpha: sprite.alpha ?? 1
      };
      guideNumberButtonStates.set(number, state);
    } else if (action === 'press') {
      state.baseScaleX = sprite.scaleX || state.baseScaleX;
      state.baseScaleY = sprite.scaleY || state.baseScaleY;
      state.baseAlpha = sprite.alpha ?? state.baseAlpha;
    }

    if (state.activeTween) {
      state.activeTween.stop();
      state.activeTween.remove?.();
      state.activeTween = undefined;
    }

    const duration = action === 'press' ? pressDuration : releaseDuration;
    const targetScaleX = action === 'press' ? state.baseScaleX * 1.2 : state.baseScaleX;
    const targetScaleY = action === 'press' ? state.baseScaleY * 1.2 : state.baseScaleY;
    const targetAlpha = action === 'press'
      ? Math.max(0, state.baseAlpha * 0.8)
      : state.baseAlpha;

    state.activeTween = scene.tweens.add({
      targets: sprite,
      scaleX: targetScaleX,
      scaleY: targetScaleY,
      alpha: targetAlpha,
      duration,
      ease: action === 'press' ? 'Cubic.easeOut' : 'Cubic.easeInOut',
      onComplete: () => {
        if (state) {
          state.activeTween = undefined;
          if (action === 'release') {
            sprite.setScale(state.baseScaleX, state.baseScaleY);
            sprite.setAlpha(state.baseAlpha);
          }
        }
      }
    });
  }
}
