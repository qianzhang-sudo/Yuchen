/**
 * Game场景引导系统设置相关方法
 * 从Game.ts拆分出来，负责引导系统的配置和设置
 */

import { Scene } from 'phaser';
import { GameLevel } from '../types/GameTypes';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { GuideSystem } from '../guides/GuideSystem';
import { OrientationManager } from '../managers/OrientationManager';
import { InteractionController } from '../controllers/InteractionController';
import { SudokuBoard } from '../components/SudokuBoard';
import { gameStateManager } from '../logic/GameState';
import { GameInitialization } from './GameInitialization';

/**
 * Game场景引导系统设置辅助类
 */
export class GameGuideSetup {
  /**
   * 配置两步式引导控制器
   */
  static configureTwoStepGuide(
    controller: TwoStepGuideController,
    guideSystem: GuideSystem,
    orientationManager: OrientationManager,
    interactionController: InteractionController,
    currentLevel: GameLevel
  ): void {
    // 设置视觉渲染器（使用 GuideSystem）
    controller.setVisualRenderer(guideSystem);
    
    // 设置当前关卡
    controller.updateLevel(currentLevel);
    
    // 将引导控制器引用传递给横竖屏管理器
    orientationManager.setGuideController(controller);
    
    // 监听引导完成事件
    controller.addEventListener('guide-completed', () => {
      // 引导完成处理
    });

    // 确保点击管理器引用最新的引导控制器（尤其是关卡切换后）
    const clickManager = (interactionController as any)?.clickInteractionManager;
    if (clickManager?.setTwoStepGuideController) {
      clickManager.setTwoStepGuideController(controller);
    }
  }

  /**
   * 初始化并配置两步式引导控制器
   */
  static initializeAndConfigureTwoStepGuide(
    scene: Scene,
    currentBoard: SudokuBoard | undefined,
    guideSystem: GuideSystem,
    orientationManager: OrientationManager,
    interactionController: InteractionController,
    currentLevel: GameLevel,
    existingController: TwoStepGuideController | undefined
  ): TwoStepGuideController | undefined {
    if (!currentBoard) {
      return undefined;
    }

    // 销毁旧的引导控制器，防止事件监听残留或状态错位
    if (existingController) {
      existingController.destroy();
    }
    
    const controller = GameInitialization.initializeTwoStepGuide(
      scene,
      currentBoard,
      gameStateManager
    );
    
    if (controller) {
      GameGuideSetup.configureTwoStepGuide(
        controller,
        guideSystem,
        orientationManager,
        interactionController,
        currentLevel
      );
    }
    
    return controller;
  }
}
