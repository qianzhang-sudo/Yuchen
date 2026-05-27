/**
 * 拖拽处理器组件
 * 
 * 负责处理数字从面板到网格的拖拽交互
 * 包含拖拽开始、拖拽过程、放置验证和反馈处理
 * 
 * @author 开发者
 * @date 2025-09-04
 */

import { Scene, GameObjects } from 'phaser';
import { NumberSprite } from './NumberSprite';
import { SudokuBoard } from './SudokuBoard';
import { NumberState, AssetManager } from '../managers/AssetManager';
import { SudokuValidator } from '../logic/SudokuValidator';
import { CellPosition, SudokuGrid, GameLevel } from '../types/GameTypes';
import { SoundTrigger, AudioSystem } from '../audio/AudioSystem';
import { EventBus } from '../EventBus';
import { ConfigLoader } from '../logic/ConfigLoader';
import { FeedbackController } from '../controllers/FeedbackController';

/**
 * 拖拽配置接口
 */
export interface DragConfig {
  /** 是否启用拖拽 */
  enabled: boolean;
  /** 吸附阈值（像素） */
  snapThreshold: number;
  /** 拖拽时透明度 */
  dragAlpha: number;
  /** 回弹动画时长 */
  animationDuration: number;
  /** 拖拽时缩放 */
  dragScale: number;
  /** 产生幽灵数字所需的最小拖拽距离（像素） */
  ghostActivationDistance: number;
}

/**
 * 拖拽事件接口
 */
export interface DragEvent {
  type: 'dragStart' | 'dragMove' | 'dragEnd' | 'dropSuccess' | 'dropFailed';
  data: {
    number: number;
    sprite: NumberSprite;
    startPosition?: { x: number; y: number };
    currentPosition?: { x: number; y: number };
    targetCell?: CellPosition;
    isValid?: boolean;
  };
}

/**
 * 拖拽状态枚举
 */
export enum DragState {
  IDLE = 'idle',
  DRAGGING = 'dragging',
  DROPPING = 'dropping'
}

/**
 * 拖拽处理器类
 */
export class DragHandler {
  private scene: Scene;
  private sudokuBoard: SudokuBoard;
  private assetManager: AssetManager;
  private feedbackController?: FeedbackController;
  private audioSystem?: AudioSystem;
  
  // 拖拽配置
  private config: DragConfig;
  
  // 当前拖拽状态
  private currentState: DragState = DragState.IDLE;
  private currentDragSprite?: NumberSprite;
  private dragProxy?: GameObjects.Image; // 拖拽代理对象
  private dragNumber?: number;
  private startPosition?: { x: number; y: number };
  private proxyStartPosition?: { x: number; y: number };
  private proxyTweens: Phaser.Tweens.Tween[] = [];
  private dragStartPointer?: { x: number; y: number };
  private originalParent?: GameObjects.Container;
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();

  /**
   * 构造函数
   * @param scene Phaser场景
   * @param sudokuBoard 数独棋盘组件
   * @param config 拖拽配置
   * @param feedbackController 反馈控制器（可选）
   * @param audioSystem 音频系统（可选）
   */
  constructor(scene: Scene, sudokuBoard: SudokuBoard, config?: Partial<DragConfig>, feedbackController?: FeedbackController, audioSystem?: AudioSystem) {
    this.scene = scene;
    this.sudokuBoard = sudokuBoard;
    this.assetManager = AssetManager.getInstance();
    this.feedbackController = feedbackController;
    this.audioSystem = audioSystem;
    
    // 默认配置
    this.config = {
      enabled: true,
      snapThreshold: 30,
      dragAlpha: 0.8,
      animationDuration: 300,
      dragScale: 1.1,
      ghostActivationDistance: 24,
      ...config
    };
    
    
  }

