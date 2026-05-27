import { Scene } from 'phaser';
import {
  GameLevel,
  GameEventType,
  GameState,
  GameStats,
  CellPosition
} from '../types/GameTypes';
import { SudokuGame } from '../logic/SudokuGame';
import { gameStateManager } from '../logic/GameState';
import { EventBus, EVENT_NAMES } from '../EventBus';
import { AnimationManager } from '../animations/AnimationManager';
// download 不再在此处调用 — 由 Game 场景统一管理

/**
 * 游戏流程状态枚举
 */
export enum GameFlowState {
  /** 初始化中 */
  INITIALIZING = 'initializing',
  /** 准备开始 */
  READY = 'ready',
  /** 教程模式 */
  TUTORIAL = 'tutorial',
  /** 游戏进行中 */
  PLAYING = 'playing',
  /** 游戏暂停 */
  PAUSED = 'paused',
  /** 关卡完成 */
  LEVEL_COMPLETE = 'level_complete',
  /** 关卡切换中 */
  LEVEL_SWITCHING = 'level_switching',
  /** 游戏完成 */
  GAME_COMPLETE = 'game_complete',
  /** 自动跳转 */
  AUTO_REDIRECT = 'auto_redirect'
}

/**
 * 教程步骤枚举
 */
export enum TutorialStep {
  /** 欢迎 */
  WELCOME = 0,
  /** 点击空格 */
  CLICK_CELL = 1,
  /** 选择数字 */
  SELECT_NUMBER = 2,
  /** 填入数字 */
  FILL_NUMBER = 3,
  /** 完成教程 */
  COMPLETE = 4
}

/**
 * 游戏流程事件数据
 */
export interface GameFlowEventData {
  state: GameFlowState;
  previousState: GameFlowState;
  level: GameLevel;
  timestamp: number;
  metadata?: any;
}

/**
 * 关卡切换配置
 */
export interface LevelTransitionConfig {
  delay: number;        // 切换延迟（毫秒）
  showAnimation: boolean; // 是否显示切换动画
  fadeOut: boolean;     // 是否淡出
  fadeIn: boolean;      // 是否淡入
}

/**
 * 游戏流程控制器配置
 */
export interface GameFlowControllerConfig {
  enableTutorial: boolean;
  autoStart: boolean;
  maxClickCount: number;
  levelTransition: LevelTransitionConfig;
  debugMode: boolean;
}

/**
 * 默认游戏流程控制器配置
 */
const DEFAULT_FLOW_CONFIG: GameFlowControllerConfig = {
  enableTutorial: true,
  autoStart: false,
  maxClickCount: 35,
  levelTransition: {
    delay: 2000,
    showAnimation: true,
    fadeOut: true,
    fadeIn: true
  },
  debugMode: false
};

/**
 * 游戏流程控制器
 * 
 * 负责管理整个游戏的流程控制，包括：
 * - 游戏状态的切换和管理
 * - 关卡进度控制和切换逻辑
 * - 教程引导流程
 * - 游戏完成和跳转机制
 * - 与其他系统的协调
 */
export class GameFlowController {
  private scene: Scene;
  private sudokuGame: SudokuGame;
  private config: GameFlowControllerConfig;
  private animationManager: AnimationManager;
  
  // 流程状态
  private currentState: GameFlowState = GameFlowState.INITIALIZING;
  private previousState: GameFlowState = GameFlowState.INITIALIZING;
  private currentLevel: GameLevel = GameLevel.LEVEL_1;
  private currentTutorialStep: TutorialStep = TutorialStep.WELCOME;
  
  // 统计数据
  private gameStartTime: number = 0;
  private levelStartTime: number = 0;
  private clickCount: number = 0;
  private correctMoves: number = 0;
  private errorMoves: number = 0;
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();
  
  // 定时器
  private levelTransitionTimer?: number;
  private tutorialTimer?: number;
  
  // 获取游戏元素的回调函数
  private getGameElementsCallback?: () => Phaser.GameObjects.GameObject[];

