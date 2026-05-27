/**
 * 点击交互类型定义
 * 
 * 定义点击交互系统相关的类型和接口
 * 支持Cell-First和Number-First两种交互模式
 * 
 * @author 开发者
 * @date 2025-09-12
 */

import { CellPosition } from './GameTypes';

/**
 * 交互模式枚举
 */
export enum ClickInteractionMode {
  /** 先选格子后选数字 */
  CELL_FIRST = 'cell-first',
  /** 先选数字后选格子 */
  NUMBER_FIRST = 'number-first'
}

/**
 * 点击交互状态接口
 */
export interface ClickInteractionState {
  /** 选中的格子位置 */
  selectedCell: CellPosition | null;
  
  /** 选中的数字 */
  selectedNumber: number | null;
  
  /** 当前交互模式 */
  interactionMode: ClickInteractionMode;
  
  /** 是否正在等待数字选择 */
  isWaitingForNumber: boolean;
  
  /** 是否正在等待格子选择 */
  isWaitingForCell: boolean;
  
  /** 是否正在处理中 */
  isProcessing: boolean;
  
  /** 最后一次格子点击时间 */
  lastCellClickTime: number;
  
  /** 最后一次数字点击时间 */
  lastNumberClickTime: number;
  
  /** 选中开始时间 */
  selectionStartTime: number;
  
  /** 交互历史记录 */
  interactionHistory: InteractionRecord[];
}

/**
 * 交互记录接口
 */
export interface InteractionRecord {
  /** 交互类型 */
  type: 'cell-click' | 'number-click' | 'placement' | 'cancel';
  
  /** 交互数据 */
  data: {
    cellPosition?: CellPosition;
    numberValue?: number;
    isValid?: boolean;
  };
  
  /** 时间戳 */
  timestamp: number;
  
  /** 结果 */
  result: 'success' | 'failed' | 'cancelled' | 'pending';
}

/**
 * 选中状态接口
 */
export interface SelectionState {
  /** 选中的格子 */
  cell: CellPosition | null;
  
  /** 选中的数字 */
  number: number | null;
  
  /** 选中时间戳 */
  timestamp: number;
  
  /** 交互ID（用于追踪） */
  interactionId: string;
  
  /** 是否有效 */
  isValid: boolean;
}

/**
 * 点击交互事件类型枚举
 */
export enum ClickInteractionEventType {
  /** 格子被选中 */
  CELL_SELECTED = 'cell-selected',
  
  /** 格子取消选中 */
  CELL_DESELECTED = 'cell-deselected',
  
  /** 数字被选中 */
  NUMBER_SELECTED = 'number-selected',
  
  /** 数字取消选中 */
  NUMBER_DESELECTED = 'number-deselected',
  
  /** 点击放置开始 */
  CLICK_PLACEMENT_START = 'click-placement-start',
  
  /** 点击放置成功 */
  CLICK_PLACEMENT_SUCCESS = 'click-placement-success',
  
  /** 点击放置失败 */
  CLICK_PLACEMENT_FAILED = 'click-placement-failed',
  
  /** 交互模式改变 */
  INTERACTION_MODE_CHANGED = 'interaction-mode-changed',
  
  /** 选中超时 */
  SELECTION_TIMEOUT = 'selection-timeout'
}

/**
 * 点击交互事件数据接口
 */
export interface ClickInteractionEventData {
  /** 事件类型 */
  type: ClickInteractionEventType;
  
  /** 事件数据 */
  data: {
    cellPosition?: CellPosition;
    numberValue?: number;
    previousCell?: CellPosition | null;
    previousNumber?: number | null;
    mode?: ClickInteractionMode;
    reason?: string;
  };
  
  /** 时间戳 */
  timestamp: number;
}

/**
 * 格子选中视觉配置
 */
export interface CellSelectionVisualConfig {
  /** 边框高亮配置 */
  borderHighlight: {
    color: number;        // 颜色（十六进制）
    width: number;        // 边框宽度
    alpha: number;        // 透明度
    pulseAnimation: boolean;  // 是否启用脉冲动画
    pulseSpeed: number;   // 脉冲速度
  };
  
  /** 背景效果配置 */
  backgroundTint: {
    color: number;        // 颜色
    alpha: number;        // 透明度
  };
  
