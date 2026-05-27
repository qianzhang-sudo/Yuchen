import { Scene } from 'phaser';
import {
  GameLevel,
  CellPosition
} from '../types/GameTypes';
import { gameStateManager } from '../logic/GameState';
import { SudokuGame } from '../logic/SudokuGame';
import { EventBus } from '../EventBus';
import { LayoutManager } from '../managers/LayoutManager';
import { getGuideGestureInterval } from '../../utils/outputConfigLoader';

/**
 * 引导类型枚举
 */
export enum GuideType {
  /** 开屏引导 - 首次进入游戏 */
  ONBOARDING = 'onboarding',
  /** 空格点击引导 - 指导点击空格 */
  CELL_CLICK = 'cell_click',
  /** 数字选择引导 - 指导选择数字 */
  NUMBER_SELECT = 'number_select',
  /** 自动提示引导 - 5秒无操作后显示 */
  AUTO_HINT = 'auto_hint',
  /** 关卡切换引导 */
  LEVEL_TRANSITION = 'level_transition'
}

/**
 * 引导状态枚举
 */
export enum GuideState {
  /** 未激活 */
  INACTIVE = 'inactive',
  /** 准备中 */
  PREPARING = 'preparing',
  /** 显示中 */
  SHOWING = 'showing',
  /** 等待交互 */
  WAITING = 'waiting',
  /** 完成 */
  COMPLETED = 'completed',
  /** 被跳过 */
  SKIPPED = 'skipped'
}

/**
 * 引导配置接口
 */
export interface GuideConfig {
  /** 引导类型 */
  type: GuideType;
  /** 目标位置 */
  targetPosition?: CellPosition;
  /** 自定义位置 */
  customPosition?: { x: number; y: number };
  /** 延迟时间（毫秒） */
  delay: number;
  /** 持续时间（毫秒，0为无限） */
  duration: number;
  /** 是否自动隐藏 */
  autoHide: boolean;
  /** 动画配置 */
  animation: {
    /** 缩放范围 */
    scaleRange: { min: number; max: number };
    /** 动画持续时间 */
    duration: number;
    /** 缓动函数 */
    ease: string;
    /** 是否循环 */
    loop: boolean;
  };
  /** 优先级（数字越大优先级越高） */
  priority: number;
}

/**
 * 引导事件数据
 */
export interface GuideEventData {
  type: GuideType;
  state: GuideState;
  position?: { x: number; y: number };
  timestamp: number;
}

/**
 * 创建默认引导配置（工厂函数）
 * 在调用时获取配置值，确保配置已加载
 */
function createDefaultGuideConfigs(): { [key in GuideType]: GuideConfig } {
  return {
    [GuideType.ONBOARDING]: {
      type: GuideType.ONBOARDING,
      delay: 1000,
      duration: 0,
      autoHide: false,
      animation: {
        scaleRange: { min: 1.0, max: 1.2 },
        duration: 1000,
        ease: 'Power2',
        loop: true
      },
      priority: 1
    },
    [GuideType.CELL_CLICK]: {
      type: GuideType.CELL_CLICK,
      delay: 500,
      duration: 0,
      autoHide: true,
      animation: {
        scaleRange: { min: 1.0, max: 1.2 },
        duration: 1000,
        ease: 'Power2',
        loop: true
      },
      priority: 3
    },
    [GuideType.NUMBER_SELECT]: {
      type: GuideType.NUMBER_SELECT,
      delay: 300,
      duration: 0,
      autoHide: true,
      animation: {
        scaleRange: { min: 1.0, max: 1.2 },
        duration: 1000,
        ease: 'Power2',
        loop: true
      },
      priority: 3
    },
    [GuideType.AUTO_HINT]: {
      type: GuideType.AUTO_HINT,
      delay: 0, // 延迟时间将在运行时根据当前关卡动态获取
      duration: 0,
      autoHide: true,
      animation: {
        scaleRange: { min: 1.0, max: 1.2 },
        duration: 1000,
        ease: 'Power2',
        loop: true
      },
      priority: 2
    },
    [GuideType.LEVEL_TRANSITION]: {
      type: GuideType.LEVEL_TRANSITION,
      delay: 1500,
      duration: 3000,
      autoHide: true,
      animation: {
        scaleRange: { min: 1.0, max: 1.2 },
        duration: 1000,
        ease: 'Power2',
        loop: true
      },
      priority: 4
    }
  };
}

/**
 * 引导系统管理器
 * 
 * 负责管理游戏中的所有引导功能：
 * - 开屏引导动画
 * - 智能提示系统
 * - 教程流程控制
 * - 引导状态管理
 */
export class GuideSystem {
  private scene: Scene;
  private layoutManager: LayoutManager;
  private sudokuGame: SudokuGame;
  
  // 引导元素
  private guideContainer?: Phaser.GameObjects.Container;
  private selectBubble?: Phaser.GameObjects.Image;
  private fingerSprite?: Phaser.GameObjects.Image;
  
  // 两步式引导渲染支持
  private bubbleAnimTween?: Phaser.Tweens.Tween;
  private fingerAnimTween?: Phaser.Tweens.Tween;
  
  // 两步式引导的手指和气泡（独立于原有的引导系统）
  private twoStepBubble?: Phaser.GameObjects.Image;
  private twoStepFinger?: Phaser.GameObjects.Image;
  private twoStepBubbleAnim?: Phaser.Tweens.Tween;
  private twoStepBubbleShowTween?: Phaser.Tweens.Tween;
  private twoStepBubbleHideTween?: Phaser.Tweens.Tween;
  private twoStepFingerShowTween?: Phaser.Tweens.Tween;
  private twoStepFingerHideTween?: Phaser.Tweens.Tween;
  private twoStepFingerLoopEvent?: Phaser.Time.TimerEvent;
  private twoStepFingerBasePosition?: { x: number; y: number };
  private twoStepFingerTargetPosition?: { x: number; y: number };
  private fingerRipples: Phaser.GameObjects.Arc[] = [];
  private fingerLoopDelayedCalls: Phaser.Time.TimerEvent[] = [];
  private activeNumberPulse?: number;
  private numberSelectionTarget?: number | null;
  
