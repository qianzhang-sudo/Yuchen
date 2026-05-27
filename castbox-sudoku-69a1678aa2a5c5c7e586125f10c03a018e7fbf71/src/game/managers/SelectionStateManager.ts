/**
 * 选中状态管理器
 * 
 * 负责管理点击交互中的选中状态生命周期
 * 包括格子选中、数字选中、超时管理等
 * 
 * @author 开发者
 * @date 2025-09-12
 */

import { CellPosition } from '../types/GameTypes';
import { 
  SelectionState, 
  ClickInteractionMode,
  ClickInteractionEventType,
  ClickInteractionEventData 
} from '../types/ClickInteractionTypes';
import { EventBus } from '../EventBus';

/**
 * 选中状态管理器配置
 */
export interface SelectionStateManagerConfig {
  /** 选中超时时间（毫秒），0表示不超时 */
  selectionTimeout: number;
  /** 是否自动清理超时选中 */
  autoClearOnTimeout: boolean;
  /** 是否允许重复选中同一个格子 */
  allowReselect: boolean;
  /** 是否在选中新目标时自动清理旧选中 */
  autoClearOnNewSelection: boolean;
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: SelectionStateManagerConfig = {
  selectionTimeout: 30000, // 30秒
  autoClearOnTimeout: true,
  allowReselect: false,
  autoClearOnNewSelection: true
};

/**
 * 选中状态管理器类
 */
export class SelectionStateManager {
  private static instance: SelectionStateManager;
  
  // 配置
  private config: SelectionStateManagerConfig;
  
  // 当前选中状态
  private currentSelection: SelectionState;
  
  // 超时定时器
  private selectionTimer: NodeJS.Timeout | null = null;
  
  // 交互ID生成器
  private interactionIdCounter: number = 0;
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();
  
  /**
   * 获取单例实例
   */
  public static getInstance(config?: Partial<SelectionStateManagerConfig>): SelectionStateManager {
    if (!SelectionStateManager.instance) {
      SelectionStateManager.instance = new SelectionStateManager(config);
    }
    return SelectionStateManager.instance;
  }
  
  /**
   * 私有构造函数
   */
  private constructor(config?: Partial<SelectionStateManagerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // 初始化选中状态
    this.currentSelection = {
      cell: null,
      number: null,
      timestamp: 0,
      interactionId: this.generateInteractionId(),
      isValid: false
    };
    
    
  }
  
  /**
   * 设置选中的格子
   * @param position 格子位置，null表示取消选中
   * @param mode 当前交互模式
   */
  public setSelectedCell(position: CellPosition | null, mode?: ClickInteractionMode): boolean {
    const previousCell = this.currentSelection.cell;
    
    // 检查是否重复选中
    if (!this.config.allowReselect && 
        previousCell && 
        position && 
        previousCell.row === position.row && 
        previousCell.col === position.col) {
      
      return false;
    }
    
    // 如果有旧选中且配置了自动清理
    if (previousCell && position && this.config.autoClearOnNewSelection) {
      this.emitEvent(ClickInteractionEventType.CELL_DESELECTED, {
        cellPosition: previousCell,
        reason: 'new-selection'
      });
    }
    
    // 更新选中状态
    this.currentSelection.cell = position;
    this.currentSelection.timestamp = Date.now();
    this.currentSelection.interactionId = this.generateInteractionId();
    this.currentSelection.isValid = position !== null;
    
    // 重置定时器
    this.resetSelectionTimer();
    
    // 发送事件
    if (position) {
      this.emitEvent(ClickInteractionEventType.CELL_SELECTED, {
        cellPosition: position,
        previousCell: previousCell
      });
      
      // Cell-First模式下，选中格子后清除数字选中
      if (mode === ClickInteractionMode.CELL_FIRST && this.currentSelection.number !== null) {
        this.setSelectedNumber(null, mode);
      }
    } else {
      this.emitEvent(ClickInteractionEventType.CELL_DESELECTED, {
        cellPosition: previousCell,
        reason: 'manual-clear'
      });
    }
    
    console.log('[SelectionStateManager] 格子选中状态更新:', {
      previous: previousCell,
      current: position,
      interactionId: this.currentSelection.interactionId
    });
    
    return true;
  }
  
  /**
   * 设置选中的数字
   * @param number 数字（1-9），null表示取消选中
   * @param mode 当前交互模式
   */
  public setSelectedNumber(number: number | null, mode?: ClickInteractionMode): boolean {
    const previousNumber = this.currentSelection.number;
    
    // 检查是否重复选中
    if (!this.config.allowReselect && previousNumber === number) {
      
      return false;
    }
    
    // 如果有旧选中且配置了自动清理
    if (previousNumber && number && this.config.autoClearOnNewSelection) {
      this.emitEvent(ClickInteractionEventType.NUMBER_DESELECTED, {
        numberValue: previousNumber,
        reason: 'new-selection'
      });
    }
    
    // 更新选中状态
    this.currentSelection.number = number;
    this.currentSelection.timestamp = Date.now();
    this.currentSelection.interactionId = this.generateInteractionId();
    this.currentSelection.isValid = number !== null;
    
    // 重置定时器
    this.resetSelectionTimer();
    
    // 发送事件
    if (number) {
      this.emitEvent(ClickInteractionEventType.NUMBER_SELECTED, {
        numberValue: number,
        previousNumber: previousNumber
      });
      
      // Number-First模式下，选中数字后清除格子选中
      if (mode === ClickInteractionMode.NUMBER_FIRST && this.currentSelection.cell !== null) {
        this.setSelectedCell(null, mode);
      }
    } else {
      this.emitEvent(ClickInteractionEventType.NUMBER_DESELECTED, {
        numberValue: previousNumber,
        reason: 'manual-clear'
      });
    }
    
    console.log('[SelectionStateManager] 数字选中状态更新:', {
      previous: previousNumber,
      current: number,
      interactionId: this.currentSelection.interactionId
    });
    
    return true;
  }
  