  /** 缩放动画配置 */
  scaleAnimation: {
    enabled: boolean;     // 是否启用
    scaleTo: number;      // 缩放比例
    duration: number;     // 动画时长（毫秒）
    ease: string;        // 缓动函数
  };
}

/**
 * 数字选中视觉配置
 */
export interface NumberSelectionVisualConfig {
  /** 数字高亮配置 */
  numberHighlight: {
    scale: number;        // 缩放比例
    tint: number;        // 着色
    glowEffect: boolean; // 发光效果
    glowStrength: number; // 发光强度
  };
  
  /** 浮动动画配置 */
  floatAnimation: {
    enabled: boolean;     // 是否启用
    amplitude: number;    // 振幅
    frequency: number;    // 频率
  };
}

/**
 * 可用位置提示配置
 */
export interface AvailablePositionHintConfig {
  /** 显示可放置的格子 */
  showAvailableCells: {
    enabled: boolean;
    highlightColor: number;
    alpha: number;
    pulseAnimation: boolean;
  };
  
  /** 显示可选的数字 */
  showAvailableNumbers: {
    enabled: boolean;
    highlightValid: boolean;
    dimInvalid: boolean;
    dimAlpha: number;
  };
}

/**
 * 点击交互管理器配置
 */
export interface ClickInteractionManagerConfig {
  /** 默认交互模式 */
  defaultMode: ClickInteractionMode;
  
  /** 选中超时时间（毫秒），0表示不超时 */
  selectionTimeout: number;
  
  /** 是否启用视觉反馈 */
  enableVisualFeedback: boolean;
  
  /** 是否启用音频反馈 */
  enableAudioFeedback: boolean;
  
  /** 是否启用触觉反馈（移动设备） */
  enableHapticFeedback: boolean;
  
  /** 视觉配置 */
  visualConfig: {
    cellSelection: CellSelectionVisualConfig;
    numberSelection: NumberSelectionVisualConfig;
    availableHints: AvailablePositionHintConfig;
  };
  
  /** 是否允许切换交互模式 */
  allowModeSwitch: boolean;
  
  /** 是否记录交互历史 */
  recordHistory: boolean;
  
  /** 最大历史记录数 */
  maxHistorySize: number;
}

/**
 * 默认点击交互配置
 */
export const DEFAULT_CLICK_INTERACTION_CONFIG: ClickInteractionManagerConfig = {
  defaultMode: ClickInteractionMode.CELL_FIRST,
  selectionTimeout: 30000, // 30秒超时
  enableVisualFeedback: true,
  enableAudioFeedback: true,
  enableHapticFeedback: false,
  visualConfig: {
    cellSelection: {
      borderHighlight: {
        color: 0x00ff00,
        width: 3,
        alpha: 1.0,
        pulseAnimation: true,
        pulseSpeed: 1.5
      },
      backgroundTint: {
        color: 0xffff00,
        alpha: 0.3
      },
      scaleAnimation: {
        enabled: true,
        scaleTo: 1.05,
        duration: 200,
        ease: 'Back.easeOut'
      }
    },
    numberSelection: {
      numberHighlight: {
        scale: 1.2,
        tint: 0x00ff00,
        glowEffect: true,
        glowStrength: 2
      },
      floatAnimation: {
        enabled: true,
        amplitude: 5,
        frequency: 2
      }
    },
    availableHints: {
      showAvailableCells: {
        enabled: true,
        highlightColor: 0x00ff00,
        alpha: 0.2,
        pulseAnimation: true
      },
      showAvailableNumbers: {
        enabled: true,
        highlightValid: true,
        dimInvalid: true,
        dimAlpha: 0.3
      }
    }
  },
  allowModeSwitch: true,
  recordHistory: true,
  maxHistorySize: 50
};

/**
 * 放置验证结果接口
 */
export interface PlacementValidationResult {
  /** 是否可以放置 */
  canPlace: boolean;
  
  /** 不能放置的原因 */
  reason?: 'cell-occupied' | 'cell-preset' | 'invalid-number' | 'rule-violation';
  
  /** 冲突的格子位置 */
  conflictCells?: CellPosition[];
  
  /** 是否正确 */
  isCorrect?: boolean;
}