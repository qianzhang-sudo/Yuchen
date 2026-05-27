import { Scene } from 'phaser';
import {
  GameLevel,
  ScreenOrientation,
  CellPosition,
  GameEventType
} from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';
import { AssetManager } from '../managers/AssetManager';
import { SudokuGame } from '../logic/SudokuGame';
import { gameStateManager } from '../logic/GameState';
import { SudokuBoard } from '../components/SudokuBoard';
import { NumberSprite } from '../components/NumberSprite';
import { DragHandler } from '../components/DragHandler';
import { 
  UIManager, 
  TitleElement,
  StarBoardElement,
  FingerGuideElement,
  InteractiveButtonElement,
  ProductInfoElement
} from '../components/UIComponents';
import { HighlightSystem } from '../components/HighlightSystem';
import { EventBus, EVENT_NAMES } from '../EventBus';

// 导入新的交互系统
import { InteractionController } from '../controllers/InteractionController';
import { GameFlowController } from '../controllers/GameFlowController';
import { FeedbackController } from '../controllers/FeedbackController';
import { InputSystem } from '../systems/InputSystem';
import { EventSystem } from '../systems/EventSystem';

// 导入引导和音效系统
import { GuideSystem } from '../guides/GuideSystem';
import { GuideAnimations } from '../guides/GuideAnimations';
import { AudioSystem, SoundTrigger } from '../audio/AudioSystem';
import { AnimationManager } from '../animations/AnimationManager';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';

import { OrientationManager } from '../managers/OrientationManager';
import download from './constants/download';

// 导入拆分后的辅助类
import { GameInitialization } from './GameInitialization';
import { GameUICreation } from './GameUICreation';
import { GameLayout } from './GameLayout';
import { GameEvents } from './GameEvents';
import { GameLevelSwitch } from './GameLevelSwitch';
import { GameSystemConnections } from './GameSystemConnections';
import { GameCleanup } from './GameCleanup';
import { GameFlow } from './GameFlow';
import { GameHandlers } from './GameHandlers';
import { GameGuideSetup } from './GameGuideSetup';
import { GamePublicAPI } from './GamePublicAPI';

/**
 * 主游戏场景 - 第三阶段集成版本
 * 
 * 完整集成所有交互系统和状态管理
 * 提供无缝的用户体验和完整的游戏流程
 */
export class Game extends Scene {
  // === 核心管理器 ===
  private layoutManager: LayoutManager;
  private orientationManager: OrientationManager;
  private assetManager: AssetManager;
  private uiManager: UIManager;
  private sudokuGame: SudokuGame;
  
  // === 新的交互系统 ===
  private interactionController: InteractionController;
  private gameFlowController: GameFlowController;
  private feedbackController: FeedbackController;
  private inputSystem: InputSystem;
  private eventSystem: EventSystem;
  
  // === 引导和音效系统 ===
  private guideSystem: GuideSystem;
  private guideAnimations: GuideAnimations;
  private audioSystem: AudioSystem;
  private animationManager: AnimationManager;
  private twoStepGuideController?: TwoStepGuideController;
  
  // === 游戏组件 ===
  private currentBoard?: SudokuBoard;
  private board3x3?: SudokuBoard;
  private board9x9?: SudokuBoard;
  private highlightSystem?: HighlightSystem;
  private numberSelector: NumberSprite[] = [];
  private numberSpritesMap: Map<number, NumberSprite> = new Map();
  private guideNumberButtonStates: Map<number, {
    baseScaleX: number;
    baseScaleY: number;
    baseAlpha: number;
    activeTween?: Phaser.Tweens.Tween;
  }> = new Map();
  private dragHandler?: DragHandler;
  
  // === UI元素 ===
  /** 第二关 9×9 棋盘专用背景图（渲染在棋盘和数字之下） */
  private level2BoardBackground: Phaser.GameObjects.Image | null = null;
  /** 第二关从左到右扫过的黑色对角线（level2 开始时播一次） */
  private level2BoardBlackRect: Phaser.GameObjects.Rectangle | null = null;
  /** 黑条用的棋盘区域遮罩（只显示在棋盘内的部分） */
  private level2BoardDiagonalMaskGraphics: Phaser.GameObjects.Graphics | null = null;
  private level2BoardDiagonalAnimated = false;
  /** 标记：正在播放第二关结束序列（淡出→缩放+扫过→下载），期间不更新背景布局 */
  private isPlayingLevel2CompleteSequence = false;
  private currentTitle?: TitleElement;
  private starBoard?: StarBoardElement;
  private fingerGuide?: FingerGuideElement;
  private jumpButton?: InteractiveButtonElement;
  private productInfo?: ProductInfoElement;
  
  // === 状态管理 ===
  private currentOrientation: ScreenOrientation = ScreenOrientation.PORTRAIT;
  private currentLevel: GameLevel = GameLevel.LEVEL_1;
  private gameInitialized: boolean = false;
  private isSystemsReady: boolean = false;
  private isResizing: boolean = false;
  private isSwitchingLevel: boolean = false;
  private pendingLevelSwitchTarget: GameLevel | null = null;
  
