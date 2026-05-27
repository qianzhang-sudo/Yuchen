/**
 * 游戏状态管理
 * 
 * 负责管理"你也过不了第二关"数独游戏的状态
 * 包括分数、关卡、点击计数、星星数量等游戏数据
 * 提供状态更新、验证和持久化功能
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import {
  GameState,
  GameLevel,
  CellPosition,
  GameStats,
  GameEventType,
  GameEventData,
  RECOMMENDED_SCORE_CONFIG,
  ScoreConfig,
  LevelScoreConfig,
  ScoreUpdateEvent,
  BoardScoringConfig,
  ScoreBreakdown,
  SudokuGrid
} from '../types/GameTypes';
import { EventBus } from '../EventBus';
import { BoardScoreCalculator } from './BoardScoreCalculator';
import download from '../scenes/constants/download';
import { getDownloadTriggerConfig } from '../../utils/outputConfigLoader';

/**
 * 游戏状态变化事件接口
 */
export interface GameStateChangeEvent {
  /** 变化的字段名 */
  field: keyof GameState;
  /** 旧值 */
  oldValue: any;
  /** 新值 */
  newValue: any;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 游戏状态管理器类
 */
export class GameStateManager {
  private static instance: GameStateManager;
  private gameState: GameState;
  private scoreConfig: ScoreConfig;
  private eventListeners: Map<string, Function[]>;
  private stateHistory: GameState[];
  private readonly maxHistorySize = 10;

  /**
   * 获取单例实例
   */
  public static getInstance(): GameStateManager {
    if (!GameStateManager.instance) {
      GameStateManager.instance = new GameStateManager();
    }
    return GameStateManager.instance;
  }

  /**
   * 私有构造函数，确保单例模式
   */
  private constructor() {
    this.gameState = this.createInitialState();
    this.scoreConfig = { ...RECOMMENDED_SCORE_CONFIG };
    this.eventListeners = new Map();
    this.stateHistory = [];
    this.saveStateToHistory();
  }

  /**
   * 创建初始游戏状态
   * @returns GameState 初始状态
   */
  private createInitialState(): GameState {
    return {
      currentLevel: GameLevel.LEVEL_1,
      score: 0,
      stars: 0,
      clickCount: 0,
      gameStarted: false,
      isCompleted: false,
      levelCompleted: false,
      tutorialStep: 0,
      selectedNumber: 0,
      selectedCell: null,
      startTime: Date.now(),
      currentTime: Date.now(),
      level2CorrectSteps: 0,
      level2ErrorCount: 0,
      downloadTriggered: false
    };
  }

  /**
   * 获取当前游戏状态
   * @returns GameState 当前状态的副本
   */
  public getState(): GameState {
    return { ...this.gameState };
  }

  /**
   * 获取指定字段的状态值
   * @param field 字段名
   * @returns any 字段值
   */
  public getStateValue<K extends keyof GameState>(field: K): GameState[K] {
    return this.gameState[field];
  }

  /**
   * 更新游戏状态
   * @param updates 要更新的状态字段
   * @param saveToHistory 是否保存到历史记录
   */
  public updateState(updates: Partial<GameState>, saveToHistory: boolean = true): void {
    const oldState = { ...this.gameState };
    
    // 更新时间戳
    updates.currentTime = Date.now();

    // 应用更新
    Object.assign(this.gameState, updates);

    // 触发状态变化事件
    for (const [field, newValue] of Object.entries(updates)) {
      if (oldState[field as keyof GameState] !== newValue) {
        this.emitStateChange({
          field: field as keyof GameState,
          oldValue: oldState[field as keyof GameState],
          newValue,
          timestamp: this.gameState.currentTime
        });
      }
    }

    // 保存到历史记录
    if (saveToHistory) {
      this.saveStateToHistory();
    }

    // 自动计算派生状态
    this.updateDerivedState();

    // 触发游戏事件
    this.emitGameEvents(oldState, this.gameState);
  }

  /**
   * 开始游戏
   */
  public startGame(): void {
    this.updateState({
      gameStarted: true,
      startTime: Date.now(),
      currentTime: Date.now()
    });

    this.emitGameEvent(GameEventType.GAME_START, {
      level: this.gameState.currentLevel,
      timestamp: this.gameState.startTime
    });
  }

  /**
   * 暂停游戏
   */
  public pauseGame(): void {
    this.emitGameEvent(GameEventType.GAME_PAUSE, {
      timestamp: Date.now()
    });
  }