  constructor(
    scene: Scene,
    sudokuGame: SudokuGame,
    animationManager: AnimationManager,
    config: Partial<GameFlowControllerConfig> = {}
  ) {
    this.scene = scene;
    this.sudokuGame = sudokuGame;
    this.animationManager = animationManager;
    this.config = { ...DEFAULT_FLOW_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化流程控制器
   */
  private initialize(): void {
    this.setupGameStateListeners();
    this.setupEventListeners();
    this.setState(GameFlowState.READY);
    
    
  }

  /**
   * 设置游戏状态监听器
   */
  private setupGameStateListeners(): void {
    // 监听游戏状态变化
    gameStateManager.addEventListener('stateChange', (event: any) => {
      this.onGameStateChange(event);
    });

    // 监听游戏事件
    gameStateManager.addEventListener(GameEventType.CELL_CLICK, (event: any) => {
      this.onCellClick(event);
    });

    gameStateManager.addEventListener(GameEventType.NUMBER_SELECT, (event: any) => {
      this.onNumberSelect(event);
    });

    gameStateManager.addEventListener(GameEventType.CORRECT_MOVE, (event: any) => {
      this.onCorrectMove(event);
    });

    gameStateManager.addEventListener(GameEventType.ERROR_MOVE, (event: any) => {
      this.onErrorMove(event);
    });

    gameStateManager.addEventListener(GameEventType.LEVEL_COMPLETE, (event: any) => {
      this.onLevelComplete(event);
    });
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 监听场景事件
    EventBus.on(EVENT_NAMES.GAME_START, () => {
      this.startGame();
    });

    EventBus.on(EVENT_NAMES.GAME_PAUSE, () => {
      this.pauseGame();
    });

    EventBus.on(EVENT_NAMES.GAME_RESUME, () => {
      this.resumeGame();
    });
  }

  /**
   * 开始游戏
   */
  public startGame(): void {
    if (this.currentState !== GameFlowState.READY) {
      console.warn('游戏只能在准备状态下开始');
      return;
    }

    this.gameStartTime = Date.now();
    this.levelStartTime = Date.now();
    this.clickCount = 0;
    this.correctMoves = 0;
    this.errorMoves = 0;

    if (this.config.enableTutorial) {
      this.setState(GameFlowState.TUTORIAL);
      this.startTutorial();
    } else {
      this.setState(GameFlowState.PLAYING);
    }

    // 通知游戏开始
    EventBus.emit(EVENT_NAMES.GAME_START, {
      level: this.currentLevel,
      timestamp: this.gameStartTime
    });

    
  }

  /**
   * 暂停游戏
   */
  public pauseGame(): void {
    if (this.currentState === GameFlowState.PLAYING) {
      this.setState(GameFlowState.PAUSED);
      gameStateManager.pauseGame();
      
      
    }
  }

  /**
   * 恢复游戏
   */
  public resumeGame(): void {
    if (this.currentState === GameFlowState.PAUSED) {
      this.setState(GameFlowState.PLAYING);
      gameStateManager.resumeGame();
      
      
    }
  }

  /**
   * 开始教程
   */
  private startTutorial(): void {
    this.currentTutorialStep = TutorialStep.WELCOME;
    this.processTutorialStep();
  }

  /**
   * 处理教程步骤
   */
  private processTutorialStep(): void {
    switch (this.currentTutorialStep) {
      case TutorialStep.WELCOME:
        this.showTutorialMessage('欢迎来到数独游戏！请点击任意空格开始游戏。');
        break;
        
      case TutorialStep.CLICK_CELL:
        this.showTutorialMessage('很好！现在请从下方选择一个数字。');
        break;
        
      case TutorialStep.SELECT_NUMBER:
        this.showTutorialMessage('好的！现在再次点击空格来填入数字。');
        break;
        
      case TutorialStep.FILL_NUMBER:
        this.showTutorialMessage('太棒了！继续完成剩余的空格吧！');
        this.completeTutorial();
        break;
        
      case TutorialStep.COMPLETE:
        this.completeTutorial();
        break;
    }
  }

  /**
   * 显示教程消息
   */
  private showTutorialMessage(message: string): void {
    // 这里可以触发UI显示教程消息
    
    
    // 发送教程事件
    this.emitFlowEvent('tutorial', {
      step: this.currentTutorialStep,
      message
    });
  }

  /**
   * 完成教程
   */
  private completeTutorial(): void {
    this.setState(GameFlowState.PLAYING);
    
  }

  /**
   * 下一个教程步骤
   */
  private nextTutorialStep(): void {
    if (this.currentState !== GameFlowState.TUTORIAL) {
      return;
    }

    this.currentTutorialStep++;
    
    if (this.currentTutorialStep <= TutorialStep.COMPLETE) {
      this.processTutorialStep();
    }
  }

  /**
   * 设置获取游戏元素的回调函数
   */
  public setGameElementsProvider(callback: () => Phaser.GameObjects.GameObject[]): void {
    this.getGameElementsCallback = callback;
  }
  
  /**
   * 切换关卡
   */
  public async switchLevel(targetLevel: GameLevel): Promise<void> {
    if (this.currentLevel === targetLevel) {
      return;
    }

    
    
    this.setState(GameFlowState.LEVEL_SWITCHING);
    
    // 获取当前关卡的游戏元素用于淡出
    const elementsToFadeOut = this.getGameElementsCallback?.() || [];
    
    // 执行淡出动画（400ms）- 只对游戏元素淡出，背景保持不变
    if (this.config.levelTransition.fadeOut && elementsToFadeOut.length > 0) {
      
      await this.animationManager.fadeOutGameElements(elementsToFadeOut, 400);
    }
    
    // 淡出完成后，延迟执行关卡切换逻辑
    this.levelTransitionTimer = setTimeout(() => {
      this.performLevelSwitch(targetLevel);
    }, 100); // 短暂延迟以确保淡出完全完成
  }

  /**
   * 执行关卡切换
   */
  private performLevelSwitch(targetLevel: GameLevel): void {
    const previousLevel = this.currentLevel;
    this.currentLevel = targetLevel;
    this.levelStartTime = Date.now();
    
    
    
    // 重置关卡统计
    this.clickCount = 0;
    this.correctMoves = 0;
    this.errorMoves = 0;

    // 切换游戏逻辑关卡
    this.sudokuGame.switchLevel(targetLevel);
    
    // 更新游戏状态
    gameStateManager.switchToLevel(targetLevel);

    this.setState(GameFlowState.PLAYING);

    // 发送关卡切换事件，通知Game场景执行淡入动画
    EventBus.emit(EVENT_NAMES.SCENE_CHANGE, {
      from: previousLevel,
      to: targetLevel,
      timestamp: Date.now(),
      needFadeIn: this.config.levelTransition.fadeIn
    });

    
  }

  /**
   * 检查游戏完成
   */
  private checkGameCompletion(): void {
    const currentGrid = this.sudokuGame.getCurrentGrid();
    const solutionGrid = this.sudokuGame.getSolutionGrid();
    
    // 检查当前关卡是否完成
    let isLevelComplete = true;
    for (let row = 0; row < currentGrid.length; row++) {
      for (let col = 0; col < currentGrid[row].length; col++) {
        if (currentGrid[row][col] === 0 || currentGrid[row][col] !== solutionGrid[row][col]) {
          isLevelComplete = false;
          break;
        }
      }
      if (!isLevelComplete) break;
    }

    if (isLevelComplete) {
      this.setState(GameFlowState.LEVEL_COMPLETE);
      
      // 如果是第一关，切换到第二关
      if (this.currentLevel === GameLevel.LEVEL_1) {
        setTimeout(() => {
          this.switchLevel(GameLevel.LEVEL_2);
        }, 2000);
      } else {
        // 第二关完成，游戏结束
        this.setState(GameFlowState.GAME_COMPLETE);
        this.completeGame();
      }
    }
  }

  /**
   * 完成游戏
   */
  private completeGame(): void {
    const totalTime = Date.now() - this.gameStartTime;
    const stats = this.getGameStats();
    
    
    
    // 发送游戏完成事件
    EventBus.emit(EVENT_NAMES.GAME_OVER, {
      completed: true,
      stats,
      totalTime
    });
    
    // 不再在此处跳转 — 由 Game 场景在对角线扫过动画播完后调用 download()
  }

  /**
   * 检查自动跳转
   */
  private checkAutoRedirect(): void {
    if (this.clickCount >= this.config.maxClickCount) {
      this.setState(GameFlowState.AUTO_REDIRECT);
      this.triggerAutoRedirect();
    }
  }

  /**
   * 触发自动跳转
   */
  private triggerAutoRedirect(): void {
    
    
    // 发送自动跳转事件
    EventBus.emit('auto-redirect', {
      clickCount: this.clickCount,
      timestamp: Date.now()
    });

    // 这里可以实现实际的跳转逻辑，比如跳转到应用商店
  }

  /**
   * 游戏状态变化处理
   */
  private onGameStateChange(event: any): void {
    if (this.config.debugMode) {
      
    }
  }

  /**
   * 单元格点击处理
   */
  private onCellClick(event: any): void {
    this.clickCount++;
    
    // 教程进度
    if (this.currentState === GameFlowState.TUTORIAL) {
      if (this.currentTutorialStep === TutorialStep.WELCOME) {
        this.nextTutorialStep();
      } else if (this.currentTutorialStep === TutorialStep.SELECT_NUMBER) {
        this.nextTutorialStep();
      }
    }
    
    // 检查自动跳转
    this.checkAutoRedirect();
    
    if (this.config.debugMode) {
      
    }
  }

  /**
   * 数字选择处理
   */
  private onNumberSelect(event: any): void {
    // 教程进度
    if (this.currentState === GameFlowState.TUTORIAL && 
        this.currentTutorialStep === TutorialStep.CLICK_CELL) {
      this.nextTutorialStep();
    }
  }

  /**
   * 正确移动处理
   */
  private onCorrectMove(event: any): void {
    this.correctMoves++;
    
    // 检查游戏完成
    this.checkGameCompletion();
    
    // 教程进度
    if (this.currentState === GameFlowState.TUTORIAL && 
        this.currentTutorialStep === TutorialStep.FILL_NUMBER) {
      this.nextTutorialStep();
    }
  }

  /**
   * 错误移动处理
   */
  private onErrorMove(event: any): void {
    this.errorMoves++;
  }

  /**
   * 关卡完成处理
   */
  private onLevelComplete(event: any): void {
    
  }

  /**
   * 设置流程状态
   */
  private setState(newState: GameFlowState): void {
    const oldState = this.currentState;
    this.previousState = oldState;
    this.currentState = newState;

    // 发送状态变化事件
    this.emitFlowEvent('stateChange', {
      state: newState,
      previousState: oldState,
      level: this.currentLevel,
      timestamp: Date.now()
    });

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 发送流程事件
   */
  private emitFlowEvent(eventType: string, data: any): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`流程事件监听器执行错误 [${eventType}]:`, error);
        }
      });
    }
  }

  /**
   * 获取游戏统计
   */
  public getGameStats(): GameStats {
    const currentTime = Date.now();
    const totalTime = currentTime - this.gameStartTime;
    
    return {
      totalMoves: this.correctMoves + this.errorMoves,
      correctMoves: this.correctMoves,
      errorMoves: this.errorMoves,
      duration: totalTime,
      accuracy: this.correctMoves + this.errorMoves > 0
        ? (this.correctMoves / (this.correctMoves + this.errorMoves)) * 100
        : 0,
      completedCells: this.correctMoves,
      totalEmptyCells: this.calculateTotalEmptyCells(),
      completionRate: this.calculateCompletionRate()
    };
  }

  /**
   * 计算总空格数
   */
  private calculateTotalEmptyCells(): number {
    try {
      const currentGrid = this.sudokuGame.getCurrentGrid();
      const solutionGrid = this.sudokuGame.getSolutionGrid();
      let emptyCount = 0;
      
      // 计算原始题目中的空格数量
      for (let row = 0; row < currentGrid.length; row++) {
        for (let col = 0; col < currentGrid[row].length; col++) {
          // 如果当前格子为空或与解答不同，说明是需要填的格子
          if (currentGrid[row][col] === 0) {
            emptyCount++;
          }
        }
      }
      
      return emptyCount;
    } catch (error) {
      console.error('计算空格数失败:', error);
      return 0;
    }
  }

  /**
   * 计算完成度
   */
  private calculateCompletionRate(): number {
    const totalEmpty = this.calculateTotalEmptyCells();
    return totalEmpty > 0 ? (this.correctMoves / totalEmpty) * 100 : 0;
  }

  /**
   * 添加事件监听器
   */
  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  /**
   * 移除事件监听器
   */
  public removeEventListener(eventType: string, callback: Function): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * 获取当前状态
   */
  public getCurrentState(): GameFlowState {
    return this.currentState;
  }

  /**
   * 获取当前关卡
   */
  public getCurrentLevel(): GameLevel {
    return this.currentLevel;
  }

  /**
   * 获取点击计数
   */
  public getClickCount(): number {
    return this.clickCount;
  }

  /**
   * 是否在教程模式
   */
  public isInTutorial(): boolean {
    return this.currentState === GameFlowState.TUTORIAL;
  }

  /**
   * 是否游戏正在进行
   */
  public isPlaying(): boolean {
    return this.currentState === GameFlowState.PLAYING;
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<GameFlowControllerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取配置
   */
  public getConfig(): GameFlowControllerConfig {
    return { ...this.config };
  }

  /**
   * 销毁控制器
   */
  public destroy(): void {
    // 清理定时器
    if (this.levelTransitionTimer) {
      clearTimeout(this.levelTransitionTimer);
    }
    if (this.tutorialTimer) {
      clearTimeout(this.tutorialTimer);
    }
    
    // 移除事件监听器
    EventBus.off(EVENT_NAMES.GAME_START);
    EventBus.off(EVENT_NAMES.GAME_PAUSE);
    EventBus.off(EVENT_NAMES.GAME_RESUME);
    
    // 清理状态
    this.eventListeners.clear();
    
    
  }
}