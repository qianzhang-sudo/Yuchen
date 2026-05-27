/**
 * 两步式引导控制器
 * 
 * 实现两步式引导系统：
 * - 步骤1：指向未填写的空格，等待用户点击
 * - 步骤2：用户选中后，指向正确的数字
 * - 3秒无操作后重新显示引导
 * - 用户操作后立即隐藏
 * 
 * @author 开发者
 * @date 2025-10-22
 */

import { Scene } from 'phaser';
import { CellPosition, GameLevel, Coordinates, ScreenOrientation, ReasoningResult, ReasoningStrategy } from '../types/GameTypes';
import { InactivityDetector } from './InactivityDetector';
import { GuidePositionCalculator } from './GuidePositionCalculator';
import { GameStateManager } from '../logic/GameState';
import { SudokuBoard } from '../components/SudokuBoard';
import { EventBus } from '../EventBus';
import { SelectionStateManager } from '../managers/SelectionStateManager';
import { SudokuReasoning } from '../logic/SudokuReasoning';
import { IntelligentCellSelector } from '../logic/IntelligentCellSelector';
import type { GuideSystem } from './GuideSystem';
import { getGuideGestureInterval } from '../../utils/outputConfigLoader';

/**
 * 两步式引导状态
 */
export enum TwoStepGuideState {
  /** 空闲状态 */
  IDLE = 'IDLE',
  /** 步骤1准备中 */
  STEP1_PREPARING = 'STEP1_PREPARING',
  /** 步骤1显示中 */
  STEP1_SHOWING = 'STEP1_SHOWING',
  /** 步骤1等待用户点击 */
  STEP1_WAITING = 'STEP1_WAITING',
  /** 步骤1隐藏中 */
  STEP1_HIDING = 'STEP1_HIDING',
  /** 步骤2准备中 */
  STEP2_PREPARING = 'STEP2_PREPARING',
  /** 步骤2显示中 */
  STEP2_SHOWING = 'STEP2_SHOWING',
  /** 步骤2等待用户点击 */
  STEP2_WAITING = 'STEP2_WAITING',
  /** 步骤2隐藏中 */
  STEP2_HIDING = 'STEP2_HIDING',
  /** 完成 */
  COMPLETED = 'COMPLETED'
}

/**
 * 步骤1引导数据
 */
export interface Step1GuideData {
  /** 目标格子位置 */
  targetCell: CellPosition;
  /** 气泡位置 */
  bubblePosition: Coordinates;
  /** 手指位置 */
  fingerPosition: Coordinates;
  /** 目标中心位置 */
  targetPosition: Coordinates;
}

/**
 * 步骤2引导数据
 */
export interface Step2GuideData {
  /** 目标数字 */
  targetNumber: number;
  /** 气泡位置 */
  bubblePosition: Coordinates;
  /** 手指位置 */
  fingerPosition: Coordinates;
  /** 目标中心位置 */
  targetPosition: Coordinates;
}

/**
 * 两步式引导上下文
 */
export interface TwoStepGuideContext {
  /** 当前状态 */
  currentState: TwoStepGuideState;
  /** 步骤1数据 */
  step1Data: Step1GuideData | null;
  /** 步骤2数据 */
  step2Data: Step2GuideData | null;
  /** 无操作检测器 */
  inactivityDetector: InactivityDetector;
  /** 位置计算器 */
  positionCalculator: GuidePositionCalculator;
  /** 场景引用 */
  scene: Scene;
  /** 配置 */
  config: TwoStepGuideConfig;
}

/**
 * 两步式引导配置
 */
export interface TwoStepGuideConfig {
  /** 是否在游戏开始时显示 */
  showOnGameStart: boolean;
  /** 无操作超时时间（毫秒） */
  inactivityTimeout: number;
  /** 气泡图片key */
  bubbleImage: string;
  /** 手指图片key */
  fingerImage: string;
  /** 用户操作后是否自动隐藏 */
  autoHideOnAction: boolean;
  /** 无操作后是否自动重新显示 */
  autoReshowOnInactivity: boolean;
  /** 调试模式 */
  debugMode?: boolean;
}

/**
 * 创建默认配置（工厂函数）
 * 在调用时获取配置值，确保配置已加载
 */
function createDefaultTwoStepGuideConfig(): TwoStepGuideConfig {
  return {
    showOnGameStart: true,
    inactivityTimeout: getGuideGestureInterval(),
    bubbleImage: 'select',
    fingerImage: 'finger',
    autoHideOnAction: true,
    autoReshowOnInactivity: true,
    debugMode: false
  };
}

/**
 * 两步式引导控制器类
 */
export class TwoStepGuideController {
  private context: TwoStepGuideContext;
  
  // 依赖组件
  private gameStateManager: GameStateManager;
  private sudokuBoard: SudokuBoard;
  private selectionStateManager: SelectionStateManager;
  
  // 智能推理系统
  private intelligentSelector: IntelligentCellSelector;
  private currentReasoningResult: ReasoningResult | null = null;
  
  // 当前关卡
  private currentLevel: GameLevel = GameLevel.LEVEL_1;
  
  // 视觉元素（需要外部渲染器设置）
  private visualRenderer?: any;
  
  // 气泡显示标志：只在第一次引导时显示气泡
  private isFirstGuide: boolean = true;

  // 当重新显示引导且用户已选中目标格子时使用的复用信息
  private resumeTargetCell: CellPosition | null = null;
  private skipStep1ForResume: boolean = false;

  // 跳过步骤1的标志，用于控制步骤2手指的显示方式
  private skippedStep1: boolean = false;

  // 上次超时时引导是否已在显示（用于避免重复日志）
  private lastTimeoutWasVisible: boolean = false;

