/**
 * Game场景系统连接相关方法
 * 从Game.ts拆分出来，负责系统之间的连接和配置
 */

import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { InteractionController } from '../controllers/InteractionController';
import { GameFlowController } from '../controllers/GameFlowController';
import { FeedbackController } from '../controllers/FeedbackController';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { SudokuBoard } from '../components/SudokuBoard';
import { HighlightSystem } from '../components/HighlightSystem';
import { GuideSystem } from '../guides/GuideSystem';
import { OrientationManager } from '../managers/OrientationManager';
import { GameLevel } from '../types/GameTypes';
import { gameStateManager } from '../logic/GameState';
import { GameInitialization } from './GameInitialization';
import { AudioSystem } from '../audio/AudioSystem';

/**
 * Game场景系统连接辅助类
 */
export class GameSystemConnections {
  /**
   * 设置点击交互系统
   */
  static setupClickInteraction(
    scene: Scene,
    currentBoard: SudokuBoard | undefined,
    feedbackController: FeedbackController | undefined,
    interactionController: InteractionController,
    highlightSystem: HighlightSystem | undefined,
    guideSystem: GuideSystem,
    orientationManager: OrientationManager,
    currentLevel: GameLevel,
    initializeTwoStepGuide: () => TwoStepGuideController | undefined,
    setTwoStepGuideController: (controller: TwoStepGuideController) => void,
    audioSystem?: AudioSystem
  ): TwoStepGuideController | undefined {
    if (!currentBoard) {
      console.error('[ERROR][Game] 无法设置点击交互：棋盘未初始化');
      return undefined;
    }
    
    // 设置棋盘引用到反馈控制器
    if (feedbackController && currentBoard) {
      feedbackController.setBoard(currentBoard);
    }
    
    // 设置反馈控制器到交互控制器
    if (feedbackController) {
      interactionController.setFeedbackController(feedbackController);
    }
    
    // 设置音频系统到交互控制器
    if (audioSystem) {
      interactionController.setAudioSystem(audioSystem);
    }
    
    // 设置点击交互
    interactionController.setupClickInteraction(currentBoard, undefined);
    
    // 设置高亮系统（如果有）
    const clickManager = (interactionController as any).clickInteractionManager;
    if (clickManager && highlightSystem) {
      clickManager.setHighlightSystem(highlightSystem);
    }
    
    // 初始化两步式引导控制器
    const twoStepGuideController = initializeTwoStepGuide();
    
    // 将两步式引导控制器传递给点击交互管理器
    if (clickManager && twoStepGuideController) {
      clickManager.setTwoStepGuideController(twoStepGuideController);
    }
    
    return twoStepGuideController;
  }

  /**
   * 连接输入系统和交互控制器
   */
  static connectInputToInteraction(): void {
    // 输入系统将原始输入转换为交互事件
    // 这个连接已经在各自的初始化中建立
  }

  /**
   * 连接交互控制器和游戏流程
   */
  static connectInteractionToFlow(): void {
    // 交互控制器的事件传递给游戏流程控制器
    // 游戏流程控制器会处理这些事件并更新流程状态
  }

  /**
   * 连接游戏流程和反馈系统
   */
  static connectFlowToFeedback(
    gameFlowController: GameFlowController,
    onStateChange: (data: any) => void
  ): void {
    // 游戏流程状态变化触发反馈
    gameFlowController.addEventListener('stateChange', onStateChange);
  }

  /**
   * 连接反馈系统和UI组件
   */
  static connectFeedbackToUI(
    feedbackController: FeedbackController,
    highlightSystem: HighlightSystem | undefined,
    onFeedback: (data: any) => void
  ): void {
    // 反馈控制器设置高亮系统引用
    if (highlightSystem) {
      feedbackController.setHighlightSystem(highlightSystem);
    }
    
    // 反馈事件处理
    feedbackController.addEventListener('feedback', onFeedback);
  }

  /**
   * 连接引导和音效系统
   */
  static connectGuideAndAudioSystems(
    scene: Scene,
    guideNumberPulseHandler: (payload: any) => void,
    guideNumberButtonStates: Map<number, {
      baseScaleX: number;
      baseScaleY: number;
      baseAlpha: number;
      activeTween?: Phaser.Tweens.Tween;
    }>
  ): void {
    // 监听教程事件
    EventBus.on('tutorial-complete', () => {
      // 教程完成处理
    });
    
    EventBus.on('tutorial-skip', () => {
      // 教程跳过处理
    });
    
    // 监听引导事件
    EventBus.on('guide-event', (data: any) => {
      // 引导事件处理
    });

    EventBus.on('guide-number-pulse', guideNumberPulseHandler);

    scene.events.once('shutdown', () => {
      EventBus.off('guide-number-pulse', guideNumberPulseHandler);
      guideNumberButtonStates.forEach(state => {
        if (state.activeTween) {
          state.activeTween.stop();
          state.activeTween.remove?.();
        }
      });
      guideNumberButtonStates.clear();
    });
  }
}
