/**
 * 渐进式渲染控制器
 * 
 * 负责管理第一关4×4棋盘的渐进式渲染功能
 * 包括阶段管理、区域填满检测、动画播放等
 */

import { Scene, GameObjects } from 'phaser';
import { CellState } from '../types/GameTypes';
import {
  ProgressiveRenderConfig,
  PROGRESSIVE_RENDER_CONFIG,
  RegionDefinition,
  ExtensionDirection,
  StageTransition,
  isCellVisibleAtStage,
  getCellRegion,
  getStageTransition,
  getVisibleBounds,
  isCellInRegion,
  getBoardOffset
} from '../config/progressive-render-config';
import { BoardMetrics, CellView } from './SudokuBoardTypes';

/**
 * 区域完成检测结果
 */
export interface RegionCompletionResult {
  /** 区域编号 */
  regionNum: number;
  /** 是否完成 */
  isComplete: boolean;
  /** 已填入的正确格子数 */
  correctCount: number;
  /** 区域总格子数 */
  totalCount: number;
}

/**
 * 渐进式渲染控制器
 */
export class ProgressiveRenderController {
  private scene: Scene;
  private config: ProgressiveRenderConfig;
  
  /** 当前显示阶段（1-4） */
  private currentStage: number = 1;
  
  /** 是否正在播放动画 */
  private isAnimating: boolean = false;
  
  /** 边框延伸动画专用Graphics对象 */
  private extensionGraphics?: GameObjects.Graphics;
  
  /** 内容淡入动画使用的临时Graphics对象 */
  private tempGridGraphics?: GameObjects.Graphics;
  
  /** 动画过程中使用的tweens引用（用于清理） */
  private activeTweens: Phaser.Tweens.Tween[] = [];
  
  /** 事件监听器 */
  private eventListeners: Map<string, Function[]> = new Map();

  constructor(scene: Scene, config?: Partial<ProgressiveRenderConfig>) {
    this.scene = scene;
    this.config = { ...PROGRESSIVE_RENDER_CONFIG, ...config };
  }

  /**
   * 获取当前显示阶段
   */
  public getCurrentStage(): number {
    return this.currentStage;
  }

  /**
   * 获取配置
   */
  public getConfig(): ProgressiveRenderConfig {
    return this.config;
  }

  /**
   * 是否正在播放动画
   */
  public getIsAnimating(): boolean {
    return this.isAnimating;
  }

  /**
   * 检查渐进式渲染是否启用
   */
  public isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * 检查指定单元格在当前阶段是否可见
   */
  public isCellVisible(row: number, col: number): boolean {
    if (!this.config.enabled) {
      return true; // 禁用时所有单元格可见
    }
    return isCellVisibleAtStage(row, col, this.currentStage, this.config);
  }

  /**
   * 检查指定单元格在当前阶段是否可交互
   */
  public isCellInteractive(row: number, col: number): boolean {
    if (!this.config.enabled) {
      return true; // 禁用时所有单元格可交互
    }
    // 动画进行中不可交互
    if (this.isAnimating) {
      return false;
    }
    return this.isCellVisible(row, col);
  }

  /**
   * 获取指定单元格所属的区域编号
   */
  public getCellRegion(row: number, col: number): number {
    return getCellRegion(row, col, this.config);
  }

  /**
   * 检查指定区域是否已填满（所有格子正确）
   * @param regionNum 区域编号（1-4）
   * @param gridData 棋盘数据
   * @returns 区域完成检测结果
   */
  public checkRegionComplete(
    regionNum: number,
    gridData: Array<Array<{ value: number; solution: number; state: CellState }>>
  ): RegionCompletionResult {
    const region = this.config.regions[regionNum];
    if (!region) {
      return { regionNum, isComplete: false, correctCount: 0, totalCount: 0 };
    }

    let correctCount = 0;
    let totalCount = 0;

    for (let row = region.startRow; row <= region.endRow; row++) {
      for (let col = region.startCol; col <= region.endCol; col++) {
        totalCount++;
        const cell = gridData[row]?.[col];
        if (!cell) continue;

        // 检查格子是否正确填入
        if (cell.value !== 0 && 
            cell.value === cell.solution && 
            cell.state === CellState.CORRECT) {
          correctCount++;
        } else if (cell.state === CellState.PRESET && cell.value !== 0) {
          // 预设数字也算正确
          correctCount++;
        }
      }
    }

    return {
      regionNum,
      isComplete: correctCount === totalCount,
      correctCount,
      totalCount
    };
  }

