/**
 * 数独游戏核心类
 * 
 * "你也过不了第二关"数独游戏的核心逻辑控制器
 * 整合配置加载、验证算法、状态管理等组件
 * 提供统一的游戏控制接口
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import {
  GameLevel,
  SudokuGrid,
  CellPosition,
  CellData,
  CellState,
  ValidationResult,
  GameState,
  GameStats,
  GameEventType,
  GameConfig,
  LevelConfig,
  GameMove
} from '../types/GameTypes';

import { ConfigLoader, configLoader } from './ConfigLoader';
import { SudokuValidator } from './SudokuValidator';
import { GameStateManager, gameStateManager } from './GameState';
import { EventBus } from '../EventBus';

/**
 * 游戏初始化选项
 */
export interface GameInitOptions {
  /** 是否自动开始 */
  autoStart?: boolean;
  /** 初始关卡 */
  initialLevel?: GameLevel;
  /** 是否启用教程 */
  enableTutorial?: boolean;
}

/**
 * 数独游戏核心类
 */
export class SudokuGame {
  private configLoader: ConfigLoader;
  private stateManager: GameStateManager;
  private gameConfig: GameConfig | null = null;
  private currentGrid: SudokuGrid = [];
  private solutionGrid: SudokuGrid = [];
  private puzzleGrid: SudokuGrid = [];
  private cellDataGrid: CellData[][] = [];
  private moveHistory: GameMove[] = [];
  private isInitialized: boolean = false;

  /**
   * 构造函数
   */
  constructor() {
    this.configLoader = configLoader;
    this.stateManager = gameStateManager;
    this.setupEventListeners();
  }

  /**
   * 初始化游戏
   * @param options 初始化选项
   */
  public async initialize(options: GameInitOptions = {}): Promise<void> {
    try {
      
      
      
      // 加载游戏配置
      
      this.gameConfig = await this.configLoader.loadConfig();
      

      // 设置初始关卡
      if (options.initialLevel) {
        
        this.stateManager.updateState({ currentLevel: options.initialLevel });
      }

      // 初始化当前关卡
      const currentLevel = this.stateManager.getStateValue('currentLevel');
      
      await this.initializeLevel(currentLevel);
      

      this.isInitialized = true;
      

      // 自动开始游戏
      if (options.autoStart) {
        
        this.startGame();
      }
      
      
    } catch (error) {
      console.error('[ERROR][SudokuGame] 游戏初始化失败:', error);
      throw error;
    }
  }

  /**
   * 开始游戏
   */
  public startGame(): void {
    if (!this.isInitialized) {
      throw new Error('游戏尚未初始化，请先调用 initialize()');
    }

    this.stateManager.startGame();
  }

  /**
   * 暂停游戏
   */
  public pauseGame(): void {
    this.stateManager.pauseGame();
  }

  /**
   * 恢复游戏
   */
  public resumeGame(): void {
    this.stateManager.resumeGame();
  }

  /**
   * 重置游戏
   * @param keepLevel 是否保持当前关卡
   */
  public async resetGame(keepLevel: boolean = false): Promise<void> {
    this.stateManager.resetGame(keepLevel);
    this.moveHistory = [];
    
    const currentLevel = this.stateManager.getStateValue('currentLevel');
    await this.initializeLevel(currentLevel);
  }

  /**
   * 初始化指定关卡
   * @param level 关卡编号
   */
  public async initializeLevel(level: GameLevel): Promise<void> {
    
    
    if (!this.gameConfig) {
      console.error(`[ERROR][SudokuGame] 游戏配置尚未加载`);
      throw new Error('游戏配置尚未加载');
    }

    
    const levelConfig = this.configLoader.getLevelConfig(level);
    console.log(`[DEBUG][SudokuGame] 关卡配置:`, {
      description: levelConfig.description,
      initialGridSize: `${levelConfig.initialGrid.length}x${levelConfig.initialGrid[0]?.length || 0}`,
      solutionGridSize: `${levelConfig.solution.length}x${levelConfig.solution[0]?.length || 0}`
    });
    
    // 克隆网格数据
    
    this.currentGrid = this.cloneGrid(levelConfig.initialGrid);
    this.solutionGrid = this.cloneGrid(levelConfig.solution);
    this.puzzleGrid = this.cloneGrid(levelConfig.initialGrid);
    
    
    
    // 创建单元格数据
    
    this.cellDataGrid = this.configLoader.createInitialCellData(level);
    

    // 更新状态
    
    this.stateManager.updateState({
      currentLevel: level,
      levelCompleted: false,
      selectedNumber: 0,
      selectedCell: null
    });
    
    
  }

  /**
   * 处理单元格点击
   * @param row 行索引
   * @param col 列索引
   */
  public handleCellClick(row: number, col: number): void {
    if (!this.isValidPosition(row, col)) {
      console.warn(`无效的单元格位置: (${row}, ${col})`);
      return;
    }

    const cellData = this.cellDataGrid[row][col];
    
    // 不能点击预设数字的单元格
    if (cellData.isPreset) {
      return;
    }

    // 更新选中状态
    this.stateManager.selectCell({ row, col });

    // 如果有选中的数字，尝试填入
    const selectedNumber = this.stateManager.getStateValue('selectedNumber');
    if (selectedNumber > 0) {
      this.fillNumber(row, col, selectedNumber);
    }
  }