  // === 事件监听器引用（用于清理） ===
  private scoreUpdatedHandler?: () => void;
  private levelChangeHandler?: () => void;
  private on3x3BoxComplete?: () => void;

  constructor() {
    super('Game');
  }

  /**
   * 场景创建入口
   */
  async create() {
    try {
      // 读取URL参数以支持直接启动指定关卡（用于调试）
      const urlParams = new URLSearchParams(window.location.search);
      const levelParam = urlParams.get('level');
      if (levelParam === '2') {
        this.currentLevel = GameLevel.LEVEL_2;
      }
      
      await this.initializeCoreManagers();
      await this.initializeInteractionSystems();
      await this.initializeGameLogic();
      await this.createGameInterface();
      await this.establishSystemConnections();
      
      this.gameInitialized = true;
      this.updateLayout();
      await this.startGameFlow();
      // 直接进入第二关时：先显示棋盘和数字，再淡入背景图
      if (this.currentLevel === GameLevel.LEVEL_2) {
        this.time.delayedCall(150, () => this.fadeInLevel2BoardBackground());
      }
    } catch (error) {
      console.error('[ERROR][Game] 游戏场景初始化失败:', error);
      throw error;
    }
  }

  /**
   * 初始化核心管理器
   */
  private async initializeCoreManagers(): Promise<void> {
    // 基础管理器
    this.layoutManager = LayoutManager.getInstance();
    this.orientationManager = OrientationManager.getInstance();
    this.assetManager = AssetManager.getInstance();
    this.uiManager = new UIManager(this);
    this.sudokuGame = new SudokuGame();
    
    // 监听全局场景切换事件（在关卡淡出完成后触发）
    EventBus.on(EVENT_NAMES.SCENE_CHANGE, this.onSceneChange, this);
    this.events.once('shutdown', () => {
      EventBus.off(EVENT_NAMES.SCENE_CHANGE, this.onSceneChange, this);
    });
    
    // 初始化资源管理器
    this.assetManager.initialize(this);
    
    // 检测并设置屏幕方向
    this.currentOrientation = GameInitialization.detectAndSetOrientation(
      this,
      this.layoutManager,
      this.orientationManager
    );
    
    // 设置OrientationManager的Scene引用
    this.orientationManager.setScene(this);
    
    // 配置横竖屏管理器
    this.orientationManager.updateConfig({
      enableAnimation: true,
      duration: 300,
      easing: 'Power2.easeInOut',
      debounceDelay: 100
    });
  }

  /**
   * 初始化交互系统
  */
  private async initializeInteractionSystems(): Promise<void> {
    const result = await GameInitialization.initializeInteractionSystems(
      this,
      this.sudokuGame,
      this.animationManager,
      () => this.getGameElementsForFade()
    );
    
    this.eventSystem = result.eventSystem;
    this.inputSystem = result.inputSystem;
    this.interactionController = result.interactionController;
    this.gameFlowController = result.gameFlowController;
    this.feedbackController = result.feedbackController;
    this.animationManager = result.animationManager;
    
    // 初始化引导和音效系统
    const guideAudioResult = await GameInitialization.initializeGuideAndAudioSystems(
      this,
      this.sudokuGame,
      this.animationManager
    );
    
    this.guideSystem = guideAudioResult.guideSystem;
    this.guideAnimations = guideAudioResult.guideAnimations;
    this.audioSystem = guideAudioResult.audioSystem;
    this.animationManager = guideAudioResult.animationManager;
    
    this.isSystemsReady = true;
  }

  /**
   * 初始化游戏逻辑
   */
  private async initializeGameLogic(): Promise<void> {
    await GameInitialization.initializeGameLogic(this.sudokuGame, this.currentLevel);
  }

  /**
   * 创建游戏界面
   */
  private async createGameInterface(): Promise<void> {
    // 创建标题
    this.currentTitle = GameUICreation.createTitle(
      this,
      this.uiManager,
      this.currentLevel
    );
    
    // 创建棋盘（需要在StarBoard之前创建，因为StarBoard需要棋盘引用）
    this.currentBoard = GameUICreation.createGameBoard(this, this.currentLevel);
    
    // 保存棋盘引用以便关卡切换时使用
    if (this.currentLevel === GameLevel.LEVEL_1) {
      this.board3x3 = this.currentBoard;
    } else {
      this.board9x9 = this.currentBoard;
    }
    
    // 创建星星显示板
    this.starBoard = GameUICreation.createStarBoard(
      this,
      this.uiManager,
      this.layoutManager,
      this.currentBoard,
      () => this.listenToScoreUpdates(),
      this.currentLevel
    );
    
    // 创建数字选择器
    const numberSelectorResult = GameUICreation.createNumberSelector(
      this,
      this.layoutManager,
      (number: number) => {
        if (this.interactionController) {
          const clickManager = (this.interactionController as any).clickInteractionManager;
          if (clickManager) {
            clickManager.handleNumberClick(number);
          }
        }
      },
      this.currentLevel
    );
    this.numberSelector = numberSelectorResult.sprites;
    this.numberSpritesMap = numberSelectorResult.spritesMap;
    
    // 创建拖拽处理器
    this.dragHandler = GameUICreation.createDragHandler(
      this,
      this.currentBoard,
      this.numberSelector,
      this.feedbackController,
      (data: any) => this.handleSuccessfulNumberPlacement(data),
      (data: any) => this.handleFailedNumberPlacement(data),
      this.audioSystem
    );
    
    // 创建UI按钮
    const uiButtons = GameUICreation.createUIButtons(this.uiManager);
    this.jumpButton = uiButtons.jumpButton;
    this.productInfo = uiButtons.productInfo;
    
    // 初始化高亮系统
    this.highlightSystem = GameUICreation.initializeHighlightSystem(this, this.currentLevel);
  }

