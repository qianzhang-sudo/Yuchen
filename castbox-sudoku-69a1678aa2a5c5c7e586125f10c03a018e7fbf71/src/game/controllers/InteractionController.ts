import { Scene } from 'phaser';
import { CellPosition, GameLevel, ScreenOrientation, BoundingBox } from '../types/GameTypes';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { SudokuGame } from '../logic/SudokuGame';
import { gameStateManager } from '../logic/GameState';
import { EventBus, EVENT_NAMES } from '../EventBus';
import { ClickInteractionManager } from './ClickInteractionManager';
import { ClickInteractionMode } from '../types/ClickInteractionTypes';
import { SudokuBoard } from '../components/SudokuBoard';
import { NumberPanel } from '../components/NumberPanel';
import { FeedbackController } from './FeedbackController';
import { AudioSystem, SoundTrigger } from '../audio/AudioSystem';

/**
 * 交互类型枚举
 */
export enum InteractionType {
  CELL_CLICK = 'cell_click',
  NUMBER_SELECT = 'number_select',
  UI_BUTTON = 'ui_button',
  INVALID_AREA = 'invalid_area'
}

/**
 * 触摸热区配置
 */
export interface TouchHotspotConfig {
  minSize: number;        // 最小触摸尺寸 (44px标准)
  expansion: number;      // 热区扩展像素
  debounceTime: number;   // 防抖时间 (ms)
}

/**
 * 交互事件数据
 */
export interface InteractionEventData {
  type: InteractionType;
  position: { x: number; y: number };
  cellPosition?: CellPosition;
  numberValue?: number;
  buttonId?: string;
  timestamp: number;
  isValid: boolean;
}

/**
 * 交互控制器配置
 */
export interface InteractionControllerConfig {
  touchHotspot: TouchHotspotConfig;
  enableMultiTouch: boolean;
  enableHoverEffects: boolean;
  debugMode: boolean;
}

/**
 * 默认交互控制器配置
 */
const DEFAULT_INTERACTION_CONFIG: InteractionControllerConfig = {
  touchHotspot: {
    minSize: 44,
    expansion: 8,
    debounceTime: 150
  },
  enableMultiTouch: false,
  enableHoverEffects: true,
  debugMode: false
};

/**
 * 交互控制器
 * 
 * 负责处理所有用户交互逻辑，包括：
 * - 精确的点击检测和坐标转换
 * - 触摸热区判定和防误触机制
 * - 交互事件的分发和处理
 * - 多点触控管理
 */
export class InteractionController {
  private scene: Scene;
  private layoutManager: LayoutManager;
  private sudokuGame: SudokuGame;
  private config: InteractionControllerConfig;
  
  // 点击交互管理器
  private clickInteractionManager?: ClickInteractionManager;
  private sudokuBoard?: SudokuBoard;
  private numberPanel?: NumberPanel;
  private feedbackController?: FeedbackController;
  private audioSystem?: AudioSystem;
  
  // 状态管理
  private isEnabled: boolean = true;
  private currentLevel: GameLevel = GameLevel.LEVEL_1;
  private lastInteractionTime: number = 0;
  private activePointers: Set<number> = new Set();
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();

