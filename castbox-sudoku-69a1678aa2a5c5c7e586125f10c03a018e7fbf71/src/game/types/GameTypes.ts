/**
 * 游戏类型定义文件
 * 
 * 定义"你也过不了第二关"数独游戏的核心类型接口
 * 包含游戏状态、数独网格、关卡配置等类型定义
 * 
 * @author 开发者
 * @date 2025-08-27
 */

/**
 * 数独网格类型 - 使用二维数组表示
 * 0 表示空格，1-9 表示填入的数字
 */
export type SudokuGrid = number[][];

/**
 * 3x3 数独网格类型（第一关）
 */
export type SudokuGrid3x3 = [
  [number, number, number],
  [number, number, number], 
  [number, number, number]
];

/**
 * 9x9 数独网格类型（第二关）
 */
export type SudokuGrid9x9 = [
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number],
  [number, number, number, number, number, number, number, number, number]
];

/**
 * 游戏关卡枚举
 */
export enum GameLevel {
  LEVEL_1 = 1,
  LEVEL_2 = 2
}

/**
 * 单元格状态枚举
 */
export enum CellState {
  /** 空格状态 */
  EMPTY = 'empty',
  /** 预设数字（不可修改） */
  PRESET = 'preset',
  /** 正确填入 */
  CORRECT = 'correct',
  /** 错误填入 */
  ERROR = 'error',
  /** 选中状态 */
  SELECTED = 'selected'
}

/**
 * 高亮类型枚举
 */
export enum HighlightType {
  /** 选中高亮 */
  SELECTED = 'selected',
  /** 同区域高亮 */
  RELATED = 'related',
  /** 同数字高亮 */
  SAME_NUMBER = 'same_number',
  /** 错误高亮 */
  ERROR = 'error'
}

/**
 * 单元格位置接口
 */
export interface CellPosition {
  /** 行索引 (0-based) */
  row: number;
  /** 列索引 (0-based) */
  col: number;
}

/**
 * 单元格数据接口
 */
export interface CellData {
  /** 单元格位置 */
  position: CellPosition;
  /** 当前值 (0表示空格) */
  value: number;
  /** 正确答案 */
  solution: number;
  /** 单元格状态 */
  state: CellState;
  /** 是否为预设数字 */
  isPreset: boolean;
  /** 高亮类型 */
  highlightType?: HighlightType;
}

/**
 * 关卡配置接口
 */
export interface LevelConfig {
  /** 关卡描述 */
  description: string;
  /** 初始网格（0表示空格） */
  initialGrid: SudokuGrid;
  /** 标准答案 */
  solution: SudokuGrid;
}

/**
 * 游戏配置接口
 */
export interface GameConfig {
  /** 第一关配置 */
  level1: LevelConfig;
  /** 第二关配置 */
  level2: LevelConfig;
}

/**
 * 详细计分信息
 */
export interface ScoreBreakdown {
  /** 玩家填写的格子数 */
  filledCells: number;
  /** 完成的行数 */
  completedRows: number;
  /** 完成的列数 */
  completedCols: number;
  /** 完成的3×3区域数 */
  completedBoxes: number;
  /** 格子得分 */
  cellScore: number;
  /** 行奖励 */
  rowBonus: number;
  /** 列奖励 */
  colBonus: number;
  /** 区域奖励 */
  boxBonus: number;
  /** 总分 */
  total: number;
}

/**
 * 棋盘计分配置
 */
export interface BoardScoringConfig {
  cellScore: number;
  rowBonus: number;
  colBonus: number;
  boxBonus: number;
}

/**
 * 游戏状态接口
 */
export interface GameState {
  /** 当前关卡 */
  currentLevel: GameLevel;
  /** 当前分数 */
  score: number;
  /** 星星数量 */
  stars: number;
  /** 点击计数 */
  clickCount: number;
  /** 游戏是否开始 */
  gameStarted: boolean;
  /** 游戏是否完成 */
  isCompleted: boolean;
  /** 当前关卡是否完成 */
  levelCompleted: boolean;
  /** 教程步骤 */
  tutorialStep: number;
  /** 选中的数字 (1-9, 0表示未选中) */
  selectedNumber: number;
  /** 选中的单元格位置 */
  selectedCell: CellPosition | null;
  /** 游戏开始时间 */
  startTime: number;
  /** 当前时间 */
  currentTime: number;
  /** 第二关开始后的正确填写步数（从第二关开始计数） */
  level2CorrectSteps: number;
  /** 第二关开始后的错误次数（从第二关开始计数） */
  level2ErrorCount: number;
  /** 是否已触发下载（防止重复调用） */
  downloadTriggered: boolean;
}

/**
 * 验证结果接口
 */