  // 状态管理
  private currentGuide?: GuideConfig;
  private currentState: GuideState = GuideState.INACTIVE;
  private currentGuidePosition?: { x: number; y: number };
  private targetCell?: CellPosition;
  private targetNumber?: number | null;
  private lastActionTime: number = 0;
  private suppressGuidesUntil: number = 0;
  private autoHintDelay!: number;
  
  // 引导配置（在 initialize 中初始化）
  private guideConfigs!: Record<GuideType, GuideConfig>;
  
  // 定时器
  private hintTimer?: Phaser.Time.TimerEvent;
  private hideTimer?: Phaser.Time.TimerEvent;
  private guideShowTimer?: Phaser.Time.TimerEvent;
  
  // 动画
  private scaleAnimation?: Phaser.Tweens.Tween;
  
  // 事件监听器
  private eventListeners: Map<string, Function> = new Map();
  private gameStateListeners: Map<string, Function> = new Map();
  
  constructor(scene: Scene, sudokuGame: SudokuGame) {
    this.scene = scene;
    this.layoutManager = LayoutManager.getInstance();
    this.sudokuGame = sudokuGame;
    
    this.initialize();
  }

  /**
   * 初始化引导系统
   */
  private initialize(): void {
    // 初始化配置相关字段
    // 注意：autoHintDelay 将在需要时动态获取，以支持按关卡配置
    try {
      const currentLevel = gameStateManager.getState().currentLevel;
      this.autoHintDelay = getGuideGestureInterval(currentLevel);
    } catch (e) {
      // 如果无法获取游戏状态，使用默认配置
      this.autoHintDelay = getGuideGestureInterval();
    }
    this.guideConfigs = createDefaultGuideConfigs();
    
    // 创建引导容器
    this.createGuideContainer();
    
    // 设置事件监听
    this.setupEventListeners();
  }

  /**
   * 创建引导容器
   */
  private createGuideContainer(): void {
    this.guideContainer = this.scene.add.container(0, 0);
    this.guideContainer.setDepth(1000); // 确保在最上层
    this.guideContainer.setVisible(false);
    
  }


  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 监听用户操作，重置提示定时器
    const resetTimer = () => {
      this.resetHintTimer();
    };
    
    EventBus.on('cell-click', resetTimer);
    EventBus.on('number-select', resetTimer);
    EventBus.on('ui-click', resetTimer);
    
    const handleOrientationChange = () => {
      this.repositionCurrentGuide();
    };
    
    EventBus.on('layout:orientation-changed', handleOrientationChange);
    
    // 监听游戏状态变化
    const handleStateChange = (event: any) => {
      this.onGameStateChange(event);
    };
    
    gameStateManager.addEventListener('stateChange', handleStateChange);
    