  constructor(
    scene: Scene,
    sudokuGame: SudokuGame,
    config: Partial<InteractionControllerConfig> = {}
  ) {
    this.scene = scene;
    this.layoutManager = LayoutManager.getInstance();
    this.sudokuGame = sudokuGame;
    this.config = { ...DEFAULT_INTERACTION_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化交互控制器
   */
  private initialize(): void {
    this.setupPointerEvents();
    this.setupKeyboardEvents();
    this.setupGameStateListeners();
    
    
  }
  
  /**
   * 设置反馈控制器
   * @param feedbackController 反馈控制器
   */
  public setFeedbackController(feedbackController: FeedbackController): void {
    this.feedbackController = feedbackController;
    
    // 如果已经有点击交互管理器，也设置其反馈控制器
    if (this.clickInteractionManager) {
      this.clickInteractionManager.setFeedbackController(feedbackController);
      
    }
  }

  /**
   * 设置音频系统
   * @param audioSystem 音频系统
   */
  public setAudioSystem(audioSystem: AudioSystem): void {
    this.audioSystem = audioSystem;
  }
  
  /**
   * 设置点击交互组件
   * @param sudokuBoard 数独棋盘组件
   * @param numberPanel 数字面板组件（可选）
   */
  public setupClickInteraction(sudokuBoard: SudokuBoard, numberPanel?: NumberPanel): void {
    
    
    this.sudokuBoard = sudokuBoard;
    this.numberPanel = numberPanel;
    
    // 创建点击交互管理器
    this.clickInteractionManager = new ClickInteractionManager(
      this.scene,
      sudokuBoard,
      this.sudokuGame,
      {
        defaultMode: ClickInteractionMode.CELL_FIRST,
        selectionTimeout: 30000,
        enableVisualFeedback: true,
        enableAudioFeedback: true
      },
      this.feedbackController, // 传递反馈控制器
      this.audioSystem // 传递音频系统
    );
    
    // 设置数字面板
    if (numberPanel) {
      this.clickInteractionManager.setNumberPanel(numberPanel);
    }
    
    // 监听棋盘格子点击事件
    sudokuBoard.addEventListener('cellClick', (event: any) => {
      if (!this.isEnabled || !this.clickInteractionManager) {
        return;
      }

      const position = this.extractCellPosition(event);

      if (position) {
        this.clickInteractionManager.handleCellClick({
          row: position.row,
          col: position.col
        });
      } else {
        console.warn(
          '[InteractionController] 收到格式异常的 cellClick 事件，忽略处理:',
          event
        );
      }
    });
    
    // 监听数字面板点击事件
    if (numberPanel) {
      numberPanel.addEventListener('numberClick', (event: any) => {
        if (this.isEnabled && this.clickInteractionManager) {
          const { number } = event.data;
          this.clickInteractionManager.handleNumberClick(number);
        }
      });
    }
    
    
  }

  /**
   * 从事件对象中提取单元格坐标
   */
  private extractCellPosition(event: any): CellPosition | null {
    const candidates: Array<CellPosition | undefined> = [
      event?.data?.position,
      event?.data,
      event?.position,
      event
    ];

    for (const candidate of candidates) {
      const row = candidate?.row;
      const col = candidate?.col;
      if (typeof row === 'number' && typeof col === 'number') {
        return { row, col };
      }
    }

    return null;
  }

  /**
   * 设置指针事件
   */
  private setupPointerEvents(): void {
    // 启用场景输入
    this.scene.input.setDefaultCursor('default');
    
    // 监听指针按下事件
    this.scene.input.on('pointerdown', this.onPointerDown, this);
    
    // 监听指针移动事件（用于悬停效果）
    if (this.config.enableHoverEffects) {
      this.scene.input.on('pointermove', this.onPointerMove, this);
    }
    
    // 监听指针松开事件
    this.scene.input.on('pointerup', this.onPointerUp, this);
    
    // 监听指针离开事件
    this.scene.input.on('pointerout', this.onPointerOut, this);
  }

  /**
   * 设置键盘事件
   */
  private setupKeyboardEvents(): void {
    // 监听数字键 1-9
    for (let i = 1; i <= 9; i++) {
      this.scene.input.keyboard?.on(`keydown-${i}`, () => {
        this.handleNumberKeyPress(i);
      });
    }
    
    // 监听删除键
    this.scene.input.keyboard?.on('keydown-BACKSPACE', () => {
      this.handleDeleteKeyPress();
    });
    
    // 监听ESC键
    this.scene.input.keyboard?.on('keydown-ESC', () => {
      this.handleEscapeKeyPress();
    });
  }

  /**
   * 设置游戏状态监听器
   */
  private setupGameStateListeners(): void {
    gameStateManager.addEventListener('stateChange', (event: any) => {
      this.onGameStateChange(event);
    });
  }

  /**
   * 指针按下处理
   */
  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled || this.isPointerDebounced()) {
      return;
    }

    // 多点触控检查
    if (!this.config.enableMultiTouch && this.activePointers.size > 0) {
      return;
    }

    this.activePointers.add(pointer.id);
    this.updateLastInteractionTime();

    const interactionData = this.analyzePointerPosition(pointer.x, pointer.y);

    // 发送交互事件
    this.emitInteractionEvent('pointerDown', interactionData);
  }

