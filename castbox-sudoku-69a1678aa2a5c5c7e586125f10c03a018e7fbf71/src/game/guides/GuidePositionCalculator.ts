/**
 * 引导位置计算器
 * 
 * 计算引导气泡和手指指向的位置
 * 复用 LayoutManager 的位置计算逻辑
 * 支持横竖屏切换
 * 
 * @author 开发者
 * @date 2025-10-22
 */

import { LayoutManager } from '../managers/LayoutManager';
import { CellPosition, Coordinates, ScreenOrientation, GameLevel } from '../types/GameTypes';
import { SudokuBoard } from '../components/SudokuBoard';
import { GameStateManager } from '../logic/GameState';

/**
 * 位置偏移配置
 */
export interface PositionOffset {
  /** X轴偏移 */
  x: number;
  /** Y轴偏移 */
  y: number;
}

/**
 * 引导位置配置
 */
export interface GuidePositionConfig {
  /** 气泡相对于目标的偏移（横屏） */
  bubbleOffset: PositionOffset;
  /** 手指相对于目标的偏移（横屏） */
  fingerOffset: PositionOffset;
  /** 气泡相对于目标的偏移（竖屏） */
  bubbleOffsetPortrait?: PositionOffset;
  /** 手指相对于目标的偏移（竖屏） */
  fingerOffsetPortrait?: PositionOffset;
  /** 调试模式 */
  debugMode?: boolean;
}

/**
 * 默认位置配置
 */
const DEFAULT_GUIDE_POSITION_CONFIG: GuidePositionConfig = {
  // 横屏模式偏移
  bubbleOffset: { x: 0, y: -80 }, // 气泡在目标上方80像素
  fingerOffset: { x: 0, y: 20 },  // 手指在目标下方20像素
  // 竖屏模式偏移（通常需要更大的偏移以避免遮挡）
  bubbleOffsetPortrait: { x: 0, y: -100 }, // 气泡在目标上方100像素
  fingerOffsetPortrait: { x: 0, y: 30 },   // 手指在目标下方30像素
  debugMode: true // 启用调试模式以便验证位置
};

/**
 * 引导位置计算器类
 */
export class GuidePositionCalculator {
  private layoutManager: LayoutManager;
  private sudokuBoard: SudokuBoard;
  private config: GuidePositionConfig;
  
  // 当前屏幕方向
  private currentOrientation: ScreenOrientation;

  /**
   * 构造函数
   * @param sudokuBoard 数独棋盘实例
   * @param config 位置配置
   */
  constructor(sudokuBoard: SudokuBoard, config?: Partial<GuidePositionConfig>) {
    this.layoutManager = LayoutManager.getInstance();
    this.sudokuBoard = sudokuBoard;
    this.config = { ...DEFAULT_GUIDE_POSITION_CONFIG, ...config };
    this.currentOrientation = this.layoutManager.getOrientation();
    
    // 使用明显的日志输出（不依赖debugMode）
    
    
    
    
    console.log('  位置偏移配置:', {
      bubbleOffset: this.config.bubbleOffset,
      fingerOffset: this.config.fingerOffset,
      bubbleOffsetPortrait: this.config.bubbleOffsetPortrait,
      fingerOffsetPortrait: this.config.fingerOffsetPortrait
    });
    
    this.log('位置计算器初始化完成', this.config);
  }