  /**
   * 建立系统连接
   */
  private async establishSystemConnections(): Promise<void> {
    // 设置点击交互（新增）
    this.twoStepGuideController = GameSystemConnections.setupClickInteraction(
      this,
      this.currentBoard,
      this.feedbackController,
      this.interactionController,
      this.highlightSystem,
      this.guideSystem,
      this.orientationManager,
      this.currentLevel,
      () => this.initializeTwoStepGuide(),
      (controller: TwoStepGuideController) => {
        const clickManager = (this.interactionController as any)?.clickInteractionManager;
        if (clickManager?.setTwoStepGuideController) {
          clickManager.setTwoStepGuideController(controller);
        }
      },
      this.audioSystem // 传递音频系统
    );
    
    // 连接输入系统和交互控制器
    GameSystemConnections.connectInputToInteraction();
    
    // 连接交互控制器和游戏流程
    GameSystemConnections.connectInteractionToFlow();
    
    // 连接游戏流程和反馈系统
    GameSystemConnections.connectFlowToFeedback(
      this.gameFlowController,
      (data: any) => this.handleFlowStateChange(data)
    );
    
    // 连接反馈系统和UI组件
    GameSystemConnections.connectFeedbackToUI(
      this.feedbackController,
      this.highlightSystem,
      (data: any) => this.handleFeedbackEvent(data)
    );
    
    // 连接引导和音效系统
    GameSystemConnections.connectGuideAndAudioSystems(
      this,
      (payload: any) => this.handleGuideNumberPulse(payload),
      this.guideNumberButtonStates
    );
    
    // 设置全局事件监听
    this.setupGlobalEventListeners();
  }
  
  /**
   * 初始化两步式引导控制器
   */
  private initializeTwoStepGuide(): TwoStepGuideController | undefined {
    const controller = GameGuideSetup.initializeAndConfigureTwoStepGuide(
      this,
      this.currentBoard,
      this.guideSystem,
      this.orientationManager,
      this.interactionController,
      this.currentLevel,
      this.twoStepGuideController
    );
    
    if (controller) {
      this.twoStepGuideController = controller;
    }
    
    return controller;
  }


  private handleGuideNumberPulse(payload: any): void {
    GameEvents.handleGuideNumberPulse(
      this,
      payload,
      this.numberSelector,
      this.guideNumberButtonStates
    );
  }


  /**
   * 设置全局事件监听
   */
  private setupGlobalEventListeners(): void {
    GameEvents.setupGlobalEventListeners(
      this,
      this.layoutManager,
      this.currentOrientation,
      {
        onResize: () => this.onResize(),
        onGameStateChange: (event: any) => this.onGameStateChange(event),
        onOrientationChange: (data: any) => {
          const newOrientation = data.orientation === 'LANDSCAPE' ?
              ScreenOrientation.LANDSCAPE : ScreenOrientation.PORTRAIT;
          
          if (this.currentOrientation !== newOrientation) {
            this.currentOrientation = newOrientation;
            this.layoutManager.setOrientation(newOrientation);
            this.updateLayout();
          }
        }
      }
    );
    
    // 监听分数更新事件
    this.listenToScoreUpdates();
    
    // 监听关卡切换事件
    this.listenToLevelChange();
    this.listenToLevelComplete();
  }

  /**
   * 启动游戏流程
   */
  private async startGameFlow(): Promise<void> {
    await GameFlow.startGameFlow(
      this,
      this.gameFlowController,
      () => this.loadCurrentLevel(),
      () => this.startGuideAndTutorial()
    );
  }

  /**
   * 启动引导和教程系统
   */
  private startGuideAndTutorial(): void {
    GameFlow.startGuideAndTutorial(this.twoStepGuideController);
  }

  /**
   * 处理成功的数字放置
   */
  private handleSuccessfulNumberPlacement(data: any): void {
    GameUICreation.handleSuccessfulNumberPlacement(
      data,
      this.sudokuGame,
      this.dragHandler,
      this.gameFlowController,
      this.currentLevel
    );
    // 拖拽放入数字后移除引导手指和弹窗
    this.guideSystem.hideGuide();
    this.guideSystem.hideBubble(true);
    this.guideSystem.hideFinger(true);
    if (this.fingerGuide) this.fingerGuide.hide(false);
    // 确保背景图在底部（数字放置后可能触发布局更新）
    this.ensureBackgroundAtBottom();
  }

