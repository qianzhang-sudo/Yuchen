/**
 * Game场景初始化相关方法
 * 从Game.ts拆分出来，负责所有初始化逻辑
 */

import { Scene } from 'phaser';
import { GameLevel, ScreenOrientation } from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';
import { AssetManager } from '../managers/AssetManager';
import { OrientationManager } from '../managers/OrientationManager';
import { SudokuGame } from '../logic/SudokuGame';
import { UIManager } from '../components/UIComponents';
import { EventBus, EVENT_NAMES } from '../EventBus';
import { InteractionController } from '../controllers/InteractionController';
import { GameFlowController } from '../controllers/GameFlowController';
import { FeedbackController, FeedbackType } from '../controllers/FeedbackController';
import { InputSystem } from '../systems/InputSystem';
import { EventSystem } from '../systems/EventSystem';
import { GuideSystem } from '../guides/GuideSystem';
import { GuideAnimations } from '../guides/GuideAnimations';
import { AudioSystem } from '../audio/AudioSystem';
import { AnimationManager } from '../animations/AnimationManager';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { getGuideGestureInterval } from '../../utils/outputConfigLoader';

/**
 * Game场景初始化辅助类
 */
export class GameInitialization {
  /**
   * 初始化核心管理器
   */
  static async initializeCoreManagers(
    scene: Scene,
    layoutManager: LayoutManager,
    orientationManager: OrientationManager,
    assetManager: AssetManager,
    uiManager: UIManager,
    sudokuGame: SudokuGame,
    currentLevel: GameLevel
  ): Promise<void> {
    // 监听全局场景切换事件（在关卡淡出完成后触发）
    EventBus.on(EVENT_NAMES.SCENE_CHANGE, (data: any) => {
      // 这个回调会在Game类中实现
    }, scene);
    
    scene.events.once('shutdown', () => {
      EventBus.off(EVENT_NAMES.SCENE_CHANGE, undefined, scene);
    });
    
    // 初始化资源管理器
    assetManager.initialize(scene);
    
    // 检测并设置屏幕方向
    GameInitialization.detectAndSetOrientation(
      scene,
      layoutManager,
      orientationManager
    );
    
    // 设置OrientationManager的Scene引用
    orientationManager.setScene(scene);
    
    // 配置横竖屏管理器
    orientationManager.updateConfig({
      enableAnimation: true,
      duration: 300,
      easing: 'Power2.easeInOut',
      debounceDelay: 100
    });
  }

  /**
   * 初始化交互系统
   */
  static async initializeInteractionSystems(
    scene: Scene,
    sudokuGame: SudokuGame,
    animationManager: AnimationManager | undefined,
    gameElementsProvider: () => Phaser.GameObjects.GameObject[]
  ): Promise<{
    eventSystem: EventSystem;
    inputSystem: InputSystem;
    interactionController: InteractionController;
    gameFlowController: GameFlowController;
    feedbackController: FeedbackController;
    animationManager: AnimationManager;
  }> {
    // 确保动画管理器在交互系统初始化前可用
    if (!animationManager) {
      animationManager = new AnimationManager(scene);
    }
    
    // 事件系统 - 最先初始化
    const eventSystem = new EventSystem(scene, {
      enableQueue: true,
      enablePriority: true,
      enableMetrics: true,
      debugMode: false
    });
    
    // 输入系统
    const inputSystem = new InputSystem(scene, {
      enablePointer: true,
      enableKeyboard: true,
      enableGesture: false,
      debugMode: false
    });
    
    // 交互控制器
    const interactionController = new InteractionController(scene, sudokuGame, {
      touchHotspot: {
        minSize: 44,
        expansion: 8,
        debounceTime: 150
      },
      enableMultiTouch: false,
      enableHoverEffects: true,
      debugMode: false
    });
    
    // 游戏流程控制器
    const gameFlowController = new GameFlowController(scene, sudokuGame, animationManager, {
      enableTutorial: true,
      autoStart: false,
      maxClickCount: 35,
      debugMode: false
    });
    
    // 设置获取游戏元素的回调函数（用于关卡切换时的淡出动画）
    gameFlowController.setGameElementsProvider(gameElementsProvider);
    
    // 反馈控制器
    const feedbackController = new FeedbackController(scene, sudokuGame, {
      visual: {
        enableHighlights: true,
        enableAnimations: true,
        enableParticles: false,
        animationDuration: 300,
        highlightDuration: 1000,
        particleCount: 5
      },
      audio: {
        enableSounds: true,
        masterVolume: 1.0,
        soundVolumes: {
          [FeedbackType.SUCCESS]: 0.8,
          [FeedbackType.ERROR]: 0.7,
          [FeedbackType.CLICK]: 0.5,
          [FeedbackType.SELECT]: 0.6,
          [FeedbackType.LEVEL_COMPLETE]: 1.0,
          [FeedbackType.GAME_COMPLETE]: 1.0,
          [FeedbackType.HINT]: 0.4,
          [FeedbackType.WARNING]: 0.6
        }
      },
      haptic: {
        enableVibration: true,
        successPattern: [100],
        errorPattern: [50, 50, 100],
        clickPattern: [20]
      },
      debugMode: false
    });
    
    return {
      eventSystem,
      inputSystem,
      interactionController,
      gameFlowController,
      feedbackController,
      animationManager
    };
  }

