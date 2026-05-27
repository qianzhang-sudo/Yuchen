/**
 * Game场景关卡切换相关方法
 * 从Game.ts拆分出来，负责关卡切换逻辑
 */

import { Scene } from 'phaser';
import { GameLevel, ScreenOrientation } from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';
import { UIManager } from '../components/UIComponents';
import { TitleType, UIElementType } from '../components/UIComponents';
import { SudokuBoard } from '../components/SudokuBoard';
import { TitleElement, StarBoardElement } from '../components/UIComponents';
import { NumberSprite } from '../components/NumberSprite';
import { GameUICreation } from './GameUICreation';
import { gameStateManager } from '../logic/GameState';
import { AnimationManager } from '../animations/AnimationManager';
import { InteractionController } from '../controllers/InteractionController';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { OrientationManager } from '../managers/OrientationManager';
import { HighlightSystem, DEFAULT_HIGHLIGHT_CONFIG } from '../components/HighlightSystem';
import { BoardConfig } from '../components/SudokuBoard';
import { GameFlow } from './GameFlow';
import { getElementConfig } from '../config/ui-layout-config';
import { GameGuideSetup } from './GameGuideSetup';

/**
 * Game场景关卡切换辅助类
 */
export class GameLevelSwitch {
  /**
   * 切换到第二关
   */
  static async switchToLevel2(
    scene: Scene,
    layoutManager: LayoutManager,
    uiManager: UIManager,
    orientationManager: OrientationManager,
    animationManager: AnimationManager,
    sudokuGame: any,
    interactionController: InteractionController,
    guideSystem: any,
    currentLevel: GameLevel,
    currentTitle: TitleElement | undefined,
    currentBoard: SudokuBoard | undefined,
    starBoard: StarBoardElement | undefined,
    numberSelector: NumberSprite[],
    initializeTwoStepGuide: () => TwoStepGuideController | undefined,
    setupClickInteraction: () => void,
    initializeHighlightSystem: () => HighlightSystem,
    loadCurrentLevel: () => void,
    updateLayout: (newBoard: SudokuBoard | undefined) => void,
    startGuideAndTutorial: () => void,
    onNumberClick: (number: number) => void
  ): Promise<{
    newTitle: TitleElement | undefined;
    newBoard: SudokuBoard | undefined;
    newHighlightSystem: HighlightSystem;
    newTwoStepGuideController: TwoStepGuideController | undefined;
    newNumberSelector: NumberSprite[];
    newNumberSpritesMap: Map<number, NumberSprite>;
  }> {
    const newLevel = GameLevel.LEVEL_2;
    
    // 更新标题
    let newTitle: TitleElement | undefined;
    if (currentTitle) {
      currentTitle.destroy();
      newTitle = uiManager.createTitle(TitleType.LEVEL2, {
        type: UIElementType.TITLE,
        visible: true,
        interactive: false,
        depth: 600
      });
      // 立即设置为透明，避免淡入动画时出现1->0->1的闪烁
      if (newTitle) {
        newTitle.setAlpha(0);
      }
    }
    
    // 重新创建9x9棋盘
    let newBoard: SudokuBoard | undefined;
    if (currentBoard) {
      currentBoard.destroy();
      const boardType = '9x9';
      const boardConfig: BoardConfig = {
        boardType,
        interactive: true,
        showHighlights: true,
        depth: 100
      };
      newBoard = new SudokuBoard(scene, boardConfig);
      
      // 立即设置新棋盘为透明，避免淡入动画时出现1->0->1的闪烁
      // 淡入动画会从0->1，这样只有一次透明度变化
      if (newBoard) {
        newBoard.setAlpha(0);
      }
      
      // 立即设置新棋盘的正确位置，避免先显示在 (0,0) 然后移动
      // 注意：不在这里调用 updateLayout，因为数据还没有加载
      // updateLayout 会在数据加载后，在 Game.ts 中统一调用
      if (newBoard && newBoard.scene) {
        const currentOrientation = layoutManager.getOrientation();
        const isLandscape = currentOrientation === ScreenOrientation.LANDSCAPE;
        const elementName = 'board9x9';
        const config = getElementConfig(elementName, isLandscape);
        
        if (config?.position) {
          newBoard.setPosition(config.position.x, config.position.y);
          
          // 如果有缩放配置，应用缩放
          if (config.scale !== undefined) {
            if (typeof config.scale === 'number') {
              newBoard.setScale(config.scale);
            } else {
              newBoard.setScale(config.scale.x, config.scale.y);
            }
          }
        }
        // 不调用 updateLayout，等待数据加载后在 Game.ts 中统一调用
      }
    }
    
    // 重新初始化高亮系统
    const newHighlightSystem = initializeHighlightSystem();
    
    // 确保新棋盘已完全初始化后再加载数据
    // 直接使用新棋盘加载关卡数据，而不是通过回调（因为回调可能还在使用旧的 currentBoard）
    if (newBoard && newBoard.scene) {
      GameFlow.loadCurrentLevel(sudokuGame, newBoard);
      
      // 等待一帧，确保棋盘数据已完全加载和渲染
      await new Promise(resolve => scene.time.delayedCall(50, resolve));
    } else {
      // 如果新棋盘未正确初始化，使用回调（但可能会失败）
      console.warn('[GameLevelSwitch] 新棋盘未正确初始化，尝试使用回调加载关卡数据');
      loadCurrentLevel();
    }
    
    // 更新计分板配置和位置（在淡入前完成，避免闪烁）
    // 注意：这里先不更新位置，等布局更新完成后再更新
    if (starBoard && newBoard) {
      const level2Config = gameStateManager.getScoreConfig().level2;
      starBoard.updateForLevelTransition(newBoard, level2Config.starThresholds);
      // 立即设置为透明，避免淡入动画时出现1->0->1的闪烁
      starBoard.setAlpha(0);
      // 暂时不调用 setBoardReference，等布局更新完成后再调用
    } else {
      console.warn('[Game] StarBoard或新棋盘不存在，无法更新计分板');
    }
    
    // 重新设置点击交互系统（使用新棋盘，而不是通过回调）
    // 注意：这里直接使用新棋盘，因为回调中的 this.currentBoard 还是旧的
    if (newBoard && newBoard.scene) {
      // 清理旧的交互状态（清除选中状态、高亮等）
      const clickManager = (interactionController as any).clickInteractionManager;
      if (clickManager) {
        // 清除旧的选中状态和高亮
        clickManager.clearSelection();
        // 重置交互管理器状态（如果有重置方法）
        if (typeof clickManager.reset === 'function') {
          clickManager.reset();
        }
      }
      
      // 设置棋盘引用到反馈控制器
      const feedbackController = (interactionController as any).feedbackController;
      if (feedbackController && newBoard) {
        feedbackController.setBoard(newBoard);
      }
      
      // 设置反馈控制器到交互控制器
      if (feedbackController) {
        interactionController.setFeedbackController(feedbackController);
      }
      
      // 设置点击交互（使用新棋盘）
      interactionController.setupClickInteraction(newBoard, undefined);
      
      // 设置新的高亮系统
      if (clickManager && newHighlightSystem) {
        clickManager.setHighlightSystem(newHighlightSystem);
      }
    }
    
    // 重新初始化两步式引导控制器（使用新棋盘）
    let newTwoStepGuideController: TwoStepGuideController | undefined;
    if (newBoard && newBoard.scene) {
      // 直接使用新棋盘初始化引导控制器，而不是通过回调
      newTwoStepGuideController = GameGuideSetup.initializeAndConfigureTwoStepGuide(
        scene,
        newBoard,
        guideSystem,
        orientationManager,
        interactionController,
        GameLevel.LEVEL_2,
        undefined // 旧的控制器会在 Game.ts 中销毁
      );
      
      // 将两步式引导控制器传递给点击交互管理器
      const clickManager = (interactionController as any).clickInteractionManager;
      if (clickManager && newTwoStepGuideController) {
        clickManager.setTwoStepGuideController(newTwoStepGuideController);
      }
    }
    
    // 在淡入之前完成所有布局更新，确保初始化完成后再淡入（避免闪烁）
    // 传入新棋盘，让 updateLayout 使用新棋盘完成所有布局初始化
    updateLayout(newBoard);
    
    // 等待一小段时间，确保棋盘布局完全稳定（避免getBounds时棋盘还在更新）
    await new Promise(resolve => scene.time.delayedCall(50, resolve));
    
    // 布局稳定后，更新计分板位置（在淡入动画开始前完成，不等待淡入结束）
    if (starBoard && newBoard) {
      starBoard.setBoardReference(newBoard);
    }
    
    // 销毁旧的数字选择器（第一关的4个数字）
    numberSelector.forEach(sprite => {
      if (sprite && sprite.active) {
        sprite.destroy();
      }
    });
    numberSelector.length = 0; // 清空数组
    
    // 重新创建数字选择器（第二关的9个数字）
    const numberSelectorResult = GameUICreation.createNumberSelector(
      scene,
      layoutManager,
      onNumberClick,
      GameLevel.LEVEL_2
    );
    const newNumberSelector = numberSelectorResult.sprites;
    const newNumberSpritesMap = numberSelectorResult.spritesMap;
    
    // 立即设置为透明，避免淡入动画时出现闪烁
    newNumberSelector.forEach(sprite => {
      if (sprite && sprite.active) {
        sprite.setAlpha(0);
      }
    });
    
    // 收集需要淡入的游戏元素
    // 注意：所有元素在创建时已经设置为透明，这里只需要收集即可
    const elementsToFadeIn: Phaser.GameObjects.GameObject[] = [];
    if (newBoard) {
      elementsToFadeIn.push(newBoard);
    }
    if (newTitle) {
      elementsToFadeIn.push(newTitle);
    }
    if (starBoard) {
      elementsToFadeIn.push(starBoard);
    }
    newNumberSelector.forEach(sprite => {
      if (sprite) {
        elementsToFadeIn.push(sprite);
      }
    });
    
    // 执行淡入动画（400ms）- 此时所有布局已经初始化完成
    await animationManager.fadeInGameElements(elementsToFadeIn, 400);
    
    // 重新启动引导系统（延迟以确保所有组件初始化完成，包括棋盘数据加载）
    // 延迟时间增加到800ms，确保棋盘数据已完全加载
    scene.time.delayedCall(800, () => {
      startGuideAndTutorial();
    });
    
    return {
      newTitle,
      newBoard,
      newHighlightSystem,
      newTwoStepGuideController,
      newNumberSelector,
      newNumberSpritesMap
    };
  }

  /**
   * 处理场景切换事件
   */
  static onSceneChange(
    data: any,
    currentLevel: GameLevel,
    pendingLevelSwitchTarget: GameLevel | null,
    switchToLevel2: () => Promise<void>
  ): { shouldSwitch: boolean; targetLevel: GameLevel | null } {
    if (!data) {
      return { shouldSwitch: false, targetLevel: null };
    }
    
    const targetLevel: GameLevel | undefined = data.to ?? data.level ?? data.targetLevel;
    
    if (targetLevel === undefined) {
      return { shouldSwitch: false, targetLevel: null };
    }
    
    // 避免重复切换到当前关卡
    if (targetLevel === currentLevel && !pendingLevelSwitchTarget) {
      return { shouldSwitch: false, targetLevel: null };
    }
    
    if (targetLevel === GameLevel.LEVEL_2) {
      if (currentLevel !== GameLevel.LEVEL_2) {
        return { shouldSwitch: true, targetLevel: GameLevel.LEVEL_2 };
      }
    } else if (targetLevel === GameLevel.LEVEL_1) {
      // TODO: 如需支持返回第一关，可在此实现对应逻辑
    }
    
    return { shouldSwitch: false, targetLevel: null };
  }
}