  // 转换中标志：防止在状态转换期间处理点击事件
  private isTransitioning: boolean = false;

  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();

  /**
   * 构造函数
   * @param scene Phaser场景
   * @param sudokuBoard 数独棋盘
   * @param gameStateManager 游戏状态管理器
   * @param config 配置
   */
  constructor(
    scene: Scene,
    sudokuBoard: SudokuBoard,
    gameStateManager: GameStateManager,
    config?: Partial<TwoStepGuideConfig>
  ) {
    this.sudokuBoard = sudokuBoard;
    this.gameStateManager = gameStateManager;
    this.selectionStateManager = SelectionStateManager.getInstance();
    
    // 初始化智能推理系统（SudokuReasoning 是静态类，直接传递类本身）
    this.intelligentSelector = new IntelligentCellSelector(SudokuReasoning);
    
    // 初始化配置（使用工厂函数）
    // 尝试根据当前关卡获取引导时间间隔
    let defaultConfig = createDefaultTwoStepGuideConfig();
    try {
      const currentLevel = this.gameStateManager.getState().currentLevel;
      const levelTimeout = getGuideGestureInterval(currentLevel);
      defaultConfig.inactivityTimeout = levelTimeout;
    } catch (e) {
      // 如果无法获取关卡配置，使用默认值
      console.warn('[TwoStepGuideController] 初始化时无法获取关卡配置，使用默认值');
    }
    const finalConfig = { ...defaultConfig, ...config };
    
    // 创建无操作检测器
    const inactivityDetector = new InactivityDetector(scene, {
      timeout: finalConfig.inactivityTimeout,
      enabled: finalConfig.autoReshowOnInactivity,
      debugMode: finalConfig.debugMode
    });
    
    // 创建位置计算器（传入 sudokuBoard 以使用实际精灵坐标）
    const positionCalculator = new GuidePositionCalculator(
      sudokuBoard,
      {
        debugMode: finalConfig.debugMode
      }
    );
    
    // 初始化上下文
    this.context = {
      currentState: TwoStepGuideState.IDLE,
      step1Data: null,
      step2Data: null,
      inactivityDetector,
      positionCalculator,
      scene,
      config: finalConfig
    };
    
    // 设置无操作超时回调（返回 true 表示应打印日志，false 表示静默）
    this.context.inactivityDetector.start(() => {
      return this.handleInactivityTimeout();
    });
    

    this.log('  配置:', {
      showOnGameStart: finalConfig.showOnGameStart,
      inactivityTimeout: finalConfig.inactivityTimeout,
      autoHideOnAction: finalConfig.autoHideOnAction,
      autoReshowOnInactivity: finalConfig.autoReshowOnInactivity,
      debugMode: finalConfig.debugMode
    });
    
    this.log('两步式引导控制器初始化完成');
    
    // 监听横竖屏切换事件
    EventBus.on('layout:orientation-changed', (orientation: ScreenOrientation) => {
      this.handleOrientationChange(orientation);
    });
    
    // 监听游戏状态变化，特别是关卡切换
    this.gameStateManager.addEventListener('stateChange', (event: any) => {
      if (event && event.field === 'currentLevel') {
        this.updateLevel(event.newValue);
        // 更新引导时间间隔配置
        try {
          const newTimeout = getGuideGestureInterval(event.newValue);
          this.updateConfig({ inactivityTimeout: newTimeout });
        } catch (e) {
          console.warn('[TwoStepGuideController] 关卡切换时无法更新引导时间间隔配置:', e);
        }
      }
    });
  }


  /**
   * 设置视觉渲染器
   * @param renderer 渲染器
   */
  public setVisualRenderer(renderer: any): void {
    this.visualRenderer = renderer;
    this.log('视觉渲染器已设置');
  }

  /**
   * 启动引导
   */
  public startGuide(): void {
    if (this.context.currentState !== TwoStepGuideState.IDLE) {
      this.log('引导已在运行中，忽略启动请求');
      return;
    }
    
    const interval = this.context.config.inactivityTimeout;
    this.log(`[TwoStepGuideController] 引导开始，配置间隔: ${interval}ms，当前时间: ${Date.now()}`);
    

    this.log('启动引导');
    
    // 🔑 关键优化：检测用户是否已选中空格
    // 如果已选中空格，直接从步骤2开始（引导选择数字）
    // 如果未选中，正常从步骤1开始（引导选择空格）
    this.resumeTargetCell = null;
    this.skipStep1ForResume = false;
    
    // 🔧 修复：从 SelectionStateManager 获取选中的格子
    const selectedCell = this.selectionStateManager.getSelectedCell();
    if (selectedCell) {
      const cellData = this.sudokuBoard.getCellData(selectedCell.row, selectedCell.col);
      const isSelectableEmpty = cellData && !cellData.isPreset && cellData.value === 0;
      
      this.log('  📋 格子数据检查:', {
        cellData,
        isPreset: cellData?.isPreset,
        value: cellData?.value,
        isSelectableEmpty
      });
      if (isSelectableEmpty) {
        this.resumeTargetCell = { ...selectedCell };
        this.skipStep1ForResume = true;
      }
    }

    // 重置静默日志标志，新的引导周期开始
    this.lastTimeoutWasVisible = false;
    
    this.transitionTo(TwoStepGuideState.STEP1_PREPARING);
  }

  /**
   * 停止引导
   */
  public stopGuide(): void {
    this.log('停止引导');
    
    // 隐藏所有视觉效果
    this.hideAllVisuals();
    this.visualRenderer?.setNumberSelectionTarget?.(null);
    
    // 停止无操作检测
    this.context.inactivityDetector.stop();
    
    // 重置静默日志标志
    this.lastTimeoutWasVisible = false;
    
    // 转换到空闲状态
    this.transitionTo(TwoStepGuideState.IDLE);
  }