  /**
   * 检查当前阶段区域是否填满，如果填满则触发下一阶段
   * @param gridData 棋盘数据
   * @returns 是否触发了阶段扩展
   */
  public checkAndTriggerExpansion(
    gridData: Array<Array<{ value: number; solution: number; state: CellState }>>
  ): boolean {
    if (!this.config.enabled || this.isAnimating || this.currentStage >= 4) {
      return false;
    }

    // 检查当前阶段的区域是否填满
    const result = this.checkRegionComplete(this.currentStage, gridData);
    
    if (result.isComplete) {
      // 触发下一阶段扩展
      this.emitEvent('regionComplete', { 
        region: this.currentStage, 
        result 
      });
      return true;
    }

    return false;
  }

  /**
   * 获取当前阶段的显示范围（用于网格线绘制）
   */
  public getVisibleBounds(): { minRow: number; maxRow: number; minCol: number; maxCol: number } {
    return getVisibleBounds(this.currentStage, this.config);
  }

  /**
   * 获取下一阶段的过渡信息
   */
  public getNextTransition(): StageTransition | undefined {
    return getStageTransition(this.currentStage, this.config);
  }

  /**
   * 播放区域扩展动画
   * @param cells 单元格视图二维数组
   * @param metrics 棋盘度量信息
   * @param gridGraphics 主网格线Graphics对象
   * @param parentContainer 父容器（用于添加动画Graphics）
   * @returns Promise，动画完成时resolve
   */
  public async playExpansionAnimation(
    cells: CellView[][],
    metrics: BoardMetrics,
    gridGraphics: GameObjects.Graphics,
    parentContainer: GameObjects.Container,
    fitNumberSpriteToCell?: (view: CellView) => void
  ): Promise<void> {
    const transition = this.getNextTransition();
    if (!transition) {
      return;
    }

    this.isAnimating = true;

    try {
      // 第一阶段：边框线延伸动画 + 棋盘位置移动动画（同步进行）
      await this.playBorderExtensionAnimationWithBoardMovement(
        transition,
        metrics,
        parentContainer
      );

      // 创建临时Graphics对象绘制网格线
      this.tempGridGraphics = this.scene.add.graphics({ x: 0, y: 0 });
      this.tempGridGraphics.setAlpha(0); // 初始透明
      parentContainer.add(this.tempGridGraphics);

      // 第二阶段：网格线和内容同时淡入动画
      await this.playContentFadeInAnimation(
        transition.newRegion,
        cells,
        metrics,
        this.tempGridGraphics
      );

      // 更新阶段
      this.currentStage = transition.toStage;

      // 恢复所有可见区域数字精灵的尺寸（防止完成动画后数字保持放大状态）
      if (fitNumberSpriteToCell) {
        const visibleBounds = this.getVisibleBounds();
        for (let row = visibleBounds.minRow; row <= visibleBounds.maxRow; row++) {
          for (let col = visibleBounds.minCol; col <= visibleBounds.maxCol; col++) {
            const cellView = cells[row]?.[col];
            if (cellView && cellView.numberSprite) {
              // 停止可能正在进行的缩放动画
              this.scene.tweens.killTweensOf(cellView.numberSprite);
              // 恢复数字精灵的正确尺寸
              fitNumberSpriteToCell(cellView);
            }
          }
        }
      }

      // 重绘完整网格线
      this.emitEvent('stageChanged', {
        fromStage: transition.fromStage,
        toStage: transition.toStage,
        newRegion: transition.newRegion
      });

    } finally {
      this.isAnimating = false;
      
      // 清理动画Graphics
      if (this.extensionGraphics) {
        this.extensionGraphics.destroy();
        this.extensionGraphics = undefined;
      }
      
      // 清理临时网格线Graphics（确保总是被清理）
      if (this.tempGridGraphics) {
        this.tempGridGraphics.clear();
        this.tempGridGraphics.destroy();
        this.tempGridGraphics = undefined;
      }
      
      // 清理tweens引用
      this.activeTweens = [];
    }
  }

