import { Scene } from 'phaser';
import {
  CellPosition,
  GameLevel,
  HighlightType,
  GameEventType
} from '../types/GameTypes';
import { NumberState } from '../managers/AssetManager';
import { SudokuGame } from '../logic/SudokuGame';
import { gameStateManager } from '../logic/GameState';
import { EventBus, EVENT_NAMES } from '../EventBus';
import { SudokuBoard } from '../components/SudokuBoard';
// AudioConfig 导入注释掉，因为暂时不需要
// import { AudioConfig } from '../config/audio-config';

/**
 * 反馈类型枚举
 */
export enum FeedbackType {
  /** 正确操作反馈 */
  SUCCESS = 'success',
  /** 错误操作反馈 */
  ERROR = 'error',
  /** 点击反馈 */
  CLICK = 'click',
  /** 选择反馈 */
  SELECT = 'select',
  /** 关卡完成反馈 */
  LEVEL_COMPLETE = 'level_complete',
  /** 游戏完成反馈 */
  GAME_COMPLETE = 'game_complete',
  /** 提示反馈 */
  HINT = 'hint',
  /** 警告反馈 */
  WARNING = 'warning'
}

/**
 * 视觉反馈配置
 */
export interface VisualFeedbackConfig {
  enableHighlights: boolean;
  enableAnimations: boolean;
  enableParticles: boolean;
  animationDuration: number;
  highlightDuration: number;
  particleCount: number;
}

/**
 * 音频反馈配置
 */
export interface AudioFeedbackConfig {
  enableSounds: boolean;
  masterVolume: number;
  soundVolumes: {
    [key in FeedbackType]: number;
  };
}

/**
 * 触觉反馈配置
 */
export interface HapticFeedbackConfig {
  enableVibration: boolean;
  successPattern: number[];
  errorPattern: number[];
  clickPattern: number[];
}

/**
 * 反馈控制器配置
 */
export interface FeedbackControllerConfig {
  visual: VisualFeedbackConfig;
  audio: AudioFeedbackConfig;
  haptic: HapticFeedbackConfig;
  debugMode: boolean;
}

/**
 * 反馈事件数据
 */
export interface FeedbackEventData {
  type: FeedbackType;
  position?: CellPosition;
  value?: number;
  success?: boolean;
  metadata?: any;
  timestamp: number;
}

/**
 * 默认反馈控制器配置
 */
const DEFAULT_FEEDBACK_CONFIG: FeedbackControllerConfig = {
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
};

/**
 * 反馈控制器
 * 
 * 负责处理所有用户交互的反馈，包括：
 * - 视觉反馈：高亮、动画、粒子效果
 * - 音频反馈：音效播放和音量控制
 * - 触觉反馈：震动模式
 * - 状态反馈：分数、星星更新
 */
export class FeedbackController {
  private scene: Scene;
  private sudokuGame: SudokuGame;
  private config: FeedbackControllerConfig;
  
  // 反馈组件引用
  private highlightSystem: any; // HighlightSystem
  private soundManager: any;    // 音效管理器
  private board?: SudokuBoard;  // 棋盘引用
  
  // 状态管理
  private isEnabled: boolean = true;
  private currentLevel: GameLevel = GameLevel.LEVEL_1;
  private feedbackQueue: FeedbackEventData[] = [];
  private isProcessingFeedback: boolean = false;
  private isCompletionEffectPlaying: boolean = false; // 完成特效播放状态
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();
  
  // 定时器和动画
  private activeAnimations: Map<string, any> = new Map();
  private feedbackTimers: Map<string, number> = new Map();