  /**
   * 处理格子点击
   * @param position 格子位置
   */
  public handleCellClick(position: CellPosition): void {
    this.log(`[TwoStepGuideController] 格子点击 (${position.row}, ${position.col})，当前状态: ${this.context.currentState}，时间: ${Date.now()}`);
    this.log('处理格子点击', position);
    
    // 记录用户操作
    this.context.inactivityDetector.recordUserAction('cell_click');
    
    // 如果正在转换中，忽略点击事件
    if (this.isTransitioning) {
      this.log('正在转换中，忽略点击事件');
      return;
    }
    
    if (this.interruptStep2IfNeeded('cell_click')) {
      return;
    }
    
    // 根据当前状态处理
    if (this.context.currentState === TwoStepGuideState.STEP1_WAITING) {
      // 检查是否点击了目标格子
      if (this.context.step1Data &&
          position.row === this.context.step1Data.targetCell.row &&
          position.col === this.context.step1Data.targetCell.col) {
        this.log('用户点击了目标格子，进入步骤2');
        this.isTransitioning = true; // 设置转换标志
        this.transitionTo(TwoStepGuideState.STEP1_HIDING);
        return;
      }
      
      if (this.interruptStep1OnAlternateCell(position)) {
        return;
      }
    }
  }

  /**
   * 处理数字点击
   * @param number 数字值
   */
  public handleNumberClick(number: number): void {
    this.log(`[TwoStepGuideController] 数字点击 ${number}，当前状态: ${this.context.currentState}，时间: ${Date.now()}`);
    this.log('处理数字点击', number);
    
    // 记录用户操作
    this.context.inactivityDetector.recordUserAction('number_click');
    
    // 根据当前状态处理
    if (this.context.currentState === TwoStepGuideState.STEP2_WAITING) {
      // 检查是否点击了目标数字
      if (this.context.step2Data && number === this.context.step2Data.targetNumber) {
        this.log('用户点击了正确数字，引导完成');
        this.transitionTo(TwoStepGuideState.STEP2_HIDING);
        return;
      }
    }
    
    this.interruptStep2IfNeeded('number_click');
  }

  /**
   * 状态转换
   * @param newState 新状态
   */
  private transitionTo(newState: TwoStepGuideState): void {
    const oldState = this.context.currentState;
    
    if (!this.isValidTransition(oldState, newState)) {
      console.error(`❌ 无效的状态转换: ${oldState} -> ${newState}`);
      console.error(`   当前状态: ${oldState}`);
      console.error(`   目标状态: ${newState}`);
      console.error(`   允许的转换:`, this.getAllowedTransitions(oldState));
      this.log(`无效的状态转换: ${oldState} -> ${newState}`);
      return;
    }
    
    this.log(`状态转换: ${oldState} -> ${newState}`);
    this.context.currentState = newState;
    
    // 执行状态进入逻辑
    this.onStateEnter(newState);
  }

  /**
   * 获取允许的状态转换列表（用于调试）
   */
  private getAllowedTransitions(from: TwoStepGuideState): TwoStepGuideState[] {
    const validTransitions: { [key in TwoStepGuideState]?: TwoStepGuideState[] } = {
      [TwoStepGuideState.IDLE]: [TwoStepGuideState.STEP1_PREPARING],
      [TwoStepGuideState.STEP1_PREPARING]: [TwoStepGuideState.STEP1_SHOWING, TwoStepGuideState.IDLE],
      [TwoStepGuideState.STEP1_SHOWING]: [TwoStepGuideState.STEP1_WAITING, TwoStepGuideState.STEP2_PREPARING],
      [TwoStepGuideState.STEP1_WAITING]: [TwoStepGuideState.STEP1_HIDING, TwoStepGuideState.IDLE],
      [TwoStepGuideState.STEP1_HIDING]: [TwoStepGuideState.STEP2_PREPARING],
      [TwoStepGuideState.STEP2_PREPARING]: [TwoStepGuideState.STEP2_SHOWING, TwoStepGuideState.IDLE],
      [TwoStepGuideState.STEP2_SHOWING]: [TwoStepGuideState.STEP2_WAITING],
      [TwoStepGuideState.STEP2_WAITING]: [TwoStepGuideState.STEP2_HIDING, TwoStepGuideState.IDLE],
      [TwoStepGuideState.STEP2_HIDING]: [TwoStepGuideState.COMPLETED],
      [TwoStepGuideState.COMPLETED]: [TwoStepGuideState.IDLE]
    };
    
    return validTransitions[from] || [];
  }

  /**
   * 验证状态转换是否有效
   */
  private isValidTransition(from: TwoStepGuideState, to: TwoStepGuideState): boolean {
    const allowedStates = this.getAllowedTransitions(from);
    return allowedStates.includes(to);
  }

  /**
   * 状态进入处理
   */
  private onStateEnter(state: TwoStepGuideState): void {
    switch (state) {
      case TwoStepGuideState.STEP1_PREPARING:
        this.prepareStep1();
        break;
      case TwoStepGuideState.STEP1_SHOWING:
        this.showStep1Guide();
        break;
      case TwoStepGuideState.STEP1_WAITING:
        this.waitForStep1Action();
        break;
      case TwoStepGuideState.STEP1_HIDING:
        this.hideStep1Guide();
        break;
      case TwoStepGuideState.STEP2_PREPARING:
        this.prepareStep2();
        break;
      case TwoStepGuideState.STEP2_SHOWING:
        this.showStep2Guide();
        break;
      case TwoStepGuideState.STEP2_WAITING:
        this.waitForStep2Action();
        break;
      case TwoStepGuideState.STEP2_HIDING:
        this.hideStep2Guide();
        break;
      case TwoStepGuideState.COMPLETED:
        this.onGuideCompleted();
        break;
    }
  }