  /**
   * 播放边框线延伸动画 + 棋盘位置移动动画（同步进行）
   */
  private async playBorderExtensionAnimationWithBoardMovement(
    transition: StageTransition,
    metrics: BoardMetrics,
    boardContainer: GameObjects.Container
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      const animConfig = this.config.animation.borderExtension;
      const region = this.config.regions[transition.newRegion];
      if (!region) {
        resolve();
        return;
      }

      // 创建用于动画的Graphics对象
      this.extensionGraphics = this.scene.add.graphics({ x: 0, y: 0 });
      boardContainer.add(this.extensionGraphics);

      const stepX = metrics.cellSize.width + metrics.cellSpacing;
      const stepY = metrics.cellSize.height + metrics.cellSpacing;
      const borderStyle = this.config.gridLineStyles.border;

      // 计算新区域的边框位置
      const startX = region.startCol * stepX;
      const startY = region.startRow * stepY;
      const regionWidth = (region.endCol - region.startCol + 1) * stepX - metrics.cellSpacing;
      const regionHeight = (region.endRow - region.startRow + 1) * stepY - metrics.cellSpacing;

      // 计算棋盘位置移动目标
      const fromOffset = getBoardOffset(transition.fromStage, metrics.cellSize.width, metrics.cellSize.height, metrics.cellSpacing);
      const toOffset = getBoardOffset(transition.toStage, metrics.cellSize.width, metrics.cellSize.height, metrics.cellSpacing);
      const boardMoveX = toOffset.x - fromOffset.x;
      const boardMoveY = toOffset.y - fromOffset.y;
      
      // 获取棋盘当前位置（初始位置）
      const boardStartX = boardContainer.x;
      const boardStartY = boardContainer.y;

      // 动画进度对象
      const progress = { value: 0 };

      const tween = this.scene.tweens.add({
        targets: progress,
        value: 1,
        duration: animConfig.duration,
        ease: animConfig.ease,
        onUpdate: () => {
          if (!this.extensionGraphics) return;
          
          this.extensionGraphics.clear();
          this.extensionGraphics.lineStyle(
            borderStyle.width,
            borderStyle.color,
            borderStyle.alpha
          );

          if (transition.direction === ExtensionDirection.HORIZONTAL) {
            // 水平延伸：上边框线和下边框线从左向右伸长
            const currentWidth = regionWidth * progress.value;

            // 上边框线
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX - borderStyle.width / 2, startY - borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX + currentWidth + borderStyle.width / 2, startY - borderStyle.width / 2);
            this.extensionGraphics.strokePath();

            // 下边框线
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX - borderStyle.width / 2, startY + regionHeight + borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX + currentWidth + borderStyle.width / 2, startY + regionHeight + borderStyle.width / 2);
            this.extensionGraphics.strokePath();

            // 右边框线（随着延伸移动）
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX + currentWidth + borderStyle.width / 2, startY - borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX + currentWidth + borderStyle.width / 2, startY + regionHeight + borderStyle.width / 2);
            this.extensionGraphics.strokePath();

          } else {
            // 垂直延伸：左边框线和右边框线从上向下伸长
            const currentHeight = regionHeight * progress.value;

            // 左边框线
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX - borderStyle.width / 2, startY - borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX - borderStyle.width / 2, startY + currentHeight + borderStyle.width / 2);
            this.extensionGraphics.strokePath();

            // 右边框线
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX + regionWidth + borderStyle.width / 2, startY - borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX + regionWidth + borderStyle.width / 2, startY + currentHeight + borderStyle.width / 2);
            this.extensionGraphics.strokePath();