  /**
   * 处理数字选择
   * @param number 选择的数字 (1-9)
   */
  public handleNumberSelect(number: number): void {
    // 移除数字范围验证，允许任何数字1-9
    // 不再限制数字范围，让用户可以选择任何数字
    if (number < 1 || number > 9) {
      
      // 仍然需要基本的边界检查，但不再作为错误处理
      if (!Number.isInteger(number)) {
        return;
      }
    }

    this.stateManager.selectNumber(number);

    // 如果有选中的单元格，尝试填入
    const selectedCell = this.stateManager.getStateValue('selectedCell');
    if (selectedCell) {
      this.fillNumber(selectedCell.row, selectedCell.col, number);
    }
  }

  /**
   * 填入数字
   * @param row 行索引
   * @param col 列索引
   * @param value 要填入的数字
   */
  public fillNumber(row: number, col: number, value: number): void {
    
    
    if (!this.isValidPosition(row, col)) {
      console.warn(`[WARN][SudokuGame] 无效位置 [${row}, ${col}]`);
      return;
    }

    const cellData = this.cellDataGrid[row][col];
    console.log(`[DEBUG][SudokuGame] 单元格数据 [${row}, ${col}]:`, {
      currentValue: cellData.value,
      solution: cellData.solution,
      isPreset: cellData.isPreset,
      state: cellData.state
    });
    
    // 不能修改预设数字
    if (cellData.isPreset) {
      console.warn(`[WARN][SudokuGame] 尝试修改预设数字 [${row}, ${col}]`);
      return;
    }

    // 🔑 极简验证：直接对比solution答案，不做其他任何验证
    // 只要位置为空，就允许用户放置任何数字（1-9）
    
    
    // 基本的边界检查（这是必要的，防止程序崩溃）
    if (!this.currentGrid[row] || this.currentGrid[row][col] === undefined) {
      console.warn(`[WARN][SudokuGame] 位置无效: [${row}, ${col}]`);
      return;
    }
    
    // 检查位置是否为空（这个检查是合理的）
    if (this.currentGrid[row][col] !== 0) {
      
      // 仍然触发事件，让UI知道这个位置不能放置
      EventBus.emit('validationFailed', {
        position: { row, col },
        value,
        validation: {
          isValid: false,
          message: '该位置已有数字'
        },
        timestamp: Date.now()
      });
      return;
    }
    
    // 🔑 核心逻辑：只对比solution答案
    const isCorrect = value === cellData.solution;
    console.log(`[DEBUG][SudokuGame] 📊 答案对比:`, {
      userValue: value,
      correctAnswer: cellData.solution,
      isCorrect: isCorrect ? '✅ 正确' : '❌ 错误'
    });
    
    // 允许任何数字放置，即使答案错误（提供更好的游戏体验）
    
    // 创建移动记录
    const move: GameMove = {
      position: { row, col },
      value,
      timestamp: Date.now(),
      isCorrect,
      validation: {
        isValid: true, // 允许放置
        message: isCorrect ? '答案正确' : '答案不正确'  // 简化错误提示
      }
    };

    // 更新网格和单元格数据
    
    this.currentGrid[row][col] = value;
    cellData.value = value;
    cellData.state = isCorrect ? CellState.CORRECT : CellState.ERROR;

    // 保存移动历史
    this.moveHistory.push(move);

    // 更新游戏状态
    if (isCorrect) {
      
      this.stateManager.handleCorrectMove(
        { row, col },
        value,
        this.currentGrid,
        this.solutionGrid,
        this.puzzleGrid
      );
    } else {
      
      this.stateManager.handleErrorMove({ row, col }, value);
    }

    // 清除选择状态
    this.stateManager.updateState({
      selectedNumber: 0,
      selectedCell: null
    });

    // 检查关卡完成
    
    this.checkLevelCompletion();
  }

  /**
   * 撤销上一步操作
   * @returns boolean 是否成功撤销
   */
  public undoMove(): boolean {
    if (this.moveHistory.length === 0) {
      return false;
    }

    const lastMove = this.moveHistory.pop()!;
    const { row, col } = lastMove.position;
    
    // 恢复网格状态
    this.currentGrid[row][col] = 0;
    const cellData = this.cellDataGrid[row][col];
    cellData.value = 0;
    cellData.state = CellState.EMPTY;

    // 恢复分数
    if (lastMove.isCorrect) {
      this.stateManager.updateScore(-this.stateManager.getScoreConfig().correctScore, 'undo_correct');
    } else {
      this.stateManager.updateScore(-this.stateManager.getScoreConfig().errorScore, 'undo_error');
    }

    return true;
  }