  constructor(
    scene: Scene,
    sudokuGame: SudokuGame,
    config: Partial<FeedbackControllerConfig> = {}
  ) {
    this.scene = scene;
    this.sudokuGame = sudokuGame;
    this.config = { ...DEFAULT_FEEDBACK_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化反馈控制器
   */
  private initialize(): void {
    this.setupGameEventListeners();
    this.setupAudioManager();
    this.initializeFeedbackSystems();
    
    // 监听完成特效开始和结束事件
    EventBus.on('completion-effect-start', () => {
      this.isCompletionEffectPlaying = true;
    });
    
    EventBus.on('completion-effect-end', () => {
      this.isCompletionEffectPlaying = false;
    });
  }

  /**
   * 设置游戏事件监听器
   */
  private setupGameEventListeners(): void {
    // 监听游戏状态变化
    gameStateManager.addEventListener('stateChange', (event: any) => {
      this.onGameStateChange(event);
    });

    // 监听游戏事件
    gameStateManager.addEventListener(GameEventType.CORRECT_MOVE, (event: any) => {
      this.provideFeedback(FeedbackType.SUCCESS, {
        position: event.data.position,
        value: event.data.value
      });
    });

    gameStateManager.addEventListener(GameEventType.ERROR_MOVE, (event: any) => {
      this.provideFeedback(FeedbackType.ERROR, {
        position: event.data.position,
        value: event.data.value
      });
    });

    gameStateManager.addEventListener(GameEventType.CELL_CLICK, (event: any) => {
      this.provideFeedback(FeedbackType.CLICK, {
        position: event.data.position
      });
    });

    gameStateManager.addEventListener(GameEventType.NUMBER_SELECT, (event: any) => {
      this.provideFeedback(FeedbackType.SELECT, {
        value: event.data.number
      });
    });

    gameStateManager.addEventListener(GameEventType.LEVEL_COMPLETE, (event: any) => {
      this.provideFeedback(FeedbackType.LEVEL_COMPLETE, {
        level: event.data.level
      });
    });
  }

  /**
   * 设置音频管理器
   */
  private setupAudioManager(): void {
    // 这里可以初始化音频管理器
    // 目前使用 EventBus 来播放音效
  }

  /**
   * 初始化反馈系统
   */
  private initializeFeedbackSystems(): void {
    // 初始化高亮系统（如果需要的话）
    // this.highlightSystem = scene上的高亮系统引用
  }

  /**
   * 提供反馈
   */
  public provideFeedback(type: FeedbackType, metadata: any = {}): void {
    if (!this.isEnabled) {
      return;
    }

    const feedbackData: FeedbackEventData = {
      type,
      timestamp: Date.now(),
      ...metadata
    };

    // 添加到反馈队列
    this.feedbackQueue.push(feedbackData);
    
    // 处理反馈队列
    this.processFeedbackQueue();

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 处理反馈队列
   */
  private async processFeedbackQueue(): Promise<void> {
    if (this.isProcessingFeedback || this.feedbackQueue.length === 0) {
      return;
    }

    this.isProcessingFeedback = true;

    while (this.feedbackQueue.length > 0) {
      const feedbackData = this.feedbackQueue.shift()!;
      await this.executeFeedback(feedbackData);
    }

    this.isProcessingFeedback = false;
  }

  /**
   * 执行反馈
   */
  private async executeFeedback(data: FeedbackEventData): Promise<void> {
    try {
      // 执行音频反馈
      this.executeAudioFeedback(data);
      
      // 执行视觉反馈
      await this.executeVisualFeedback(data);
      
      // 执行触觉反馈
      this.executeHapticFeedback(data);
      
      // 发送反馈事件
      this.emitFeedbackEvent(data);
      
    } catch (error) {
      console.error('执行反馈失败:', error);
    }
  }

  /**
   * 执行音频反馈
   */
  private executeAudioFeedback(data: FeedbackEventData): void {
    // 移除通过 EventBus 播放音效的逻辑
    // 音效现在直接在填写成功的逻辑里播放（ClickInteractionManager、DragHandler）
    // 这里不再需要播放音效，避免重复
  }

  /**
   * 获取反馈类型对应的音效键名
   */
  private getSoundKeyForFeedback(type: FeedbackType): string | null {
    switch (type) {
      case FeedbackType.SUCCESS:
        return 'correct';
      case FeedbackType.ERROR:
        return 'error';
      case FeedbackType.CLICK:
      case FeedbackType.SELECT:
        return 'click';
      case FeedbackType.LEVEL_COMPLETE:
      case FeedbackType.GAME_COMPLETE:
        return 'victory';
      default:
        return null;
    }
  }

  /**
   * 执行视觉反馈
   */
  private async executeVisualFeedback(data: FeedbackEventData): Promise<void> {
    if (!this.config.visual.enableAnimations) {
      return;
    }

    switch (data.type) {
      case FeedbackType.SUCCESS:
        await this.showSuccessFeedback(data);
        break;
        
      case FeedbackType.ERROR:
        await this.showErrorFeedback(data);
        break;
        
      case FeedbackType.CLICK:
        await this.showClickFeedback(data);
        break;
        
      case FeedbackType.SELECT:
        await this.showSelectFeedback(data);
        break;
        
      case FeedbackType.LEVEL_COMPLETE:
        await this.showLevelCompleteFeedback(data);
        break;
        
      case FeedbackType.GAME_COMPLETE:
        await this.showGameCompleteFeedback(data);
        break;
    }
  }

  /**
   * 显示成功反馈
   */
  private async showSuccessFeedback(data: FeedbackEventData): Promise<void> {
    if (data.position) {
      // 创建成功高亮效果
      await this.createHighlightEffect(data.position, HighlightType.SELECTED, 'success');
      
      // 创建成功动画
      await this.createSuccessAnimation(data.position);
    }
  }

  /**
   * 显示错误反馈
   */
  private async showErrorFeedback(data: FeedbackEventData): Promise<void> {
    if (data.position) {
      // 创建错误高亮效果
      await this.createHighlightEffect(data.position, HighlightType.ERROR, 'error');
      
      // 创建错误动画（摇晃效果）
      await this.createErrorAnimation(data.position, data.value);
    }
  }

  /**
   * 显示点击反馈
   */
  private async showClickFeedback(data: FeedbackEventData): Promise<void> {
    if (data.position) {
      // 创建点击涟漪效果
      await this.createRippleEffect(data.position);
    }
  }

  /**
   * 显示选择反馈
   */
  private async showSelectFeedback(data: FeedbackEventData): Promise<void> {
    // 更新数字选择器的视觉状态
    if (data.value) {
      await this.updateNumberSelectorFeedback(data.value);
    }
  }

  /**
   * 显示关卡完成反馈
   */
  private async showLevelCompleteFeedback(data: FeedbackEventData): Promise<void> {
    // 创建庆祝动画
    await this.createCelebrationAnimation();
    
    // 更新星星显示
    await this.updateStarDisplay();
  }

  /**
   * 显示游戏完成反馈
   */
  private async showGameCompleteFeedback(data: FeedbackEventData): Promise<void> {
    // 创建游戏完成动画
    await this.createGameCompleteAnimation();
  }

  /**
   * 创建高亮效果
   */
  private async createHighlightEffect(
    position: CellPosition, 
    highlightType: HighlightType, 
    effectType: string
  ): Promise<void> {
    // 这里应该与高亮系统交互
    // 目前简化实现
    
    
    return new Promise(resolve => {
      setTimeout(resolve, this.config.visual.highlightDuration);
    });
  }

  /**
   * 创建成功动画
   */
  private async createSuccessAnimation(position: CellPosition): Promise<void> {
    // 创建一个简单的缩放动画
    return new Promise(resolve => {
      const animationKey = `success_${position.row}_${position.col}`;
      
      // 模拟动画
      setTimeout(() => {
        resolve();
      }, this.config.visual.animationDuration);
    });
  }

  /**
   * 创建幽灵数字放大淡出效果
   * @param number 数字值（1-9）
   * @param centerX 数字中心X坐标
   * @param centerY 数字中心Y坐标
   * @param originalScale 原始数字的缩放比例（默认1.0）
   */
  public createGhostNumber(number: number, centerX: number, centerY: number, originalScale: number = 1.0): void {
    
    
    // 获取正确数字的纹理键（与实际填入数字使用相同的资源）
    const textureKey = `number-correct-${number}`;
    
    // 创建幽灵数字精灵
    const ghostNumber = this.scene.add.image(centerX, centerY, textureKey);
    
    // 计算相对放大的目标缩放（原始缩放的1.5倍）
    const targetScale = originalScale * 1.5;
    
    console.log('📏 Ghost number scale:', {
      originalScale,
      targetScale,
      scaleMultiplier: 1.5
    });
    
    // 设置初始状态 - 使用原始数字的缩放
    ghostNumber.setAlpha(0.5);  // 初始透明度
    ghostNumber.setScale(originalScale);   // 初始缩放与原始数字相同
    ghostNumber.setDepth(10001); // 比光晕更高的深度，确保可见
    
    // 创建放大并淡出的动画 - 相对放大到原始缩放的1.5倍
    this.scene.tweens.add({
      targets: ghostNumber,
      scale: targetScale,  // 放大到原始缩放的1.5倍
      alpha: 0,            // 淡出到完全透明
      duration: 600,       // 动画时长
      ease: 'Cubic.easeOut',
      onComplete: () => {
        
        ghostNumber.destroy();
      }
    });
  }

  /**
   * 创建径向扩散光晕效果
   * @param centerX 中心点X坐标（屏幕坐标）
   * @param centerY 中心点Y坐标（屏幕坐标）
   */
  public createRadialFlash(centerX: number, centerY: number): void {
    
    
    const graphics = this.scene.add.graphics();
    graphics.setDepth(10000);  // 使用很高的深度确保在最顶层可见
    
    // 光晕半径系数 - 格子对角线的倍数（可调整以获得最佳视觉效果）
    const FLASH_RADIUS_MULTIPLIER = 0.7;
    
    // 计算最大扩散半径 - 基于单个格子尺寸
    let maxRadius: number;
    
    if (this.board) {
      // 获取单个格子的尺寸
      const cellSize = this.board.getCellSize();
      
      // 计算格子的对角线长度
      const cellDiagonal = Math.sqrt(
        cellSize.width * cellSize.width +
        cellSize.height * cellSize.height
      );
      
      // 最大半径为格子对角线的倍数（稍微超出格子边界以达到更好的动画效果）
      maxRadius = cellDiagonal * FLASH_RADIUS_MULTIPLIER;
      
      console.log('📏 Flash parameters (cell-based):', {
        centerX,
        centerY,
        cellSize: {
          width: cellSize.width.toFixed(2),
          height: cellSize.height.toFixed(2)
        },
        cellDiagonal: cellDiagonal.toFixed(2),
        radiusMultiplier: FLASH_RADIUS_MULTIPLIER,
        maxRadius: maxRadius.toFixed(2),
        effectCoverage: '单个格子范围（稍微超出边界）',
        depth: 10000
      });
    } else {
      // 降级方案：如果没有棋盘引用，使用屏幕尺寸的一小部分
      maxRadius = Math.min(
        this.scene.cameras.main.width,
        this.scene.cameras.main.height
      ) * 0.1; // 使用较小的值作为降级
      
      console.warn('⚠️ Board reference not set, using small screen-based radius as fallback');
      console.log('📏 Flash parameters (fallback):', {
        centerX,
        centerY,
        maxRadius: maxRadius.toFixed(2),
        screenWidth: this.scene.cameras.main.width,
        screenHeight: this.scene.cameras.main.height,
        depth: 10000
      });
    }
    
    // 扩散动画
    this.scene.tweens.addCounter({
      from: 0,
      to: maxRadius,
      duration: 800,  // 较慢的速度更容易看到
      ease: 'Cubic.easeOut',
      onUpdate: (tween) => {
        graphics.clear();
        
        const value = tween.getValue();
        if (value === null) return;
        
        const currentRadius = value;
        const progress = currentRadius / maxRadius;
        
        // 更高的初始透明度，更明显的效果
        const currentAlpha = 0.6 * (1 - progress);
        
        // 使用黄色以便更容易看到
        graphics.fillStyle(0xFFFF00, currentAlpha);
        graphics.fillCircle(centerX, centerY, currentRadius);
      },
      onComplete: () => {
        
        graphics.destroy();
      }
    });
  }

  /**
   * 创建错误动画
   */
  private async createErrorAnimation(position: CellPosition, attemptedValue?: number): Promise<void> {
    if (!this.board) {
      return;
    }

    try {
      await this.board.playCellErrorAnimation(position.row, position.col, attemptedValue);
    } catch (error) {
      console.error('[FeedbackController] 创建错误动画失败:', error);
    }
  }

  /**
   * 创建涟漪效果
   */
  private async createRippleEffect(position: CellPosition): Promise<void> {
    // 创建点击涟漪效果
    return new Promise(resolve => {
      setTimeout(resolve, 200);
    });
  }

  /**
   * 更新数字选择器反馈
   */
  private async updateNumberSelectorFeedback(selectedNumber: number): Promise<void> {
    // 更新数字选择器的视觉状态
    
    
    // 这里应该与数字选择器组件交互
    return Promise.resolve();
  }

  /**
   * 创建庆祝动画
   */
  private async createCelebrationAnimation(): Promise<void> {
    // 创建庆祝效果
    
    
    if (this.config.visual.enableParticles) {
      // 创建粒子效果
      await this.createParticleEffect('celebration');
    }
    
    return Promise.resolve();
  }

  /**
   * 更新星星显示
   */
  private async updateStarDisplay(): Promise<void> {
    // 更新星星计分板
    const currentStars = gameStateManager.getStateValue('stars') || 0;
    
    
    // 这里应该与UI组件交互
    return Promise.resolve();
  }

  /**
   * 创建游戏完成动画
   */
  private async createGameCompleteAnimation(): Promise<void> {
    // 创建游戏完成动画
    
    
    return Promise.resolve();
  }

  /**
   * 创建粒子效果
   */
  private async createParticleEffect(effectType: string): Promise<void> {
    // 创建粒子效果
    
    
    return Promise.resolve();
  }

  /**
   * 执行触觉反馈
   */
  private executeHapticFeedback(data: FeedbackEventData): void {
    if (!this.config.haptic.enableVibration) {
      return;
    }

    // 检查是否支持震动API
    if (!navigator.vibrate) {
      return;
    }

    let pattern: number[] = [];
    
    switch (data.type) {
      case FeedbackType.SUCCESS:
        pattern = this.config.haptic.successPattern;
        break;
      case FeedbackType.ERROR:
        pattern = this.config.haptic.errorPattern;
        break;
      case FeedbackType.CLICK:
      case FeedbackType.SELECT:
        pattern = this.config.haptic.clickPattern;
        break;
    }

    if (pattern.length > 0) {
      navigator.vibrate(pattern);
    }
  }

  /**
   * 游戏状态变化处理
   */
  private onGameStateChange(event: any): void {
    if (event.field === 'currentLevel') {
      this.currentLevel = event.newValue;
    }
  }

  /**
   * 发送反馈事件
   */
  private emitFeedbackEvent(data: FeedbackEventData): void {
    const listeners = this.eventListeners.get('feedback');
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('反馈事件监听器执行错误:', error);
        }
      });
    }
  }

  /**
   * 设置棋盘引用
   */
  public setBoard(board: SudokuBoard): void {
    this.board = board;
    
  }

  /**
   * 设置高亮系统引用
   */
  public setHighlightSystem(highlightSystem: any): void {
    this.highlightSystem = highlightSystem;
  }

  /**
   * 清除所有反馈效果
   */
  public clearAllFeedback(): void {
    // 清除所有动画
    this.activeAnimations.forEach((animation, key) => {
      if (animation && animation.destroy) {
        animation.destroy();
      }
    });
    this.activeAnimations.clear();
    
    // 清除所有定时器
    this.feedbackTimers.forEach((timer, key) => {
      clearTimeout(timer);
    });
    this.feedbackTimers.clear();
    
    // 清空反馈队列
    this.feedbackQueue = [];
    this.isProcessingFeedback = false;
  }

  /**
   * 暂停反馈
   */
  public pause(): void {
    this.isEnabled = false;
    
  }

  /**
   * 恢复反馈
   */
  public resume(): void {
    this.isEnabled = true;
    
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
   * 更新配置
   */
  public updateConfig(config: Partial<FeedbackControllerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取配置
   */
  public getConfig(): FeedbackControllerConfig {
    return { ...this.config };
  }

  /**
   * 销毁控制器
   */
  public destroy(): void {
    // 清除所有反馈效果
    this.clearAllFeedback();

    // 移除完成特效事件监听器
    EventBus.removeListener('completion-effect-start');
    EventBus.removeListener('completion-effect-end');

    // 清理事件监听器
    this.eventListeners.clear();


  }
}