  /**
   * 初始化引导和音效系统
   */
  static async initializeGuideAndAudioSystems(
    scene: Scene,
    sudokuGame: SudokuGame,
    animationManager: AnimationManager | undefined
  ): Promise<{
    guideSystem: GuideSystem;
    guideAnimations: GuideAnimations;
    audioSystem: AudioSystem;
    animationManager: AnimationManager;
  }> {
    // 动画管理器
    if (!animationManager) {
      animationManager = new AnimationManager(scene);
    }
    
    // 引导动画系统
    const guideAnimations = new GuideAnimations(scene);
    
    // GuideSystem 用于视觉渲染（气泡和手指），被 TwoStepGuideController 使用
    const guideSystem = new GuideSystem(scene, sudokuGame);
    
    // 音效系统 - 传入 Scene 实例以使用 Phaser 音频系统
    const audioSystem = new AudioSystem(scene);
    
    return {
      guideSystem,
      guideAnimations,
      audioSystem,
      animationManager
    };
  }

  /**
   * 初始化游戏逻辑
   */
  static async initializeGameLogic(
    sudokuGame: SudokuGame,
    currentLevel: GameLevel
  ): Promise<void> {
    await sudokuGame.initialize({
      autoStart: false,
      initialLevel: currentLevel,
      enableTutorial: true
    });
  }

  /**
   * 初始化两步式引导控制器
   */
  static initializeTwoStepGuide(
    scene: Scene,
    currentBoard: any,
    gameStateManager: any
  ): TwoStepGuideController | undefined {
    if (!currentBoard) {
      return undefined;
    }
    
    try {
      const controller = new TwoStepGuideController(
        scene,
        currentBoard,
        gameStateManager,
        {
          showOnGameStart: true,
          inactivityTimeout: getGuideGestureInterval(),
          bubbleImage: 'select',
          fingerImage: 'finger',
          autoHideOnAction: true,
          autoReshowOnInactivity: true,
          debugMode: true
        }
      );
      
      return controller;
    } catch (error) {
      console.error('[ERROR][Game] 两步式引导控制器初始化失败:', error);
      return undefined;
    }
  }

  /**
   * 检测并设置屏幕方向
   */
  static detectAndSetOrientation(
    scene: Scene,
    layoutManager: LayoutManager,
    orientationManager: OrientationManager
  ): ScreenOrientation {
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    const actualOrientation = windowWidth > windowHeight ?
        ScreenOrientation.LANDSCAPE : ScreenOrientation.PORTRAIT;
    
    layoutManager.setOrientation(actualOrientation);
    return actualOrientation;
  }
}