  /**
   * 处理失败的数字放置
   */
  private handleFailedNumberPlacement(data: any): void {
    GameUICreation.handleFailedNumberPlacement(data);
  }

  /**
   * 处理游戏完成
   */
  private handleGameComplete(): void {
    GameUICreation.handleGameComplete(
      this.dragHandler,
      this.gameFlowController,
      this.currentLevel
    );
  }

  /**
   * 检查游戏是否完成
   */
  private checkGameComplete(): boolean {
    return GameUICreation.checkGameComplete(this.sudokuGame);
  }

  // === 事件处理方法 ===

  /**
   * 处理游戏流程状态变化
   */
  private handleFlowStateChange(data: any): void {
    GameEvents.handleFlowStateChange(this, data, {
      onTutorialStart: () => GameHandlers.handleTutorialStart(),
      onGameStart: () => GameHandlers.handleGameStart(),
      onLevelComplete: () => GameHandlers.handleLevelComplete(),
      onLevelSwitching: () => {
        const result = GameHandlers.handleLevelSwitching();
        this.isSwitchingLevel = result.isSwitching;
        this.pendingLevelSwitchTarget = result.targetLevel;
      },
      onGameComplete: () => this.handleGameComplete(),
      onAutoRedirect: () => GameHandlers.handleAutoRedirect()
    });
  }

  /**
   * 处理反馈事件
   */
  private handleFeedbackEvent(data: any): void {
    GameEvents.handleFeedbackEvent(data, {
      onSuccess: (data: any) => GameHandlers.updateSuccessVisuals(data, this.currentBoard),
      onError: (data: any) => GameHandlers.updateErrorVisuals(data, this.currentBoard),
      onLevelComplete: (data: any) => GameHandlers.updateLevelCompleteVisuals(data)
    });
  }

  /**
   * 监听流程控制器发出的场景切换事件
   * 在淡出动画完成并确认目标关卡后执行实际切换
   */
  private onSceneChange(data: any): void {
    const result = GameLevelSwitch.onSceneChange(
      data,
      this.currentLevel,
      this.pendingLevelSwitchTarget,
      () => this.switchToLevel2()
    );
    
    if (result.shouldSwitch && result.targetLevel === GameLevel.LEVEL_2) {
      this.pendingLevelSwitchTarget = null;
      this.switchToLevel2().catch(error => {
        console.error('[Game] 切换到第二关失败:', error);
      });
    }
  }


  
  /**
   * 监听分数更新事件
   */
  private listenToScoreUpdates(): void {
    const cleanup = GameEvents.setupScoreUpdateListener(
      this,
      this.starBoard,
      this.currentBoard,
      this.sudokuGame,
      (data: any) => {
        // 这个回调已经在 GameEvents.setupScoreUpdateListener 中处理
      }
    );
    
    // 保存清理函数和处理器引用
    this.scoreUpdatedHandler = cleanup as any;
  }

  /**
   * 监听关卡切换事件
   */
  private listenToLevelChange(): void {
    const cleanup = GameEvents.setupLevelChangeListener((data: any) => {
      // 关卡切换事件处理（主要用于日志记录）
    });
    
    // 保存清理函数引用
    this.levelChangeHandler = cleanup as any;
  }

  /**
   * 监听 9×9 完成：当最后一个 3×3 宫格完成时，立即开始淡出动画（不等待破碎动画结束），
   * 然后播放背景缩放+扫过动画，最后跳转下载。
   */
  private listenToLevelComplete(): void {
    // 当最后一个 3×3 宫格填满时，立即播放结束序列（淡出与破碎动画同时进行）
    EventBus.on(EVENT_NAMES.BOX_3X3_COMPLETE, this.on3x3BoxComplete = () => {
      if (this.currentLevel === GameLevel.LEVEL_2) {
        this.playLevel2CompleteSequence();
      }
    });
  }

  // === 辅助方法 ===

  /**
   * 检测并设置屏幕方向
   */
  private detectAndSetOrientation(): ScreenOrientation {
    return GameInitialization.detectAndSetOrientation(
      this,
      this.layoutManager,
      this.orientationManager
    );
  }


  /**
   * 加载当前关卡
   */
  private loadCurrentLevel(): void {
    GameFlow.loadCurrentLevel(this.sudokuGame, this.currentBoard);
  }

  /**
   * 找到第一个空格
   */
  private findFirstEmptyCell(): CellPosition | null {
    return GameLayout.findFirstEmptyCell(this.sudokuGame);
  }

  /**
   * 获取需要淡出淡入的游戏元素
   */
  private getGameElementsForFade(): Phaser.GameObjects.GameObject[] {
    return GameFlow.getGameElementsForFade(
      this.currentBoard,
      this.currentTitle,
      this.numberSelector,
      this.starBoard
    );
  }
  