  /**
   * 为数字精灵启用拖拽
   * @param numberSprite 数字精灵
   * @param number 数字值
   */
  public enableDrag(numberSprite: NumberSprite, number: number): void {
    if (!this.config.enabled) {
      return;
    }
    
    
    
    // 确保精灵是可交互的
    numberSprite.setInteractive(true);
    
    // 设置拖拽属性
    this.scene.input.setDraggable(numberSprite);
    
    // 监听拖拽事件
    numberSprite.on('dragstart', (pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.onDragStart(pointer, numberSprite, number, dragX, dragY);
    });
    
    numberSprite.on('drag', (pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.onDrag(pointer, numberSprite, number, dragX, dragY);
    });
    
    numberSprite.on('dragend', (pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      this.onDragEnd(pointer, numberSprite, number, dragX, dragY)
        .catch(error => console.error('[DragHandler] 处理拖拽结束时出错:', error));
    });
    
    
  }

  /**
   * 为数字精灵禁用拖拽
   * @param numberSprite 数字精灵
   */
  public disableDrag(numberSprite: NumberSprite): void {
    
    
    // 禁用拖拽
    this.scene.input.setDraggable(numberSprite, false);
    
    // 移除所有拖拽事件监听器
    numberSprite.off('dragstart');
    numberSprite.off('drag');
    numberSprite.off('dragend');
    
    // 可选：禁用交互（这会让精灵完全不可点击）
    // numberSprite.setInteractive(false);
    
    
  }

  /**
   * 拖拽开始处理
   */
  private onDragStart(
    pointer: Phaser.Input.Pointer,
    sprite: NumberSprite,
    number: number,
    dragX: number,
    dragY: number
  ): void {
    if (this.currentState !== DragState.IDLE) {
      return;
    }
    
    
    
    this.currentState = DragState.DRAGGING;
    this.currentDragSprite = sprite;
    this.dragNumber = number;
    this.startPosition = { x: sprite.x, y: sprite.y };
    this.originalParent = sprite.parentContainer;
    
    this.playSound(SoundTrigger.CLICK);
    
    this.dragStartPointer = { x: pointer.x, y: pointer.y };
    this.proxyStartPosition = { x: pointer.x, y: pointer.y };
    this.dragProxy = undefined;
    this.clearProxyTweens();
    
    // 触发事件
    this.emitEvent('dragStart', {
      number,
      sprite,
      startPosition: { ...this.startPosition! },
      currentPosition: { x: pointer.x, y: pointer.y }
    });
  }

  /**
   * 拖拽过程处理
   */
  private onDrag(
    pointer: Phaser.Input.Pointer,
    sprite: NumberSprite,
    number: number,
    dragX: number,
    dragY: number
  ): void {
    if (this.currentState !== DragState.DRAGGING) {
      return;
    }

    if (!this.dragProxy) {
      const start = this.dragStartPointer ?? { x: pointer.x, y: pointer.y };
      const dx = pointer.x - start.x;
      const dy = pointer.y - start.y;
      const distanceSq = dx * dx + dy * dy;
      const threshold = this.config.ghostActivationDistance;
      if (distanceSq < threshold * threshold) {
        return;
      }

      this.createDragProxy(sprite, number, pointer.x, pointer.y);
    }

    if (!this.dragProxy) {
      return;
    }
    
    // 重要：不移动原始精灵，只移动代理
    // 更新拖拽代理位置（使用pointer坐标而非dragX/dragY）
    this.dragProxy.setPosition(pointer.x, pointer.y);
    
    // 阻止原始精灵移动
    sprite.setPosition(this.startPosition!.x, this.startPosition!.y);
    
    // 检测当前悬停的网格位置
    const targetCell = this.getTargetCell(pointer.x, pointer.y);
    
    // 更新视觉反馈
    this.updateDropZoneHighlight(targetCell);
    
    // 触发事件
    this.emitEvent('dragMove', {
      number,
      sprite,
      currentPosition: { x: pointer.x, y: pointer.y },
      targetCell
    });
  }