  /**
   * 恢复游戏
   */
  public resumeGame(): void {
    this.updateState({
      currentTime: Date.now()
    });

    this.emitGameEvent(GameEventType.GAME_RESUME, {
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 结束游戏
   */
  public endGame(): void {
    this.updateState({
      isCompleted: true,
      currentTime: Date.now()
    });

    this.emitGameEvent(GameEventType.GAME_END, {
      finalScore: this.gameState.score,
      totalClicks: this.gameState.clickCount,
      duration: this.getGameDuration(),
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 切换到指定关卡
   * @param level 目标关卡
   */
  public switchToLevel(level: GameLevel): void {
    const oldLevel = this.gameState.currentLevel;
    
    console.log(`🔍 [诊断-switchToLevel] 切换到关卡${level === GameLevel.LEVEL_1 ? 1 : 2}，重置下载触发计数器`);

    this.updateState({
      currentLevel: level,
      levelCompleted: false,
      selectedNumber: 0,
      selectedCell: null,
      score: 0,      // 重置分数为0
      stars: 0,      // 重置星星数为0
      level2CorrectSteps: 0,  // 重置第二关正确步数计数
      level2ErrorCount: 0,    // 重置第二关错误次数计数
      downloadTriggered: false // 重置下载触发标记
    });

    console.log(`🔍 [诊断-switchToLevel] 计数器已重置: level2ErrorCount=0, level2CorrectSteps=0`);
    
    this.emitGameEvent(GameEventType.LEVEL_CHANGE, {
      fromLevel: oldLevel,
      toLevel: level,
      timestamp: this.gameState.currentTime
    });
    
  }

  /**
   * 完成当前关卡
   */
  public completeCurrentLevel(): void {
    // 发放关卡完成奖励
    const levelConfig = this.getScoreConfigForLevel(this.gameState.currentLevel);
    const oldScore = this.gameState.score;
    const newScore = oldScore + levelConfig.completionBonus;
    
    this.updateState({
      levelCompleted: true,
      score: newScore
    });

    // 触发关卡完成分数更新事件
    const scoreUpdateEvent: ScoreUpdateEvent = {
      oldScore,
      newScore,
      delta: levelConfig.completionBonus,
      reason: 'level_completion'
    };
    EventBus.emit('scoreUpdated', scoreUpdateEvent);

    this.emitGameEvent(GameEventType.LEVEL_COMPLETE, {
      level: this.gameState.currentLevel,
      score: newScore,
      clickCount: this.gameState.clickCount,
      completionBonus: levelConfig.completionBonus,
      timestamp: this.gameState.currentTime
    });

    // 如果是第一关，自动切换到第二关
    if (this.gameState.currentLevel === GameLevel.LEVEL_1) {
      setTimeout(() => {
        this.switchToLevel(GameLevel.LEVEL_2);
      }, 1000); // 1秒延迟切换
    } else if (this.gameState.currentLevel === GameLevel.LEVEL_2) {
      // 第二关完成 — 不再直接跳转，由 Game 场景在对角线动画播完后调用 download()
    }
  }

  /**
   * 增加点击计数
   */
  public incrementClickCount(): void {
    const newClickCount = this.gameState.clickCount + 1;
    
    this.updateState({
      clickCount: newClickCount
    });

    // 检查是否达到最大点击次数
    if (newClickCount >= this.scoreConfig.maxClickCount) {
      this.emitGameEvent(GameEventType.AUTO_REDIRECT, {
        reason: 'max_clicks_reached',
        clickCount: newClickCount,
        timestamp: this.gameState.currentTime
      });
    }
  }

  /**
   * 更新分数
   * @param points 分数变化（正数加分，负数扣分）
   * @param reason 分数变化原因
   * @param position 单元格位置（可选）
   */
  public updateScore(points: number, reason: string = '', position?: CellPosition): void {
    const oldScore = this.gameState.score;
    const newScore = Math.max(0, oldScore + points);

    this.updateState({
      score: newScore
    });

    this.emitGameEvent(GameEventType.SCORE_UPDATE, {
      oldScore,
      newScore,
      points,
      reason,
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 处理正确移动
   * @param position 移动位置
   * @param value 填入的数字
   * @param currentGrid 当前棋盘状态
   * @param solution 标准答案棋盘
   * @param initialGrid 初始棋盘状态
   */
  public handleCorrectMove(
    position: CellPosition,
    value: number,
    currentGrid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid
  ): void {
    this.incrementClickCount();
    
    // 获取当前关卡的计分配置
    const levelConfig = this.getScoreConfigForLevel(this.gameState.currentLevel);
    
    // 全量计算总分
    const scoreBreakdown = BoardScoreCalculator.calculateTotalScore(
      currentGrid,
      solution,
      initialGrid,
      levelConfig.boardScoring
    );
    
    // 保存旧分数用于计算增量
    const oldScore = this.gameState.score;
    const newScore = scoreBreakdown.total;
    
    // 第二关计数：正确填写步数+1
    const updates: Partial<GameState> = {
      score: newScore
    };
    
    if (this.gameState.currentLevel === GameLevel.LEVEL_2) {
      const oldCorrectSteps = this.gameState.level2CorrectSteps;
      updates.level2CorrectSteps = oldCorrectSteps + 1;
      console.log(`🔍 [诊断-handleCorrectMove] 第二关正确步数: ${oldCorrectSteps} -> ${updates.level2CorrectSteps}`);
      console.log(`[下载触发] 第二关正确步数: ${updates.level2CorrectSteps}`);
    }
    
    // 更新总分和计数器
    this.updateState(updates);
    
    // 检查是否应该触发下载
    if (this.gameState.currentLevel === GameLevel.LEVEL_2) {
      console.log('🔍 [诊断-handleCorrectMove] 调用 checkDownloadTrigger');
      this.checkDownloadTrigger();
    }
    
    // 触发分数更新事件
    const scoreUpdateEvent: ScoreUpdateEvent = {
      oldScore,
      newScore,
      delta: newScore - oldScore,
      reason: 'correct_move',
      position,
      breakdown: scoreBreakdown
    };
    
    console.log('[DIAGNOSIS-分数计算] handleCorrectMove:', {
      oldScore,
      newScore,
      delta: newScore - oldScore,
      breakdown: {
        cellScore: scoreBreakdown.cellScore,
        rowBonus: scoreBreakdown.rowBonus,
        colBonus: scoreBreakdown.colBonus,
        boxBonus: scoreBreakdown.boxBonus,
        total: scoreBreakdown.total
      }
    });
    
    EventBus.emit('scoreUpdated', scoreUpdateEvent);
    
    // 🔧 修复：触发正确的游戏事件，让 GameFlowController 能够监听到
    this.emitGameEvent(GameEventType.CORRECT_MOVE, {
      position,
      value,
      score: newScore,
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 处理错误移动
   * @param position 移动位置
   * @param value 填入的数字
   */
  public handleErrorMove(position: CellPosition, value: number): void {
    this.incrementClickCount();
    
    // 错误移动不计分，保持原分数
    const oldScore = this.gameState.score;
    const newScore = oldScore;
    
    console.log('[DIAGNOSIS-GameState] handleErrorMove: oldScore=', oldScore,
                'newScore=', newScore,
                'delta=', 0,
                'position=', position);

    // 第二关计数：错误次数+1
    const updates: Partial<GameState> = {};
    
    if (this.gameState.currentLevel === GameLevel.LEVEL_2) {
      updates.level2ErrorCount = this.gameState.level2ErrorCount + 1;
      console.log(`[下载触发] 第二关错误次数: ${updates.level2ErrorCount}`);
    }
    
    // 更新计数器（如果在第二关）
    if (Object.keys(updates).length > 0) {
      this.updateState(updates);
      
      // 检查是否应该触发下载
      this.checkDownloadTrigger();
    }

    // 触发分数更新事件到 EventBus（delta为0）
    const scoreUpdateEvent: ScoreUpdateEvent = {
      oldScore,
      newScore,
      delta: 0,
      reason: 'error_move',
      position
    };
    
    EventBus.emit('scoreUpdated', scoreUpdateEvent);

    this.emitGameEvent(GameEventType.ERROR_MOVE, {
      position,
      value,
      score: newScore,
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 选择数字
   * @param number 选择的数字 (1-9, 0表示取消选择)
   */
  public selectNumber(number: number): void {
    this.updateState({
      selectedNumber: number
    });

    this.emitGameEvent(GameEventType.NUMBER_SELECT, {
      number,
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 选择单元格
   * @param position 单元格位置
   */
  public selectCell(position: CellPosition | null): void {
    this.updateState({
      selectedCell: position
    });

    if (position) {
      this.emitGameEvent(GameEventType.CELL_CLICK, {
        position,
        timestamp: this.gameState.currentTime
      });
    }
  }

  /**
   * 更新教程步骤
   * @param step 教程步骤
   */
  public updateTutorialStep(step: number): void {
    this.updateState({
      tutorialStep: step
    });

    this.emitGameEvent(GameEventType.TUTORIAL_STEP, {
      step,
      timestamp: this.gameState.currentTime
    });
  }

  /**
   * 获取当前关卡的分数配置
   * @param level 游戏关卡
   * @returns LevelScoreConfig 关卡分数配置
   */
  private getScoreConfigForLevel(level: GameLevel): LevelScoreConfig {
    const config = level === GameLevel.LEVEL_1
      ? this.scoreConfig.level1
      : this.scoreConfig.level2;
    
    console.log('[DIAGNOSIS-GameState] getScoreConfigForLevel:', {
      level,
      starThresholds: config.starThresholds,
      targetScore: config.targetScore,
      maxPossibleScore: config.maxPossibleScore
    });
    
    return config;
  }

  /**
   * 计算当前分数对应的星星数
   * @returns number 星星数量 (0-3)
   */
  public getStarCount(): number {
    const score = this.gameState.score;
    const levelConfig = this.getScoreConfigForLevel(this.gameState.currentLevel);
    const thresholds = levelConfig.starThresholds;
    
    console.log('[DIAGNOSIS-GameState] getStarCount计算:', {
      currentLevel: this.gameState.currentLevel,
      score,
      thresholds,
      note: 'GameState 使用正确的 starThresholds 配置'
    });
    
    // 从最高星级向下检查
    if (score >= thresholds[2]) return 3;
    if (score >= thresholds[1]) return 2;
    if (score >= thresholds[0]) return 1;
    return 0;
  }

  /**
   * 获取游戏统计信息
   * @returns GameStats 游戏统计
   */
  public getGameStats(): GameStats {
    const duration = this.getGameDuration();
    const totalMoves = this.gameState.clickCount;
    const totalEmptyCells = this.gameState.currentLevel === GameLevel.LEVEL_1 ? 2 : 56;
    
    // 基于当前分数估算完成情况
    // 这是一个简化的实现，实际完成情况需要通过棋盘状态计算
    const completedCells = 0;
    const correctMoves = 0;
    const errorMoves = totalMoves;
    
    return {
      correctMoves,
      errorMoves,
      totalMoves,
      duration,
      accuracy: totalMoves > 0 ? Math.round((correctMoves / totalMoves) * 100) : 0,
      completedCells,
      totalEmptyCells,
      completionRate: totalEmptyCells > 0
        ? Math.round((completedCells / totalEmptyCells) * 100)
        : 0
    };
  }

  /**
   * 获取游戏持续时间（毫秒）
   * @returns number 持续时间
   */
  public getGameDuration(): number {
    return this.gameState.currentTime - this.gameState.startTime;
  }

  /**
   * 重置游戏状态
   * @param keepLevel 是否保持当前关卡
   */
  public resetGame(keepLevel: boolean = false): void {
    const newState = this.createInitialState();
    
    if (keepLevel) {
      newState.currentLevel = this.gameState.currentLevel;
    }

    this.gameState = newState;
    this.stateHistory = [];
    this.saveStateToHistory();

    this.emitGameEvent(GameEventType.GAME_START, {
      level: this.gameState.currentLevel,
      timestamp: this.gameState.startTime
    });
  }

  /**
   * 回退到上一个状态
   * @returns boolean 是否成功回退
   */
  public undoState(): boolean {
    if (this.stateHistory.length > 1) {
      this.stateHistory.pop(); // 移除当前状态
      const previousState = this.stateHistory[this.stateHistory.length - 1];
      this.gameState = { ...previousState };
      return true;
    }
    return false;
  }

  /**
   * 更新分数配置
   * @param config 新的分数配置
   */
  public updateScoreConfig(config: Partial<ScoreConfig>): void {
    Object.assign(this.scoreConfig, config);
  }

  /**
   * 获取分数配置
   * @returns ScoreConfig 分数配置
   */
  public getScoreConfig(): ScoreConfig {
    return { ...this.scoreConfig };
  }

  /**
   * 检查是否应该触发下载
   * 根据配置的阈值检查正确步数和错误次数
   * 只在第二关检查，且只触发一次
   */
  public async checkDownloadTrigger(): Promise<void> {
    // 只在第二关检查
    if (this.gameState.currentLevel !== GameLevel.LEVEL_2) {
      return;
    }

    // 防止重复触发
    if (this.gameState.downloadTriggered) {
      return;
    }

    try {
      // 获取下载触发配置
      const config = getDownloadTriggerConfig();
      
      const { correctStepsThreshold, errorCountThreshold } = config;
      const { level2CorrectSteps, level2ErrorCount } = this.gameState;

      console.log('[下载触发检查]', {
        正确步数: level2CorrectSteps,
        正确步数阈值: correctStepsThreshold,
        错误次数: level2ErrorCount,
        错误次数阈值: errorCountThreshold,
        已触发: this.gameState.downloadTriggered
      });

      // 检查是否超过任一阈值
      const shouldTrigger =
        level2CorrectSteps >= correctStepsThreshold ||
        level2ErrorCount >= errorCountThreshold;

      if (shouldTrigger) {
        console.log('[下载触发] 触发条件满足，调用下载方法');
        
        // 标记为已触发，防止重复调用
        this.updateState({ downloadTriggered: true });
        
        // 调用下载方法
        download();
        
        // 触发下载事件
        this.emitGameEvent(GameEventType.AUTO_REDIRECT, {
          reason: 'download_trigger_threshold_reached',
          correctSteps: level2CorrectSteps,
          errorCount: level2ErrorCount,
          config,
          timestamp: this.gameState.currentTime
        });
      }
    } catch (error) {
      console.error('[下载触发] 检查下载触发失败:', error);
    }
  }

  /**
   * 监听状态变化事件
   * @param event 事件名称
   * @param callback 回调函数
   */
  public addEventListener(event: string, callback: Function): void {
    
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
    
  }

  /**
   * 移除事件监听器
   * @param event 事件名称
   * @param callback 回调函数
   */
  public removeEventListener(event: string, callback: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * 更新派生状态（自动计算的状态）
   */
  private updateDerivedState(): void {
    // 计算星星数量
    const stars = this.getStarCount();

    if (stars !== this.gameState.stars) {
      this.gameState.stars = stars;
    }
  }

  /**
   * 触发状态变化事件
   * @param change 状态变化事件数据
   */
  private emitStateChange(change: GameStateChangeEvent): void {
    this.emitEvent('stateChange', change);
  }

  /**
   * 触发游戏事件
   * @param type 事件类型
   * @param data 事件数据
   */
  private emitGameEvent(type: GameEventType, data?: any): void {
    const eventData: GameEventData = {
      type,
      data,
      timestamp: Date.now()
    };

    
    
    
    
    this.emitEvent('gameEvent', eventData);
    this.emitEvent(type, eventData);
  }

  /**
   * 发射事件
   * @param event 事件名称
   * @param data 事件数据
   */
  private emitEvent(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    
    
    if (listeners) {
      
      listeners.forEach((callback, index) => {
        try {
          
          callback(data);
        } catch (error) {
          console.error(`事件监听器执行错误 [${event}]:`, error);
        }
      });
    } else {
      console.warn(`[DIAGNOSIS-GameState] 没有找到事件 "${event}" 的监听器`);
    }
  }

  /**
   * 触发游戏事件（比较新旧状态）
   * @param oldState 旧状态
   * @param newState 新状态
   */
  private emitGameEvents(oldState: GameState, newState: GameState): void {
    // 检查关卡完成
    if (!oldState.levelCompleted && newState.levelCompleted) {
      // 已在 completeCurrentLevel 方法中处理
    }

    // 检查游戏完成
    if (!oldState.isCompleted && newState.isCompleted) {
      // 已在 endGame 方法中处理
    }
  }

  /**
   * 保存状态到历史记录
   */
  private saveStateToHistory(): void {
    this.stateHistory.push({ ...this.gameState });
    
    // 限制历史记录大小
    if (this.stateHistory.length > this.maxHistorySize) {
      this.stateHistory.shift();
    }
  }


}

/**
 * 导出单例实例
 */
export const gameStateManager = GameStateManager.getInstance();

/**
 * 便捷函数：获取游戏状态
 */
export function getGameState(): GameState {
  return gameStateManager.getState();
}

/**
 * 便捷函数：更新游戏状态
 */
export function updateGameState(updates: Partial<GameState>): void {
  gameStateManager.updateState(updates);
}

/**
 * 便捷函数：获取游戏统计
 */
export function getGameStats(): GameStats {
  return gameStateManager.getGameStats();
}