  private async switchToLevel2(): Promise<void> {
    this.pendingLevelSwitchTarget = null;
    
    const setupClickInteractionCallback = () => {
      const controller = GameSystemConnections.setupClickInteraction(
        this,
        this.currentBoard,
        this.feedbackController,
        this.interactionController,
        this.highlightSystem,
        this.guideSystem,
        this.orientationManager,
        GameLevel.LEVEL_2,
        () => this.initializeTwoStepGuide(),
        (ctrl: TwoStepGuideController) => {
          const clickManager = (this.interactionController as any)?.clickInteractionManager;
          if (clickManager?.setTwoStepGuideController) {
            clickManager.setTwoStepGuideController(ctrl);
          }
        },
        this.audioSystem // 传递音频系统
      );
      if (controller) {
        this.twoStepGuideController = controller;
      }
    };
    
    // 在切换前清理第一关的状态
    // 1. 销毁旧的引导控制器
    if (this.twoStepGuideController) {
      this.twoStepGuideController.destroy();
      this.twoStepGuideController = undefined;
    }
    
    // 2. 销毁旧的高亮系统
    if (this.highlightSystem) {
      this.highlightSystem.destroy();
      this.highlightSystem = undefined;
    }
    
    const result = await GameLevelSwitch.switchToLevel2(
      this,
      this.layoutManager,
      this.uiManager,
      this.orientationManager,
      this.animationManager!,
      this.sudokuGame,
      this.interactionController,
      this.guideSystem,
      this.currentLevel,
      this.currentTitle,
      this.currentBoard,
      this.starBoard,
      this.numberSelector,
      () => this.initializeTwoStepGuide(),
      setupClickInteractionCallback,
      () => GameUICreation.initializeHighlightSystem(this, GameLevel.LEVEL_2),
      () => this.loadCurrentLevel(),
      // 传入一个回调，在淡入前更新布局
      // 参数 newBoard 是新的棋盘，需要在调用 updateLayout 前先更新 this.currentBoard 和 this.currentLevel
      (newBoard: SudokuBoard | undefined) => {
        // 临时更新 currentBoard 和 currentLevel，以便 updateLayout 使用正确的配置
        const oldBoard = this.currentBoard;
        const oldLevel = this.currentLevel;
        this.currentBoard = newBoard;
        this.currentLevel = GameLevel.LEVEL_2; // 必须更新为 LEVEL_2，否则会使用 LEVEL_1 的配置
        // 调用 updateLayout 完成所有布局初始化，但跳过棋盘位置更新（因为位置已经在 GameLevelSwitch 中设置）
        this.updateLayout(true); // 传入 true 跳过棋盘位置更新
        // 恢复 oldBoard 和 oldLevel（GameLevelSwitch 返回后会正式更新）
        this.currentBoard = oldBoard;
        this.currentLevel = oldLevel;
      },
      () => this.startGuideAndTutorial(),
      (number: number) => {
        if (this.interactionController) {
          const clickManager = (this.interactionController as any).clickInteractionManager;
          if (clickManager) {
            clickManager.handleNumberClick(number);
          }
        }
      }
    );
    
    this.currentLevel = GameLevel.LEVEL_2;
    this.currentTitle = result.newTitle;
    this.currentBoard = result.newBoard;
    this.highlightSystem = result.newHighlightSystem;
    this.twoStepGuideController = result.newTwoStepGuideController;
    this.numberSelector = result.newNumberSelector;
    this.numberSpritesMap = result.newNumberSpritesMap;
    this.board9x9 = this.currentBoard;
    this.isSwitchingLevel = false;
    
    // 重新创建拖拽处理器，使用新的数字选择器
    if (this.dragHandler) {
      this.dragHandler.destroy();
    }
    this.dragHandler = GameUICreation.createDragHandler(
      this,
      this.currentBoard,
      this.numberSelector,
      this.feedbackController,
      (data: any) => this.handleSuccessfulNumberPlacement(data),
      (data: any) => this.handleFailedNumberPlacement(data),
      this.audioSystem
    );
    
    // 重新设置分数更新监听器，使用新的棋盘引用（修复星星动画位置问题）
    if (this.scoreUpdatedHandler) {
      // 清理旧的监听器（scoreUpdatedHandler 是清理函数）
      if (typeof this.scoreUpdatedHandler === 'function') {
        this.scoreUpdatedHandler();
      }
      this.scoreUpdatedHandler = undefined;
    }
    // 使用新棋盘重新设置监听器
    this.listenToScoreUpdates();
    
    // 注意：布局更新已经在 GameLevelSwitch.switchToLevel2 中完成（在淡入之前）
    // 这里不再需要调用 updateLayout，避免淡入后闪烁

    // 棋盘和数字已淡入完成，再淡入第二关背景图，避免背景一闪而过
    this.fadeInLevel2BoardBackground();

    // 确保计分板位置与棋盘中心对齐
    // 注意：setBoardReference 已经在 GameLevelSwitch 中调用过，这里不需要再次调用
    // 如果再次调用可能会导致位置重新计算，导致闪烁
    // if (this.starBoard && this.currentBoard) {
    //   this.starBoard.setBoardReference(this.currentBoard);
    // }
  }

