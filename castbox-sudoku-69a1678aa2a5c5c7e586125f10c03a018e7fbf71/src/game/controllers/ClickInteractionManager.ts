/**
 * 点击交互管理器
 * 
 * 负责管理数独游戏的点击交互流程
 * 支持Cell-First和Number-First两种交互模式
 * 协调格子选中、数字选中和放置验证
 * 
 * @author 开发者
 * @date 2025-09-12
 */

import { Scene } from 'phaser';
import { CellPosition, GameLevel, HighlightType } from '../types/GameTypes';
import {
  ClickInteractionMode,
  ClickInteractionState,
  ClickInteractionEventType,
  ClickInteractionManagerConfig,
  DEFAULT_CLICK_INTERACTION_CONFIG,
  PlacementValidationResult,
  InteractionRecord
} from '../types/ClickInteractionTypes';
import { SelectionStateManager } from '../managers/SelectionStateManager';
import { SudokuBoard } from '../components/SudokuBoard';
import { NumberPanel } from '../components/NumberPanel';
import { SudokuGame } from '../logic/SudokuGame';
import { SudokuValidator } from '../logic/SudokuValidator';
import { ConfigLoader } from '../logic/ConfigLoader';
import { EventBus } from '../EventBus';
import { HighlightSystem } from '../components/HighlightSystem';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { FeedbackController } from './FeedbackController';
import { AudioSystem, SoundTrigger } from '../audio/AudioSystem';

/**
 * 点击交互管理器类
 */
export class ClickInteractionManager {
  private scene: Scene;
  private sudokuBoard: SudokuBoard;
  private numberPanel?: NumberPanel;
  private sudokuGame: SudokuGame;
  private selectionManager: SelectionStateManager;
  private highlightSystem?: HighlightSystem;
  private twoStepGuideController?: TwoStepGuideController;
  private feedbackController?: FeedbackController;
  private audioSystem?: AudioSystem;
  
  // 配置
  private config: ClickInteractionManagerConfig;
  
  // 当前状态
  private state: ClickInteractionState;
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();
  
  // 是否启用
  private isEnabled: boolean = true;
  
  // 防重复计数
  private lastErrorKey: string = '';
  private lastErrorTime: number = 0;
  
  /**
   * 构造函数
   */
  constructor(
    scene: Scene,
    sudokuBoard: SudokuBoard,
    sudokuGame: SudokuGame,
    config?: Partial<ClickInteractionManagerConfig>,
    feedbackController?: FeedbackController,
    audioSystem?: AudioSystem
  ) {
    this.scene = scene;
    this.sudokuBoard = sudokuBoard;
    this.sudokuGame = sudokuGame;
    this.config = { ...DEFAULT_CLICK_INTERACTION_CONFIG, ...config };
    this.feedbackController = feedbackController;
    this.audioSystem = audioSystem;
    
    // 初始化选中状态管理器
    this.selectionManager = SelectionStateManager.getInstance({
      selectionTimeout: 0, // 设置为0表示不超时，禁用超时清除逻辑
      autoClearOnTimeout: false, // 禁用自动清除超时选中
      allowReselect: false,
      autoClearOnNewSelection: true
    });
    
    // 初始化状态
    this.state = this.createInitialState();
    
    // 设置事件监听
    this.setupEventListeners();
    
    
  }
  
  /**
   * 创建初始状态
   */
  private createInitialState(): ClickInteractionState {
    return {
      selectedCell: null,
      selectedNumber: null,
      interactionMode: this.config.defaultMode,
      isWaitingForNumber: false,
      isWaitingForCell: false,
      isProcessing: false,
      lastCellClickTime: 0,
      lastNumberClickTime: 0,
      selectionStartTime: 0,
      interactionHistory: []
    };
  }
  
  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 监听选中状态变化事件
    this.selectionManager.addEventListener(
      ClickInteractionEventType.CELL_SELECTED,
      this.onCellSelected.bind(this)
    );
    
    this.selectionManager.addEventListener(
      ClickInteractionEventType.CELL_DESELECTED,
      this.onCellDeselected.bind(this)
    );
    