  /**
   * 拖拽结束处理
   */
  private async onDragEnd(
    pointer: Phaser.Input.Pointer,
    sprite: NumberSprite,
    number: number,
    dragX: number,
    dragY: number
  ): Promise<void> {
    if (this.currentState !== DragState.DRAGGING) {
      return;
    }
    
    // 检查是否真的发生了拖拽：如果没有创建 dragProxy 且移动距离很小，说明只是点击而不是拖拽
    // 在这种情况下，应该让 click 事件处理，而不是在这里处理，避免重复放置
    if (!this.dragProxy && this.dragStartPointer) {
      const dx = pointer.x - this.dragStartPointer.x;
      const dy = pointer.y - this.dragStartPointer.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const dragThreshold = this.config.ghostActivationDistance || 24; // 使用配置的阈值（默认24像素）
      
      // 如果移动距离小于阈值，认为是点击而不是拖拽，不处理拖放逻辑
      // 让 click 事件来处理点击逻辑
      if (distance < dragThreshold) {
        this.cleanupDrag();
        return;
      }
    }
    
    // 如果没有 dragProxy 也没有起始位置记录，说明可能不是真正的拖拽，不处理
    if (!this.dragProxy && !this.dragStartPointer) {
      this.cleanupDrag();
      return;
    }
    
    this.currentState = DragState.DROPPING;
    
    // 确保原始精灵回到原位
    sprite.setPosition(this.startPosition!.x, this.startPosition!.y);
    
    // 检测放置位置（使用pointer坐标）
    const targetCell = this.getTargetCell(pointer.x, pointer.y);
    
    try {
      if (targetCell) {
        const isValid = this.validateDrop(targetCell, number);
        
        if (isValid) {
          await this.handleSuccessfulDrop(sprite, number, targetCell);
        } else {
          await this.handleFailedDrop(sprite, number, targetCell);
        }
      } else {
        await this.handleInvalidDrop(sprite, number);
      }
    } finally {
      this.cleanupDrag();
    }
  }

  /**
   * 创建拖拽代理对象（数字副本）
   */
  private createDragProxy(sprite: NumberSprite, number: number, x: number, y: number): void {
    // 获取数字纹理
    const textureKey = this.assetManager.getNumberKey(number, NumberState.SELECTED);
    if (!this.proxyStartPosition) {
      this.proxyStartPosition = { x, y };
    }
    
    this.proxyTweens.forEach(tween => tween.stop());
    this.proxyTweens = [];
    
    // 创建代理精灵（作为副本）
    this.dragProxy = this.scene.add.image(x, y, textureKey);
    this.dragProxy.setOrigin(0.5, 0.5);
    this.dragProxy.setScale(this.config.dragScale);
    this.dragProxy.setAlpha(this.config.dragAlpha);
    this.dragProxy.setDepth(1000); // 确保在最顶层
    
    
    
  }

  /**
   * 获取目标网格位置
   */
  private getTargetCell(x: number, y: number): CellPosition | null {
    try {
      
      
      const worldX = x;
      const worldY = y;
      
      
      
      const cellPosition = this.sudokuBoard.getCellAtWorldPoint(worldX, worldY);
      
      if (cellPosition) {
        
        return cellPosition;
      }
      
      
      return null;
      
    } catch (error) {
      console.error(`[DragHandler] 获取目标单元格失败:`, error);
      return null;
    }
  }

  /**
   * 直接计算单元格位置（备用方法）
   */
  private calculateCellDirectly(relativeX: number, relativeY: number, _boardType: '3x3' | '9x9'): CellPosition | null {
    void _boardType;
    return this.sudokuBoard.getCellAtWorldPoint(
      this.sudokuBoard.x + relativeX,
      this.sudokuBoard.y + relativeY
    );
  }

  private registerProxyTween(tween: Phaser.Tweens.Tween): void {
    this.proxyTweens.push(tween);
  }

  private removeProxyTween(tween: Phaser.Tweens.Tween): void {
    this.proxyTweens = this.proxyTweens.filter(activeTween => activeTween !== tween);
  }

  private clearProxyTweens(stopTweens: boolean = true): void {
    if (stopTweens) {
      this.proxyTweens.forEach(tween => tween.stop());
    }
    this.proxyTweens = [];
  }

