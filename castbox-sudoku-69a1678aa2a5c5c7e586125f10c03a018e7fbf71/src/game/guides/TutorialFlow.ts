import { Scene } from 'phaser';
import { 
  GameLevel, 
  CellPosition, 
  GameEventType 
} from '../types/GameTypes';
import { GuideSystem, GuideType } from './GuideSystem';
import { SudokuGame } from '../logic/SudokuGame';
import { gameStateManager } from '../logic/GameState';
import { EventBus } from '../EventBus';

/**
 * 教程步骤枚举
 */
export enum TutorialStep {
  /** 未开始 */
  NOT_STARTED = 0,
  /** 欢迎介绍 */
  WELCOME = 1,
  /** 引导点击空格 */
  CLICK_CELL = 2,
  /** 引导选择数字 */
  SELECT_NUMBER = 3,
  /** 引导填入数字 */
  FILL_NUMBER = 4,
  /** 展示正确反馈 */
  SHOW_SUCCESS = 5,
  /** 重复练习 */
  PRACTICE = 6,
  /** 教程完成 */
  COMPLETED = 7
}

/**
 * 教程阶段枚举
 */
export enum TutorialPhase {
  /** 第一关教程 */
  LEVEL_1 = 'level_1',
  /** 过渡阶段 */
  TRANSITION = 'transition',
  /** 第二关介绍 */
  LEVEL_2_INTRO = 'level_2_intro',
  /** 自由游戏 */
  FREE_PLAY = 'free_play'
}

/**
 * 教程配置接口
 */
export interface TutorialConfig {
  /** 是否启用教程 */
  enabled: boolean;
  /** 是否强制教程（即使用户已完成过） */
  force: boolean;
  /** 是否可跳过 */
  skippable: boolean;
  /** 步骤间延迟 */
  stepDelay: number;
  /** 自动进入下一步的超时时间 */
  autoProgressTimeout: number;
  /** 错误重试次数 */
  maxRetries: number;
}

/**
 * 教程步骤数据
 */
export interface TutorialStepData {
  step: TutorialStep;
  phase: TutorialPhase;
  targetPosition?: CellPosition;
  targetNumber?: number;
  message?: string;
  duration?: number;
  autoProgress?: boolean;
}

/**
 * 教程事件数据
 */
export interface TutorialEventData {
  step: TutorialStep;
  phase: TutorialPhase;
  progress: number; // 0-1
  isCompleted: boolean;
  metadata?: any;
}

/**
 * 默认教程配置
 */
const DEFAULT_TUTORIAL_CONFIG: TutorialConfig = {
  enabled: true,
  force: false,
  skippable: true,
  stepDelay: 1000,
  autoProgressTimeout: 30000, // 30秒
  maxRetries: 3
};

/**
 * 教程流程控制器
 * 
 * 负责管理完整的教程流程：
 * - 步骤式引导流程
 * - 教程进度跟踪
 * - 用户操作验证
 * - 教程完成状态管理
 */
export class TutorialFlow {
  private scene: Scene;
  private guideSystem: GuideSystem;
  private sudokuGame: SudokuGame;
  private config: TutorialConfig;
  
  // 状态管理
  private currentStep: TutorialStep = TutorialStep.NOT_STARTED;
  private currentPhase: TutorialPhase = TutorialPhase.LEVEL_1;
  private isActive: boolean = false;
  private isCompleted: boolean = false;
  private retryCount: number = 0;
  
  // 教程数据
  private targetCell?: CellPosition | null;
  private targetNumber?: number;
  private stepStartTime: number = 0;
  
  // 定时器
  private stepTimer?: Phaser.Time.TimerEvent;
  private autoProgressTimer?: Phaser.Time.TimerEvent;
  
  // 事件监听器
  private eventListeners: Map<string, Function> = new Map();
  