    this.selectionManager.addEventListener(
      ClickInteractionEventType.NUMBER_SELECTED,
      this.onNumberSelected.bind(this)
    );
    
    this.selectionManager.addEventListener(
      ClickInteractionEventType.NUMBER_DESELECTED,
      this.onNumberDeselected.bind(this)
    );
    
    this.selectionManager.addEventListener(
      ClickInteractionEventType.SELECTION_TIMEOUT,
      this.onSelectionTimeout.bind(this)
    );
  }
  
  /**
   * 设置数字面板
   */
  public setNumberPanel(numberPanel: NumberPanel): void {
    this.numberPanel = numberPanel;
    
  }
  
  /**
   * 设置高亮系统
   */
  public setHighlightSystem(highlightSystem: HighlightSystem): void {
    this.highlightSystem = highlightSystem;
    
  }
  
  /**
   * 设置两步式引导控制器
   */
  public setTwoStepGuideController(controller: TwoStepGuideController): void {
    this.twoStepGuideController = controller;
    
  }
  
  /**
   * 设置反馈控制器
   */
  public setFeedbackController(controller: FeedbackController): void {
    this.feedbackController = controller;
    
  }
  
  /**
   * 处理格子点击
   * @param position 格子位置
   */
  public handleCellClick(position: CellPosition): void {
    if (!this.isEnabled || this.state.isProcessing) {
      
      return;
    }
    
    // 防抖检查 - 避免重复触发（在最前面检查）
    const now = Date.now();
    if (now - this.state.lastCellClickTime < 100) {
      console.log('[ClickInteractionManager] 防抖：忽略100ms内的重复点击');
      return;
    }
    
    // 立即更新时间戳，防止后续逻辑中的异步操作导致时间戳未更新
    this.state.lastCellClickTime = now;
    
    // 通知两步式引导控制器
    if (this.twoStepGuideController) {
      this.twoStepGuideController.handleCellClick(position);
    }
    
    // 记录交互
    this.recordInteraction('cell-click', { cellPosition: position });
    
    // 根据交互模式处理
    if (this.state.interactionMode === ClickInteractionMode.CELL_FIRST) {
      this.handleCellFirstMode(position);
    } else {
      this.handleNumberFirstMode(position);
    }
  }
  
  /**
   * 处理数字点击
   * @param number 数字值（1-9）
   */
  public handleNumberClick(number: number): void {
    if (!this.isEnabled || this.state.isProcessing) {
      
      return;
    }
    
    
    
    // 通知两步式引导控制器
    if (this.twoStepGuideController) {
      this.twoStepGuideController.handleNumberClick(number);
    }
    
    // 记录交互
    this.recordInteraction('number-click', { numberValue: number });
    
    // 根据交互模式处理
    if (this.state.interactionMode === ClickInteractionMode.CELL_FIRST) {
      this.handleCellFirstModeNumber(number);
    } else {
      this.handleNumberFirstModeNumber(number);
    }
    
    // 更新时间戳
    this.state.lastNumberClickTime = Date.now();
  }
  
  /**
   * Cell-First模式下处理格子点击
   */
  private handleCellFirstMode(position: CellPosition): void {
    // 验证格子是否可选
    const validation = this.validateCellSelection(position);
    
    if (!validation.canPlace) {
      // 如果格子不可选（已填入数字或预设数字），只高亮相同数字的格子背景
      // 不修改数字样式
      
      // 先清除之前选中的空格状态（如果存在）
      // 这样用户点击已填写的数字时，之前的空格选中状态会被重置
      if (this.state.selectedCell && this.state.isWaitingForNumber) {
        // 清除格子选中状态
        this.selectionManager.setSelectedCell(null, this.state.interactionMode);
        const previousCell = this.state.selectedCell;
        this.state.selectedCell = null;
        this.state.isWaitingForNumber = false;
        
        // 清除格子选中视觉效果
        this.sudokuBoard.setCellSelected?.(previousCell.row, previousCell.col, false);
      }
      
      // 然后高亮相同数字（使用 setTimeout 确保在 updateHighlights 之后执行）
      const cellData = this.sudokuBoard.getCellData(position.row, position.col);
      if (cellData && cellData.value > 0) {
        // 延迟执行高亮，确保在清除选中状态触发的 updateHighlights 之后执行
        setTimeout(() => {
          // 直接更新棋盘的高亮，但不设置选中状态（不修改数字样式）
          this.sudokuBoard.highlightSameNumbersOnly(cellData.value);
        }, 0);
      }
      
      // 播放选中音效
      this.playSelectionSound();
      return;
    }
    
    // 设置选中格子（空格子，等待填数字）
    const success = this.selectionManager.setSelectedCell(position, this.state.interactionMode);
    if (success) {
      this.state.selectedCell = position;
      this.state.isWaitingForNumber = true;
      this.state.isWaitingForCell = false;
      this.state.selectionStartTime = Date.now();
      
      // 显示格子选中效果
      this.showCellSelectionVisual(position);
      
      // 播放选中音效
      this.playSelectionSound();
      
      
    }
  }
  
  /**
   * Cell-First模式下处理数字点击
   */
  private handleCellFirstModeNumber(number: number): void {
    // 检查是否有选中的格子
    if (!this.state.selectedCell || !this.state.isWaitingForNumber) {
      // 如果没有选中的格子，清除之前的选中状态
      // 这样可以重置之前可能残留的选中状态
      this.clearSelection();
      return;
    }
    
    // 保存当前选中的格子位置
    const selectedCell = this.state.selectedCell;
    
    // 尝试放置数字
    this.attemptPlacement(selectedCell, number);
    
    // 注意：选中状态的清除由 handleSuccessfulPlacement 和 handleFailedPlacement 处理
    // 这里不需要手动清除，以保持失败重试的逻辑
  }
  
  /**
   * Number-First模式下处理格子点击
   */
  private handleNumberFirstMode(position: CellPosition): void {
    // 如果有选中的数字，尝试放置
    if (this.state.selectedNumber && this.state.isWaitingForCell) {
      this.attemptPlacement(position, this.state.selectedNumber);
    } else {
      // 否则选中格子（类似Cell-First模式）
      this.handleCellFirstMode(position);
    }
  }
  
  /**
   * Number-First模式下处理数字点击
   */
  private handleNumberFirstModeNumber(number: number): void {
    // 设置选中数字
    const success = this.selectionManager.setSelectedNumber(number, this.state.interactionMode);
    if (success) {
      this.state.selectedNumber = number;
      this.state.isWaitingForCell = true;
      this.state.isWaitingForNumber = false;
      this.state.selectionStartTime = Date.now();
      
      // 显示数字选中效果
      this.showNumberSelectionVisual(number);
      
      // 显示可放置位置提示
      this.showAvailableCells(number);
      
      // 播放选中音效
      this.playSelectionSound();
      
      
    }
  }
  
  /**
   * 尝试放置数字到格子
   */
  private attemptPlacement(position: CellPosition, number: number): void {
    
    
    // 标记正在处理
    this.state.isProcessing = true;
    
    // 验证放置
    const validation = this.validatePlacement(position, number);
    
    if (validation.canPlace) {
      // 成功放置
      this.handleSuccessfulPlacement(position, number, validation.isCorrect!);
    } else {
      // 放置失败
      this.handleFailedPlacement(position, number, validation.reason!);
    }
    
    // 清除处理标记
    this.state.isProcessing = false;
  }
  
  /**
   * 处理成功放置
   */
  private handleSuccessfulPlacement(position: CellPosition, number: number, isCorrect: boolean): void {
    console.log('🔍 [诊断-handleSuccessfulPlacement] 成功放置:', { position, number, isCorrect });
    
    // 🆕 添加径向闪烁效果和幽灵数字动画（仅在正确时）
    if (isCorrect && this.feedbackController) {
      // 计算单元格中心坐标（屏幕坐标）
      const cellCenter = this.calculateCellCenterPosition(position);
      
      
      
      // 调用闪烁效果
      this.feedbackController.createRadialFlash(cellCenter.x, cellCenter.y);
      
      // 🆕 获取数字的实际缩放值（从棋盘获取）
      const numberScale = this.getNumberScaleFromBoard();
      
      this.feedbackController.createGhostNumber(number, cellCenter.x, cellCenter.y, numberScale);
    } else if (isCorrect && !this.feedbackController) {
      console.warn('[ClickInteractionManager] ⚠️ feedbackController not available, skipping visual effects');
    }
    
    // 发送放置成功事件
    EventBus.emit(ClickInteractionEventType.CLICK_PLACEMENT_SUCCESS, {
      cellPosition: position,
      numberValue: number,
      isCorrect
    });
    
    // 更新棋盘显示并播放填充动画
    this.sudokuBoard.fillNumber(position.row, position.col, number, isCorrect, { animate: true });
    
    // 更新游戏状态
    console.log('🔍 [诊断-handleSuccessfulPlacement] 调用 sudokuGame.fillNumber');
    this.sudokuGame.fillNumber(position.row, position.col, number);
    
    // 直接播放音效
    if (this.audioSystem) {
      this.audioSystem.playSound(isCorrect ? SoundTrigger.CORRECT : SoundTrigger.ERROR, { volume: 1 });
    }
    
    // 记录交互
    this.recordInteraction('placement', {
      cellPosition: position,
      numberValue: number,
      isValid: true
    }, 'success');
    
    // 清除选中状态
    this.clearSelection();
  }
  
  /**
   * 处理失败放置
   */
  private handleFailedPlacement(position: CellPosition, number: number, reason: string): void {
    
    
    // 发送放置失败事件
    EventBus.emit(ClickInteractionEventType.CLICK_PLACEMENT_FAILED, {
      cellPosition: position,
      numberValue: number,
      reason
    });
    
    // 对于规则校验失败，播放格子的错误动画反馈
    if (reason === 'rule-violation') {
      this.sudokuBoard.playCellErrorAnimation(position.row, position.col, number).catch(error => {
        console.error('[ClickInteractionManager] 播放错误动画失败:', error);
      });
    }
    
    const isRuleViolation = reason === 'rule-violation';
    this.playErrorFeedback(isRuleViolation ? 'placed-error' : 'error');
    
    // 🔧 非破坏性插入：当规则违反时，直接增加错误计数（不调用handleErrorMove避免重复动画）
    // 使用防重复机制：记录最后一次处理的位置和数字，避免重复计数
    if (isRuleViolation) {
      const errorKey = `${position.row},${position.col},${number}`;
      const now = Date.now();
      
      // 检查是否是同一个错误的重复调用（500ms内的相同位置和数字）
      if (!this.lastErrorKey || this.lastErrorKey !== errorKey || (now - this.lastErrorTime > 500)) {
        this.lastErrorKey = errorKey;
        this.lastErrorTime = now;
        
        const stateManager = (this.sudokuGame as any).stateManager;
        if (stateManager) {
          const GameLevel = { LEVEL_1: 1, LEVEL_2: 2 }; // 临时定义，避免导入
          const currentLevel = stateManager.getStateValue('currentLevel');
          
          // 只在第二关计数
          if (currentLevel === GameLevel.LEVEL_2) {
            const currentErrorCount = stateManager.getStateValue('level2ErrorCount') || 0;
            const newErrorCount = currentErrorCount + 1;
            
            // 更新错误计数
            stateManager.updateState({
              level2ErrorCount: newErrorCount
            });
            
            console.log(`[下载触发] 第二关错误次数: ${newErrorCount}`);
            
            // 检查是否应该触发下载
            if (stateManager.checkDownloadTrigger) {
              stateManager.checkDownloadTrigger();
            }
          }
        }
      } else {
        console.log(`[防重复] 跳过重复的错误计数: ${errorKey}`);
      }
    }
    
    // 记录交互
    this.recordInteraction('placement', {
      cellPosition: position,
      numberValue: number,
      isValid: false
    }, 'failed');
    
    // 根据失败原因决定是否保持选中
    if (reason === 'cell-occupied' || reason === 'cell-preset') {
      // 格子不可用，清除选中
      this.clearSelection();
    } else {
      // 其他原因，保持选中状态让用户重试
      
    }
  }
  
  /**
   * 验证格子是否可选
   */
  private validateCellSelection(position: CellPosition): PlacementValidationResult {
    try {
      // 获取当前网格
      const currentGrid = this.sudokuGame.getCurrentGrid();
      if (!currentGrid) {
        return { canPlace: false, reason: 'invalid-number' };
      }
      
      // 检查格子是否为空
    const isEmpty = SudokuValidator.isEmpty(currentGrid, position.row, position.col);
    if (!isEmpty) {
      const cellData = this.sudokuGame.getCellData(position.row, position.col);

      // 如果数独核心判断为占用，但棋盘数据仍然显示可填，进行一次兜底校正
      const boardGrid = this.sudokuBoard.getCurrentGrid();
      const boardValue = boardGrid?.[position.row]?.[position.col];
      const boardCanFill = this.sudokuBoard.canFillCell(position.row, position.col);

      if (boardCanFill && boardValue === 0 && (!cellData || cellData.value === 0)) {
        console.warn('[ClickInteractionManager] ⚠️ 核心网格与棋盘状态不一致，使用棋盘数据兜底允许选中', {
          position,
          sudokuGridValue: currentGrid?.[position.row]?.[position.col],
          boardValue,
          cellData
        });
        return { canPlace: true };
      }

      // 检查是否是预设格子
      if (cellData?.isPreset) {
        console.warn('[ClickInteractionManager] 目标格子是预设格子，无法选中:', {
          position,
          cellData
        });
        return { canPlace: false, reason: 'cell-preset' };
      }

      console.warn('[ClickInteractionManager] 目标格子已被占用，无法选中:', {
        position,
        cellData,
        gridValue: currentGrid?.[position.row]?.[position.col]
      });
      return { canPlace: false, reason: 'cell-occupied' };
    }
      
      return { canPlace: true };
    } catch (error) {
      console.error('[ClickInteractionManager] 验证格子选择失败:', error);
      return { canPlace: false, reason: 'invalid-number' };
    }
  }
  
  /**
   * 验证放置是否有效（复用DragHandler的逻辑）
   */
  private validatePlacement(position: CellPosition, number: number): PlacementValidationResult {
    try {
      // 获取当前网格
      const currentGrid = this.sudokuGame.getCurrentGrid();
      if (!currentGrid) {
        return { canPlace: false, reason: 'invalid-number' };
      }
      
      // 检查位置是否为空
      if (!SudokuValidator.isEmpty(currentGrid, position.row, position.col)) {
        const cellData = this.sudokuGame.getCellData(position.row, position.col);
        if (cellData?.isPreset) {
          return { canPlace: false, reason: 'cell-preset' };
        }
        return { canPlace: false, reason: 'cell-occupied' };
      }
      
      // 从ConfigLoader获取正确答案
      const configLoader = ConfigLoader.getInstance();
      const boardType = this.sudokuBoard.getBoardType();
      const currentLevel = (boardType === '3x3' || boardType === '4x4') ? GameLevel.LEVEL_1 : GameLevel.LEVEL_2;
      const correctAnswer = configLoader.getCorrectAnswer(currentLevel, position.row, position.col);
      
      // 对比放置的数字与答案
      const isCorrect = number === correctAnswer;
      
      console.log('[ClickInteractionManager] 验证数字放置:', {
        position: `[${position.row}, ${position.col}]`,
        placedNumber: number,
        correctAnswer: correctAnswer,
        isCorrect: isCorrect ? '✅ 正确' : '❌ 错误'
      });
      
      // 只有答案正确才允许放置
      if (!isCorrect) {
        return { canPlace: false, reason: 'rule-violation', isCorrect: false };
      }
      
      return { canPlace: true, isCorrect: true };
      
    } catch (error) {
      console.error('[ClickInteractionManager] 验证放置失败:', error);
      return { canPlace: false, reason: 'invalid-number' };
    }
  }
  
  /**
   * 计算单元格中心位置（世界坐标）
   * 用于径向闪烁效果
   */
  private calculateCellCenterPosition(targetCell: CellPosition): { x: number; y: number } {
    try {
      const center = this.sudokuBoard.getCellWorldCenter(targetCell.row, targetCell.col);
      
      if (!center) {
        throw new Error('无法获取单元格中心点');
      }
      
      
      
      return center;
    } catch (error) {
      console.error(`[ClickInteractionManager] 计算单元格中心位置失败:`, error);
      // 返回默认位置
      return { x: this.sudokuBoard.x, y: this.sudokuBoard.y };
    }
  }
  
  /**
   * 显示格子选中视觉效果
   */
  private showCellSelectionVisual(position: CellPosition): void {
    if (!this.config.enableVisualFeedback) return;
    
    // 只使用 SudokuBoard 内置高亮系统
    this.sudokuBoard.setCellSelected?.(position.row, position.col, true);
    
    
  }
  
  /**
   * 显示数字选中视觉效果
   */
  private showNumberSelectionVisual(number: number): void {
    if (!this.config.enableVisualFeedback) return;
    
    // 调用数字面板的选中方法
    this.numberPanel?.setNumberSelected?.(number, true);
    
    
  }
  
  /**
   * 显示可放置的格子
   */
  private showAvailableCells(number: number): void {
    if (!this.config.enableVisualFeedback) return;
    if (!this.config.visualConfig.availableHints.showAvailableCells.enabled) return;
    
    // 获取当前网格
    const currentGrid = this.sudokuGame.getCurrentGrid();
    if (!currentGrid) return;
    
    // 查找所有可放置该数字的空格子
    const gridSize = currentGrid.length;
    const availableCells: CellPosition[] = [];
    
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        if (SudokuValidator.isEmpty(currentGrid, row, col)) {
          availableCells.push({ row, col });
        }
      }
    }
    
    // 标记每个可用单元格（使用 SudokuBoard 的高亮方法）
    if (availableCells.length > 0) {
      for (const cell of availableCells) {
        this.sudokuBoard.setHighlight?.(cell.row, cell.col, 'available');
      }
    }
    
    // 移除 HighlightSystem 调用，避免双重高亮冲突
    // if (this.highlightSystem && availableCells.length > 0) {
    //   this.highlightSystem.addHighlightRule({
    //     type: HighlightType.RELATED,
    //     affectedCells: availableCells,
    //     priority: 60
    //   });
    // }
    
    
  }
  
  /**
   * 清除所有选中状态
   */
  public clearSelection(): void {
    
    
    // 清除视觉效果
    if (this.state.selectedCell) {
      this.sudokuBoard.setCellSelected?.(
        this.state.selectedCell.row,
        this.state.selectedCell.col,
        false
      );
    }
    
    if (this.state.selectedNumber) {
      this.numberPanel?.setNumberSelected?.(this.state.selectedNumber, false);
    }
    
    // 清除高亮
    if (this.highlightSystem) {
      this.highlightSystem.clearAllHighlights();
    }
    
    // 清除状态
    this.selectionManager.clearSelection('manual');
    this.state.selectedCell = null;
    this.state.selectedNumber = null;
    this.state.isWaitingForNumber = false;
    this.state.isWaitingForCell = false;
    this.state.selectionStartTime = 0;
  }
  
  /**
   * 切换交互模式
   */
  public switchInteractionMode(mode?: ClickInteractionMode): void {
    if (!this.config.allowModeSwitch) {
      
      return;
    }
    
    const newMode = mode || (
      this.state.interactionMode === ClickInteractionMode.CELL_FIRST
        ? ClickInteractionMode.NUMBER_FIRST
        : ClickInteractionMode.CELL_FIRST
    );
    
    if (newMode === this.state.interactionMode) {
      return;
    }
    
    
    
    // 清除当前选中
    this.clearSelection();
    
    // 更新模式
    this.state.interactionMode = newMode;
    
    // 发送模式改变事件
    EventBus.emit(ClickInteractionEventType.INTERACTION_MODE_CHANGED, {
      mode: newMode
    });
  }
  
  /**
   * 记录交互历史
   */
  private recordInteraction(
    type: InteractionRecord['type'],
    data: InteractionRecord['data'],
    result: InteractionRecord['result'] = 'pending'
  ): void {
    if (!this.config.recordHistory) return;
    
    const record: InteractionRecord = {
      type,
      data,
      timestamp: Date.now(),
      result
    };
    
    this.state.interactionHistory.push(record);
    
    // 限制历史记录大小
    if (this.state.interactionHistory.length > this.config.maxHistorySize) {
      this.state.interactionHistory.shift();
    }
  }
  
  /**
   * 播放选中音效
   */
  private playSelectionSound(): void {
    if (this.config.enableAudioFeedback && this.audioSystem) {
      this.audioSystem.playSound(SoundTrigger.CLICK, { volume: 0.5 });
    }
  }
  
  /**
   * 播放错误反馈
   */
  private playErrorFeedback(soundEvent: 'error' | 'placed-error' = 'error'): void {
    if (this.config.enableAudioFeedback && this.audioSystem) {
      const volume = soundEvent === 'placed-error' ? 0.9 : 0.5;
      // 直接调用 AudioSystem 播放错误音效
      this.audioSystem.playSound(SoundTrigger.ERROR, { volume });
    }
    
    if (this.config.enableHapticFeedback && navigator.vibrate) {
      navigator.vibrate(100);
    }
  }
  
  /**
   * 事件处理：格子被选中
   */
  private onCellSelected(event: any): void {
    
  }
  
  /**
   * 事件处理：格子取消选中
   */
  private onCellDeselected(event: any): void {
    
  }
  
  /**
   * 事件处理：数字被选中
   */
  private onNumberSelected(event: any): void {
    
  }
  
  /**
   * 事件处理：数字取消选中
   */
  private onNumberDeselected(event: any): void {
    
  }
  
  /**
   * 从棋盘获取数字的标准缩放值
   * 尝试从现有数字精灵获取，如果没有则返回默认值
   */
  private getNumberScaleFromBoard(): number {
    try {
      // 尝试从棋盘的任意预设数字中获取 scale
      const gridData = this.sudokuBoard.getGridData();
      
      for (let row = 0; row < gridData.length; row++) {
        for (let col = 0; col < gridData[row].length; col++) {
          const cell = gridData[row][col];
          if (cell.value !== 0) {
            // 找到一个有数字的单元格
            const sprite = this.sudokuBoard.getCellSprite(row, col);
            if (sprite) {
              const scale = sprite.scale;
              
              return scale;
            }
          }
        }
      }
      
      // 如果没有找到任何数字精灵，返回默认值
      console.warn('⚠️ [Click] 未找到任何数字精灵，使用默认缩放值 1.0');
      return 1.0;
    } catch (error) {
      console.error('[ClickInteractionManager] 获取数字缩放值失败:', error);
      return 1.0;
    }
  }
  
  /**
   * 事件处理：选中超时
   */
  private onSelectionTimeout(event: any): void {
    
    this.clearSelection();
  }
  
  /**
   * 启用点击交互
   */
  public enable(): void {
    this.isEnabled = true;
    
  }
  
  /**
   * 禁用点击交互
   */
  public disable(): void {
    this.isEnabled = false;
    this.clearSelection();
    
  }
  
  /**
   * 获取当前状态
   */
  public getState(): ClickInteractionState {
    return { ...this.state };
  }
  
  /**
   * 获取交互历史
   */
  public getInteractionHistory(): InteractionRecord[] {
    return [...this.state.interactionHistory];
  }
  
  /**
   * 重置管理器
   */
  public reset(): void {
    this.clearSelection();
    this.state = this.createInitialState();
    this.selectionManager.reset();
    
  }
  
  /**
   * 销毁管理器
   */
  public destroy(): void {
    this.clearSelection();
    this.eventListeners.clear();
    this.selectionManager.destroy();
    
  }
}