  private async animateProxyToCell(targetPosition: { x: number; y: number }): Promise<void> {
    if (!this.dragProxy) {
      return;
    }

    const proxy = this.dragProxy;

    await new Promise<void>((resolve) => {
      const moveTween = this.scene.tweens.add({
        targets: proxy,
        x: targetPosition.x,
        y: targetPosition.y,
        duration: 160,
        ease: 'Power2',
        onComplete: () => {
          this.removeProxyTween(moveTween);
          const fadeTween = this.scene.tweens.add({
            targets: proxy,
            alpha: 0,
            scale: this.config.dragScale * 0.85,
            duration: 200,
            ease: 'Sine.easeIn',
            onComplete: () => {
              this.removeProxyTween(fadeTween);
              if (proxy.active) {
                proxy.destroy();
              }
              if (this.dragProxy === proxy) {
                this.dragProxy = undefined;
              }
              this.proxyStartPosition = undefined;
              resolve();
            }
          });
          this.registerProxyTween(fadeTween);
        }
      });
      this.registerProxyTween(moveTween);
    });
  }

  private async animateProxyBackToStart(): Promise<void> {
    if (!this.dragProxy) {
      return;
    }

    const proxy = this.dragProxy;
    const target = this.proxyStartPosition ?? { x: proxy.x, y: proxy.y };

    await new Promise<void>((resolve) => {
      proxy.setDepth(1000);
      const fadeTween = this.scene.tweens.add({
        targets: proxy,
        alpha: 0,
        scale: this.config.dragScale * 0.9,
        duration: 140,
        ease: 'Sine.easeIn',
        onComplete: () => {
          this.removeProxyTween(fadeTween);
          proxy.setPosition(target.x, target.y);
          if (proxy.active) {
            proxy.destroy();
          }
          if (this.dragProxy === proxy) {
            this.dragProxy = undefined;
          }
          this.proxyStartPosition = undefined;
          resolve();
        }
      });
      this.registerProxyTween(fadeTween);
    });
  }

  /**
   * 验证放置是否有效
   */
  private validateDrop(targetCell: CellPosition, number: number): boolean {
    try {
      // 获取当前网格数据
      const currentGrid = this.getCurrentGrid();
      if (!currentGrid) {
        console.warn(`[DragHandler] 无法获取当前网格数据`);
        return false;
      }
      
      // 检查位置是否为空
      if (!SudokuValidator.isEmpty(currentGrid, targetCell.row, targetCell.col)) {
        
        return false;
      }
      
      // 🔑 核心修复：从ConfigLoader获取正确答案，而不是从cellData.solution
      const configLoader = ConfigLoader.getInstance();
      const boardType = this.sudokuBoard.getBoardType();
      const currentLevel = (boardType === '3x3' || boardType === '4x4') ? GameLevel.LEVEL_1 : GameLevel.LEVEL_2;
      const correctAnswer = configLoader.getCorrectAnswer(currentLevel, targetCell.row, targetCell.col);
      
      // 📊 对比拖入的数字与solution答案
      const isCorrect = number === correctAnswer;
      
      console.log(`[DEBUG][DragHandler] 🔍 验证数字放置:`, {
        position: `[${targetCell.row}, ${targetCell.col}]`,
        draggedNumber: number,
        solutionNumber: correctAnswer,
        boardType: boardType,
        currentLevel: currentLevel,
        isCorrect: isCorrect ? '✅ 正确' : '❌ 错误'
      });
      
      // 只有答案正确才允许放置
      if (!isCorrect) {
        
        return false;
      }
      
      
      return true;
      
    } catch (error) {
      console.error(`[DragHandler] 验证放置时出错:`, error);
      return false;
    }
  }

  /**
   * 处理成功放置
   */
  private async handleSuccessfulDrop(sprite: NumberSprite, number: number, targetCell: CellPosition): Promise<void> {
    
    
    // 计算目标位置
    const targetPosition = this.calculateCellCenterPosition(targetCell);
    
    
    // 创建径向扩散光晕效果和幽灵数字动画
    if (this.feedbackController) {
      
      this.feedbackController.createRadialFlash(targetPosition.x, targetPosition.y);
      
      // 🆕 获取数字的实际缩放值（从棋盘获取）
      const numberScale = this.getNumberScaleFromBoard();
      
      this.feedbackController.createGhostNumber(number, targetPosition.x, targetPosition.y, numberScale);
    } else {
      console.warn('⚠️ feedbackController not available, skipping visual effects');
    }
    
    await this.animateProxyToCell(targetPosition);
    
    // 更新棋盘数据并淡入网格数字
    this.updateBoardData(targetCell, number, { animate: true });
    
    this.playSound(SoundTrigger.CORRECT);
    
    // 触发成功事件
    this.emitEvent('dropSuccess', {
      number,
      sprite,
      targetCell,
      isValid: true
    });
    
    // 通知游戏状态更新
    this.notifyGameStateUpdate(targetCell, number, true);
  }