    // 保存监听器引用以便清理
    this.eventListeners.set('cell-click', resetTimer);
    this.eventListeners.set('number-select', resetTimer);
    this.eventListeners.set('ui-click', resetTimer);
    this.eventListeners.set('layout:orientation-changed', handleOrientationChange);
    this.gameStateListeners.set('stateChange', handleStateChange);
  }

  /**
   * 显示引导
   */
  public showGuide(type: GuideType, customConfig?: Partial<GuideConfig>): Promise<void> {
    return new Promise((resolve) => {
      // 如果当前有引导在显示，先隐藏
      if (this.currentState === GuideState.SHOWING) {
        this.hideGuide();
      }

      if (type !== GuideType.NUMBER_SELECT) {
        this.setNumberSelectionTarget(null);
      }
      
      // 获取引导配置
      const config = this.getGuideConfig(type, customConfig);
      const position = this.calculateGuidePosition(config);

      if (this.isGuideSuppressed()) {
        this.emitGuideEvent(type, GuideState.SKIPPED, position);
        resolve();
        return;
      }

      this.currentGuide = config;
      this.currentState = GuideState.PREPARING;
      
      if (this.guideShowTimer) {
        this.guideShowTimer.destroy();
        this.guideShowTimer = undefined;
      }
      
      // 延迟显示
      this.guideShowTimer = this.scene.time.delayedCall(config.delay, () => {
        this.guideShowTimer = undefined;

        if (this.isGuideSuppressed()) {
          this.currentState = GuideState.INACTIVE;
          this.currentGuide = undefined;
          this.emitGuideEvent(type, GuideState.SKIPPED, position);
          resolve();
          return;
        }

        this.displayGuide(position, config);
        resolve();
      });
      
      // 触发引导事件
      this.emitGuideEvent(type, GuideState.PREPARING, position);
    });
  }

  /**
   * 隐藏引导
   */
  public hideGuide(): void {
    if (this.guideShowTimer) {
      this.guideShowTimer.destroy();
      this.guideShowTimer = undefined;
    }
    
    this.setNumberSelectionTarget(null);
    
    // 停止动画
    if (this.scaleAnimation) {
      this.scaleAnimation.destroy();
      this.scaleAnimation = undefined;
    }
    
    
    // 隐藏容器
    if (this.guideContainer) {
      this.guideContainer.setVisible(false);
    }
    
    // 重置引导气泡
    this.hideSelectBubble();
    this.currentGuidePosition = undefined;
    
    // 清理定时器
    this.clearTimers();
    
    // 更新状态
    this.currentState = GuideState.INACTIVE;
    this.currentGuide = undefined;
    
    
  }

  /**
   * 开始自动提示
   */
  public startAutoHint(): void {
    // 启动自动提示定时器
    this.resetHintTimer();
  }

  /**
   * 停止自动提示
   */
  public stopAutoHint(): void {
    if (this.hintTimer) {
      this.hintTimer.destroy();
      this.hintTimer = undefined;
    }
  }

  /**
   * 重置提示定时器
   */
  private resetHintTimer(): void {
    const now = Date.now();
    this.lastActionTime = now;
    this.suppressGuidesUntil = now + this.autoHintDelay;
    
    // 清除现有定时器
    if (this.hintTimer) {
      this.hintTimer.destroy();
      this.hintTimer = undefined;
    }
    
    // 隐藏当前或待显示的引导
    this.hideGuide();
    
    // 设置新的定时器（间隔后显示提示）
    this.hintTimer = this.scene.time.delayedCall(this.autoHintDelay, () => {
      if (this.isGuideSuppressed()) {
        return;
      }
      this.showAutoHintGuide();
    });
  }

  private isGuideSuppressed(): boolean {
    return Date.now() < this.suppressGuidesUntil;
  }

  /**
   * 显示自动提示引导
   */
  private showAutoHintGuide(): void {
    if (this.currentState === GuideState.SHOWING) return;
    
    
    // 根据当前游戏状态决定提示内容
    const gameState = gameStateManager.getState();
    
    if (gameState.selectedCell) {
      // 如果已选择空格，提示选择数字
      this.showNumberSelectGuide();
    } else {
      // 如果未选择空格，提示点击空格
      this.showCellClickGuide();
    }
  }

  /**
   * 显示点击空格引导
   */
  private showCellClickGuide(): void {
    const emptyCell = this.findFirstEmptyCell();
    
    if (emptyCell) {
      this.setNumberSelectionTarget(null);
      this.updateTargetCell(emptyCell);
      this.showGuide(GuideType.CELL_CLICK, {
        targetPosition: emptyCell
      });
    }
  }

  /**
   * 显示数字选择引导
   */
  private showNumberSelectGuide(): void {
    const targetPosition = this.getTargetNumberPosition();
    if (!targetPosition) {
      this.setNumberSelectionTarget(null);
      return;
    }

    this.setNumberSelectionTarget(this.targetNumber ?? null);
    
    this.showGuide(GuideType.NUMBER_SELECT, {
      customPosition: targetPosition
    });
  }

  public setNumberSelectionTarget(target: number | null): void {
    if (target && target >= 1) {
      if (this.numberSelectionTarget && this.numberSelectionTarget !== target) {
        this.triggerNumberGuidePulse('release');
      }
      this.numberSelectionTarget = target;
    } else {
      if (this.numberSelectionTarget) {
        this.triggerNumberGuidePulse('release');
      }
      this.numberSelectionTarget = null;
    }
  }

  /**
   * 获取引导配置
   */
  private getGuideConfig(type: GuideType, customConfig?: Partial<GuideConfig>): GuideConfig {
    const defaultConfig = this.guideConfigs[type];
    const config = { ...defaultConfig, ...customConfig };
    
    // 对于 AUTO_HINT 类型，动态获取当前关卡的引导时间间隔
    if (type === GuideType.AUTO_HINT && !customConfig?.delay) {
      try {
        const currentLevel = gameStateManager.getState().currentLevel;
        config.delay = getGuideGestureInterval(currentLevel);
      } catch (e) {
        // 如果获取失败，使用默认值
        console.warn('[GuideSystem] 无法获取关卡配置，使用默认延迟时间');
        config.delay = getGuideGestureInterval();
      }
    }
    
    return config;
  }

  /**
   * 计算引导位置
   */
  private calculateGuidePosition(config: GuideConfig): { x: number; y: number } {
    if (config.customPosition) {
      return config.customPosition;
    }
    
    if (config.targetPosition) {
      const currentLevel = gameStateManager.getState().currentLevel;
      const boardType = currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
      return this.layoutManager.getBoardCellPosition(
        boardType, 
        config.targetPosition.row, 
        config.targetPosition.col
      );
    }
    
    // 默认位置（屏幕中心）
    return { x: this.scene.scale.width / 2, y: this.scene.scale.height / 2 };
  }

  /**
   * 显示引导
   */
  private displayGuide(position: { x: number; y: number }, config: GuideConfig): void {
    if (!this.guideContainer) return;
    
    // 显示引导容器（如果有其他UI元素）
    this.guideContainer.setVisible(true);
    
    // 更新引导视觉元素位置
    this.applyGuidePosition(position, config);
    
    // 注意：蓝色对话框已移除，这里只保留基础的引导逻辑
    
    // 启动缩放动画
    this.startScaleAnimation(config.animation);
    
    // 更新状态
    this.currentState = GuideState.SHOWING;
    
    // 设置自动隐藏定时器
    if (config.duration > 0) {
      this.hideTimer = this.scene.time.delayedCall(config.duration, () => {
        this.hideGuide();
      });
    }
    
    
  }

  /**
   * 应用引导位置到可视元素
   */
  private applyGuidePosition(position: { x: number; y: number }, config: GuideConfig): void {
    this.currentGuidePosition = { ...position };
    
    if (!this.guideContainer) {
      return;
    }
    
    if (!this.currentGuide) {
      this.currentGuide = config;
    }
    
    const boardType = this.getBoardTypeForGuide(config);
    
    if (this.shouldDisplaySelectBubble(config) && boardType) {
      this.showSelectBubble(position, boardType);
    } else {
      this.hideSelectBubble();
    }
  }

  /**
   * 获取引导文本
   */
  private getGuideText(type: GuideType): string {
    switch (type) {
      case GuideType.ONBOARDING:
        return 'Welcome to Sudoku Puzzle!';
      case GuideType.CELL_CLICK:
        return 'Select this Cell';
      case GuideType.NUMBER_SELECT:
        return 'Choose a Number';
      case GuideType.AUTO_HINT:
        return 'Try this Cell';
      case GuideType.LEVEL_TRANSITION:
        return 'Great! Next Level';
      default:
        return 'Select this Cell';
    }
  }

  /**
   * 启动缩放动画
   */
  private startScaleAnimation(animConfig: GuideConfig['animation']): void {
    // 动画现在由Game.ts中的动态引导手势处理
    
    this.currentState = GuideState.WAITING;
  }

  /**
   * 判断是否需要显示选择气泡
   */
  private shouldDisplaySelectBubble(config: GuideConfig): boolean {
    // 不再显示选择气泡
    return false;
  }

  /**
   * 获取当前引导对应的棋盘类型
   */
  private getBoardTypeForGuide(config: GuideConfig): '3x3' | '9x9' | null {
    if (!config.targetPosition) {
      return null;
    }
    
    const currentLevel = gameStateManager.getStateValue('currentLevel');
    return currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
  }

  /**
   * 确保选择气泡已创建
   */
  private ensureSelectBubble(): void {
    if (this.selectBubble || !this.guideContainer) {
      return;
    }
    
    this.selectBubble = this.scene.add.image(0, 0, 'select');
    this.selectBubble.setOrigin(0.5, 1);
    this.selectBubble.setVisible(false);
    this.selectBubble.setDepth(5);
    this.guideContainer.add(this.selectBubble);
  }

  /**
   * 显示引导气泡
   */
  private showSelectBubble(position: { x: number; y: number }, boardType: '3x3' | '9x9'): void {
    this.ensureSelectBubble();
    
    if (!this.selectBubble) {
      return;
    }
    
    const boardSpecs = this.layoutManager.getBoardSpecs(boardType);
    const cellWidth = boardSpecs.cellSize.width;
    const cellHeight = boardSpecs.cellSize.height;
    
    const centerX = position.x + cellWidth / 2;
    const centerY = position.y + cellHeight / 2;
    
    const baseWidth = this.selectBubble.width || 1;
    const targetWidth = cellWidth * 1.15;
    const scale = targetWidth / baseWidth;
    
    this.stopSelectBubbleAnimation();
    
    this.selectBubble.setScale(scale);
    this.selectBubble.setVisible(true);
    this.selectBubble.setAlpha(1);
    
    const verticalOffset = cellHeight * 0.05;
    this.selectBubble.setPosition(centerX, centerY - verticalOffset);
    
    this.startSelectBubbleAnimation();
  }

  /**
   * 隐藏引导气泡
   */
  private hideSelectBubble(): void {
    if (!this.selectBubble) {
      return;
    }
    
    this.stopSelectBubbleAnimation();
    this.selectBubble.setVisible(false);
  }

  /**
   * 启动气泡动画
   */
  private startSelectBubbleAnimation(): void {
    if (!this.selectBubble) {
      return;
    }
    
    const amplitude = Math.max(6, this.selectBubble.displayHeight * 0.08);
    this.scene.tweens.killTweensOf(this.selectBubble);
    this.scene.tweens.add({
      targets: this.selectBubble,
      y: this.selectBubble.y - amplitude,
      duration: 900,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1
    });
  }

  /**
   * 停止气泡动画
   */
  private stopSelectBubbleAnimation(): void {
    if (!this.selectBubble) {
      return;
    }
    
    this.scene.tweens.killTweensOf(this.selectBubble);
  }

  /**
   * 重新定位当前引导元素
   */
  private repositionCurrentGuide(): void {
    if (!this.currentGuide || this.currentState === GuideState.INACTIVE) {
      return;
    }

    if (!this.currentGuidePosition) {
      return;
    }
    
    const newPosition = this.calculateGuidePosition(this.currentGuide);
    this.applyGuidePosition(newPosition, this.currentGuide);
  }

  /**
   * 查找第一个空格
   */
  private findFirstEmptyCell(): CellPosition | null {
    try {
      const grid = this.sudokuGame.getCurrentGrid();
      for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
          if (grid[row][col] === 0) {
            return { row, col };
          }
        }
      }
    } catch (error) {
      // 查找空格失败
    }
    return null;
  }

  /**
   * 计算目标数字按钮位置
   */
  private getTargetNumberPosition(): { x: number; y: number } | null {
    if (!this.targetNumber || this.targetNumber < 1 || this.targetNumber > 9) {
      return null;
    }
    
    try {
      return this.layoutManager.getNumberButtonPosition(this.targetNumber - 1);
    } catch (error) {
      // 获取目标数字位置失败
      return null;
    }
  }

  /**
   * 获取第一个数字按钮位置
   */
  private getFirstNumberPosition(): { x: number; y: number } {
    return this.layoutManager.getNumberButtonPosition(0);
  }

  /**
   * 清理定时器
   */
  private clearTimers(): void {
    if (this.hintTimer) {
      this.hintTimer.destroy();
      this.hintTimer = undefined;
    }
    
    if (this.hideTimer) {
      this.hideTimer.destroy();
      this.hideTimer = undefined;
    }
  }

  /**
   * 游戏状态变化处理
   */
  private onGameStateChange(event: any): void {
    if (!event || !event.field) {
      return;
    }
    
    const { field, newValue } = event;
    
    switch (field) {
      case 'selectedCell':
        this.handleSelectedCellChange(newValue ?? null);
        break;
      case 'selectedNumber':
        this.handleSelectedNumberChange(typeof newValue === 'number' ? newValue : 0);
        break;
      case 'levelCompleted':
        if (newValue) {
          this.onLevelComplete();
        }
        break;
      case 'gameStarted':
        if (newValue) {
          this.onGameStart();
        }
        break;
      case 'currentLevel':
        // 关卡切换时，更新引导时间间隔配置
        try {
          this.autoHintDelay = getGuideGestureInterval(newValue);
          // 重置提示定时器以应用新的延迟时间
          this.resetHintTimer();
        } catch (e) {
          console.warn('[GuideSystem] 关卡切换时无法更新引导时间间隔配置:', e);
        }
        break;
    }
  }

  /**
   * 处理选中单元格变化
   */
  private handleSelectedCellChange(cell: CellPosition | null): void {
    if (!cell) {
      if (this.currentGuide?.type === GuideType.NUMBER_SELECT) {
        this.hideGuide();
      }
      this.updateTargetCell(null);
      return;
    }
    
    this.updateTargetCell(cell);
    
    if (this.currentGuide?.type === GuideType.ONBOARDING ||
        this.currentGuide?.type === GuideType.CELL_CLICK) {
      this.hideGuide();
    }
    
    this.showNumberSelectGuide();
  }

  /**
   * 处理选中数字变化
   */
  private handleSelectedNumberChange(number: number): void {
    if (number <= 0) {
      return;
    }
    
    if (this.currentGuide?.type === GuideType.NUMBER_SELECT) {
      if (this.targetNumber && number === this.targetNumber) {
        this.hideGuide();
        this.updateTargetCell(null);
      } else {
        // 重新指向正确的数字
        this.showNumberSelectGuide();
      }
    }
  }

  /**
   * 更新当前目标单元格及其正确数字
   */
  private updateTargetCell(cell: CellPosition | null): void {
    if (!cell) {
      this.targetCell = undefined;
      this.targetNumber = undefined;
      this.setNumberSelectionTarget(null);
      return;
    }
    
    this.targetCell = { row: cell.row, col: cell.col };
    this.targetNumber = this.determineTargetNumber(cell);
  }

  /**
   * 计算指定单元格的正确数字
   */
  private determineTargetNumber(cell: CellPosition): number | null {
    try {
      const currentGrid = this.sudokuGame.getCurrentGrid();
      if (!currentGrid[cell.row] || currentGrid[cell.row][cell.col] !== 0) {
        return null;
      }
      
      const solutionGrid = this.sudokuGame.getSolutionGrid();
      const value = solutionGrid[cell.row]?.[cell.col];
      
      if (typeof value === 'number' && value > 0) {
        return value;
      }
    } catch (error) {
      // 获取目标数字失败
    }
    
    return null;
  }

  /**
   * 关卡完成处理
   */
  private onLevelComplete(): void {
    this.hideGuide();
    this.stopAutoHint();
  }

  /**
   * 游戏开始处理
   * 注意：此方法已禁用自动启动，避免与 TwoStepGuideController 冲突
   * GuideSystem 现在仅作为视觉渲染器被 TwoStepGuideController 使用
   */
  private onGameStart(): void {
    // 已禁用自动启动，避免与新的 TwoStepGuideController 冲突
    
  }

  /**
   * 发射引导事件
   */
  private emitGuideEvent(type: GuideType, state: GuideState, position?: { x: number; y: number }): void {
    const eventData: GuideEventData = {
      type,
      state,
      position,
      timestamp: Date.now()
    };
    
    EventBus.emit('guide-event', eventData);
  }

  /**
   * 获取当前引导状态
   */
  public getCurrentState(): GuideState {
    return this.currentState;
  }

  /**
   * 获取当前引导类型
   */
  public getCurrentGuideType(): GuideType | null {
    return this.currentGuide?.type || null;
  }

  /**
   * 强制完成引导
   */
  public completeGuide(): void {
    this.hideGuide();
    this.currentState = GuideState.COMPLETED;
    
    if (this.currentGuide) {
      this.emitGuideEvent(this.currentGuide.type, GuideState.COMPLETED);
    }
  }

  /**
   * 跳过引导
   */
  public skipGuide(): void {
    this.hideGuide();
    this.currentState = GuideState.SKIPPED;
    
    if (this.currentGuide) {
      this.emitGuideEvent(this.currentGuide.type, GuideState.SKIPPED);
    }
  }

  /**
   * 显示气泡（两步式引导专用）
   * @param position 气泡位置
   * @param imageKey 图片key
   */
  public showBubble(position: { x: number; y: number }, imageKey: string = 'select'): void {
    
    
    // 确保气泡精灵存在
    if (!this.twoStepBubble) {
      this.twoStepBubble = this.scene.add.image(0, 0, imageKey);
      this.twoStepBubble.setOrigin(0.5, 1); // 底部居中对齐
      this.twoStepBubble.setDepth(1001); // 确保在最上层
    }
    
    // 停止之前的动画
    if (this.twoStepBubbleAnim) {
      this.twoStepBubbleAnim.destroy();
      this.twoStepBubbleAnim = undefined;
    }
    if (this.twoStepBubbleShowTween) {
      this.twoStepBubbleShowTween.stop();
      this.twoStepBubbleShowTween = undefined;
    }
    if (this.twoStepBubbleHideTween) {
      this.twoStepBubbleHideTween.stop();
      this.twoStepBubbleHideTween = undefined;
    }
    
    const baseY = position.y;
    
    // 设置位置并显示，初始scaleX为0（横向展开效果）
    this.twoStepBubble.setPosition(position.x, position.y);
    this.twoStepBubble.setVisible(true);
    this.twoStepBubble.setAlpha(1);
    this.twoStepBubble.setScale(0, 1);
    
    // 添加横向展开动画
    this.twoStepBubbleShowTween = this.scene.tweens.add({
      targets: this.twoStepBubble,
      scaleX: { from: 0, to: 1 },
      duration: 400,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.twoStepBubbleShowTween = undefined;
        // 淡入完成后，添加浮动动画
        const amplitude = 6;
        this.twoStepBubbleAnim = this.scene.tweens.add({
          targets: this.twoStepBubble,
          y: baseY - amplitude,
          duration: 900,
          ease: 'Sine.easeInOut',
          yoyo: true,
          repeat: -1 // 无限循环
        });
      }
    });
    
    
  }

  /**
   * 隐藏气泡（两步式引导专用）
   * @param immediate 是否立即隐藏
   */
  public hideBubble(immediate: boolean = false): void {
    
    
    if (!this.twoStepBubble) {
      return;
    }
    
    // 停止动画
    if (this.twoStepBubbleAnim) {
      this.twoStepBubbleAnim.destroy();
      this.twoStepBubbleAnim = undefined;
    }
    if (this.twoStepBubbleShowTween) {
      this.twoStepBubbleShowTween.stop();
      this.twoStepBubbleShowTween = undefined;
    }
    if (this.twoStepBubbleHideTween) {
      this.twoStepBubbleHideTween.stop();
      this.twoStepBubbleHideTween = undefined;
    }
    
    if (immediate) {
      this.twoStepBubble.setAlpha(0);
      this.twoStepBubble.setVisible(false);
    } else {
      // 淡出动画
      this.twoStepBubbleHideTween = this.scene.tweens.add({
        targets: this.twoStepBubble,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          if (this.twoStepBubble) {
            this.twoStepBubble.setVisible(false);
          }
          this.twoStepBubbleHideTween = undefined;
        }
      });
    }
    
    
  }

  private triggerNumberGuidePulse(
    action: 'press' | 'release',
    meta: { pressDuration?: number; releaseDuration?: number } = {}
  ): void {
    if (action === 'press') {
      const number = this.numberSelectionTarget;
      if (!number || number < 1) {
        return;
      }
      this.activeNumberPulse = number;
      const payload: any = { number, action };
      if (meta.pressDuration !== undefined) {
        payload.pressDuration = meta.pressDuration;
      }
      EventBus.emit('guide-number-pulse', payload);
      return;
    }

    const activeNumber =
      this.activeNumberPulse ?? (this.numberSelectionTarget ?? undefined);

    if (!activeNumber || activeNumber < 1) {
      this.activeNumberPulse = undefined;
      return;
    }

    const payload: any = { number: activeNumber, action };
    if (meta.releaseDuration !== undefined) {
      payload.releaseDuration = meta.releaseDuration;
    }
    EventBus.emit('guide-number-pulse', payload);
    this.activeNumberPulse = undefined;
  }

  private stopFingerLoop(): void {
    if (this.twoStepFingerLoopEvent) {
      this.scene.time.removeEvent(this.twoStepFingerLoopEvent);
      this.twoStepFingerLoopEvent = undefined;
    }

    if (this.fingerLoopDelayedCalls.length > 0) {
      this.fingerLoopDelayedCalls.forEach(timer => {
        if (!timer) {
          return;
        }
        timer.remove(false);
        this.scene.time.removeEvent(timer);
      });
      this.fingerLoopDelayedCalls = [];
    }

    this.triggerNumberGuidePulse('release');
  }

  private stopFingerShowTween(): void {
    if (this.twoStepFingerShowTween) {
      this.twoStepFingerShowTween.stop();
      this.twoStepFingerShowTween = undefined;
    }
  }

  private stopFingerHideTween(): void {
    if (this.twoStepFingerHideTween) {
      this.twoStepFingerHideTween.stop();
      this.twoStepFingerHideTween = undefined;
    }
  }

  private clearFingerRipples(): void {
    if (this.fingerRipples.length === 0) {
      return;
    }

    this.fingerRipples.forEach(ripple => {
      if (!ripple || !ripple.scene) {
        return;
      }
      this.scene.tweens.killTweensOf(ripple);
      ripple.destroy();
    });
    this.fingerRipples = [];
  }

  private spawnFingerRipple(position: { x: number; y: number }): void {
    if (!position || !this.twoStepFinger) {
      return;
    }

    const fingerDepth = this.twoStepFinger.depth ?? 0;
    const baseDepth = fingerDepth > 0 ? fingerDepth - 1 : fingerDepth;

    const outerRipple = this.scene.add.circle(position.x, position.y, 34, 0xffffff, 0);
    outerRipple.setStrokeStyle(4, 0xfff4d6, 0.9);
    outerRipple.setAlpha(0.92);
    outerRipple.setScale(0.25);
    outerRipple.setDepth(baseDepth);

    const glow = this.scene.add.circle(position.x, position.y, 18, 0xfff1c3, 0.55);
    glow.setAlpha(0.75);
    glow.setScale(0.3);
    glow.setDepth(baseDepth - 0.1);

    this.fingerRipples.push(outerRipple, glow);

    this.scene.tweens.add({
      targets: outerRipple,
      scale: 1.5,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        this.scene.tweens.killTweensOf(outerRipple);
        outerRipple.destroy();
        this.fingerRipples = this.fingerRipples.filter(item => item !== outerRipple);
      }
    });

    this.scene.tweens.add({
      targets: glow,
      scale: 1.25,
      alpha: 0,
      duration: 360,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.scene.tweens.killTweensOf(glow);
        glow.destroy();
        this.fingerRipples = this.fingerRipples.filter(item => item !== glow);
      }
    });
  }

  private startFingerTapLoop(initialDelay: number = 0): void {
    if (!this.twoStepFinger) {
      return;
    }

    if (!this.twoStepFingerBasePosition) {
      this.twoStepFingerBasePosition = {
        x: this.twoStepFinger.x,
        y: this.twoStepFinger.y
      };
    }

    this.stopFingerLoop();

    this.twoStepFinger.setPosition(this.twoStepFingerBasePosition.x, this.twoStepFingerBasePosition.y);
    this.twoStepFinger.setScale(1);

    const cycleDelay = 760;
    const normalizedDelay = ((initialDelay % cycleDelay) + cycleDelay) % cycleDelay;

    const runCycle = () => {
      if (!this.twoStepFinger || !this.twoStepFingerBasePosition) {
        return;
      }

      const base = this.twoStepFingerBasePosition;
      const target = this.twoStepFingerTargetPosition ?? base;

      const dx = target.x - base.x;
      const dy = target.y - base.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const pressStrength = 10;
      const offsetX = distance > 1 ? (dx / distance) * pressStrength : 0;
      const offsetY = distance > 1 ? (dy / distance) * pressStrength : pressStrength * 0.6;

      this.twoStepFinger!.setPosition(base.x, base.y);
      this.twoStepFinger!.setScale(1);

      this.triggerNumberGuidePulse('press', { pressDuration: 160 });

      this.scene.tweens.add({
        targets: this.twoStepFinger,
        x: base.x + offsetX,
        y: base.y + offsetY,
        scaleX: 0.94,
        scaleY: 0.94,
        duration: 160,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.spawnFingerRipple(target);
          const releaseEvent = this.scene.time.delayedCall(120, () => {
            if (!this.twoStepFinger || !this.twoStepFingerBasePosition) {
              this.fingerLoopDelayedCalls = this.fingerLoopDelayedCalls.filter(event => event !== releaseEvent);
              return;
            }

            this.triggerNumberGuidePulse('release', { releaseDuration: 220 });

            this.scene.tweens.add({
              targets: this.twoStepFinger,
              x: base.x,
              y: base.y,
              scaleX: 1,
              scaleY: 1,
              duration: 220,
              ease: 'Cubic.easeOut'
            });
            this.fingerLoopDelayedCalls = this.fingerLoopDelayedCalls.filter(event => event !== releaseEvent);
          });
          this.fingerLoopDelayedCalls.push(releaseEvent);
        }
      });
    };

    this.twoStepFingerLoopEvent = this.scene.time.addEvent({
      delay: cycleDelay,
      loop: true,
      startAt: normalizedDelay > 0 ? cycleDelay - normalizedDelay : 0,
      callback: runCycle
    });

    if (normalizedDelay === 0) {
      runCycle();
    }
  }

  /**
   * 显示手指（两步式引导专用）
   * @param fingerPosition 手指位置
   * @param targetPosition 目标位置（用于动画）
   */
  public showFinger(
    fingerPosition: { x: number; y: number },
    targetPosition?: { x: number; y: number }
  ): void {
    
    
    // 确保手指精灵存在
    if (!this.twoStepFinger) {
      this.twoStepFinger = this.scene.add.image(0, 0, 'finger');
      this.twoStepFinger.setOrigin(0, 0); // 左上角对齐，让手指指向目标中心
      this.twoStepFinger.setDepth(1002); // 比气泡更高层级
    }
    
    // 停止所有隐藏/显示动画并清理效果
    this.stopFingerHideTween();
    this.stopFingerShowTween();
    this.stopFingerLoop();
    this.clearFingerRipples();
    this.scene.tweens.killTweensOf(this.twoStepFinger);
    this.scene.tweens.killTweensOf(this.twoStepFinger);
    
    const effectiveTarget = targetPosition ?? fingerPosition;
    this.twoStepFingerBasePosition = { ...fingerPosition };
    this.twoStepFingerTargetPosition = { ...effectiveTarget };
    
    // 设置位置并显示，初始alpha为0（淡入效果）
    this.twoStepFinger.setPosition(fingerPosition.x, fingerPosition.y);
    this.twoStepFinger.setVisible(true);
    this.twoStepFinger.setAlpha(0);
    this.twoStepFinger.setScale(1);
    
    // 添加淡入动画
    this.twoStepFingerShowTween = this.scene.tweens.add({
      targets: this.twoStepFinger,
      alpha: 1,
      duration: 400,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.twoStepFingerShowTween = undefined;
        this.startFingerTapLoop(120);
      }
    });
    
    
  }

  /**
   * 隐藏手指（两步式引导专用）
   * @param immediate 是否立即隐藏
   */
  public hideFinger(immediate: boolean = false): void {
    
    
    if (!this.twoStepFinger) {
      return;
    }
    
    // 停止动画
    this.stopFingerShowTween();
    this.stopFingerLoop();
    this.stopFingerHideTween();
    
    if (immediate) {
      this.twoStepFinger.setAlpha(0);
      this.twoStepFinger.setVisible(false);
      this.clearFingerRipples();
    } else {
      // 淡出动画
      this.twoStepFingerHideTween = this.scene.tweens.add({
        targets: this.twoStepFinger,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          if (this.twoStepFinger) {
            this.twoStepFinger.setVisible(false);
          }
          this.twoStepFingerHideTween = undefined;
          this.clearFingerRipples();
        }
      });
    }
    
    
  }

  /**
   * 移动手指到新位置（两步式引导专用）
   * @param newPosition 新位置
   * @param targetPosition 点击目标位置
   * @param onComplete 移动完成回调
   */
  public moveFinger(
    newPosition: { x: number; y: number },
    targetPosition?: { x: number; y: number },
    options: { onComplete?: () => void; autoRestartTap?: boolean } = {}
  ): void {
    
    
    if (!this.twoStepFinger) {
      return;
    }
    
    // 停止之前的动画与效果
    this.stopFingerShowTween();
    this.stopFingerHideTween();
    this.stopFingerLoop();
    this.scene.tweens.killTweensOf(this.twoStepFinger);
    this.clearFingerRipples();
    
    this.twoStepFingerBasePosition = { ...newPosition };
    if (targetPosition) {
      this.twoStepFingerTargetPosition = { ...targetPosition };
    }
    
    // 🔧 修复：如果手指被隐藏，先显示它
    if (!this.twoStepFinger.visible || this.twoStepFinger.alpha === 0) {
      
      this.twoStepFinger.setVisible(true);
      this.twoStepFinger.setAlpha(1);
      
    }
    
    this.twoStepFinger.setScale(1);
    
    // 添加移动动画
    this.scene.tweens.add({
      targets: this.twoStepFinger,
      x: newPosition.x,
      y: newPosition.y,
      duration: 600,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        
        const { autoRestartTap = true, onComplete } = options;
        if (autoRestartTap) {
          this.startFingerTapLoop();
        }
        onComplete?.();
      }
    });
  }

  /**
   * 检查气泡是否可见
   */
  public isBubbleVisible(): boolean {
    return this.twoStepBubble !== undefined &&
           this.twoStepBubble !== null &&
           this.twoStepBubble.visible;
  }

  /**
   * 更新气泡位置
   * @param position 新位置
   */
  public updateBubblePosition(position: { x: number; y: number }): void {
    
    
    if (this.twoStepBubble) {
      
      
      // 🔧 修复：停止旧的浮动动画
      if (this.twoStepBubbleAnim) {
        
        this.twoStepBubbleAnim.destroy();
        this.twoStepBubbleAnim = undefined;
      }
      
      // 设置新位置
      this.twoStepBubble.setPosition(position.x, position.y);
      
      // 🔧 修复：重新启动浮动动画（与showBubble保持一致）
      const amplitude = 6;
      this.twoStepBubbleAnim = this.scene.tweens.add({
        targets: this.twoStepBubble,
        y: position.y - amplitude,
        duration: 900,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1 // 无限循环
      });
      
      
    } else {
      
    }
  }

  /**
   * 更新手指位置
   * @param position 新位置
   * @param targetPosition 新的目标位置（可选）
   */
  public updateFingerPosition(
    position: { x: number; y: number },
    targetPosition?: { x: number; y: number }
  ): void {
    
    
    if (!this.twoStepFinger) {
      
      return;
    }
    
    this.stopFingerShowTween();
    this.stopFingerHideTween();
    this.stopFingerLoop();
    this.clearFingerRipples();
    
    // 确保origin为左上角（与showFinger保持一致）
    this.twoStepFinger.setOrigin(0, 0);
    
    // 设置新位置
    this.twoStepFinger.setPosition(position.x, position.y);
    this.twoStepFinger.setScale(1);
    this.twoStepFinger.setVisible(true);
    this.twoStepFinger.setAlpha(1);
    
    this.twoStepFingerBasePosition = { ...position };
    const effectiveTarget = targetPosition ?? this.twoStepFingerTargetPosition ?? position;
    this.twoStepFingerTargetPosition = { ...effectiveTarget };
    
    this.startFingerTapLoop();
    
  }

  /**
   * 重新启动手指点击动画
   * @param initialDelay 首次点击前的等待时间
   */
  public restartFingerTapAnimation(initialDelay: number = 0): void {
    if (!this.twoStepFinger) {
      return;
    }
    
    this.stopFingerHideTween();
    this.stopFingerShowTween();
    this.stopFingerLoop();
    this.clearFingerRipples();

    if (!this.twoStepFingerBasePosition) {
      this.twoStepFingerBasePosition = {
        x: this.twoStepFinger.x,
        y: this.twoStepFinger.y
      };
    }
    if (!this.twoStepFingerTargetPosition) {
      this.twoStepFingerTargetPosition = {
        x: this.twoStepFingerBasePosition.x,
        y: this.twoStepFingerBasePosition.y
      };
    }

    this.twoStepFinger.setVisible(true);
    this.twoStepFinger.setAlpha(1);
    this.twoStepFinger.setScale(1);
    this.twoStepFinger.setPosition(
      this.twoStepFingerBasePosition.x,
      this.twoStepFingerBasePosition.y
    );

    this.startFingerTapLoop(initialDelay);
  }

  /**
   * 销毁引导系统
   */
  public destroy(): void {
    
    
    // 隐藏引导
    this.hideGuide();
    
    // 隐藏两步式引导元素
    this.hideBubble(true);
    this.hideFinger(true);
    this.twoStepBubbleShowTween = undefined;
    this.twoStepBubbleHideTween = undefined;
    this.twoStepFingerShowTween = undefined;
    this.twoStepFingerHideTween = undefined;
    this.twoStepFingerLoopEvent = undefined;
    this.twoStepFingerBasePosition = undefined;
    this.twoStepFingerTargetPosition = undefined;
    this.fingerRipples = [];
    
    // 清理两步式引导精灵
    if (this.twoStepBubble) {
      this.twoStepBubble.destroy();
      this.twoStepBubble = undefined;
    }
    if (this.twoStepFinger) {
      this.twoStepFinger.destroy();
      this.twoStepFinger = undefined;
    }
    
    // 清理事件监听器
    this.eventListeners.forEach((listener, event) => {
      EventBus.off(event, listener);
    });
    this.eventListeners.clear();
    
    this.gameStateListeners.forEach((listener, event) => {
      gameStateManager.removeEventListener(event, listener);
    });
    this.gameStateListeners.clear();
    
    // 销毁游戏对象
    if (this.guideContainer) {
      this.guideContainer.destroy();
    }
    
    // 清理定时器
    this.clearTimers();
  }
}