  /**
   * 获取提示
   * @returns CellPosition | null 建议的下一步位置
   */
  public getHint(): CellPosition | null {
    const emptyCells = SudokuValidator.getEmptyCells(this.currentGrid);
    
    if (emptyCells.length === 0) {
      return null;
    }

    // 寻找只有一个可能数字的空格
    for (const cell of emptyCells) {
      const availableNumbers = SudokuValidator.getAvailableNumbers(
        this.currentGrid, 
        cell.row, 
        cell.col
      );
      
      if (availableNumbers.length === 1) {
        return cell;
      }
    }

    // 返回第一个空格作为提示
    return emptyCells[0];
  }

  /**
   * 切换关卡
   * @param level 目标关卡
   */
  public async switchLevel(level: GameLevel): Promise<void> {
    this.stateManager.switchToLevel(level);
    await this.initializeLevel(level);
    this.moveHistory = [];
  }

  /**
   * 获取当前游戏状态
   * @returns GameState
   */
  public getGameState(): GameState {
    return this.stateManager.getState();
  }

  /**
   * 获取游戏统计
   * @returns GameStats
   */
  public getGameStats(): GameStats {
    return this.stateManager.getGameStats();
  }

  /**
   * 获取当前关卡配置
   * @returns LevelConfig
   */
  public getCurrentLevelConfig(): LevelConfig {
    const currentLevel = this.stateManager.getStateValue('currentLevel');
    const levelConfig = this.configLoader.getLevelConfig(currentLevel);
    return levelConfig;
  }

  /**
   * 获取当前网格
   * @returns SudokuGrid
   */
  public getCurrentGrid(): SudokuGrid {
    return this.cloneGrid(this.currentGrid);
  }

  /**
   * 获取解答网格
   * @returns SudokuGrid
   */
  public getSolutionGrid(): SudokuGrid {
    return this.cloneGrid(this.solutionGrid);
  }

  /**
   * 获取单元格数据网格
   * @returns CellData[][]
   */
  public getCellDataGrid(): CellData[][] {
    return this.cellDataGrid.map(row => 
      row.map(cell => ({ ...cell }))
    );
  }

  /**
   * 获取指定单元格数据
   * @param row 行索引
   * @param col 列索引
   * @returns CellData | null
   */
  public getCellData(row: number, col: number): CellData | null {
    const rowData = this.cellDataGrid[row];
    if (!rowData) {
      return null;
    }

    const cell = rowData[col];
    return cell ? { ...cell } : null;
  }

  /**
   * 获取移动历史
   * @returns GameMove[]
   */
  public getMoveHistory(): GameMove[] {
    return [...this.moveHistory];
  }

  /**
   * 获取与指定位置相关的单元格
   * @param row 行索引
   * @param col 列索引
   * @returns CellPosition[]
   */
  public getRelatedCells(row: number, col: number): CellPosition[] {
    return SudokuValidator.getRelatedCells(this.currentGrid, row, col);
  }

  /**
   * 获取包含指定数字的单元格
   * @param value 数字值
   * @returns CellPosition[]
   */
  public getCellsWithValue(value: number): CellPosition[] {
    return SudokuValidator.getCellsWithValue(this.currentGrid, value);
  }

  /**
   * 检查游戏是否已初始化
   * @returns boolean
   */
  public isGameInitialized(): boolean {
    return this.isInitialized;
  }

  /**
   * 添加事件监听器
   * @param event 事件名称
   * @param callback 回调函数
   */
  public addEventListener(event: string, callback: Function): void {
    this.stateManager.addEventListener(event, callback);
  }

  /**
   * 移除事件监听器
   * @param event 事件名称
   * @param callback 回调函数
   */
  public removeEventListener(event: string, callback: Function): void {
    this.stateManager.removeEventListener(event, callback);
  }

  /**
   * 检查关卡完成
   */
  private checkLevelCompletion(): void {
    const isComplete = SudokuValidator.isGridComplete(this.currentGrid);
    
    if (isComplete) {
      this.stateManager.completeCurrentLevel();
    }
  }

  /**
   * 检查位置是否有效
   * @param row 行索引
   * @param col 列索引
   * @returns boolean
   */
  private isValidPosition(row: number, col: number): boolean {
    return (
      row >= 0 && row < this.currentGrid.length &&
      col >= 0 && col < this.currentGrid[0].length
    );
  }

  /**
   * 克隆网格
   * @param grid 原始网格
   * @returns SudokuGrid
   */
  private cloneGrid(grid: SudokuGrid): SudokuGrid {
    return grid.map(row => [...row]);
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 监听游戏状态变化
    this.stateManager.addEventListener('stateChange', (change: any) => {
      // 状态变化处理
    });

    // 监听自动跳转
    this.stateManager.addEventListener(GameEventType.AUTO_REDIRECT, (event: any) => {
      // 这里可以触发跳转到应用商店等操作
    });

    // 监听分数更新
    this.stateManager.addEventListener(GameEventType.SCORE_UPDATE, (event: any) => {
      // 分数更新处理
    });
  }
}

/**
 * 导出游戏实例创建函数
 */
export function createSudokuGame(): SudokuGame {
  return new SudokuGame();
}

/**
 * 默认游戏实例
 */
export const sudokuGame = new SudokuGame();
