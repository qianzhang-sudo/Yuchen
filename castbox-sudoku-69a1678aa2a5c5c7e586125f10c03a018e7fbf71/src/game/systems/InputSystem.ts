import { Scene } from 'phaser';
import { CellPosition, Coordinates } from '../types/GameTypes';

/**
 * 输入类型枚举
 */
export enum InputType {
  /** 触摸/鼠标输入 */
  POINTER = 'pointer',
  /** 键盘输入 */
  KEYBOARD = 'keyboard',
  /** 手势输入 */
  GESTURE = 'gesture'
}

/**
 * 输入事件类型枚举
 */
export enum InputEventType {
  /** 指针按下 */
  POINTER_DOWN = 'pointer_down',
  /** 指针移动 */
  POINTER_MOVE = 'pointer_move',
  /** 指针松开 */
  POINTER_UP = 'pointer_up',
  /** 指针离开 */
  POINTER_OUT = 'pointer_out',
  /** 键盘按下 */
  KEY_DOWN = 'key_down',
  /** 键盘松开 */
  KEY_UP = 'key_up',
  /** 手势开始 */
  GESTURE_START = 'gesture_start',
  /** 手势进行中 */
  GESTURE_MOVE = 'gesture_move',
  /** 手势结束 */
  GESTURE_END = 'gesture_end'
}

/**
 * 输入设备类型枚举
 */
export enum InputDevice {
  /** 鼠标 */
  MOUSE = 'mouse',
  /** 触摸屏 */
  TOUCH = 'touch',
  /** 键盘 */
  KEYBOARD = 'keyboard',
  /** 手柄 */
  GAMEPAD = 'gamepad'
}

/**
 * 指针状态枚举
 */
export enum PointerState {
  /** 空闲 */
  IDLE = 'idle',
  /** 按下 */
  DOWN = 'down',
  /** 拖拽 */
  DRAGGING = 'dragging',
  /** 悬停 */
  HOVERING = 'hovering'
}

/**
 * 输入事件数据接口
 */
export interface InputEventData {
  type: InputEventType;
  device: InputDevice;
  timestamp: number;
  position?: Coordinates;
  previousPosition?: Coordinates;
  velocity?: Coordinates;
  pressure?: number;
  button?: number;
  key?: string;
  keyCode?: number;
  modifiers?: {
    shift: boolean;
    ctrl: boolean;
    alt: boolean;
    meta: boolean;
  };
  metadata?: any;
}

/**
 * 指针信息接口
 */
export interface PointerInfo {
  id: number;
  state: PointerState;
  position: Coordinates;
  startPosition: Coordinates;
  previousPosition: Coordinates;
  velocity: Coordinates;
  pressure: number;
  timestamp: number;
  device: InputDevice;
}

/**
 * 手势信息接口
 */
export interface GestureInfo {
  type: string;
  startPosition: Coordinates;
  currentPosition: Coordinates;
  deltaPosition: Coordinates;
  distance: number;
  angle: number;
  duration: number;
}

/**
 * 键盘映射配置
 */
export interface KeyboardMapping {
  [key: string]: string | string[];
}

/**
 * 输入系统配置
 */
export interface InputSystemConfig {
  enablePointer: boolean;
  enableKeyboard: boolean;
  enableGesture: boolean;
  pointerThreshold: number;
  dragThreshold: number;
  velocitySmoothing: number;
  keyboardMapping: KeyboardMapping;
  debugMode: boolean;
}

/**
 * 默认输入系统配置
 */
const DEFAULT_INPUT_CONFIG: InputSystemConfig = {
  enablePointer: true,
  enableKeyboard: true,
  enableGesture: false,
  pointerThreshold: 5,
  dragThreshold: 10,
  velocitySmoothing: 0.3,
  keyboardMapping: {
    '1': 'number_1',
    '2': 'number_2',
    '3': 'number_3',
    '4': 'number_4',
    '5': 'number_5',
    '6': 'number_6',
    '7': 'number_7',
    '8': 'number_8',
    '9': 'number_9',
    'Backspace': 'delete',
    'Delete': 'delete',
    'Escape': 'cancel',
    'ArrowUp': 'move_up',
    'ArrowDown': 'move_down',
    'ArrowLeft': 'move_left',
    'ArrowRight': 'move_right',
    'Enter': 'confirm',
    'Space': 'select'
  },
  debugMode: false
};