export interface ValidationResult {
  /** 是否有效 */
  isValid: boolean;
  /** 错误类型 */
  errorType?: 'row' | 'column' | 'region';
  /** 冲突的单元格位置列表 */
  conflictCells?: CellPosition[];
  /** 错误消息 */
  message?: string;
}

/**
 * 移动操作接口
 */
export interface GameMove {
  /** 移动位置 */
  position: CellPosition;
  /** 填入的数字 */
  value: number;
  /** 移动时间戳 */
  timestamp: number;
  /** 是否正确 */
  isCorrect: boolean;
  /** 验证结果 */
  validation: ValidationResult;
}

/**
 * 游戏统计接口
 */
export interface GameStats {
  /** 正确移动次数 */
  correctMoves: number;
  /** 错误移动次数 */
  errorMoves: number;
  /** 总移动次数 */
  totalMoves: number;
  /** 游戏时长（毫秒） */
  duration: number;
  /** 准确率（百分比） */
  accuracy: number;
  /** 完成的空格数 */
  completedCells: number;
  /** 总空格数 */
  totalEmptyCells: number;
  /** 完成度（百分比） */
  completionRate: number;
}

/**
 * 游戏事件类型枚举
 */
export enum GameEventType {
  /** 游戏开始 */
  GAME_START = 'game:start',
  /** 游戏暂停 */
  GAME_PAUSE = 'game:pause',
  /** 游戏恢复 */
  GAME_RESUME = 'game:resume',
  /** 游戏结束 */
  GAME_END = 'game:end',
  /** 关卡切换 */
  LEVEL_CHANGE = 'game:level-change',
  /** 关卡完成 */
  LEVEL_COMPLETE = 'game:level-complete',
  /** 单元格点击 */
  CELL_CLICK = 'game:cell-click',
  /** 数字选择 */
  NUMBER_SELECT = 'game:number-select',
  /** 数字填入 */
  NUMBER_FILL = 'game:number-fill',
  /** 分数更新 */
  SCORE_UPDATE = 'game:score-update',
  /** 错误操作 */
  ERROR_MOVE = 'game:error-move',
  /** 正确操作 */
  CORRECT_MOVE = 'game:correct-move',
  /** 教程步骤 */
  TUTORIAL_STEP = 'game:tutorial-step',
  /** 自动跳转 */
  AUTO_REDIRECT = 'game:auto-redirect'
}

/**
 * 游戏事件数据接口
 */