  /**
   * 准备步骤1
   */
  private prepareStep1(): void {
    this.log('准备步骤1：寻找目标空格');
    
    // 🔍 调试日志：记录进入时的状态
    
    
    const overrideCell = this.resumeTargetCell;
    let targetCell: CellPosition | null = null;

    if (overrideCell) {
      
      const cellData = this.sudokuBoard.getCellData(overrideCell.row, overrideCell.col);
      
      
      if (cellData && !cellData.isPreset && cellData.value === 0) {
        targetCell = { ...overrideCell };
        
        this.log('使用已选中的空格作为引导目标', targetCell);
        
        // 🔧 修复：为已选中的格子创建推理结果
        const grid = this.sudokuBoard.getCurrentGrid();
        // 直接从棋盘获取答案数据
        const solution = this.getSolutionGrid();
        
        if (grid && solution) {
          // 使用智能推理分析该格子
          const candidates = SudokuReasoning.getCandidates(grid, targetCell.row, targetCell.col);
          let strategy = ReasoningStrategy.FALLBACK;
          let reason = '用户已选中此格子';
          let difficulty = 0;
          
          // 检查是否为 Naked Single
          if (candidates.length === 1) {
            strategy = ReasoningStrategy.NAKED_SINGLE;
            reason = SudokuReasoning.explainNakedSingle(
              targetCell,
              candidates[0],
              grid
            );
            difficulty = 1;
          }
          
          this.currentReasoningResult = {
            position: targetCell,
            value: solution[targetCell.row][targetCell.col],
            strategy: strategy,
            reason: reason,
            difficulty: difficulty,
            candidates: candidates
          };
          
          this.log('已为选中格子创建推理结果', this.currentReasoningResult);
        }
      } else {
        
        this.log('已选中格子不可用，重新寻找空格');
      }
    } else {
      
    }

    if (!targetCell) {
      
      targetCell = this.findBestEmptyCell();
      
    }

    if (!targetCell) {
      
      this.log('没有找到空格，引导结束');
      this.resumeTargetCell = null;
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }
    
    // === 诊断日志：获取引导位置 ===
    
    
    // 计算位置（使用实际精灵坐标）
    const boardType = this.sudokuBoard.getBoardType();
    const positions = this.context.positionCalculator.getCellGuidePosition(
      targetCell,
      boardType
    );
    
    if (!positions) {
      console.error('❌ 无法获取引导位置，中止步骤1准备');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }
    
    
    // 获取棋盘容器的位置
    
    
    // 保存步骤1数据
    this.context.step1Data = {
      targetCell,
      bubblePosition: positions.bubble,
      fingerPosition: positions.finger,
      targetPosition: positions.target
    };
    
    this.log('步骤1数据准备完成', this.context.step1Data);

    // 🔍 调试日志：清理前的状态
    
    
    // 清理复用配置
    this.resumeTargetCell = null;
    
    // 🔍 调试日志：清理后的状态
    
    
    // 进入显示状态
    this.transitionTo(TwoStepGuideState.STEP1_SHOWING);
  }

  /**
   * 显示步骤1引导
   */
  private showStep1Guide(): void {
    this.log('显示步骤1引导');
    
    // 🔍 调试日志：记录进入时的状态
    
    
    if (!this.context.step1Data || !this.visualRenderer) {
      
      this.log('缺少必要数据或渲染器，无法显示引导');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }

    this.visualRenderer.setNumberSelectionTarget?.(null);

    if (this.skipStep1ForResume) {
      
      
      this.log('跳过步骤1展示，直接准备步骤2');
      this.skipStep1ForResume = false;
      this.skippedStep1 = true; // 设置跳过标志，用于步骤2判断手指显示方式
      
      this.visualRenderer.hideBubble?.(true);
      // 手指不隐藏，将在步骤2中移动到新位置
      
      
      this.transitionTo(TwoStepGuideState.STEP2_PREPARING);
      return;
    }
    
    
    // 只在第一关第一次引导时显示气泡
    if (this.isFirstGuide && this.currentLevel === GameLevel.LEVEL_1) {
      
      this.visualRenderer.showBubble?.(
        this.context.step1Data.bubblePosition,
        this.context.config.bubbleImage
      );
      this.isFirstGuide = false; // 标记为已显示过
    } else {
      
    }
    
    // 手指始终显示
    this.visualRenderer.showFinger?.(
      this.context.step1Data.fingerPosition,
      this.context.step1Data.targetPosition
    );
    
    // 进入等待状态
    this.transitionTo(TwoStepGuideState.STEP1_WAITING);
  }

  /**
   * 等待步骤1用户操作
   */
  private waitForStep1Action(): void {
    this.log('等待用户点击目标格子');
    
    // 用户点击时已经通过 recordUserAction() 重置了计时器，这里不需要再次重置
  }

  /**
   * 隐藏步骤1引导
   */
  private hideStep1Guide(): void {
    this.log('隐藏步骤1引导');
    
    // 隐藏气泡（如果显示）
    this.visualRenderer?.hideBubble?.(false);
    
    // 手指不隐藏，将在步骤2中移动到新位置
    
    // 进入步骤2准备
    this.transitionTo(TwoStepGuideState.STEP2_PREPARING);
  }