  /**
   * 获取格子的引导位置
   * @param cell 格子位置
   * @param boardType 棋盘类型
   * @returns 包含气泡位置和手指位置
   */
  public getCellGuidePosition(
    cell: CellPosition,
    boardType: '3x3' | '9x9' = '3x3'
  ): { bubble: Coordinates; finger: Coordinates; target: Coordinates } | null {
    // === 诊断日志：开始计算 ===
    
    
    
    
    
    
    // === 🔍 额外诊断：检查 SudokuBoard 的状态 ===
    
    
    
    
    
    
    
    
    // 直接从 SudokuBoard 获取实际精灵坐标（准确）
    const actualPosition = this.sudokuBoard.getCellSpritePosition(
      cell.row,
      cell.col
    );
    
    if (!actualPosition) {
      console.error('[GuidePositionCalculator] ❌ 无法获取格子精灵坐标');
      return null;
    }
    
    
    
    
    
    // === 🔍 验证坐标合理性 ===
    if (actualPosition.x < 0 || actualPosition.y < 0 ||
        actualPosition.x > 2000 || actualPosition.y > 2000) {
      console.warn('  ⚠️  警告：坐标值可能不正常！');
      console.warn(`    坐标: (${actualPosition.x}, ${actualPosition.y})`);
      console.warn(`    可能原因：`);
      console.warn(`      1. SudokuBoard 位置未正确设置`);
      console.warn(`      2. 在布局更新之前调用`);
      console.warn(`      3. 坐标计算公式错误`);
    }
    
    // 使用实际坐标
    const targetPosition: Coordinates = {
      x: actualPosition.x,
      y: actualPosition.y
    };
    
    // 根据屏幕方向选择偏移配置
    const isPortrait = this.currentOrientation === 'portrait';
    const bubbleOffset = isPortrait && this.config.bubbleOffsetPortrait
      ? this.config.bubbleOffsetPortrait
      : this.config.bubbleOffset;
    const fingerOffset = isPortrait && this.config.fingerOffsetPortrait
      ? this.config.fingerOffsetPortrait
      : this.config.fingerOffset;
    
    // 获取单元格高度，用于调整气泡位置（仅第二关需要）
    const cellHeight = this.sudokuBoard.getCellHeight();
    const currentLevel = GameStateManager.getInstance().getState().currentLevel;
    
    // 只有第二关才向下移动一个网格高度
    const levelOffset = currentLevel === GameLevel.LEVEL_2 ? cellHeight : 0;
    
    // 计算气泡位置
    const bubblePosition: Coordinates = {
      x: targetPosition.x + bubbleOffset.x,
      y: targetPosition.y + bubbleOffset.y + levelOffset
    };
    
    // 计算手指位置（在目标下方）
    const fingerPosition: Coordinates = {
      x: targetPosition.x + fingerOffset.x,
      y: targetPosition.y + fingerOffset.y
    };
    
    // === 诊断日志：完成计算 ===
    
    
    
    
    
    
    
    
    
    
    
    
    this.log('格子引导位置计算完成', {
      cell,
      boardType,
      orientation: this.currentOrientation,
      isPortrait,
      actualSpritePosition: actualPosition,
      target: targetPosition,
      bubble: bubblePosition,
      finger: fingerPosition,
      offsets: {
        bubble: bubbleOffset,
        finger: fingerOffset
      }
    });
    
    return {
      bubble: bubblePosition,
      finger: fingerPosition,
      target: targetPosition
    };
  }


  /**
   * 更新屏幕方向
   * @param orientation 新的屏幕方向
   */
  public updateOrientation(orientation: ScreenOrientation): void {
    this.currentOrientation = orientation;
    this.layoutManager.setOrientation(orientation);
    
    this.log('屏幕方向已更新', orientation);
  }

  /**
   * 获取当前屏幕方向
   */
  public getOrientation(): ScreenOrientation {
    return this.currentOrientation;
  }

  /**
   * 更新配置
   * @param config 新配置
   */
  public updateConfig(config: Partial<GuidePositionConfig>): void {
    Object.assign(this.config, config);
    
    this.log('配置已更新', this.config);
  }

  /**
   * 获取当前配置
   */
  public getConfig(): GuidePositionConfig {
    return { ...this.config };
  }

  /**
   * 日志输出
   */
  private log(message: string, data?: any): void {
    if (this.config.debugMode) {
      if (data !== undefined) {
        
      } else {
        
      }
    }
  }
}