/**
 * 输入系统
 * 
 * 负责处理所有输入设备的输入事件，包括：
 * - 指针输入（鼠标、触摸）的统一处理
 * - 键盘输入和快捷键映射
 * - 手势识别和处理
 * - 输入状态管理和事件分发
 * - 多点触控支持
 */
export class InputSystem {
  private scene: Scene;
  private config: InputSystemConfig;
  
  // 输入状态
  private isEnabled: boolean = true;
  private activePointers: Map<number, PointerInfo> = new Map();
  private currentGesture: GestureInfo | null = null;
  private pressedKeys: Set<string> = new Set();
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();
  
  // 性能优化
  private lastUpdateTime: number = 0;
  private inputBuffer: InputEventData[] = [];
  private maxBufferSize: number = 100;

  constructor(scene: Scene, config: Partial<InputSystemConfig> = {}) {
    this.scene = scene;
    this.config = { ...DEFAULT_INPUT_CONFIG, ...config };
    
    this.initialize();
  }

  /**
   * 初始化输入系统
   */
  private initialize(): void {
    this.setupPointerInput();
    this.setupKeyboardInput();
    this.setupGestureInput();
    
    
  }

  /**
   * 设置指针输入
   */
  private setupPointerInput(): void {
    if (!this.config.enablePointer) {
      return;
    }

    // 监听指针事件
    this.scene.input.on('pointerdown', this.onPointerDown, this);
    this.scene.input.on('pointermove', this.onPointerMove, this);
    this.scene.input.on('pointerup', this.onPointerUp, this);
    this.scene.input.on('pointerout', this.onPointerOut, this);
    
    // 启用多点触控
    this.scene.input.setDefaultCursor('default');
  }

  /**
   * 设置键盘输入
   */
  private setupKeyboardInput(): void {
    if (!this.config.enableKeyboard || !this.scene.input.keyboard) {
      return;
    }

    // 监听所有键盘事件
    this.scene.input.keyboard.on('keydown', this.onKeyDown, this);
    this.scene.input.keyboard.on('keyup', this.onKeyUp, this);
  }

  /**
   * 设置手势输入
   */
  private setupGestureInput(): void {
    if (!this.config.enableGesture) {
      return;
    }

    // 手势识别逻辑
    // 这里可以扩展手势识别功能
  }