  /**
   * 准备步骤2
   */
  private prepareStep2(): void {
    this.log('准备步骤2：获取正确答案');
    
    if (!this.context.step1Data) {
      this.log('缺少步骤1数据');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }
    
    // 优先从推理结果获取正确答案，如果没有则从棋盘获取
    const targetCell = this.context.step1Data.targetCell;
    const correctAnswer = this.currentReasoningResult?.value ??
      this.getCorrectAnswer(targetCell.row, targetCell.col);
    
    if (!correctAnswer) {
      this.log('无法获取正确答案');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }
    
    // 直接从 Game 场景获取数字世界坐标
    const gameScene = this.context.scene as any;
    const numberCenter = gameScene.getNumberWorldPosition?.(correctAnswer);
    
    if (!numberCenter) {
      console.error('[TwoStepGuideController] 无法获取数字世界坐标');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }
    
    
    // 获取网格单元格高度，用于保持气泡位置的一致性（仅第二关需要）
    const cellHeight = this.sudokuBoard.getCellHeight();
    const currentLevel = this.gameStateManager.getState().currentLevel;
    
    // 只有第二关才向下移动一个网格高度
    const levelOffset = currentLevel === GameLevel.LEVEL_2 ? cellHeight : 0;
    
    // 手指直接指向数字中心
    const fingerPosition = {
      x: numberCenter.x,
      y: numberCenter.y
    };
    
    // 气泡位置在数字上方，根据关卡决定是否添加网格高度偏移
    const bubblePosition = {
      x: numberCenter.x,
      y: numberCenter.y - 80 + levelOffset
    };
    
    
    // 保存步骤2数据
    this.context.step2Data = {
      targetNumber: correctAnswer,
      bubblePosition: bubblePosition,
      fingerPosition: fingerPosition,
      targetPosition: numberCenter
    };
    
    this.log('步骤2数据准备完成', this.context.step2Data);
    
    // 进入显示状态
    this.transitionTo(TwoStepGuideState.STEP2_SHOWING);
  }

  /**
   * 显示步骤2引导
   */
  private showStep2Guide(): void {
    this.log('显示步骤2引导');
    
    if (!this.context.step2Data || !this.visualRenderer) {
      this.log('缺少必要数据或渲染器，无法显示引导');
      this.transitionTo(TwoStepGuideState.IDLE);
      return;
    }

    this.visualRenderer.setNumberSelectionTarget?.(this.context.step2Data.targetNumber);
    
    // 步骤2只显示手指，不显示气泡
    
    
    // 检查是否跳过了步骤1
    if (this.skippedStep1) {
      
      this.log('跳过步骤1场景，直接在目标位置显示手指');
      
      // 直接在目标位置显示手指，无移动动画
      this.visualRenderer.showFinger?.(
        this.context.step2Data.fingerPosition,
        this.context.step2Data.targetPosition
      );
      
      // 清除标志
      this.skippedStep1 = false;
      
      // ✅ 添加状态检查
      if (this.context.currentState === TwoStepGuideState.STEP2_SHOWING) {
        // 进入等待状态
        this.transitionTo(TwoStepGuideState.STEP2_WAITING);
        
        // 清除转换标志
        this.isTransitioning = false;
        
        // 重新启动点击动画
        this.restartFingerAnimation();
      } else {
        this.log('显示手指时状态已改变，跳过转换');
        this.isTransitioning = false; // 确保标志被清除
      }
    } else {
      
      
      // 使用移动动画
      this.visualRenderer.moveFinger?.(
        this.context.step2Data.fingerPosition,
        this.context.step2Data.targetPosition,
        {
          autoRestartTap: false,
          onComplete: () => {
            // ✅ 添加状态检查：只有仍在 STEP2_SHOWING 状态时才转换
            if (this.context.currentState === TwoStepGuideState.STEP2_SHOWING) {
              // 移动完成后，进入等待状态
              this.transitionTo(TwoStepGuideState.STEP2_WAITING);
              
              // 清除转换标志
              this.isTransitioning = false;
              
              // 重新启动点击动画
              this.restartFingerAnimation();
            } else {
              this.log('手指移动完成时状态已改变，跳过转换');
              this.isTransitioning = false; // 确保标志被清除
            }
          }
        }
      );
    }
  }
  
  /**
   * 重新启动手指点击动画
   */
  private restartFingerAnimation(): void {
    const guideSystem = this.visualRenderer as GuideSystem | undefined;
    guideSystem?.restartFingerTapAnimation?.(120);
  }

  /**
   * 检测并在需要时中断步骤2引导
   * @param reason 中断原因
   * @returns 是否执行了中断
   */
  private interruptStep2IfNeeded(reason: string): boolean {
    if (!this.context.config.autoHideOnAction) {
      return false;
    }
    
    const currentState = this.context.currentState;
    if (
      currentState !== TwoStepGuideState.STEP2_SHOWING &&
      currentState !== TwoStepGuideState.STEP2_WAITING
    ) {
      return false;
    }
    
    this.log(`收到用户操作 (${reason})，中断步骤2引导`);
    
    if (currentState === TwoStepGuideState.STEP2_SHOWING) {
      this.transitionTo(TwoStepGuideState.STEP2_WAITING);
    }
    
    this.hideAllVisuals();
    
    this.context.step2Data = null;
    this.context.step1Data = null;
    this.resumeTargetCell = null;
    this.skipStep1ForResume = false;
    this.lastTimeoutWasVisible = false;
    
    this.transitionTo(TwoStepGuideState.IDLE);
    return true;
  }