  constructor(scene: Scene, guideSystem: GuideSystem, sudokuGame: SudokuGame, config?: Partial<TutorialConfig>) {
    this.scene = scene;
    this.guideSystem = guideSystem;
    this.sudokuGame = sudokuGame;
    this.config = { ...DEFAULT_TUTORIAL_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化教程流程
   */
  private initialize(): void {
    // 设置事件监听
    this.setupEventListeners();
  }

  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 监听用户操作
    const cellClickHandler = (data: any) => {
      this.onCellClick(data);
    };
    
    const numberSelectHandler = (data: any) => {
      this.onNumberSelect(data);
    };
    
    const numberFillHandler = (data: any) => {
      this.onNumberFill(data);
    };
    
    EventBus.on('cell-click', cellClickHandler);
    EventBus.on('number-select', numberSelectHandler);
    EventBus.on('number-fill', numberFillHandler);
    
    // 保存监听器引用
    this.eventListeners.set('cell-click', cellClickHandler);
    this.eventListeners.set('number-select', numberSelectHandler);
    this.eventListeners.set('number-fill', numberFillHandler);
    
    // 监听游戏状态变化
    gameStateManager.addEventListener('stateChange', (event: any) => {
      this.onGameStateChange(event);
    });
  }

  /**
   * 开始教程
   */
  public startTutorial(phase: TutorialPhase = TutorialPhase.LEVEL_1): void {
    if (this.isCompleted && !this.config.force) {
      
      return;
    }
    
    
    
    this.isActive = true;
    this.currentPhase = phase;
    this.currentStep = TutorialStep.NOT_STARTED;
    this.retryCount = 0;
    
    // 延迟开始第一步
    this.scene.time.delayedCall(this.config.stepDelay, () => {
      this.nextStep();
    });
    
    // 触发教程开始事件
    this.emitTutorialEvent();
  }

  /**
   * 停止教程
   */
  public stopTutorial(): void {
    if (!this.isActive) return;
    
    
    
    this.isActive = false;
    this.clearTimers();
    this.guideSystem.hideGuide();
    
    // 触发教程停止事件
    this.emitTutorialEvent();
  }

  /**
   * 完成教程
   */
  public completeTutorial(): void {
    this.isActive = false;
    this.isCompleted = true;
    this.currentStep = TutorialStep.COMPLETED;
    
    // 清理
    this.clearTimers();
    this.guideSystem.hideGuide();
    
    // 触发完成事件
    this.emitTutorialEvent();
    
    EventBus.emit('tutorial-complete');
  }

  /**
   * 跳过教程
   */
  public skipTutorial(): void {
    if (!this.config.skippable) {
      
      return;
    }
    
    
    
    this.completeTutorial();
    EventBus.emit('tutorial-skip');
  }

  /**
   * 进入下一步
   */
  private nextStep(): void {
    if (!this.isActive) return;
    
    this.currentStep++;
    this.stepStartTime = Date.now();
    this.retryCount = 0;
    
    
    
    // 执行当前步骤
    this.executeCurrentStep();
    
    // 设置自动进入下一步的定时器
    this.setAutoProgressTimer();
    
    // 触发步骤变化事件
    this.emitTutorialEvent();
  }

  /**
   * 重试当前步骤
   */
  private retryStep(): void {
    this.retryCount++;
    
    if (this.retryCount >= this.config.maxRetries) {
      
      this.nextStep();
      return;
    }
    
    
    
    // 重新执行当前步骤
    this.executeCurrentStep();
  }

  /**
   * 执行当前步骤
   */
  private executeCurrentStep(): void {
    const stepData = this.getCurrentStepData();
    
    switch (this.currentStep) {
      case TutorialStep.WELCOME:
        this.executeWelcomeStep();
        break;
        
      case TutorialStep.CLICK_CELL:
        this.executeClickCellStep();
        break;
        
      case TutorialStep.SELECT_NUMBER:
        this.executeSelectNumberStep();
        break;
        
      case TutorialStep.FILL_NUMBER:
        this.executeFillNumberStep();
        break;
        
      case TutorialStep.SHOW_SUCCESS:
        this.executeShowSuccessStep();
        break;
        
      case TutorialStep.PRACTICE:
        this.executePracticeStep();
        break;
        
      default:
        if (this.currentStep >= TutorialStep.COMPLETED) {
          this.completeTutorial();
        }
        break;
    }
  }

  /**
   * 执行欢迎步骤
   */
  private executeWelcomeStep(): void {
    
    
    // 显示开屏引导
    this.guideSystem.showGuide(GuideType.ONBOARDING, {
      delay: 500,
      duration: 3000
    });
    
    // 自动进入下一步
    this.scene.time.delayedCall(3500, () => {
      this.nextStep();
    });
  }

  /**
   * 执行点击空格步骤
   */
  private executeClickCellStep(): void {
    
    
    // 查找第一个空格
    this.targetCell = this.findTargetCell() || undefined;
    
    if (this.targetCell) {
      this.guideSystem.showGuide(GuideType.CELL_CLICK, {
        targetPosition: this.targetCell,
        delay: 500
      });
    } else {
      // 没有空格，跳过此步骤
      this.nextStep();
    }
  }

  /**
   * 执行选择数字步骤
   */
  private executeSelectNumberStep(): void {
    
    
    // 确定目标数字
    this.targetNumber = this.findTargetNumber();
    
    this.guideSystem.showGuide(GuideType.NUMBER_SELECT, {
      delay: 300
    });
  }

  /**
   * 执行填入数字步骤
   */
  private executeFillNumberStep(): void {
    
    
    // 此步骤主要是等待用户操作，不需要额外的引导
    // 如果用户操作正确，会自动进入下一步
  }

  /**
   * 执行显示成功步骤
   */
  private executeShowSuccessStep(): void {
    
    
    // 显示成功动画和反馈
    // 这通常由FeedbackController处理
    
    // 延迟进入下一步
    this.scene.time.delayedCall(2000, () => {
      this.nextStep();
    });
  }

  /**
   * 执行练习步骤
   */
  private executePracticeStep(): void {
    
    
    // 检查是否还有空格需要填入
    const hasEmptyCells = this.hasEmptyCells();
    
    if (hasEmptyCells) {
      // 继续练习，回到点击空格步骤
      this.currentStep = TutorialStep.CLICK_CELL - 1; // 会在nextStep中+1
      this.nextStep();
    } else {
      // 练习完成
      this.completeTutorial();
    }
  }

  /**
   * 单元格点击处理
   */
  private onCellClick(data: any): void {
    if (!this.isActive) return;
    
    const { row, col } = data;
    
    if (this.currentStep === TutorialStep.CLICK_CELL) {
      // 验证是否点击了目标单元格
      if (this.targetCell && row === this.targetCell.row && col === this.targetCell.col) {
        
        this.nextStep();
      } else {
        
        this.retryStep();
      }
    }
  }

  /**
   * 数字选择处理
   */
  private onNumberSelect(data: any): void {
    if (!this.isActive) return;
    
    const { number } = data;
    
    if (this.currentStep === TutorialStep.SELECT_NUMBER) {
      // 验证是否选择了正确的数字
      if (this.targetNumber && number === this.targetNumber) {
        
        this.nextStep();
      } else {
        
        // 可以给出提示，但不强制重试
        this.scene.time.delayedCall(1000, () => {
          this.retryStep();
        });
      }
    }
  }

  /**
   * 数字填入处理
   */
  private onNumberFill(data: any): void {
    if (!this.isActive) return;
    
    const { row, col, number, isCorrect } = data;
    
    if (this.currentStep === TutorialStep.FILL_NUMBER) {
      if (isCorrect) {
        
        this.nextStep();
      } else {
        
        // 错误填入通常由FeedbackController处理反馈
        // 这里可以选择重试或继续
        this.scene.time.delayedCall(2000, () => {
          this.retryStep();
        });
      }
    }
  }

  /**
   * 游戏状态变化处理
   */
  private onGameStateChange(event: any): void {
    if (!this.isActive) return;
    
    // 根据游戏状态变化调整教程流程
    const { type } = event;
    
    switch (type) {
      case 'level-complete':
        if (this.currentPhase === TutorialPhase.LEVEL_1) {
          this.startTransitionPhase();
        }
        break;
        
      case 'level-change':
        if (event.data.newLevel === GameLevel.LEVEL_2) {
          this.startLevel2Phase();
        }
        break;
    }
  }

  /**
   * 开始过渡阶段
   */
  private startTransitionPhase(): void {
    
    this.currentPhase = TutorialPhase.TRANSITION;
    // 过渡阶段可以显示一些关于第二关的介绍
  }

  /**
   * 开始第二关阶段
   */
  private startLevel2Phase(): void {
    
    this.currentPhase = TutorialPhase.LEVEL_2_INTRO;
    // 可以简单介绍第二关的特点
    this.scene.time.delayedCall(3000, () => {
      this.currentPhase = TutorialPhase.FREE_PLAY;
      this.completeTutorial();
    });
  }

  /**
   * 查找目标单元格
   */
  private findTargetCell(): CellPosition | null {
    // 通过SudokuGame获取当前棋盘数据
    const currentGrid = this.sudokuGame.getCurrentGrid();
    
    if (!currentGrid || currentGrid.length === 0) return null;
    
    // 找第一个空格
    for (let row = 0; row < currentGrid.length; row++) {
      for (let col = 0; col < currentGrid[row].length; col++) {
        if (currentGrid[row][col] === 0) {
          return { row, col };
        }
      }
    }
    
    return null;
  }

  /**
   * 查找目标数字
   */
  private findTargetNumber(): number {
    // 简单返回1，实际应该根据数独逻辑计算正确答案
    if (this.targetCell) {
      // 这里可以调用SudokuValidator来获取正确答案
      // 暂时返回固定值
      return 1;
    }
    return 1;
  }

  /**
   * 检查是否有空格
   */
  private hasEmptyCells(): boolean {
    const currentGrid = this.sudokuGame.getCurrentGrid();
    if (!currentGrid || currentGrid.length === 0) return false;
    
    for (let row = 0; row < currentGrid.length; row++) {
      for (let col = 0; col < currentGrid[row].length; col++) {
        if (currentGrid[row][col] === 0) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * 获取当前步骤数据
   */
  private getCurrentStepData(): TutorialStepData {
    return {
      step: this.currentStep,
      phase: this.currentPhase,
      targetPosition: this.targetCell || undefined,
      targetNumber: this.targetNumber
    };
  }

  /**
   * 设置自动进入下一步的定时器
   */
  private setAutoProgressTimer(): void {
    this.clearAutoProgressTimer();
    
    this.autoProgressTimer = this.scene.time.delayedCall(
      this.config.autoProgressTimeout,
      () => {
        
        this.nextStep();
      }
    );
  }

  /**
   * 清理定时器
   */
  private clearTimers(): void {
    if (this.stepTimer) {
      this.stepTimer.destroy();
      this.stepTimer = undefined;
    }
    
    this.clearAutoProgressTimer();
  }

  /**
   * 清理自动进入下一步定时器
   */
  private clearAutoProgressTimer(): void {
    if (this.autoProgressTimer) {
      this.autoProgressTimer.destroy();
      this.autoProgressTimer = undefined;
    }
  }

  /**
   * 发射教程事件
   */
  private emitTutorialEvent(): void {
    const progress = this.currentStep / TutorialStep.COMPLETED;
    
    const eventData: TutorialEventData = {
      step: this.currentStep,
      phase: this.currentPhase,
      progress: Math.min(progress, 1),
      isCompleted: this.isCompleted
    };
    
    EventBus.emit('tutorial-event', eventData);
  }

  /**
   * 获取教程状态
   */
  public getStatus(): {
    isActive: boolean;
    isCompleted: boolean;
    currentStep: TutorialStep;
    currentPhase: TutorialPhase;
    progress: number;
  } {
    return {
      isActive: this.isActive,
      isCompleted: this.isCompleted,
      currentStep: this.currentStep,
      currentPhase: this.currentPhase,
      progress: this.currentStep / TutorialStep.COMPLETED
    };
  }

  /**
   * 重置教程状态
   */
  public resetTutorial(): void {
    this.stopTutorial();
    this.isCompleted = false;
    this.currentStep = TutorialStep.NOT_STARTED;
    this.currentPhase = TutorialPhase.LEVEL_1;
  }

  /**
   * 销毁教程流程控制器
   */
  public destroy(): void {
    
    
    this.stopTutorial();
    
    // 清理事件监听器
    this.eventListeners.forEach((listener, event) => {
      EventBus.off(event, listener);
    });
    this.eventListeners.clear();
    
    // 清理定时器
    this.clearTimers();
  }
}