  /**
   * 游戏状态变化处理
   */
  private onGameStateChange(event: any): void {
    GameHandlers.onGameStateChange(event);
  }

  /**
   * 窗口尺寸变化处理
   */
  private onResize(): void {
    // 🔧 修复：如果 OrientationManager 正在控制切换，忽略此次 resize 事件，避免循环调用
    if (this.orientationManager.isControlling()) {
      return;
    }
    
    // 🔧 修复：如果正在调整大小，直接返回，避免循环调用
    if (this.isResizing) {
      return;
    }
    
    const result = GameLayout.onResize(
      this,
      this.layoutManager,
      this.currentOrientation,
      this.gameInitialized,
      this.isResizing,
      () => this.detectAndSetOrientation(),
      () => this.updateLayout()
    );
    
    // 🔧 修复：在调用 setGameSize 之前设置标志，防止循环
    this.isResizing = true;
    
    try {
      this.currentOrientation = result.newOrientation;
      
      if (result.shouldUpdate) {
        // 更新Canvas尺寸
        // 注意：setGameSize 会触发 resize 事件，但由于 isResizing 标志，不会再次进入此函数
        const canvasSize = this.layoutManager.getCanvasSize();
        this.scale.setGameSize(canvasSize.width, canvasSize.height);
        
        // 添加显式Camera更新
        this.cameras.main.setViewport(0, 0, canvasSize.width, canvasSize.height);
        this.cameras.main.setSize(canvasSize.width, canvasSize.height);
        
        // 更新布局
        this.updateLayout();
      }
    } finally {
      // 延迟清除标志，确保所有 resize 事件处理完成
      setTimeout(() => {
        this.isResizing = false;
      }, 50);
    }
  }

  /**
   * 确保背景图在底部并禁用交互（防止被其他操作移到前面）
   */
  private ensureBackgroundAtBottom(): void {
    if (this.level2BoardBackground && this.level2BoardBackground.active) {
      this.children.sendToBack(this.level2BoardBackground);
      if (this.level2BoardBackground.input) {
        this.level2BoardBackground.input.enabled = false;
        this.level2BoardBackground.input.cursor = null;
        if (this.level2BoardBackground.input.hitArea) {
          this.level2BoardBackground.input.hitArea = null;
        }
      }
    }
  }

  /**
   * 场景更新循环（每帧调用）
   */
  update(): void {
    if (this.currentLevel === GameLevel.LEVEL_2 && this.level2BoardBackground) {
      this.ensureBackgroundAtBottom();
    }
  }

  /**
   * 第二关时确保 9×9 棋盘使用专用背景图（bg-board-9x9），与棋盘大小一致、位置重合，渲染在棋盘和数字之下
   */
  private ensureLevel2BoardBackground(): void {
    if (this.currentLevel !== GameLevel.LEVEL_2 || !this.currentBoard) {
      if (this.level2BoardBlackRect) {
        this.level2BoardBlackRect.setMask(null);
        this.level2BoardBlackRect.destroy();
        this.level2BoardBlackRect = null;
      }
      if (this.level2BoardDiagonalMaskGraphics) {
        this.level2BoardDiagonalMaskGraphics.destroy();
        this.level2BoardDiagonalMaskGraphics = null;
      }
      this.level2BoardDiagonalAnimated = false;
      if (this.level2BoardBackground) {
        this.level2BoardBackground.destroy();
        this.level2BoardBackground = null;
      }
      return;
    }
    const board = this.currentBoard;
    const b = board.getBounds();

    const textureKey = 'bg-board-9x9';
    if (!this.level2BoardBackground) {
      if (!this.textures.exists(textureKey)) return;
      this.level2BoardBackground = this.add.image(0, 0, textureKey);
      this.level2BoardBackground.setOrigin(0.5, 0.5);
      this.level2BoardBackground.setDepth(50);
      // 先以透明创建，等棋盘和数字显示后再淡入，避免背景一闪而过
      this.level2BoardBackground.setAlpha(0);
      // 完全禁用交互：使用 setInteractive(false, false) 确保完全不参与点击检测
      this.level2BoardBackground.setInteractive(false, false);
      // 移除 hitArea（如果存在）
      if (this.level2BoardBackground.input && this.level2BoardBackground.input.hitArea) {
        this.level2BoardBackground.input.hitArea = null;
      }
      // 明确禁用输入系统
      if (this.level2BoardBackground.input) {
        this.level2BoardBackground.input.enabled = false;
        this.level2BoardBackground.input.cursor = null;
      }
      // 将背景图移到底部，并确保它在显示列表的最底部
      this.children.sendToBack(this.level2BoardBackground);
      // 额外保护：如果背景图不在最底部，强制移到底部
      const index = this.children.getIndex(this.level2BoardBackground);
      if (index !== 0) {
        this.children.moveTo(this.level2BoardBackground, 0);
      }
    }
    // 确保每次更新时都禁用交互（防止被意外启用）
    if (this.level2BoardBackground.input) {
      this.level2BoardBackground.input.enabled = false;
      this.level2BoardBackground.input.cursor = null;
      if (this.level2BoardBackground.input.hitArea) {
        this.level2BoardBackground.input.hitArea = null;
      }
    }
    // 播放结束序列时不要更新位置和尺寸，否则会覆盖背景缩放动画
    if (this.isPlayingLevel2CompleteSequence) return;
    const pad = 10;
    this.level2BoardBackground.setPosition(b.x + b.width / 2, b.y + b.height / 2);
    this.level2BoardBackground.setDisplaySize(b.width + pad, b.height + pad);
  }