  /**
   * 获取当前选中状态
   */
  public getSelection(): SelectionState {
    return { ...this.currentSelection };
  }
  
  /**
   * 获取选中的格子
   */
  public getSelectedCell(): CellPosition | null {
    return this.currentSelection.cell ? { ...this.currentSelection.cell } : null;
  }
  
  /**
   * 获取选中的数字
   */
  public getSelectedNumber(): number | null {
    return this.currentSelection.number;
  }
  
  /**
   * 清除所有选中状态
   * @param reason 清除原因
   */
  public clearSelection(reason: string = 'manual'): void {
    const hadCell = this.currentSelection.cell !== null;
    const hadNumber = this.currentSelection.number !== null;
    
    // 清除状态
    this.currentSelection = {
      cell: null,
      number: null,
      timestamp: Date.now(),
      interactionId: this.generateInteractionId(),
      isValid: false
    };
    
    // 清除定时器
    this.clearSelectionTimer();
    
    // 发送取消选中事件
    if (hadCell) {
      this.emitEvent(ClickInteractionEventType.CELL_DESELECTED, {
        reason: reason
      });
    }
    
    if (hadNumber) {
      this.emitEvent(ClickInteractionEventType.NUMBER_DESELECTED, {
        reason: reason
      });
    }
    
    
  }
  
  /**
   * 检查选中是否有效
   */
  public isSelectionValid(): boolean {
    // 检查是否有选中
    if (!this.currentSelection.cell && !this.currentSelection.number) {
      return false;
    }
    
    // 检查是否超时
    if (this.config.selectionTimeout > 0) {
      const elapsed = Date.now() - this.currentSelection.timestamp;
      if (elapsed > this.config.selectionTimeout) {
        return false;
      }
    }
    
    return this.currentSelection.isValid;
  }
  
  /**
   * 检查是否有选中的格子
   */
  public hasSelectedCell(): boolean {
    return this.currentSelection.cell !== null;
  }
  
  /**
   * 检查是否有选中的数字
   */
  public hasSelectedNumber(): boolean {
    return this.currentSelection.number !== null;
  }
  
  /**
   * 检查是否准备好放置（有格子和数字）
   */
  public isReadyForPlacement(): boolean {
    return this.hasSelectedCell() && this.hasSelectedNumber();
  }
  
  /**
   * 获取选中持续时间（毫秒）
   */
  public getSelectionDuration(): number {
    if (!this.currentSelection.timestamp) {
      return 0;
    }
    return Date.now() - this.currentSelection.timestamp;
  }
  
  /**
   * 更新配置
   */
  public updateConfig(config: Partial<SelectionStateManagerConfig>): void {
    this.config = { ...this.config, ...config };
    
    // 如果超时时间改变，重置定时器
    if (config.selectionTimeout !== undefined) {
      this.resetSelectionTimer();
    }
    
    
  }
  
  /**
   * 生成交互ID
   */
  private generateInteractionId(): string {
    this.interactionIdCounter++;
    return `interaction_${Date.now()}_${this.interactionIdCounter}`;
  }
  
  /**
   * 重置选中定时器
   */
  private resetSelectionTimer(): void {
    // 清除旧定时器
    this.clearSelectionTimer();
    
    // 如果配置了超时时间，启动新定时器
    if (this.config.selectionTimeout > 0 && this.config.autoClearOnTimeout) {
      this.selectionTimer = setTimeout(() => {
        this.handleSelectionTimeout();
      }, this.config.selectionTimeout);
    }
  }
  
  /**
   * 清除选中定时器
   */
  private clearSelectionTimer(): void {
    if (this.selectionTimer) {
      clearTimeout(this.selectionTimer);
      this.selectionTimer = null;
    }
  }
  
  /**
   * 处理选中超时
   */
  private handleSelectionTimeout(): void {
    
    
    // 发送超时事件
    this.emitEvent(ClickInteractionEventType.SELECTION_TIMEOUT, {
      cellPosition: this.currentSelection.cell,
      numberValue: this.currentSelection.number
    });
    
    // 清除选中
    this.clearSelection('timeout');
  }
  
  /**
   * 发送事件
   */
  private emitEvent(type: ClickInteractionEventType, data: any): void {
    const eventData: ClickInteractionEventData = {
      type,
      data,
      timestamp: Date.now()
    };
    
    // 通过EventBus发送全局事件
    EventBus.emit(type, eventData);
    
    // 触发本地监听器
    const listeners = this.eventListeners.get(type);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(eventData);
        } catch (error) {
          console.error(`[SelectionStateManager] 事件处理器错误:`, error);
        }
      });
    }
  }
  
  /**
   * 添加事件监听器
   */
  public addEventListener(event: ClickInteractionEventType, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }
  
  /**
   * 移除事件监听器
   */
  public removeEventListener(event: ClickInteractionEventType, callback: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index !== -1) {
        listeners.splice(index, 1);
      }
    }
  }
  
  /**
   * 重置管理器
   */
  public reset(): void {
    this.clearSelection('reset');
    this.interactionIdCounter = 0;
    
  }
  
  /**
   * 销毁管理器
   */
  public destroy(): void {
    this.clearSelectionTimer();
    this.eventListeners.clear();
    this.reset();
    
  }
}