export interface GameEventData {
  /** 事件类型 */
  type: GameEventType;
  /** 事件数据 */
  data?: any;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 坐标接口
 */
export interface Coordinates {
  /** X坐标 */
  x: number;
  /** Y坐标 */
  y: number;
}

/**
 * 尺寸接口
 */
export interface Dimensions {
  /** 宽度 */
  width: number;
  /** 高度 */
  height: number;
}

/**
 * 边界框接口
 */
export interface BoundingBox {
  /** 位置坐标 */
  position: Coordinates;
  /** 尺寸 */
  size: Dimensions;
}

/**
 * 布局配置接口
 */
export interface LayoutConfig {
  /** Canvas尺寸 */
  canvasSize: Dimensions;
  /** 中心X坐标 */
  centerX: number;
  /** 中心Y坐标 */
  centerY?: number;
  /** 安全边距 */
  safeMargin: number;
  /** 3x3面板位置 */
  boardPosition: Coordinates;
  /** 9x9面板位置 */
  board9x9Position: Coordinates;
  /** 数字选择器位置 */
  numbersPosition: Coordinates;
}

/**
 * 屏幕方向枚举
 */
export enum ScreenOrientation {
  /** 竖屏模式 */
  PORTRAIT = 'portrait',
  /** 横屏模式 */
  LANDSCAPE = 'landscape'
}

/**
 * 固定布局配置接口
 */
export interface FixedLayoutConfig {
  /** 竖屏布局 */
  portrait: LayoutConfig;
  /** 横屏布局 */
  landscape: LayoutConfig;
}

/**
 * 单关卡分数配置
 */
export interface LevelScoreConfig {
  /** 棋盘计分配置 */
  boardScoring: BoardScoringConfig;
  /** 完成奖励（保留用于关卡完成时） */
  completionBonus: number;
  /** 目标分数 */
  targetScore: number;
  /** 星级阈值 [1星, 2星, 3星] */
  starThresholds: [number, number, number];
  /** 理论最高分 */
  maxPossibleScore: number;
}

/**
 * 完整分数配置
 */
export interface ScoreConfig {
  /** 第一关分数配置 */
  level1: LevelScoreConfig;
  /** 第二关分数配置 */
  level2: LevelScoreConfig;
  /** 最大点击次数 */
  maxClickCount: number;
}

/**
 * 得分事件数据
 */
export interface ScoreUpdateEvent {
  /** 旧分数 */
  oldScore: number;
  /** 新分数 */
  newScore: number;
  /** 分数变化量 */
  delta: number;
  /** 变化原因 */
  reason: 'correct_move' | 'error_move' | 'level_completion';
  /** 单元格位置（如果适用） */
  position?: CellPosition;
  /** 详细计分信息（可选） */
  breakdown?: ScoreBreakdown;
}

/**
 * 推荐分数配置
 */
export const RECOMMENDED_SCORE_CONFIG: ScoreConfig = {
  level1: {
    boardScoring: {
      cellScore: 5,
      rowBonus: 10,
      colBonus: 10,
      boxBonus: 50
    },
    completionBonus: 0,  // 不再使用，但保留
    targetScore: 325,    // 理论最高分（4x4棋盘，9个空格：9×5 + 4×10 + 4×10 + 4×50 = 325）
    starThresholds: [100, 200, 325],  // [1星, 2星, 3星]
    maxPossibleScore: 325
  },
  level2: {
    boardScoring: {
      cellScore: 5,
      rowBonus: 10,
      colBonus: 10,
      boxBonus: 50
    },
    completionBonus: 0,  // 不再使用，但保留
    targetScore: 770,    // 理论最高分
    starThresholds: [300, 500, 770],
    maxPossibleScore: 770
  },
  maxClickCount: 80
};

/**
 * 数独区域类型枚举（用于9x9数独）
 */
export enum SudokuRegion {
  /** 行 */
  ROW = 'row',
  /** 列 */
  COLUMN = 'column',
  /** 3x3子区域 */
  BOX = 'box'
}

/**
 * 数独验证规则接口
 */
export interface SudokuValidationRule {
  /** 规则类型 */
  type: SudokuRegion;
  /** 检查的位置索引 */
  index: number;
  /** 影响的单元格位置列表 */
  affectedCells: CellPosition[];
}

/**
 * 游戏难度枚举
 */
export enum GameDifficulty {
  /** 简单（3x3） */
  EASY = 'easy',
  /** 中等（9x9） */
  MEDIUM = 'medium',
  /** 困难 */
  HARD = 'hard'
}

/**
 * 教程步骤接口
 */
export interface TutorialStep {
  /** 步骤编号 */
  step: number;
  /** 步骤描述 */
  description: string;
  /** 目标元素 */
  target?: string;
  /** 引导位置 */
  guidePosition?: Coordinates;
  /** 是否需要用户操作 */
  requiresAction: boolean;
  /** 完成条件 */
  completionCondition?: string;
}

/**
 * 推理策略类型枚举
 */
export enum ReasoningStrategy {
  /** 唯一候选数（某格只有一个候选数） */
  NAKED_SINGLE = 'NAKED_SINGLE',
  /** 行中隐藏单一候选数 */
  HIDDEN_SINGLE_ROW = 'HIDDEN_SINGLE_ROW',
  /** 列中隐藏单一候选数 */
  HIDDEN_SINGLE_COLUMN = 'HIDDEN_SINGLE_COLUMN',
  /** 区域中隐藏单一候选数（仅9x9） */
  HIDDEN_SINGLE_REGION = 'HIDDEN_SINGLE_REGION',
  /** 最少候选数策略 */
  MIN_CANDIDATES = 'MIN_CANDIDATES',
  /** 后备方案 */
  FALLBACK = 'FALLBACK'
}

/**
 * 推理结果接口
 */
export interface ReasoningResult {
  /** 目标位置 */
  position: CellPosition;
  
  /** 应填入的数字 */
  value: number;
  
  /** 使用的推理策略 */
  strategy: ReasoningStrategy;
  
  /** 推理依据（用于展示给用户） */
  reason: string;
  
  /** 难度等级（1-10，1最简单） */
  difficulty: number;
  
  /** 该位置的所有候选数（可选） */
  candidates?: number[];
  
  /** 相关区域（用于高亮显示） */
  relatedCells?: CellPosition[];
}

/**
 * 候选数信息接口
 */
export interface CandidateInfo {
  /** 位置 */
  position: CellPosition;
  
  /** 候选数列表 */
  candidates: number[];
  
  /** 候选数数量 */
  count: number;
}

/**
 * 候选数缓存类型
 * 使用 Map 存储，key 为 "row-col" 格式
 */
export type CandidateCache = Map<string, CandidateInfo>;

/**
 * 智能选择器配置接口
 */
export interface IntelligentSelectorConfig {
  /** 是否优先选择左上角的格子（相同优先级时） */
  preferTopLeft?: boolean;
  /** 是否启用候选数缓存 */
  enableCache?: boolean;
  /** 最大候选数阈值（超过此阈值的格子不考虑） */
  maxCandidatesThreshold?: number;
}