  /**
   * 9×9 全部解完后的结束序列：1.除背景外元素淡出 2.背景放大缩小 + 扫过动画同时播放 3.download（背景图保持显示）
   */
  private async playLevel2CompleteSequence(): Promise<void> {
    if (this.currentLevel !== GameLevel.LEVEL_2 || !this.currentBoard) return;
    if (this.level2BoardBlackRect?.active) return;
    if (this.isPlayingLevel2CompleteSequence) return;

    this.isPlayingLevel2CompleteSequence = true;
    const DIAGONAL_DURATION = 3000;

    // 1. 除背景外所有元素淡出（棋盘、标题、数字选择器、计分板、手势引导、跳关按钮、产品信息）
    const elementsToFadeOut = GameFlow.getGameElementsForFade(
      this.currentBoard,
      this.currentTitle,
      this.numberSelector,
      this.starBoard
    );
    if (this.fingerGuide?.active) elementsToFadeOut.push(this.fingerGuide);
    if (this.jumpButton?.active) elementsToFadeOut.push(this.jumpButton);
    if (this.productInfo?.active) elementsToFadeOut.push(this.productInfo);
    await this.animationManager.fadeOutGameElements(elementsToFadeOut, 500);

    // 2. 同时播放：背景放大缩小 + 扫过动画
    const diagonalPromise = new Promise<void>((resolve) => {
      this.playLevel2CompleteDiagonalAnimation(resolve);
    });

    const backgroundScalePromise = new Promise<void>((resolve) => {
      if (this.level2BoardBackground && this.level2BoardBackground.active) {
        const bg = this.level2BoardBackground;
        const fromScaleX = bg.scaleX;
        const fromScaleY = bg.scaleY;
        this.tweens.add({
          targets: bg,
          scaleX: fromScaleX * 1.15,
          scaleY: fromScaleY * 1.15,
          duration: 400,
          ease: 'Quad.easeInOut',
          yoyo: true,
          onComplete: () => resolve()
        });
      } else {
        resolve();
      }
    });

    await Promise.all([diagonalPromise, backgroundScalePromise]);

    this.isPlayingLevel2CompleteSequence = false;
    // 3. 跳转下载（背景图保持显示不淡出）
    download();
  }

  /**
   * 对角线扫过动画（可传入 onComplete 回调）
   */
  private playLevel2CompleteDiagonalAnimation(onComplete?: () => void): void {
    if (this.currentLevel !== GameLevel.LEVEL_2 || !this.currentBoard) return;
    if (this.level2BoardBlackRect?.active) return;

    const board = this.currentBoard;
    const b = board.getBounds();
    const left = b.x;
    const top = b.y;
    const diag = Math.sqrt(b.width * b.width + b.height * b.height);
    const barLength = diag * 1;
    const thickness = 100;
    const barColor = 0xffffff;
    const barAlpha = 0.7;
    const angleDeg = Math.atan2(-b.height, b.height) * (180 / Math.PI);
    const bottomLeftY = top + b.height-500;
    const startOffset = barLength;
    const endOffset = barLength;
    const startX = left - startOffset;
    const endX = left + b.width + endOffset-4000;

    this.level2BoardBlackRect = this.add.rectangle(startX, bottomLeftY, barLength, thickness, barColor, barAlpha);
    this.level2BoardBlackRect.setOrigin(0, 0.5);
    this.level2BoardBlackRect.setAngle(angleDeg);
    this.level2BoardBlackRect.setDepth(3000);
    this.level2BoardBlackRect.setInteractive(false, false);

    this.level2BoardDiagonalMaskGraphics = this.add.graphics();
    this.level2BoardDiagonalMaskGraphics.fillRect(left, top, b.width, b.height);
    const boardMask = this.level2BoardDiagonalMaskGraphics.createGeometryMask();
    this.level2BoardBlackRect.setMask(boardMask);

    this.tweens.add({
      targets: this.level2BoardBlackRect,
        x: endX,
        duration: 1500,
        delay: 300,
      ease: 'Linear.easeInOut',
      onComplete: () => {
        if (this.level2BoardBlackRect) {
          this.level2BoardBlackRect.setMask(null);
          this.level2BoardBlackRect.destroy();
          this.level2BoardBlackRect = null;
        }
        if (this.level2BoardDiagonalMaskGraphics) {
          this.level2BoardDiagonalMaskGraphics.destroy();
          this.level2BoardDiagonalMaskGraphics = null;
        }
        onComplete?.();
      }
    });
  }