  /**
   * 当用户点击非目标格子时中断步骤1引导
   * @param position 用户点击的格子
   * @returns 是否执行了中断
   */
  private interruptStep1OnAlternateCell(position: CellPosition): boolean {
    if (!this.context.config.autoHideOnAction) {
      return false;
    }

    if (this.context.currentState !== TwoStepGuideState.STEP1_WAITING) {
      return false;
    }

    const step1Data = this.context.step1Data;
    if (!step1Data) {
      return false;
    }

    const target = step1Data.targetCell;
    if (position.row === target.row && position.col === target.col) {
      return false;
    }

    this.log('用户点击了非目标格子，隐藏步骤1引导', position);

    this.hideAllVisuals(true);
    this.visualRenderer?.setNumberSelectionTarget?.(null);

    this.context.step1Data = null;
    this.context.step2Data = null;
    this.resumeTargetCell = null;
    this.skipStep1ForResume = false;
    this.lastTimeoutWasVisible = false;

    this.transitionTo(TwoStepGuideState.IDLE);
    return true;
  }

  /**
   * 等待步骤2用户操作
   */
  private waitForStep2Action(): void {
    this.log('等待用户点击正确数字');
    
    // 用户点击时已经通过 recordUserAction() 重置了计时器，这里不需要再次重置
  }

  /**
   * 隐藏步骤2引导
   */
  private hideStep2Guide(): void {
    this.log('隐藏步骤2引导');
    
    // 使用淡出动画隐藏
    this.hideAllVisuals();
    
    // 进入完成状态
    this.transitionTo(TwoStepGuideState.COMPLETED);
  }

  /**
   * 引导完成
   */
  private onGuideCompleted(): void {
    this.log(`[TwoStepGuideController] 引导完成，时间: ${Date.now()}`);
    this.log('引导完成');
    
    // 重置计时器，确保下次引导的间隔时间从引导完成时刻开始计算
    this.context.inactivityDetector.resetTimer();
    this.log(`[TwoStepGuideController] 引导完成后重置计时器完成`);
    
    // 清除数据
    this.context.step1Data = null;
    this.context.step2Data = null;
    
    // 触发完成事件
    this.emitEvent('guide-completed', {});
    
    // 返回空闲状态，准备下次引导
    this.transitionTo(TwoStepGuideState.IDLE);
  }

  /**
   * 处理无操作超时
   */
  /**
   * 处理无操作超时
   * @returns true 表示应打印日志，false 表示静默处理
   */
  private handleInactivityTimeout(): boolean {
    if (!this.context.config.autoReshowOnInactivity) {
      return false;
    }

    const currentState = this.context.currentState;
    const guideAlreadyVisible =
      currentState === TwoStepGuideState.STEP1_SHOWING ||
      currentState === TwoStepGuideState.STEP1_WAITING ||
      currentState === TwoStepGuideState.STEP2_SHOWING ||
      currentState === TwoStepGuideState.STEP2_WAITING;

    if (guideAlreadyVisible) {
      // 如果引导已在显示状态，静默处理，避免重复日志
      if (!this.lastTimeoutWasVisible) {
        // 只在第一次检测到引导已显示时打印日志
        this.log('检测到无操作超时，但引导仍在展示状态，保持当前动画');
        this.lastTimeoutWasVisible = true;
        return true; // 第一次打印日志
      }
      // 后续的超时检测如果引导仍在显示，则完全静默
      return false; // 静默处理，不打印日志
    }

    // 引导不在显示状态，重置标志
    this.lastTimeoutWasVisible = false;
    this.log('检测到无操作超时，重新显示引导');

    if (!this.forceToIdle()) {
      this.log(`当前状态(${currentState})无法重置为IDLE，跳过此次超时处理`);
      return true; // 打印日志
    }

    // 默认清理复用状态
    this.resumeTargetCell = null;
    this.skipStep1ForResume = false;
    
    const selectedCell = this.gameStateManager.getStateValue('selectedCell');
    if (selectedCell) {
      const cellData = this.sudokuBoard.getCellData(selectedCell.row, selectedCell.col);
      const isSelectableEmpty = cellData && !cellData.isPreset && cellData.value === 0;

      if (isSelectableEmpty) {
        this.log('检测到已选中空格，直接进入数字指引', selectedCell);
        this.resumeTargetCell = { ...selectedCell };
        this.skipStep1ForResume = true;
        this.startGuide();
        return true; // 打印日志
      }
    }

    this.startGuide();
    return true; // 打印日志
  }

  /**
   * 强制将状态重置为空闲
   * @returns boolean 是否成功重置
   */
  private forceToIdle(): boolean {
    if (this.context.currentState === TwoStepGuideState.IDLE) {
      return true;
    }

    this.transitionTo(TwoStepGuideState.IDLE);
    return this.context.currentState === TwoStepGuideState.IDLE;
  }