  /**
   * 指针移动处理
   */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled || !this.config.enableHoverEffects) {
      return;
    }

    const interactionData = this.analyzePointerPosition(pointer.x, pointer.y);
    this.emitInteractionEvent('pointerMove', interactionData);
  }

  /**
   * 指针松开处理
   */
  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (!this.activePointers.has(pointer.id)) {
      return;
    }

    this.activePointers.delete(pointer.id);

    if (!this.isEnabled) {
      return;
    }

    const interactionData = this.analyzePointerPosition(pointer.x, pointer.y);

    // 处理点击事件
    this.handleInteraction(interactionData);
    this.emitInteractionEvent('pointerUp', interactionData);
  }

  /**
   * 指针离开处理
   */
  private onPointerOut(pointer: Phaser.Input.Pointer): void {
    this.activePointers.delete(pointer.id);
  }

  /**
   * 分析指针位置
   */
  private analyzePointerPosition(x: number, y: number): InteractionEventData {
    const baseData: InteractionEventData = {
      type: InteractionType.INVALID_AREA,
      position: { x, y },
      timestamp: Date.now(),
      isValid: false
    };

    // 检查棋盘区域
    const cellPosition = this.getCellPositionFromScreenCoords(x, y);
    if (cellPosition) {
      return {
        ...baseData,
        type: InteractionType.CELL_CLICK,
        cellPosition,
        isValid: this.isCellClickValid(cellPosition)
      };
    }

    // 检查数字选择区域
    const numberValue = this.getNumberFromScreenCoords(x, y);
    if (numberValue > 0) {
      return {
        ...baseData,
        type: InteractionType.NUMBER_SELECT,
        numberValue,
        isValid: this.isNumberSelectValid(numberValue)
      };
    }

    // 检查UI按钮区域
    const buttonId = this.getButtonFromScreenCoords(x, y);
    if (buttonId) {
      return {
        ...baseData,
        type: InteractionType.UI_BUTTON,
        buttonId,
        isValid: this.isButtonClickValid(buttonId)
      };
    }

    return baseData;
  }

  /**
   * 屏幕坐标转换为棋盘单元格位置
   *
   * 使用 SudokuBoard 的 getCellAtWorldPoint 方法，与拖拽功能保持一致
   * 这样可以确保使用实际运行时位置，而不是理论计算位置
   */
  private getCellPositionFromScreenCoords(x: number, y: number): CellPosition | null {
    // 直接使用 SudokuBoard 的方法（与拖拽功能保持一致）
    if (!this.sudokuBoard) {
      // 
      return null;
    }
    
    // 移除此处的调试日志，避免在 pointermove 事件中频繁打印
    // 只在实际点击时（pointerdown）才会打印日志（在 SudokuBoard 的 Container 事件中）
    // console.log('🔍 [InteractionController] 开始屏幕坐标转换:', {
    //   screenCoords: { x, y },
    //   boardExists: !!this.sudokuBoard
    // });
    
    const result = this.sudokuBoard.getCellAtWorldPoint(x, y);
    
    // console.log('🔍 [InteractionController] 坐标转换结果:', {
    //   input: { x, y },
    //   result
    // });
    
    return result;
  }

  /**
   * 屏幕坐标转换为数字选择
   */
  private getNumberFromScreenCoords(x: number, y: number): number {
    try {
      const selectorBounds = this.layoutManager.getElementBounds(LayoutElement.NUMBER_SELECTOR);
      
      // 检查是否在数字选择器范围内
      if (x < selectorBounds.position.x || x > selectorBounds.position.x + selectorBounds.size.width ||
          y < selectorBounds.position.y || y > selectorBounds.position.y + selectorBounds.size.height) {
        return 0;
      }

      // 计算数字位置
      for (let i = 0; i < 9; i++) {
        const numberPos = this.layoutManager.getNumberButtonPosition(i);
        const selectorSpecs = this.layoutManager.getNumberSelectorSpecs();
        const numberSize = { width: 60, height: 80 }; // 基于设计文档的数字尺寸
        
        // 扩展热区
        const expansion = this.config.touchHotspot.expansion;
        const hotspotBounds = {
          x: numberPos.x - numberSize.width / 2 - expansion,
          y: numberPos.y - numberSize.height / 2 - expansion,
          width: numberSize.width + expansion * 2,
          height: numberSize.height + expansion * 2
        };
        
        if (x >= hotspotBounds.x && x <= hotspotBounds.x + hotspotBounds.width &&
            y >= hotspotBounds.y && y <= hotspotBounds.y + hotspotBounds.height) {
          return i + 1;
        }
      }
      
      return 0;
    } catch (error) {
      console.error('数字坐标转换错误:', error);
      return 0;
    }
  }

  /**
   * 屏幕坐标转换为按钮ID
   */
  private getButtonFromScreenCoords(x: number, y: number): string | null {
    try {
      // 检查跳转按钮
      const jumpButtonBounds = this.layoutManager.getElementBounds(LayoutElement.JUMP_BUTTON);
      if (this.isPointInBounds(x, y, jumpButtonBounds)) {
        return 'jump';
      }

      return null;
    } catch (error) {
      console.error('按钮坐标转换错误:', error);
      return null;
    }
  }

  /**
   * 检查点是否在边界内
   */
  private isPointInBounds(x: number, y: number, bounds: BoundingBox): boolean {
    const expansion = this.config.touchHotspot.expansion;
    return x >= bounds.position.x - expansion &&
           x <= bounds.position.x + bounds.size.width + expansion &&
           y >= bounds.position.y - expansion &&
           y <= bounds.position.y + bounds.size.height + expansion;
  }

  /**
   * 处理交互事件
   */
  private handleInteraction(data: InteractionEventData): void {
    if (!data.isValid) {
      this.handleInvalidInteraction(data);
      return;
    }

    switch (data.type) {
      case InteractionType.CELL_CLICK:
        // 跳过格子点击处理，因为它已经被 SudokuBoard 的 cellClick 事件处理了
        // 这样可以避免重复触发（pointerdown 触发一次，pointerup 又触发一次）
        // if (data.cellPosition) {
        //   this.handleCellClick(data.cellPosition);
        // }
        break;
        
      case InteractionType.NUMBER_SELECT:
        // 跳过数字选择处理，因为它已经被 NumberSprite 的 click 事件处理了
        // 这样可以避免重复触发，并且避免 getNumberFromScreenCoords 坐标计算
        // 与实际按钮位置不一致导致放置错误数字的问题
        // if (data.numberValue) {
        //   this.handleNumberSelect(data.numberValue);
        // }
        break;
        
      case InteractionType.UI_BUTTON:
        if (data.buttonId) {
          this.handleButtonClick(data.buttonId);
        }
        break;
    }
  }

  /**
   * 处理单元格点击
   */
  private handleCellClick(position: CellPosition): void {
    try {
      // 如果有点击交互管理器，使用它处理
      if (this.clickInteractionManager) {
        this.clickInteractionManager.handleCellClick(position);
      } else {
        // 否则使用原来的逻辑
        // 播放点击音效
        if (this.audioSystem) {
          this.audioSystem.playSound(SoundTrigger.CLICK, { volume: 1 });
        }
        
        // 调用游戏逻辑
        this.sudokuGame.handleCellClick(position.row, position.col);
      }
      
      // 发送单元格点击事件
      this.emitInteractionEvent('cellClick', {
        type: InteractionType.CELL_CLICK,
        position: { x: 0, y: 0 },
        cellPosition: position,
        timestamp: Date.now(),
        isValid: true
      });
      
    } catch (error) {
      console.error('单元格点击处理错误:', error);
    }
  }

  /**
   * 处理数字选择
   */
  private handleNumberSelect(number: number): void {
    try {
      // 如果有点击交互管理器，使用它处理
      if (this.clickInteractionManager) {
        this.clickInteractionManager.handleNumberClick(number);
      } else {
        // 否则使用原来的逻辑
        // 播放点击音效
        if (this.audioSystem) {
          this.audioSystem.playSound(SoundTrigger.NUMBER_SELECT, { volume: 1 });
        }
        
        // 调用游戏逻辑
        this.sudokuGame.handleNumberSelect(number);
      }
      
      // 发送数字选择事件
      this.emitInteractionEvent('numberSelect', {
        type: InteractionType.NUMBER_SELECT,
        position: { x: 0, y: 0 },
        numberValue: number,
        timestamp: Date.now(),
        isValid: true
      });
      
    } catch (error) {
      console.error('数字选择处理错误:', error);
    }
  }

  /**
   * 处理按钮点击
   */
  private handleButtonClick(buttonId: string): void {
    try {
      // 播放点击音效
      if (this.audioSystem) {
        this.audioSystem.playSound(SoundTrigger.BUTTON_CLICK, { volume: 1 });
      }
      
      switch (buttonId) {
        case 'jump':
          this.handleJumpButtonClick();
          break;
      }
      
      // 发送按钮点击事件
      this.emitInteractionEvent('buttonClick', {
        type: InteractionType.UI_BUTTON,
        position: { x: 0, y: 0 },
        buttonId,
        timestamp: Date.now(),
        isValid: true
      });
      
    } catch (error) {
      console.error('按钮点击处理错误:', error);
    }
  }

  /**
   * 处理跳转按钮点击
   */
  private handleJumpButtonClick(): void {
    // 触发自动跳转逻辑
    // 增加点击计数，达到35次时自动跳转
    gameStateManager.incrementClickCount();
  }

  /**
   * 处理无效交互
   */
  private handleInvalidInteraction(data: InteractionEventData): void {
    if (this.config.debugMode) {
      
    }
    
    // 可以添加无效交互的反馈，如震动等
    this.emitInteractionEvent('invalidInteraction', data);
  }

  /**
   * 数字键按下处理
   */
  private handleNumberKeyPress(number: number): void {
    this.handleNumberSelect(number);
  }

  /**
   * 删除键按下处理
   */
  private handleDeleteKeyPress(): void {
    // 清除当前选中单元格的数字
    const selectedCell = gameStateManager.getStateValue('selectedCell');
    if (selectedCell) {
      // 填入0来清除单元格
      this.sudokuGame.fillNumber(selectedCell.row, selectedCell.col, 0);
    }
  }

  /**
   * ESC键按下处理
   */
  private handleEscapeKeyPress(): void {
    // 取消所有选择
    // 清除选择状态
    gameStateManager.selectCell(null);
    gameStateManager.selectNumber(0);
  }

  /**
   * 验证单元格点击是否有效
   */
  private isCellClickValid(position: CellPosition): boolean {
    try {
      // 简单的范围检查
      const boardType = this.currentLevel === GameLevel.LEVEL_1 ? '4x4' : '9x9';
      const gridSize = boardType === '3x3' ? 3 : boardType === '4x4' ? 4 : 9;
      return position.row >= 0 && position.row < gridSize &&
             position.col >= 0 && position.col < gridSize;
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证数字选择是否有效
   */
  private isNumberSelectValid(number: number): boolean {
    return number >= 1 && number <= 9;
  }

  /**
   * 验证按钮点击是否有效
   */
  private isButtonClickValid(buttonId: string): boolean {
    // 根据游戏状态判断按钮是否可用
    return true; // 简化实现
  }

  /**
   * 检查是否在防抖时间内
   */
  private isPointerDebounced(): boolean {
    const now = Date.now();
    return now - this.lastInteractionTime < this.config.touchHotspot.debounceTime;
  }

  /**
   * 更新最后交互时间
   */
  private updateLastInteractionTime(): void {
    this.lastInteractionTime = Date.now();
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
   * 发送交互事件
   */
  private emitInteractionEvent(eventType: string, data: InteractionEventData): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`交互事件监听器执行错误 [${eventType}]:`, error);
        }
      });
    }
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
   * 启用交互
   */
  public enable(): void {
    this.isEnabled = true;
    
    // 启用点击交互管理器
    if (this.clickInteractionManager) {
      this.clickInteractionManager.enable();
    }
  }
  
  /**
   * 禁用交互
   */
  public disable(): void {
    this.isEnabled = false;
    this.activePointers.clear();
    
    // 禁用点击交互管理器
    if (this.clickInteractionManager) {
      this.clickInteractionManager.disable();
    }
  }

  /**
   * 更新配置
   */
  public updateConfig(config: Partial<InteractionControllerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取当前配置
   */
  public getConfig(): InteractionControllerConfig {
    return { ...this.config };
  }

  /**
   * 销毁控制器
   */
  public destroy(): void {
    // 移除事件监听器
    this.scene.input.off('pointerdown', this.onPointerDown, this);
    this.scene.input.off('pointermove', this.onPointerMove, this);
    this.scene.input.off('pointerup', this.onPointerUp, this);
    this.scene.input.off('pointerout', this.onPointerOut, this);
    
    // 清理状态
    this.activePointers.clear();
    this.eventListeners.clear();
    
    
  }
}