  /**
   * 第二关背景图淡入：在棋盘和数字已显示后调用，使背景不一闪而过
   */
  private fadeInLevel2BoardBackground(): void {
    if (!this.level2BoardBackground || !this.level2BoardBackground.active) return;
    const a = (this.level2BoardBackground as Phaser.GameObjects.Image).alpha;
    if (a >= 0.99) return;
    this.tweens.add({
      targets: this.level2BoardBackground,
      alpha: 1,
      duration: 350,
      ease: 'Quad.easeOut'
    });
  }

  /**
   * 更新布局
   */
  private updateLayout(skipBoardPositionUpdate: boolean = false): void {
    GameLayout.updateLayout(
      this,
      this.layoutManager,
      this.orientationManager,
      this.uiManager,
      this.currentOrientation,
      this.currentLevel,
      this.currentBoard,
      this.currentTitle,
      this.starBoard,
      this.fingerGuide,
      this.jumpButton,
      this.productInfo,
      this.numberSelector,
      this.gameInitialized,
      this.isSystemsReady,
      this.sudokuGame,
      skipBoardPositionUpdate
    );
    // 在棋盘布局更新后再同步背景图，保证位置和大小与 9×9 棋盘一致
    this.ensureLevel2BoardBackground();
    // 再次确保背景图在底部并禁用交互（布局更新可能重新排序了显示列表）
    this.ensureBackgroundAtBottom();
  }

  /**
   * 获取系统状态
   */
  public getSystemStatus(): any {
    return GameCleanup.getSystemStatus(
      this.gameInitialized,
      this.isSystemsReady,
      this.currentLevel,
      this.currentOrientation,
      this.gameFlowController,
      this.inputSystem,
      this.eventSystem
    );
  }

  /**
   * 销毁场景
   */
  destroy(): void {
    // 移除事件监听器
    if (this.scoreUpdatedHandler) {
      if (typeof this.scoreUpdatedHandler === 'function') {
        this.scoreUpdatedHandler();
      } else {
        EventBus.off('scoreUpdated', this.scoreUpdatedHandler as any);
      }
      this.scoreUpdatedHandler = undefined;
    }
    
    if (this.levelChangeHandler) {
      if (typeof this.levelChangeHandler === 'function') {
        this.levelChangeHandler();
      } else {
        gameStateManager.removeEventListener(GameEventType.LEVEL_CHANGE, this.levelChangeHandler as any);
      }
      this.levelChangeHandler = undefined;
    }
    if (this.on3x3BoxComplete) {
      EventBus.off(EVENT_NAMES.BOX_3X3_COMPLETE, this.on3x3BoxComplete);
      this.on3x3BoxComplete = undefined;
    }
    
    // 移除 resize 监听器
    this.scale.off('resize', this.onResize, this);
    
    // 销毁交互系统
    if (this.interactionController) {
      this.interactionController.destroy();
    }
    
    if (this.gameFlowController) {
      this.gameFlowController.destroy();
    }
    
    if (this.feedbackController) {
      this.feedbackController.destroy();
    }
    
    if (this.inputSystem) {
      this.inputSystem.destroy();
    }
    
    if (this.eventSystem) {
      this.eventSystem.destroy();
    }
    
    if (this.level2BoardBlackRect) {
      this.level2BoardBlackRect.destroy();
      this.level2BoardBlackRect = null;
    }
    if (this.level2BoardBackground) {
      this.level2BoardBackground.destroy();
      this.level2BoardBackground = null;
    }
    // 销毁UI组件
    if (this.currentBoard) {
      this.currentBoard.destroy();
    }
    
    if (this.highlightSystem) {
      this.highlightSystem.destroy();
    }
    
    this.numberSelector.forEach(sprite => sprite.destroy());
    this.numberSelector = [];
    
    // 销毁引导和音效系统
    GameCleanup.destroyGuideAndAudioSystems(
      this.twoStepGuideController,
      this.guideSystem,
      this.guideAnimations,
      this.audioSystem,
      this.animationManager
    );
  }

  /**
   * 获取引导系统状态
   */
  public getGuideSystemStatus(): any {
    return GameCleanup.getGuideSystemStatus(
      this.twoStepGuideController,
      this.guideSystem,
      this.audioSystem
    );
  }

  /**
   * 手动触发引导
   */
  public triggerGuide(type: string): void {
    GamePublicAPI.triggerGuide(this.twoStepGuideController, type);
  }

  /**
   * 手动播放音效
   */
  public playSound(trigger: SoundTrigger): void {
    GamePublicAPI.playSound(this.audioSystem, trigger);
  }

  /**
   * 切换音效静音
   */
  public toggleAudio(): void {
    GamePublicAPI.toggleAudio(this.audioSystem);
  }

  /**
   * 获取指定数字的精灵对象
   */
  public getNumberSprite(number: number): NumberSprite | undefined {
    return GamePublicAPI.getNumberSprite(this.numberSpritesMap, number);
  }

  /**
   * 获取指定数字的世界坐标中心点
   */
  public getNumberWorldPosition(number: number): { x: number; y: number } | null {
    return GamePublicAPI.getNumberWorldPosition(this.numberSpritesMap, number);
  }
}