  /**
   * 使用智能选择器查找最佳空格（主方法）
   *
   * 使用智能推理系统选择最适合引导的空格。如果智能选择失败，
   * 自动降级到简单的线性搜索方法。
   *
   * @returns 最佳空格位置，如果没有空格则返回 null
   */
  private findBestEmptyCell(): CellPosition | null {
    try {
      const grid = this.sudokuBoard.getCurrentGrid();

      // 第一关特殊处理：首次引导固定到第二行第一列(row=1, col=0)
      const boardType = this.sudokuBoard.getBoardType?.();
      if (boardType === '4x4' && this.currentLevel === GameLevel.LEVEL_1) {
        const cellData = this.sudokuBoard.getCellData(1, 0);
        if (cellData && !cellData.isPreset && cellData.value === 0) {
          if (!this.sudokuBoard.isCellInteractive || this.sudokuBoard.isCellInteractive(1, 0)) {
            return { row: 1, col: 0 }; // 固定返回第二行第一列
          }
        }
      }

      if (!grid) {
        console.warn('[TwoStepGuideController] 无法获取棋盘数据，使用降级方案');
        return this.findFirstEmptyCellSimple();
      }

      // 直接从棋盘获取答案数据
      const solution = this.getSolutionGrid();

      if (!solution) {
        console.warn('[TwoStepGuideController] 无法获取答案数据，使用降级方案');
        return this.findFirstEmptyCellSimple();
      }

      // 使用智能选择器选择最佳空格
      const result = this.intelligentSelector.selectBestCell(grid, solution);

      if (result) {
        // 检查智能选择的单元格是否在可见区域内
        if (this.sudokuBoard.isCellInteractive && !this.sudokuBoard.isCellInteractive(result.position.row, result.position.col)) {
          // 不可见，使用降级方案查找可见区域的空格
          return this.findFirstEmptyCellSimple();
        }
        
        // 保存推理结果，供步骤2使用
        this.currentReasoningResult = result;

        this.log('智能选择成功', {
          position: result.position,
          value: result.value,
          strategy: result.strategy,
          difficulty: result.difficulty
        });

        return result.position;
      }

      console.warn('[TwoStepGuideController] 智能选择未找到合适空格，使用降级方案');
    } catch (error) {
      console.warn('[TwoStepGuideController] 智能选择失败，使用降级方案', error);
    }

    // 降级：使用原来的简单选择逻辑
    return this.findFirstEmptyCellSimple();
  }