  /**
   * 指针按下处理
   */
  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled) {
      return;
    }

    const pointerInfo: PointerInfo = {
      id: pointer.id,
      state: PointerState.DOWN,
      position: { x: pointer.x, y: pointer.y },
      startPosition: { x: pointer.x, y: pointer.y },
      previousPosition: { x: pointer.x, y: pointer.y },
      velocity: { x: 0, y: 0 },
      pressure: (pointer as any).pressure || 1,
      timestamp: Date.now(),
      device: this.detectInputDevice(pointer)
    };

    this.activePointers.set(pointer.id, pointerInfo);

    // 发送输入事件
    this.emitInputEvent({
      type: InputEventType.POINTER_DOWN,
      device: pointerInfo.device,
      timestamp: pointerInfo.timestamp,
      position: pointerInfo.position,
      pressure: pointerInfo.pressure,
      button: pointer.button
    });

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 指针移动处理
   */
  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled) {
      return;
    }

    const pointerInfo = this.activePointers.get(pointer.id);
    if (!pointerInfo) {
      // 创建悬停状态的指针信息
      const hoverPointerInfo: PointerInfo = {
        id: pointer.id,
        state: PointerState.HOVERING,
        position: { x: pointer.x, y: pointer.y },
        startPosition: { x: pointer.x, y: pointer.y },
        previousPosition: { x: pointer.x, y: pointer.y },
        velocity: { x: 0, y: 0 },
        pressure: 0,
        timestamp: Date.now(),
        device: this.detectInputDevice(pointer)
      };

      // 发送悬停事件
      this.emitInputEvent({
        type: InputEventType.POINTER_MOVE,
        device: hoverPointerInfo.device,
        timestamp: hoverPointerInfo.timestamp,
        position: hoverPointerInfo.position
      });

      return;
    }

    // 更新指针信息
    const currentPosition = { x: pointer.x, y: pointer.y };
    const deltaTime = Date.now() - pointerInfo.timestamp;
    
    // 计算速度
    if (deltaTime > 0) {
      const deltaX = currentPosition.x - pointerInfo.previousPosition.x;
      const deltaY = currentPosition.y - pointerInfo.previousPosition.y;
      const newVelocity = {
        x: deltaX / deltaTime,
        y: deltaY / deltaTime
      };
      
      // 平滑速度
      pointerInfo.velocity = {
        x: pointerInfo.velocity.x * this.config.velocitySmoothing + newVelocity.x * (1 - this.config.velocitySmoothing),
        y: pointerInfo.velocity.y * this.config.velocitySmoothing + newVelocity.y * (1 - this.config.velocitySmoothing)
      };
    }

    // 检查是否开始拖拽
    const distance = this.calculateDistance(pointerInfo.startPosition, currentPosition);
    if (distance > this.config.dragThreshold && pointerInfo.state === PointerState.DOWN) {
      pointerInfo.state = PointerState.DRAGGING;
    }

    pointerInfo.previousPosition = pointerInfo.position;
    pointerInfo.position = currentPosition;
    pointerInfo.timestamp = Date.now();

    // 发送移动事件
    this.emitInputEvent({
      type: InputEventType.POINTER_MOVE,
      device: pointerInfo.device,
      timestamp: pointerInfo.timestamp,
      position: pointerInfo.position,
      previousPosition: pointerInfo.previousPosition,
      velocity: pointerInfo.velocity,
      pressure: (pointer as any).pressure || pointerInfo.pressure
    });
  }

  /**
   * 指针松开处理
   */
  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled) {
      return;
    }

    const pointerInfo = this.activePointers.get(pointer.id);
    if (!pointerInfo) {
      return;
    }

    // 更新最终状态
    pointerInfo.state = PointerState.IDLE;
    pointerInfo.position = { x: pointer.x, y: pointer.y };
    pointerInfo.timestamp = Date.now();

    // 发送松开事件
    this.emitInputEvent({
      type: InputEventType.POINTER_UP,
      device: pointerInfo.device,
      timestamp: pointerInfo.timestamp,
      position: pointerInfo.position,
      velocity: pointerInfo.velocity,
      button: pointer.button
    });

    // 清理指针信息
    this.activePointers.delete(pointer.id);

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 指针离开处理
   */
  private onPointerOut(pointer: Phaser.Input.Pointer): void {
    if (!this.isEnabled) {
      return;
    }

    const pointerInfo = this.activePointers.get(pointer.id);
    if (pointerInfo) {
      // 发送离开事件
      this.emitInputEvent({
        type: InputEventType.POINTER_OUT,
        device: pointerInfo.device,
        timestamp: Date.now(),
        position: pointerInfo.position
      });

      this.activePointers.delete(pointer.id);
    }
  }

  /**
   * 键盘按下处理
   */
  private onKeyDown(event: KeyboardEvent): void {
    if (!this.isEnabled) {
      return;
    }

    const key = event.key;
    
    // 防止重复触发
    if (this.pressedKeys.has(key)) {
      return;
    }
    
    this.pressedKeys.add(key);

    // 发送键盘事件
    this.emitInputEvent({
      type: InputEventType.KEY_DOWN,
      device: InputDevice.KEYBOARD,
      timestamp: Date.now(),
      key,
      keyCode: event.keyCode,
      modifiers: {
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey
      }
    });

    // 处理键盘映射
    this.processKeyboardMapping(key, true);

    if (this.config.debugMode) {
      
    }
  }

  /**
   * 键盘松开处理
   */
  private onKeyUp(event: KeyboardEvent): void {
    if (!this.isEnabled) {
      return;
    }

    const key = event.key;
    this.pressedKeys.delete(key);

    // 发送键盘事件
    this.emitInputEvent({
      type: InputEventType.KEY_UP,
      device: InputDevice.KEYBOARD,
      timestamp: Date.now(),
      key,
      keyCode: event.keyCode,
      modifiers: {
        shift: event.shiftKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey
      }
    });

    // 处理键盘映射
    this.processKeyboardMapping(key, false);
  }

  /**
   * 处理键盘映射
   */
  private processKeyboardMapping(key: string, isDown: boolean): void {
    const mapping = this.config.keyboardMapping[key];
    if (!mapping) {
      return;
    }

    const actions = Array.isArray(mapping) ? mapping : [mapping];
    
    actions.forEach(action => {
      this.emitInputEvent({
        type: isDown ? InputEventType.KEY_DOWN : InputEventType.KEY_UP,
        device: InputDevice.KEYBOARD,
        timestamp: Date.now(),
        key,
        metadata: { action }
      });
    });
  }

  /**
   * 检测输入设备类型
   */
  private detectInputDevice(pointer: Phaser.Input.Pointer): InputDevice {
    // 根据指针类型检测设备
    // 检查是否为触摸设备
    const pointerType = (pointer as any).pointerType;
    if (pointerType === 'touch') {
      return InputDevice.TOUCH;
    } else if (pointerType === 'mouse') {
      return InputDevice.MOUSE;
    }
    
    // 基于其他属性判断
    if ((pointer as any).pointerId !== undefined && (pointer as any).pointerId > 0) {
      return InputDevice.TOUCH;
    }
    
    // 默认返回鼠标
    return InputDevice.MOUSE;
  }

  /**
   * 计算两点间距离
   */
  private calculateDistance(pos1: Coordinates, pos2: Coordinates): number {
    const dx = pos2.x - pos1.x;
    const dy = pos2.y - pos1.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * 发送输入事件
   */
  private emitInputEvent(eventData: InputEventData): void {
    // 添加到缓冲区
    this.inputBuffer.push(eventData);
    
    // 限制缓冲区大小
    if (this.inputBuffer.length > this.maxBufferSize) {
      this.inputBuffer.shift();
    }

    // 发送事件
    const listeners = this.eventListeners.get(eventData.type);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(eventData);
        } catch (error) {
          console.error(`输入事件监听器执行错误 [${eventData.type}]:`, error);
        }
      });
    }

    // 发送通用输入事件
    const allListeners = this.eventListeners.get('input');
    if (allListeners) {
      allListeners.forEach(callback => {
        try {
          callback(eventData);
        } catch (error) {
          console.error('通用输入事件监听器执行错误:', error);
        }
      });
    }
  }

  /**
   * 获取指针信息
   */
  public getPointerInfo(pointerId: number): PointerInfo | null {
    return this.activePointers.get(pointerId) || null;
  }

  /**
   * 获取所有活动指针
   */
  public getActivePointers(): PointerInfo[] {
    return Array.from(this.activePointers.values());
  }

  /**
   * 检查键是否被按下
   */
  public isKeyPressed(key: string): boolean {
    return this.pressedKeys.has(key);
  }

  /**
   * 获取按下的键列表
   */
  public getPressedKeys(): string[] {
    return Array.from(this.pressedKeys);
  }

  /**
   * 获取输入历史
   */
  public getInputHistory(count: number = 10): InputEventData[] {
    return this.inputBuffer.slice(-count);
  }

  /**
   * 清除输入历史
   */
  public clearInputHistory(): void {
    this.inputBuffer = [];
  }

  /**
   * 启用输入
   */
  public enable(): void {
    this.isEnabled = true;
    
  }

  /**
   * 禁用输入
   */
  public disable(): void {
    this.isEnabled = false;
    
    // 清理活动状态
    this.activePointers.clear();
    this.pressedKeys.clear();
    this.currentGesture = null;
    
    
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
  public updateConfig(config: Partial<InputSystemConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 获取配置
   */
  public getConfig(): InputSystemConfig {
    return { ...this.config };
  }

  /**
   * 销毁输入系统
   */
  public destroy(): void {
    // 移除事件监听器
    this.scene.input.off('pointerdown', this.onPointerDown, this);
    this.scene.input.off('pointermove', this.onPointerMove, this);
    this.scene.input.off('pointerup', this.onPointerUp, this);
    this.scene.input.off('pointerout', this.onPointerOut, this);
    
    if (this.scene.input.keyboard) {
      this.scene.input.keyboard.off('keydown', this.onKeyDown, this);
      this.scene.input.keyboard.off('keyup', this.onKeyUp, this);
    }
    
    // 清理状态
    this.activePointers.clear();
    this.pressedKeys.clear();
    this.eventListeners.clear();
    this.inputBuffer = [];
    
    
  }
}