            // 下边框线（随着延伸移动）
            this.extensionGraphics.beginPath();
            this.extensionGraphics.moveTo(startX - borderStyle.width / 2, startY + currentHeight + borderStyle.width / 2);
            this.extensionGraphics.lineTo(startX + regionWidth + borderStyle.width / 2, startY + currentHeight + borderStyle.width / 2);
            this.extensionGraphics.strokePath();
          }
          
          // 同步更新棋盘位置
          if (boardMoveX !== 0 || boardMoveY !== 0) {
            boardContainer.setPosition(
              boardStartX + boardMoveX * progress.value,
              boardStartY + boardMoveY * progress.value
            );
          }
        },
        onComplete: () => {
          resolve();
        }
      });

      this.activeTweens.push(tween);
    });
  }

  /**
   * 播放内容淡入动画（包括网格线和数字）
   */
  private async playContentFadeInAnimation(
    regionNum: number,
    cells: CellView[][],
    metrics: BoardMetrics,
    gridGraphics: GameObjects.Graphics
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      const animConfig = this.config.animation.contentFadeIn;
      const region = this.config.regions[regionNum];
      if (!region) {
        resolve();
        return;
      }

      // 延迟开始
      this.scene.time.delayedCall(animConfig.delay, () => {
        // 绘制新区域的内部网格线
        this.drawInternalGridLines(gridGraphics, region, metrics);
        
        // 收集该区域的所有单元格容器
        const containers: GameObjects.Container[] = [];
        
        for (let row = region.startRow; row <= region.endRow; row++) {
          for (let col = region.startCol; col <= region.endCol; col++) {
            const cellView = cells[row]?.[col];
            if (cellView) {
              // 设置初始状态
              cellView.container.setVisible(true);
              cellView.container.setAlpha(0);
              containers.push(cellView.container);
            }
          }
        }

        if (containers.length === 0) {
          resolve();
          return;
        }

        // 创建淡入动画（网格线和单元格同时淡入）
        const tween = this.scene.tweens.add({
          targets: [gridGraphics, ...containers],
          alpha: 1,
          duration: animConfig.duration,
          ease: animConfig.ease,
          onComplete: () => {
            // 启用交互
            for (const container of containers) {
              container.setInteractive();
            }
            resolve();
          }
        });

        this.activeTweens.push(tween);
      });
    });
  }

  /**
   * 绘制区域内部网格线
   */
  private drawInternalGridLines(
    graphics: GameObjects.Graphics,
    region: RegionDefinition,
    metrics: BoardMetrics
  ): void {
    graphics.clear();
    
    const stepX = metrics.cellSize.width + metrics.cellSpacing;
    const stepY = metrics.cellSize.height + metrics.cellSpacing;
    const normalStyle = metrics.lineStyles.normal;

    // 绘制区域内的垂直网格线
    for (let col = region.startCol + 1; col <= region.endCol; col++) {
      const x = col * stepX - metrics.cellSpacing / 2;
      const yStart = region.startRow * stepY;
      const yEnd = (region.endRow + 1) * stepY - metrics.cellSpacing;

      graphics.lineStyle(normalStyle.width, normalStyle.color, normalStyle.alpha);
      graphics.beginPath();
      graphics.moveTo(x, yStart);
      graphics.lineTo(x, yEnd);
      graphics.strokePath();
    }

    // 绘制区域内的水平网格线
    for (let row = region.startRow + 1; row <= region.endRow; row++) {
      const y = row * stepY - metrics.cellSpacing / 2;
      const xStart = region.startCol * stepX;
      const xEnd = (region.endCol + 1) * stepX - metrics.cellSpacing;

      graphics.lineStyle(normalStyle.width, normalStyle.color, normalStyle.alpha);
      graphics.beginPath();
      graphics.moveTo(xStart, y);
      graphics.lineTo(xEnd, y);
      graphics.strokePath();
    }
  }

  /**
   * 初始化单元格可见性（根据当前阶段设置）
   */
  public initializeCellVisibility(cells: CellView[][]): void {
    if (!this.config.enabled) {
      // 禁用时所有单元格可见
      for (const row of cells) {
        for (const cell of row) {
          cell.container.setVisible(true);
          cell.container.setAlpha(1);
        }
      }
      return;
    }

    // 根据当前阶段设置可见性
    for (let row = 0; row < cells.length; row++) {
      for (let col = 0; col < cells[row].length; col++) {
        const cellView = cells[row][col];
        const isVisible = this.isCellVisible(row, col);
        
        cellView.container.setVisible(isVisible);
        cellView.container.setAlpha(isVisible ? 1 : 0);
        
        // 设置交互状态
        if (isVisible) {
          cellView.container.setInteractive();
        } else {
          cellView.container.disableInteractive();
        }
      }
    }
  }

  /**
   * 设置单元格交互状态
   */
  public updateCellInteractivity(
    row: number, 
    col: number, 
    cellView: CellView
  ): void {
    if (!this.config.enabled) {
      cellView.container.setInteractive();
      return;
    }

    if (this.isCellInteractive(row, col)) {
      cellView.container.setInteractive();
    } else {
      cellView.container.disableInteractive();
    }
  }

  /**
   * 重置到初始阶段
   */
  public reset(): void {
    // 取消所有进行中的动画
    this.cancelAllAnimations();
    
    // 重置状态
    this.currentStage = 1;
    this.isAnimating = false;
  }

  /**
   * 取消所有进行中的动画
   */
  public cancelAllAnimations(): void {
    for (const tween of this.activeTweens) {
      if (tween && !tween.isDestroyed()) {
        tween.stop();
      }
    }
    this.activeTweens = [];

    if (this.extensionGraphics) {
      this.extensionGraphics.destroy();
      this.extensionGraphics = undefined;
    }
    
    // 清理临时网格线Graphics
    if (this.tempGridGraphics) {
      this.tempGridGraphics.clear();
      this.tempGridGraphics.destroy();
      this.tempGridGraphics = undefined;
    }

    this.isAnimating = false;
  }

  /**
   * 清理扩展动画Graphics对象（用于横竖屏切换时清理）
   */
  public cleanupExtensionGraphics(): void {
    // 清理边框延伸动画Graphics
    if (this.extensionGraphics) {
      this.extensionGraphics.clear();
      this.extensionGraphics.destroy();
      this.extensionGraphics = undefined;
    }
    
    // 清理内容淡入动画的临时Graphics（这是导致内部网格线残留的原因）
    if (this.tempGridGraphics) {
      this.tempGridGraphics.clear();
      this.tempGridGraphics.destroy();
      this.tempGridGraphics = undefined;
    }
  }

  /**
   * 手动推进到指定阶段（用于调试）
   */
  public setStage(stage: number): void {
    if (stage >= 1 && stage <= 4) {
      this.currentStage = stage;
      this.emitEvent('stageChanged', { 
        fromStage: this.currentStage,
        toStage: stage,
        manual: true
      });
    }
  }

  /**
   * 立即显示所有区域（跳过动画）
   */
  public showAllRegions(cells: CellView[][]): void {
    this.currentStage = 4;
    
    for (const row of cells) {
      for (const cell of row) {
        cell.container.setVisible(true);
        cell.container.setAlpha(1);
        cell.container.setInteractive();
      }
    }

    this.emitEvent('stageChanged', { 
      fromStage: 1,
      toStage: 4,
      immediate: true
    });
  }

  // === 事件系统 ===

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
    const callbacks = this.eventListeners.get(eventType);
    if (!callbacks) return;
    
    const index = callbacks.indexOf(callback);
    if (index >= 0) {
      callbacks.splice(index, 1);
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(eventType: string, data?: any): void {
    const callbacks = this.eventListeners.get(eventType);
    if (callbacks) {
      for (const callback of callbacks) {
        try {
          callback(data);
        } catch (error) {
          console.error(`[ProgressiveRenderController] 事件处理出错 (${eventType}):`, error);
        }
      }
    }
  }

  /**
   * 销毁控制器
   */
  public destroy(): void {
    this.cancelAllAnimations();
    this.eventListeners.clear();
  }
}