  /**
   * 简单的线性搜索方法（降级方案）
   *
   * 从左上角开始线性搜索第一个可填入的空格。
   * 此方法作为智能选择失败时的降级备份。
   *
   * @returns 第一个空格位置，如果没有空格则返回 null
   */
  private findFirstEmptyCellSimple(): CellPosition | null {
    const grid = this.sudokuBoard.getCurrentGrid();
    if (!grid) return null;
    
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        if (grid[row][col] !== 0) {
          continue;
        }

        // 确保该格子当前可被填入（非预设且未被锁定）
        const canFill = this.sudokuBoard.canFillCell(row, col);
        const cellData = this.sudokuBoard.getCellData(row, col);
        
        if (canFill && (!cellData || cellData.isPreset === false)) {
          // 检查单元格是否在渐进式渲染的可见区域内
          if (this.sudokuBoard.isCellInteractive && !this.sudokuBoard.isCellInteractive(row, col)) {
            continue; // 跳过不可见/不可交互的单元格
          }
          return { row, col };
        }
      }
    }
    
    return null;
  }

  /**
   * 隐藏所有视觉效果
   * @param immediate 是否立即隐藏（无动画）
   */
  private hideAllVisuals(immediate: boolean = false): void {
    if (!this.visualRenderer) return;
    
    this.visualRenderer.hideBubble?.(immediate);
    this.visualRenderer.hideFinger?.(immediate);
  }

  /**
   * 更新当前关卡
   * @param level 关卡
   */
  public updateLevel(level: GameLevel): void {
    const oldLevel = this.currentLevel;
    this.currentLevel = level;
    this.log(`关卡已更新: ${oldLevel} -> ${level}`);
    
    // 关卡切换时，更新引导时间间隔配置
    try {
      const newTimeout = getGuideGestureInterval(level);
      this.updateConfig({ inactivityTimeout: newTimeout });
    } catch (e) {
      console.warn('[TwoStepGuideController] 更新关卡时无法更新引导时间间隔配置:', e);
    }
  }

  /**
   * 更新配置
   * @param config 新配置
   */
  public updateConfig(config: Partial<TwoStepGuideConfig>): void {
    Object.assign(this.context.config, config);
    
    // 更新无操作检测器配置
    if (config.inactivityTimeout !== undefined) {
      this.context.inactivityDetector.updateConfig({
        timeout: config.inactivityTimeout
      });
    }
    
    this.log('配置已更新', this.context.config);
  }

  /**
   * 添加事件监听器
   */
  public addEventListener(event: string, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  /**
   * 移除事件监听器
   */
  public removeEventListener(event: string, callback: Function): void {
    const callbacks = this.eventListeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index >= 0) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(event: string, data: any): void {
    const callbacks = this.eventListeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`[TwoStepGuideController] 事件回调执行失败:`, error);
        }
      });
    }
  }

  /**
   * 获取当前状态
   */
  public getCurrentState(): TwoStepGuideState {
    return this.context.currentState;
  }

  /**
   * 隐藏引导（用于横竖屏切换）
   */
  public hideGuideForTransition(): void {
    this.log('横竖屏切换：隐藏引导');
    
    // 立即隐藏所有视觉元素（无动画）
    this.hideAllVisuals(true);
    
    // 暂停无操作检测
    this.context.inactivityDetector.pause();
  }

  /**
   * 重新显示引导（横竖屏切换完成后）
   */
  public showGuideAfterTransition(orientation: ScreenOrientation): void {
    this.log('横竖屏切换完成：重新显示引导', orientation);
    
    // 更新位置计算器的方向
    this.context.positionCalculator.updateOrientation(orientation);
    
    // 根据当前状态重新显示并更新位置
    if (this.context.currentState === TwoStepGuideState.STEP1_SHOWING ||
        this.context.currentState === TwoStepGuideState.STEP1_WAITING) {
      // 重新计算并显示步骤1
      this.updateStep1Position();
      this.showStep1VisualElements();
    } else if (this.context.currentState === TwoStepGuideState.STEP2_SHOWING ||
               this.context.currentState === TwoStepGuideState.STEP2_WAITING) {
      // 重新计算并显示步骤2
      this.updateStep2Position();
      this.showStep2VisualElements();
    }
    
    // 恢复无操作检测
    this.context.inactivityDetector.resume();
  }

  /**
   * 处理横竖屏切换
   * @param orientation 新的屏幕方向
   */
  private handleOrientationChange(orientation: ScreenOrientation): void {
    this.log('检测到横竖屏切换', orientation);
    
    // 横竖屏切换时先隐藏引导
    this.hideGuideForTransition();
    
    // 延迟一小段时间后重新显示（等待布局完成）
    this.context.scene.time.delayedCall(100, () => {
      this.showGuideAfterTransition(orientation);
    });
  }

  /**
   * 显示步骤1的视觉元素
   */
  private showStep1VisualElements(): void {
    if (!this.context.step1Data) return;
    
    // 显示手指
    this.visualRenderer?.showFinger?.(
      this.context.step1Data.fingerPosition,
      this.context.step1Data.targetPosition
    );
    
    // 只在第一关第一次引导时显示气泡
    if (this.isFirstGuide && this.currentLevel === GameLevel.LEVEL_1) {
      this.visualRenderer?.showBubble?.(this.context.step1Data.bubblePosition);
    }
  }

  /**
   * 显示步骤2的视觉元素
   */
  private showStep2VisualElements(): void {
    if (!this.context.step2Data) return;
    
    // 设置目标数字
    this.visualRenderer?.setNumberSelectionTarget?.(this.context.step2Data.targetNumber);
    
    // 显示手指（步骤2不显示气泡）
    this.visualRenderer?.showFinger?.(
      this.context.step2Data.fingerPosition,
      this.context.step2Data.targetPosition
    );
  }

  /**
   * 更新步骤1的位置
   */
  private updateStep1Position(): void {
    if (!this.context.step1Data?.targetCell) return;
    
    // 重新计算位置
    const boardType = this.sudokuBoard.getBoardType();
    const positions = this.context.positionCalculator.getCellGuidePosition(
      this.context.step1Data.targetCell,
      boardType
    );
    
    if (!positions) return;
    
    // 更新存储的位置
    this.context.step1Data.bubblePosition = positions.bubble;
    this.context.step1Data.fingerPosition = positions.finger;
    this.context.step1Data.targetPosition = positions.target;
    
    // 更新手指位置
    this.visualRenderer?.updateFingerPosition?.(positions.finger, positions.target);
    
    // 🔑 关键：只有在气泡已经显示的情况下才更新气泡位置
    // 这样可以防止横竖屏切换时气泡位置跳动的问题
    if (this.visualRenderer?.isBubbleVisible?.()) {
      this.visualRenderer.updateBubblePosition(positions.bubble);
      
    } else {
      
    }
  }

  /**
   * 更新步骤2的位置
   */
  private updateStep2Position(): void {
    if (this.context.step2Data?.targetNumber === null || this.context.step2Data?.targetNumber === undefined) return;
    
    // 直接从 Game 场景获取数字世界坐标
    const gameScene = this.context.scene as any;
    const numberCenter = gameScene.getNumberWorldPosition?.(this.context.step2Data.targetNumber);
    
    if (!numberCenter) return;
    
    this.visualRenderer?.setNumberSelectionTarget?.(this.context.step2Data.targetNumber);
    
    // 更新存储的位置
    this.context.step2Data.fingerPosition = {
      x: numberCenter.x,
      y: numberCenter.y
    };
    this.context.step2Data.bubblePosition = {
      x: numberCenter.x,
      y: numberCenter.y - 80
    };
    this.context.step2Data.targetPosition = numberCenter;
    
    // 只更新手指位置，步骤2不显示气泡
    this.visualRenderer?.showFinger?.(this.context.step2Data.fingerPosition, this.context.step2Data.targetPosition);
    
    
  }

  /**
   * 销毁控制器
   */
  public destroy(): void {
    this.log('销毁控制器');
    
    // 停止引导
    this.stopGuide();
    
    // 销毁无操作检测器
    this.context.inactivityDetector.destroy();
    
    // 清除事件监听器
    this.eventListeners.clear();
    
    // 移除横竖屏切换事件监听
    EventBus.off('layout:orientation-changed');
  }

  /**
   * 获取答案网格
   * 从 SudokuBoard 获取答案数据，避免静态引入 JSON 配置
   */
  private getSolutionGrid(): number[][] | null {
    try {
      // 从 SudokuBoard 获取棋盘数据（包含 solution 属性）
      const gridData = this.sudokuBoard.getGridData();
      if (!gridData || gridData.length === 0) {
        console.warn('[TwoStepGuideController] 无法从棋盘获取数据');
        return null;
      }
      
      const size = gridData.length;
      const solution: number[][] = [];
      
      for (let row = 0; row < size; row++) {
        solution[row] = [];
        for (let col = 0; col < size; col++) {
          const cellData = gridData[row][col];
          // 使用 cellData.solution 作为答案
          solution[row][col] = cellData?.solution || 0;
        }
      }
      
      return solution;
    } catch (error) {
      console.error('[TwoStepGuideController] 获取答案网格失败:', error);
      return null;
    }
  }

  /**
   * 获取指定位置的正确答案
   * 从 SudokuBoard 获取答案，避免静态引入 JSON 配置
   */
  private getCorrectAnswer(row: number, col: number): number | null {
    try {
      const cellData = this.sudokuBoard.getCellData(row, col);
      return cellData?.solution || null;
    } catch (error) {
      console.error('[TwoStepGuideController] 获取正确答案失败:', error);
      return null;
    }
  }

  /**
   * 日志输出
   */
  private log(message: string, data?: any): void {
    if (!this.context.config.debugMode) {
      return;
    }

    if (data !== undefined) {
      console.log(message, data);
      return;
    }

    console.log(message);
  }
}
