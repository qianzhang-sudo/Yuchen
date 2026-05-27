/**
 * Game场景清理和公共方法
 * 从Game.ts拆分出来，负责销毁和公共API
 */

import { Scene } from 'phaser';
import { GameEventType } from '../types/GameTypes';
import { EventBus } from '../EventBus';
import { gameStateManager } from '../logic/GameState';
import { InteractionController } from '../controllers/InteractionController';
import { GameFlowController } from '../controllers/GameFlowController';
import { FeedbackController } from '../controllers/FeedbackController';
import { InputSystem } from '../systems/InputSystem';
import { EventSystem } from '../systems/EventSystem';
import { SudokuBoard } from '../components/SudokuBoard';
import { HighlightSystem } from '../components/HighlightSystem';
import { NumberSprite } from '../components/NumberSprite';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { GuideSystem } from '../guides/GuideSystem';
import { GuideAnimations } from '../guides/GuideAnimations';
import { AudioSystem, SoundTrigger } from '../audio/AudioSystem';
import { AnimationManager } from '../animations/AnimationManager';

/**
 * Game场景清理和公共方法辅助类
 */
export class GameCleanup {
  /**
   * 销毁场景
   */
  static destroy(
    scene: Scene,
    scoreUpdatedHandler: (() => void) | undefined,
    levelChangeHandler: (() => void) | undefined,
    interactionController: InteractionController | undefined,
    gameFlowController: GameFlowController | undefined,
    feedbackController: FeedbackController | undefined,
    inputSystem: InputSystem | undefined,
    eventSystem: EventSystem | undefined,
    currentBoard: SudokuBoard | undefined,
    highlightSystem: HighlightSystem | undefined,
    numberSelector: NumberSprite[],
    twoStepGuideController: TwoStepGuideController | undefined,
    guideSystem: GuideSystem | undefined,
    guideAnimations: GuideAnimations | undefined,
    audioSystem: AudioSystem | undefined,
    animationManager: AnimationManager | undefined
  ): void {
    // 移除事件监听器（防止内存泄漏和重复监听）
    if (scoreUpdatedHandler) {
      (scoreUpdatedHandler as any)();
    }
    
    if (levelChangeHandler) {
      (levelChangeHandler as any)();
    }
    
    // 移除 resize 监听器
    scene.scale.off('resize');
    
    // 销毁交互系统
    if (interactionController) {
      interactionController.destroy();
    }
    
    if (gameFlowController) {
      gameFlowController.destroy();
    }
    
    if (feedbackController) {
      feedbackController.destroy();
    }
    
    if (inputSystem) {
      inputSystem.destroy();
    }
    
    if (eventSystem) {
      eventSystem.destroy();
    }
    
    // 销毁UI组件
    if (currentBoard) {
      currentBoard.destroy();
    }
    
    if (highlightSystem) {
      highlightSystem.destroy();
    }
    
    numberSelector.forEach(sprite => sprite.destroy());
    
    // 销毁引导和音效系统
    GameCleanup.destroyGuideAndAudioSystems(
      twoStepGuideController,
      guideSystem,
      guideAnimations,
      audioSystem,
      animationManager
    );
  }

  /**
   * 销毁引导和音效系统
   */
  static destroyGuideAndAudioSystems(
    twoStepGuideController: TwoStepGuideController | undefined,
    guideSystem: GuideSystem | undefined,
    guideAnimations: GuideAnimations | undefined,
    audioSystem: AudioSystem | undefined,
    animationManager: AnimationManager | undefined
  ): void {
    // 清理新的引导系统
    if (twoStepGuideController) {
      twoStepGuideController.destroy();
    }
    
    // 清理 GuideSystem（视觉渲染器）
    if (guideSystem) {
      guideSystem.destroy();
    }
    
    if (guideAnimations) {
      guideAnimations.destroy();
    }
    
    if (audioSystem) {
      audioSystem.destroy();
    }
    
    if (animationManager) {
      animationManager.destroy();
    }
  }

  /**
   * 获取系统状态
   */
  static getSystemStatus(
    gameInitialized: boolean,
    isSystemsReady: boolean,
    currentLevel: any,
    currentOrientation: any,
    gameFlowController: GameFlowController | undefined,
    inputSystem: InputSystem | undefined,
    eventSystem: EventSystem | undefined
  ): any {
    return {
      gameInitialized,
      systemsReady: isSystemsReady,
      currentLevel,
      currentOrientation,
      flowState: gameFlowController?.getCurrentState(),
      clickCount: gameFlowController?.getClickCount() || 0,
      inputEnabled: inputSystem?.getConfig().enablePointer,
      eventQueueSize: eventSystem?.getQueueStatus().size || 0
    };
  }

  /**
   * 获取引导系统状态
   */
  static getGuideSystemStatus(
    twoStepGuideController: TwoStepGuideController | undefined,
    guideSystem: GuideSystem | undefined,
    audioSystem: AudioSystem | undefined
  ): any {
    return {
      twoStepGuideController: twoStepGuideController ? 'initialized' : 'not_initialized',
      guideSystem: guideSystem ? guideSystem.getCurrentState() : 'not_initialized',
      audioSystem: audioSystem ? audioSystem.getSystemStatus() : 'not_initialized'
    };
  }
}