  /**
   * 处理失败放置
   */
  private async handleFailedDrop(sprite: NumberSprite, number: number, targetCell: CellPosition): Promise<void> {
    
    
    await this.animateProxyBackToStart();
    
    this.playSound(SoundTrigger.ERROR);
    
    // 触发失败事件
    this.emitEvent('dropFailed', {
      number,
      sprite,
      targetCell,
      isValid: false,
      reason: 'position_occupied'
    });
    
    this.showValidationError(targetCell, number);
  }

  /**
   * 处理无效放置（不在网格内）
   */
  private async handleInvalidDrop(sprite: NumberSprite, number: number): Promise<void> {
    
    
    await this.animateProxyBackToStart();
    
    this.playSound(SoundTrigger.ERROR);
    
    // 触发失败事件
    this.emitEvent('dropFailed', {
      number,
      sprite,
      isValid: false
    });
  }

  /**
   * 回弹动画到起始位置
   */
  private animateBackToStart(sprite: NumberSprite): void {
    if (!this.startPosition) {
      sprite.setAlpha(1.0);
      return;
    }
    
    this.scene.tweens.add({
      targets: sprite,
      x: this.startPosition.x,
      y: this.startPosition.y,
      alpha: 1.0,
      duration: this.config.animationDuration,
      ease: 'Back.easeOut'
    });
  }

  /**
   * 更新放置区域高亮
   */
  private updateDropZoneHighlight(targetCell: CellPosition | null): void {
    // 这里可以添加高亮逻辑，显示可放置的区域
    // 例如调用 HighlightSystem 来高亮目标单元格
  }

  /**
   * 获取当前网格数据
   */
  private getCurrentGrid(): SudokuGrid | null {
    try {
      // 这里需要从游戏状态或棋盘组件获取当前网格数据
      return this.sudokuBoard.getCurrentGrid();
    } catch (error) {
      console.error(`[DragHandler] 获取当前网格数据失败:`, error);
      return null;
    }
  }

  /**
   * 更新棋盘数据
   */
  private updateBoardData(targetCell: CellPosition, number: number, options?: { animate?: boolean }): void {
    try {
      // 调用棋盘组件的方法来更新数据
      this.sudokuBoard.fillNumber(targetCell.row, targetCell.col, number, true, {
        animate: options?.animate
      });
    } catch (error) {
      console.error(`[DragHandler] 更新棋盘数据失败:`, error);
    }
  }

  /**
   * 通知游戏状态更新
   */
  private notifyGameStateUpdate(targetCell: CellPosition, number: number, isCorrect: boolean): void {
    // 通过事件总线通知游戏状态管理器
    EventBus.emit('gameAction', {
      type: 'numberPlaced',
      data: {
        position: targetCell,
        number,
        isCorrect,
        timestamp: Date.now()
      }
    });
  }

  /**
   * 播放音效
   */
  private playSound(trigger: SoundTrigger): void {
    try {
      // 直接调用音频系统播放音效
      if (this.audioSystem) {
        this.audioSystem.playSound(trigger, { volume: 1 });
      }
    } catch (error) {
      console.warn(`[DragHandler] 播放音效失败:`, error);
    }
  }

  /**
   * 清理拖拽状态
   */
  private cleanupDrag(): void {
    // 恢复原始精灵状态（如果存在）
    if (this.currentDragSprite) {
      this.currentDragSprite.setAlpha(1.0);
      
    }
    
    // 销毁拖拽代理
    if (this.dragProxy) {
      this.dragProxy.destroy();
      this.dragProxy = undefined;
    }
    this.clearProxyTweens();
    this.proxyStartPosition = undefined;
    this.dragStartPointer = undefined;
    
    // 重置状态
    this.currentState = DragState.IDLE;
    this.currentDragSprite = undefined;
    this.dragNumber = undefined;
    this.startPosition = undefined;
    this.originalParent = undefined;
    
    
  }

  /**
   * 设置拖拽配置
   * @param config 新的配置
   */
  public setConfig(config: Partial<DragConfig>): void {
    this.config = { ...this.config, ...config };
    
  }

  /**
   * 获取当前拖拽状态
   */
  public getCurrentState(): DragState {
    return this.currentState;
  }

  /**
   * 禁用拖拽
   */
  public disable(): void {
    this.config.enabled = false;
    
  }

  /**
   * 启用拖拽
   */
  public enable(): void {
    this.config.enabled = true;
    
  }

  /**
   * 添加事件监听器
   * @param eventType 事件类型
   * @param callback 回调函数
   */
  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  /**
   * 移除事件监听器
   * @param eventType 事件类型
   * @param callback 回调函数
   */
  public removeEventListener(eventType: string, callback: Function): void {
    const callbacks = this.eventListeners.get(eventType);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * 触发事件
   * @param eventType 事件类型
   * @param data 事件数据
   */
  private emitEvent(eventType: string, data: any): void {
    const callbacks = this.eventListeners.get(eventType);
    if (callbacks) {
      callbacks.forEach(callback => callback({ 
        type: eventType, 
        data,
        source: this
      }));
    }
  }

  /**
   * 计算单元格中心位置
   * @param targetCell 目标单元格
   * @returns 单元格中心的世界坐标
   */
  private calculateCellCenterPosition(targetCell: CellPosition): { x: number; y: number } {
    try {
      const center = this.sudokuBoard.getCellWorldCenter(targetCell.row, targetCell.col);
      
      if (!center) {
        throw new Error('无法获取单元格中心点');
      }
      
      
      
      return center;
    } catch (error) {
      console.error(`[DragHandler] 计算单元格中心位置失败:`, error);
      // 返回默认位置
      return { x: this.sudokuBoard.x, y: this.sudokuBoard.y };
    }
  }

  /**
   * 销毁组件
   */
  public destroy(): void {
    
    
    // 清理当前拖拽状态
    this.cleanupDrag();
    
    // 清理事件监听器
    this.eventListeners.clear();
    
    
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
      console.warn('⚠️ 未找到任何数字精灵，使用默认缩放值 1.0');
      return 1.0;
    } catch (error) {
      console.error('[DragHandler] 获取数字缩放值失败:', error);
      return 1.0;
    }
  }

  /**
   * 高亮冲突的单元格
   */
  private highlightConflictCells(targetCell: CellPosition, number: number): void {
    try {
      // 简化后不再有冲突单元格的概念
      // 因为只对比答案，不检查数独规则
      
      
      // 如果需要，可以高亮目标单元格本身
      this.emitEvent('highlightTarget', {
        targetCell: targetCell,
        duration: 2000 // 2秒后自动消失
      });
    } catch (error) {
      console.error(`[DragHandler] 高亮目标单元格失败:`, error);
    }
  }
  
  /**
   * 显示验证错误提示
   */
  private showValidationError(targetCell: CellPosition, number: number, message: string = '无法放置'): void {
    try {
      
      
      // 通过事件系统显示错误提示
      this.emitEvent('showValidationError', {
        message: message,  // 使用传入的错误信息
        position: targetCell,
        number,
        errorType: message.includes('数字') ? 'wrong_number' : 'position_occupied',
        duration: 2000 // 2秒后自动消失
      });
      
      // 同时发送错误音效事件
      EventBus.emit('showError', {
        type: 'placement',
        duration: 1500,
        cellPosition: targetCell,
        message: message,
        position: targetCell,
        number,
        shouldShake: true
      });
    } catch (error) {
      console.error(`[DragHandler] 显示错误提示失败:`, error);
    }
  }
}
