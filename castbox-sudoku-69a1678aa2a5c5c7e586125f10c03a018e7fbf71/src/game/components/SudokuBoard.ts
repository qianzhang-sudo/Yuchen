import Phaser, { Scene, GameObjects } from 'phaser';
import {
  CellData,
  CellPosition,
  CellState,
  HighlightType,
  SudokuGrid,
  ScreenOrientation,
  GameLevel
} from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';
import { NumberState } from '../managers/AssetManager';
import { NumberSprite } from './NumberSprite';

// 导入类型和常量
import {
  BoardEvent,
  BoardConfig,
  BoardMetrics,
  CellView,
  CellColorConfig,
  CellErrorAnimationOptions,
  CellErrorAnimationHandle,
  TweenLike,
  BOARD_BACKGROUND_COLOR,
  DEFAULT_CELL_COLOR_CONFIG,
  cloneCellData
} from './SudokuBoardTypes';

// 导入辅助模块
import { SudokuBoardMetricsCalculator } from './SudokuBoardMetrics';
import { SudokuBoardErrorAnimation } from './SudokuBoardErrorAnimation';
import { SudokuBoardHighlight } from './SudokuBoardHighlight';
import { SudokuBoardCompletion } from './SudokuBoardCompletion';
import { SudokuBoardCellManagement } from './SudokuBoardCellManagement';
import { SudokuBoardRendering } from './SudokuBoardRendering';
import { EventBus, EVENT_NAMES } from '../EventBus';
import { getCompletionAnimationConfig } from '../config/completion-animation-config';

// 导入渐进式渲染控制器
import { ProgressiveRenderController } from './ProgressiveRenderController';
import {
  ProgressiveRenderConfig,
  PROGRESSIVE_RENDER_CONFIG,
  getVisibleBounds,
  getBoardOffset
} from '../config/progressive-render-config';

// 重新导出类型供外部使用
export type { BoardEvent, BoardConfig };

export class SudokuBoard extends GameObjects.Container {
  private readonly config: BoardConfig;
  private readonly layoutManager: LayoutManager;

  private metrics: BoardMetrics;
  private cellColorConfig: CellColorConfig = { ...DEFAULT_CELL_COLOR_CONFIG };
  private backgroundRect: GameObjects.Rectangle;
  private gridGraphics: GameObjects.Graphics;
  private cellsLayer: GameObjects.Container;
  /** 破碎动画所在层（在 cells 之上、该 3x3 数字之下） */
  private fragmentLayer: GameObjects.Container;
  /** 当前破碎 3x3 的数字临时放在此层，渲染在破碎之上 */
  private numbers3x3TopLayer: GameObjects.Container;
  /** 播放破碎时移出的数字，用于销毁时还原 */
  private fragmentRestoreList: { view: CellView; numberSprite: NumberSprite; row: number; col: number }[] = [];

  private cells: CellView[][] = [];
  private gridData: CellData[][] = [];

  private selectedCell: CellPosition | null = null;
  private highlightedCells: Set<string> = new Set();
  private highlightTweens: Map<string, Phaser.Tweens.Tween> = new Map();
  private completedRows: Set<string> = new Set();
  private completedCols: Set<string> = new Set();
  private completedBoxes: Set<string> = new Set();
  private eventListeners: Map<string, Function[]> = new Map();
  private cellErrorAnimations: Map<string, CellErrorAnimationHandle> = new Map();
  
  // 动画合并去重机制
  private pendingAnimations: Map<string, Set<'row' | 'column' | 'box'>> = new Map();
  private animationMergeTimer: Phaser.Time.TimerEvent | null = null;
  // 完成特效播放状态跟踪
  private activeCompletionEffects: number = 0;
  private activeFragmentAnimations: number = 0;
  private cellOriginalStates: Map<string, {
    highlightVisible: boolean;
    highlightAlpha: number;
    highlightColor: number;
    backgroundColor: number;
    scale: number;
  }> = new Map();

  // 渐进式渲染控制器（仅用于4x4棋盘）
  private progressiveRenderController?: ProgressiveRenderController;

  constructor(scene: Scene, config: BoardConfig) {
    super(scene, 0, 0);

    this.config = config;
    this.layoutManager = LayoutManager.getInstance();

    this.metrics = SudokuBoardMetricsCalculator.computeMetrics(this.layoutManager, this.config);
    this.cellColorConfig = {
      ...DEFAULT_CELL_COLOR_CONFIG,
      ...(config.cellColors || {})
    };

    // 初始化渐进式渲染控制器（仅用于4x4棋盘）
    if (config.boardType === '4x4') {
      this.progressiveRenderController = new ProgressiveRenderController(scene);
    }

    this.backgroundRect = scene.add.rectangle(
      0,
      0,
      this.metrics.totalSize.width,
      this.metrics.totalSize.height,
      BOARD_BACKGROUND_COLOR
    )
      .setOrigin(0, 0)
      .setVisible(false); // 隐藏棋盘背景

    this.gridGraphics = scene.add.graphics({ x: 0, y: 0 });
    this.cellsLayer = scene.add.container(0, 0);
    this.fragmentLayer = scene.add.container(0, 0);
    this.numbers3x3TopLayer = scene.add.container(0, 0);

    // 渲染顺序：背景 -> 单元格 -> 网格线 -> 破碎层 -> 该3x3数字顶层（破碎在己格数字下、其他一切之上）
    this.add([this.backgroundRect, this.cellsLayer, this.gridGraphics, this.fragmentLayer, this.numbers3x3TopLayer]);
    this.setDepth(this.config.depth);
    this.setSize(this.metrics.totalSize.width, this.metrics.totalSize.height);

    this.initializeGridData();
    this.buildCells();
    this.redrawBoardBase();

    // 初始化渐进式渲染的单元格可见性
    if (this.progressiveRenderController?.isEnabled()) {
      this.progressiveRenderController.initializeCellVisibility(this.cells);
      this.setupProgressiveRenderEvents();
      
      // 设置阶段1的初始偏移（向右+1，向下+1个cellSize）
      const initialOffset = getBoardOffset(
        1,
        this.metrics.cellSize.width,
        this.metrics.cellSize.height,
        this.metrics.cellSpacing
      );
      this.setPosition(this.x + initialOffset.x, this.y + initialOffset.y);
    }

    scene.add.existing(this);
    this.emitEvent('boardReady', { board: this });
  }

  public updateGrid(grid: SudokuGrid, solution?: SudokuGrid): void {
    const size = Math.min(grid.length, this.gridData.length);

    for (let row = 0; row < size; row++) {
      const rowLength = Math.min(grid[row]?.length ?? 0, this.gridData[row].length);
      for (let col = 0; col < rowLength; col++) {
        const cell = this.gridData[row][col];
        const value = grid[row][col] ?? 0;

        cell.value = value;
        if (solution && solution[row] && solution[row][col] !== undefined) {
          cell.solution = solution[row][col];
        }

        if (cell.isPreset) {
          cell.state = value === 0 ? CellState.EMPTY : CellState.PRESET;
        } else if (value === 0) {
          cell.state = CellState.EMPTY;
        } else if (cell.solution && value !== 0 && value !== cell.solution) {
          cell.state = CellState.ERROR;
        } else {
          cell.state = CellState.CORRECT;
        }

        this.updateCellVisual(row, col);
      }
    }

    this.recalculateCompletionStates();

    if (this.config.showHighlights && this.selectedCell) {
      this.updateHighlights();
    }
  }

  public setPresetNumbers(presetGrid: SudokuGrid): void {
    const size = Math.min(presetGrid.length, this.gridData.length);

    for (let row = 0; row < size; row++) {
      const rowLength = Math.min(presetGrid[row]?.length ?? 0, this.gridData[row].length);
      for (let col = 0; col < rowLength; col++) {
        const value = presetGrid[row][col] ?? 0;
        const cell = this.gridData[row][col];

        cell.value = value;
        cell.isPreset = value !== 0;
        cell.state = value !== 0 ? CellState.PRESET : CellState.EMPTY;
        cell.solution = cell.solution || value;

        this.updateCellVisual(row, col);
      }
    }

    this.recalculateCompletionStates();

    if (this.config.showHighlights && this.selectedCell) {
      this.updateHighlights();
    }
  }

  public setSolutionGrid(solutionGrid: SudokuGrid): void {
    const size = Math.min(solutionGrid.length, this.gridData.length);

    for (let row = 0; row < size; row++) {
      const rowLength = Math.min(solutionGrid[row]?.length ?? 0, this.gridData[row].length);
      for (let col = 0; col < rowLength; col++) {
        const cell = this.gridData[row][col];
        const solutionValue = solutionGrid[row][col] ?? 0;
        cell.solution = solutionValue;
      }
    }

    this.recalculateCompletionStates();
  }

  public fillNumber(
    row: number,
    col: number,
    value: number,
    isCorrect: boolean,
    options?: { animate?: boolean }
  ): void {
    const cell = this.gridData[row]?.[col];
    if (!cell || cell.isPreset) {
      return;
    }

    // 🔑 关键修复：放置数字前，必须先取消该格子正在运行的错误动画
    // 错误动画会创建 tempSprite 加到 container 中但不赋给 view.numberSprite，
    // 如果不先取消，后续 updateCellNumber 会再创建一个 numberSprite，
    // 导致同一个格子里出现两个不同数字的精灵（这就是"两个数字同时出现"的根因）
    this.cancelCellErrorAnimation(row, col);

    // 额外保护：清理 container 中所有遗留的孤儿 NumberSprite
    const view = this.cells[row]?.[col];
    if (view) {
      const children = view.container.getAll();
      for (const child of children) {
        if (
          child !== view.background &&
          child !== view.highlight &&
          child !== view.whiteOverlayPadding &&
          child !== view.whiteOverlay &&
          child !== view.numberSprite &&
          child instanceof NumberSprite
        ) {
          (child as NumberSprite).destroy();
        }
      }
    }

    cell.value = value;
    cell.state = value === 0 ? CellState.EMPTY : (isCorrect ? CellState.CORRECT : CellState.ERROR);
    this.updateCellVisual(row, col, options?.animate === true);

    if (this.config.showHighlights && this.selectedCell) {
      this.updateHighlights();
    }

    // 缓存单元格的原始状态（用于动画恢复）
    this.cacheCellOriginalState(row, col);

    this.handleCompletionState(row, col);

    // 检查渐进式渲染区域完成
    if (this.progressiveRenderController?.isEnabled()) {
      this.checkAndTriggerRegionExpansion();
    }
  }

  /**
   * 缓存单元格的原始状态
   */
  private cacheCellOriginalState(row: number, col: number): void {
    const cellView = this.cells[row]?.[col];
    if (!cellView) {
      return;
    }

    const key = `${row}-${col}`;
    this.cellOriginalStates.set(key, {
      highlightVisible: cellView.highlight.visible,
      highlightAlpha: cellView.highlight.alpha,
      highlightColor: cellView.highlight.fillColor,
      backgroundColor: cellView.background.fillColor,
      scale: cellView.numberSprite ? cellView.numberSprite.scale : 1
    });
  }

  public playCellErrorAnimation(
    row: number,
    col: number,
    attemptedValue?: number,
    options: Partial<CellErrorAnimationOptions> = {}
  ): Promise<void> {
    const cell = this.gridData[row]?.[col];
    const view = this.cells[row]?.[col];

    if (!cell || !view) {
      return Promise.resolve();
    }

    this.cancelCellErrorAnimation(row, col);

    return SudokuBoardErrorAnimation.playCellErrorAnimation(
      this.scene,
      row,
      col,
      view,
      this.metrics,
      this.config.depth,
      attemptedValue,
      options,
      (r, c) => this.cancelCellErrorAnimation(r, c),
      SudokuBoardErrorAnimation.stopTweenCollection,
      SudokuBoardErrorAnimation.cancelTimers,
      (r, c, tempSprite) => this.resetCellVisualAfterError(r, c, tempSprite),
      (v, spriteOverride) => this.fitNumberSpriteToCell(v, spriteOverride),
      this.cellErrorAnimations,
      (r, c) => this.getCellAnimationKey(r, c)
    );
  }

  public getSelectedCell(): CellPosition | null {
    return this.selectedCell ? { ...this.selectedCell } : null;
  }

  public setSelectedCell(position: CellPosition | null): void {
    if (
      this.selectedCell &&
      (!position ||
        this.selectedCell.row !== position.row ||
        this.selectedCell.col !== position.col)
    ) {
      this.restoreNumberSpriteState(this.selectedCell.row, this.selectedCell.col);
    }

    this.selectedCell = position ? { ...position } : null;

    if (this.selectedCell) {
      this.applyNumberSpriteSelection(
        this.selectedCell.row,
        this.selectedCell.col
      );
    }

    if (this.config.showHighlights) {
      this.updateHighlights();
    }
  }

  public setCellSelected(row: number, col: number, selected: boolean): void {
    if (selected) {
      this.setSelectedCell({ row, col });
    } else if (
      this.selectedCell &&
      this.selectedCell.row === row &&
      this.selectedCell.col === col
    ) {
      this.setSelectedCell(null);
    }
  }

  public clearCellSelection(row: number, col: number): void {
    if (
      this.selectedCell &&
      this.selectedCell.row === row &&
      this.selectedCell.col === col
    ) {
      this.setSelectedCell(null);
    }
  }

  public getCellSprite(row: number, col: number): NumberSprite | null {
    return this.cells[row]?.[col]?.numberSprite ?? null;
  }

  public getCellWorldCenter(row: number, col: number): { x: number; y: number } | null {
    if (!this.cells[row]?.[col]) {
      return null;
    }

    const topLeft = this.calculateCellTopLeft(row, col);
    return {
      x: this.x + topLeft.x + this.metrics.cellSize.width / 2,
      y: this.y + topLeft.y + this.metrics.cellSize.height / 2
    };
  }

  private getCellAnimationKey(row: number, col: number): string {
    return `${row}_${col}`;
  }

  private cancelCellErrorAnimation(row: number, col: number): void {
    const key = this.getCellAnimationKey(row, col);
    const handle = this.cellErrorAnimations.get(key);
    if (!handle) {
      return;
    }

    handle.restore();
    const resolveFn = handle.resolve;
    handle.resolve = null;
    this.cellErrorAnimations.delete(key);
    resolveFn?.();
  }

  private stopTweenCollection(collection: TweenLike[]): void {
    SudokuBoardErrorAnimation.stopTweenCollection(collection);
  }

  private cancelTimers(timers: Phaser.Time.TimerEvent[]): void {
    SudokuBoardErrorAnimation.cancelTimers(timers);
  }

  private stopTweenLike(tween?: TweenLike | null): void {
    SudokuBoardErrorAnimation.stopTweenLike(tween);
  }

  private resetCellVisualAfterError(row: number, col: number, tempSprite?: NumberSprite | null): void {
    const cell = this.gridData[row]?.[col];
    const view = this.cells[row]?.[col];

    if (!cell || !view) {
      return;
    }

    if (tempSprite && !(tempSprite as any).destroyed) {
      tempSprite.destroy();
    }

    this.updateCellBackground(row, col);

    this.updateCellNumber(row, col);

    const refreshedView = this.cells[row]?.[col];
    if (refreshedView?.numberSprite) {
      refreshedView.numberSprite.setAlpha(1);
      refreshedView.numberSprite.setPosition(
        this.metrics.cellSize.width / 2,
        this.metrics.cellSize.height / 2
      );
      refreshedView.numberSprite.setRotation(0);
    }
  }

  /**
   * 获取指定单元格精灵的实际世界坐标（用于诊断）
   * @param row 行索引
   * @param col 列索引
   * @returns 包含完整诊断信息的坐标对象，如果单元格不存在则返回null
   */
  public getCellSpritePosition(row: number, col: number): {
    x: number;
    y: number;
    debug: {
      containerX: number;
      containerY: number;
      localX: number;
      localY: number;
      cellWidth: number;
      cellHeight: number;
      boardX: number;
      boardY: number;
      cellsLayerX: number;
      cellsLayerY: number;
      calculationMethod: string;
    }
  } | null {
    if (!this.cells[row]?.[col]) {
      console.warn(`[SudokuBoard] getCellSpritePosition: 单元格 [${row}, ${col}] 不存在`);
      return null;
    }

    const cellView = this.cells[row][col];
    const topLeft = this.calculateCellTopLeft(row, col);
    
    // === 🔍 详细诊断日志 ===
    
    
    // 计算世界坐标中心点
    const worldX = this.x + topLeft.x + this.metrics.cellSize.width / 2;
    const worldY = this.y + topLeft.y + this.metrics.cellSize.height / 2;
    
    
    return {
      x: worldX,
      y: worldY,
      debug: {
        containerX: cellView.container.x,
        containerY: cellView.container.y,
        localX: topLeft.x,
        localY: topLeft.y,
        cellWidth: this.metrics.cellSize.width,
        cellHeight: this.metrics.cellSize.height,
        boardX: this.x,
        boardY: this.y,
        cellsLayerX: this.cellsLayer.x,
        cellsLayerY: this.cellsLayer.y,
        calculationMethod: 'boardPos + localPos + halfCell'
      }
    };
  }

  public getCellAtWorldPoint(worldX: number, worldY: number): CellPosition | null {
    const localX = worldX - this.x;
    const localY = worldY - this.y;

    if (localX < 0 || localY < 0) {
      return null;
    }

    const cellSpanX = this.metrics.cellSize.width + this.metrics.cellSpacing;
    const cellSpanY = this.metrics.cellSize.height + this.metrics.cellSpacing;

    const col = Math.floor(localX / cellSpanX);
    const row = Math.floor(localY / cellSpanY);

    if (row < 0 || row >= this.metrics.gridSize || col < 0 || col >= this.metrics.gridSize) {
      return null;
    }

    const offsetX = localX - col * cellSpanX;
    const offsetY = localY - row * cellSpanY;

    if (offsetX > this.metrics.cellSize.width || offsetY > this.metrics.cellSize.height) {
      return null;
    }

    return { row, col };
  }

  public getCellData(row: number, col: number): CellData | null {
    const cell = this.gridData[row]?.[col];
    return cell ? cloneCellData(cell) : null;
  }

  public getGridData(): CellData[][] {
    return this.gridData.map(row => row.map(cloneCellData));
  }

  public clearBoard(): void {
    for (let row = 0; row < this.gridData.length; row++) {
      for (let col = 0; col < this.gridData[row].length; col++) {
        const cell = this.gridData[row][col];
        cell.value = 0;
        cell.state = CellState.EMPTY;
        cell.isPreset = false;
        this.updateCellVisual(row, col);
      }
    }

    this.setSelectedCell(null);
  }

  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  public removeEventListener(eventType: string, callback: Function): void {
    const callbacks = this.eventListeners.get(eventType);
    if (!callbacks) {
      return;
    }
    const index = callbacks.indexOf(callback);
    if (index >= 0) {
      callbacks.splice(index, 1);
    }
  }

  public updateLayout(orientation?: ScreenOrientation, animate: boolean = false): void {
    // 检查是否已被销毁
    if (!this.scene || !this.backgroundRect || !this.gridGraphics || !this.cellsLayer) {
      console.warn('[SudokuBoard] updateLayout: 棋盘已被销毁或未完全初始化');
      return;
    }

    if (orientation) {
      this.layoutManager.setOrientation(orientation);
    }

    const newMetrics = SudokuBoardMetricsCalculator.computeMetrics(this.layoutManager, this.config);
    this.metrics = newMetrics;

    this.setSize(newMetrics.totalSize.width, newMetrics.totalSize.height);
    
    // 检查 backgroundRect 是否存在且有效
    if (this.backgroundRect && !this.backgroundRect.scene) {
      console.warn('[SudokuBoard] updateLayout: backgroundRect 已被销毁');
      return;
    }
    
    this.backgroundRect.setSize(newMetrics.totalSize.width, newMetrics.totalSize.height);
    this.backgroundRect.setFillStyle(BOARD_BACKGROUND_COLOR);

    // 清理渐进式渲染的扩展动画Graphics（防止横竖屏切换时残留）
    if (this.progressiveRenderController?.isEnabled()) {
      this.progressiveRenderController.cleanupExtensionGraphics();
    }

    this.redrawBoardBase();
    this.updateCellLayout(animate);

    if (this.config.showHighlights && this.selectedCell) {
      this.updateHighlights();
    }
  }

  public refreshAllNumbers(): void {
    for (let row = 0; row < this.gridData.length; row++) {
      for (let col = 0; col < this.gridData[row].length; col++) {
        this.updateCellVisual(row, col);
      }
    }
  }

  public getBoardType(): '3x3' | '4x4' | '9x9' {
    return this.config.boardType;
  }

  public getCellHeight(): number {
    return this.metrics.cellSize.height;
  }

  public getCellSize(): { width: number; height: number } {
    return {
      width: this.metrics.cellSize.width,
      height: this.metrics.cellSize.height
    };
  }

  public getCurrentGrid(): SudokuGrid {
    return this.gridData.map(row => row.map(cell => cell.value));
  }

  public canFillCell(row: number, col: number): boolean {
    const cell = this.gridData[row]?.[col];
    return !!cell && !cell.isPreset;
  }

  public destroy(fromScene?: boolean): void {
    this.eventListeners.clear();
    this.highlightedCells.clear();

    // 清理渐进式渲染控制器
    if (this.progressiveRenderController) {
      this.progressiveRenderController.destroy();
      this.progressiveRenderController = undefined;
    }

    for (const row of this.cells) {
      for (const cell of row) {
        cell.container.removeAll(true);
        cell.numberSprite?.destroy();
      }
    }

    this.cellsLayer.destroy(true);
    this.gridGraphics.destroy();
    this.backgroundRect.destroy();

    super.destroy(fromScene);
  }

  private computeMetrics(): BoardMetrics {
    return SudokuBoardMetricsCalculator.computeMetrics(this.layoutManager, this.config);
  }

  private initializeGridData(): void {
    const { gridSize } = this.metrics;

    this.resetCompletionTracking();

    this.gridData = [];
    for (let row = 0; row < gridSize; row++) {
      const rowData: CellData[] = [];
      for (let col = 0; col < gridSize; col++) {
        rowData.push({
          position: { row, col },
          value: 0,
          solution: 0,
          state: CellState.EMPTY,
          isPreset: false
        });
      }
      this.gridData.push(rowData);
    }
  }

  private buildCells(): void {
    const { gridSize } = this.metrics;
    this.cells = [];

    for (let row = 0; row < gridSize; row++) {
      const rowCells: CellView[] = [];
      for (let col = 0; col < gridSize; col++) {
        const cellView = this.createCellView(row, col);
        rowCells.push(cellView);
      }
      this.cells.push(rowCells);
    }
  }

  private createCellView(row: number, col: number): CellView {
    const position = this.calculateCellTopLeft(row, col);
    return SudokuBoardCellManagement.createCellView(
      this.scene,
      row,
      col,
      position,
      this.metrics,
      this.cellColorConfig,
      this.cellsLayer,
      (container, r, c) => this.configureCellInteraction(container, r, c)
    );
  }

  private configureCellInteraction(container: GameObjects.Container, row: number, col: number): void {
    // ❌ 移除setSize调用 - 它会导致hitArea坐标系统偏移，造成点击判定不准确
    
    // ✅ 只设置hitArea，不使用setSize - Container保持默认bounds行为，hitArea的(0,0)会正确对应Container的position
    container.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, this.metrics.cellSize.width, this.metrics.cellSize.height),
      Phaser.Geom.Rectangle.Contains
    );

    container.removeAllListeners();

    container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.config.interactive) return;
      
      // 诊断日志已清理（曾用于调试点击判定问题）
      
      // 只发送事件，不直接设置选中状态
      // 让 ClickInteractionManager 统一管理选中逻辑
      this.emitCellEvent('cellClick', row, col, pointer);
    });

    container.on('pointerover', (pointer: Phaser.Input.Pointer) => {
      if (!this.config.interactive) return;
      this.emitCellEvent('cellHover', row, col, pointer, { isOver: true });
    });

    container.on('pointerout', (pointer: Phaser.Input.Pointer) => {
      if (!this.config.interactive) return;
      this.emitCellEvent('cellHover', row, col, pointer, { isOver: false });
    });
  }

  private emitCellEvent(
    type: 'cellClick' | 'cellHover',
    row: number,
    col: number,
    pointer: Phaser.Input.Pointer,
    extra: Record<string, unknown> = {}
  ): void {
    const cell = this.gridData[row]?.[col];
    if (!cell) return;

    const cellTopLeft = this.calculateCellTopLeft(row, col);
    const center = {
      x: this.x + cellTopLeft.x + this.metrics.cellSize.width / 2,
      y: this.y + cellTopLeft.y + this.metrics.cellSize.height / 2
    };

    this.emitEvent(type, {
      position: { row, col },
      cellData: cloneCellData(cell),
      worldPosition: center,
      pointer,
      ...extra
    });
  }

  private applyNumberSpriteSelection(row: number, col: number): void {
    const sprite = this.cells[row]?.[col]?.numberSprite;
    if (!sprite) return;
    sprite.setNumberStateSimple(NumberState.SELECTED);
  }

  private restoreNumberSpriteState(row: number, col: number): void {
    const cell = this.gridData[row]?.[col];
    const sprite = this.cells[row]?.[col]?.numberSprite;
    if (!cell || !sprite) return;

    const desiredState = SudokuBoardCellManagement.resolveNumberState(cell);

    sprite.setNumberStateSimple(desiredState);
  }

  private updateHighlights(): void {
    SudokuBoardHighlight.updateHighlights(
      this.scene,
      this.selectedCell,
      this.gridData,
      this.cells,
      this.metrics,
      this.config,
      this.highlightTweens,
      this.highlightedCells,
      (r, c, type) => this.markHighlight(r, c, type),
      () => this.clearHighlights()
    );
  }

  private highlightSameNumbers(number: number): void {
    SudokuBoardHighlight.highlightSameNumbers(
      this.scene,
      number,
      this.gridData,
      this.cells,
      this.metrics,
      this.config,
      this.highlightTweens,
      this.highlightedCells,
      (r, c, type) => this.markHighlight(r, c, type)
    );
  }

  /**
   * 公开方法：只高亮相同数字的格子背景，不修改数字样式
   * 用于点击已有数字的格子时
   */
  public highlightSameNumbersOnly(number: number): void {
    // 清除之前的高亮
    this.clearHighlights();
    
    // 只高亮相同数字的格子，不设置selectedCell（避免修改数字样式）
    this.highlightSameNumbers(number);
  }

  private markHighlight(row: number, col: number, type: HighlightType): void {
    SudokuBoardHighlight.markHighlight(
      this.scene,
      row,
      col,
      type,
      this.cells,
      this.highlightTweens,
      this.highlightedCells
    );
  }

  private clearHighlights(): void {
    SudokuBoardHighlight.clearHighlights(
      this.cells,
      this.highlightTweens,
      this.highlightedCells
    );
  }

  private stopHighlightTween(key: string): void {
    SudokuBoardHighlight.stopHighlightTween(key, this.highlightTweens);
  }

  private handleCompletionState(row: number, col: number): void {
    // 支持4x4和9x9棋盘的行列和子区域完成效果
    if (this.config.boardType !== '4x4' && this.config.boardType !== '9x9') {
      return;
    }

    const rowCells = this.getRowCells(row);
    this.updateCompletionGroup(
      this.isGroupComplete(rowCells),
      this.completedRows,
      row.toString(),
      rowCells,
      'row'
    );

    const columnCells = this.getColumnCells(col);
    this.updateCompletionGroup(
      this.isGroupComplete(columnCells),
      this.completedCols,
      col.toString(),
      columnCells,
      'column'
    );

    const subgridCells = this.getSubgridCells(row, col);
    const boxKey = this.getBoxKey(row, col);
    this.updateCompletionGroup(
      this.isGroupComplete(subgridCells),
      this.completedBoxes,
      boxKey,
      subgridCells,
      'box'
    );
  }

  private updateCompletionGroup(
    isComplete: boolean,
    store: Set<string>,
    key: string,
    cells: CellPosition[],
    type: 'row' | 'column' | 'box'
  ): void {
    const alreadyComplete = store.has(key);

    if (isComplete) {
      if (!alreadyComplete) {
        store.add(key);
        // 不直接播放动画，而是收集到待执行队列
        this.scheduleCompletionAnimation(cells, type);
      }
    } else if (alreadyComplete) {
      store.delete(key);
    }
  }

  /**
   * 安排完成动画（支持合并去重）
   */
  private scheduleCompletionAnimation(cells: CellPosition[], type: 'row' | 'column' | 'box'): void {
    // 收集每个单元格的动画类型
    cells.forEach(cell => {
      const key = `${cell.row}-${cell.col}`;
      if (!this.pendingAnimations.has(key)) {
        this.pendingAnimations.set(key, new Set());
      }
      this.pendingAnimations.get(key)!.add(type);
    });

    // 清除之前的合并定时器
    if (this.animationMergeTimer) {
      this.animationMergeTimer.destroy();
    }

    // 设置新的合并定时器（50ms延迟收集所有触发）
    this.animationMergeTimer = this.scene.time.delayedCall(50, () => {
      this.executeMergedAnimations();
      this.animationMergeTimer = null;
    });
  }

  /**
   * 执行合并后的动画（优先级：box > column > row）
   */
  private executeMergedAnimations(): void {
    if (this.pendingAnimations.size === 0) {
      return;
    }

    // 按优先级分组：box > column > row
    const boxCells: CellPosition[] = [];
    const columnCells: CellPosition[] = [];
    const rowCells: CellPosition[] = [];

    this.pendingAnimations.forEach((types, key) => {
      const [row, col] = key.split('-').map(Number);
      const cell = { row, col };

      // 优先级：如果包含box，就只播放box动画
      if (types.has('box')) {
        boxCells.push(cell);
      } else if (types.has('column')) {
        columnCells.push(cell);
      } else if (types.has('row')) {
        rowCells.push(cell);
      }
    });

    // 清空待执行队列
    this.pendingAnimations.clear();

    // 按优先级执行动画
    if (boxCells.length > 0) {
      if (this.config.boardType === '9x9' && this.completedBoxes.size === 9) {
        EventBus.emit(EVENT_NAMES.BOX_3X3_COMPLETE);
      }
      this.playCompletionSequence(boxCells, 'box');
    }
    if (columnCells.length > 0) {
      this.playCompletionSequence(columnCells, 'column');
    }
    if (rowCells.length > 0) {
      this.playCompletionSequence(rowCells, 'row');
    }
  }

  private isGroupComplete(cells: CellPosition[]): boolean {
    return SudokuBoardCompletion.isGroupComplete(cells, this.gridData);
  }

  private playCompletionSequence(cells: CellPosition[], type: 'row' | 'column' | 'box'): void {
    // 根据棋盘类型判断关卡：4x4是第一关，9x9是第二关
    const level = this.config.boardType === '9x9' ? GameLevel.LEVEL_2 : GameLevel.LEVEL_1;
    
    // 增加活跃完成特效计数
    this.activeCompletionEffects++;
    
    // 只在第一个完成特效开始时通知（避免重复通知）
    if (this.activeCompletionEffects === 1) {
      EventBus.emit('completion-effect-start');
    }
    
    // 计算完成特效的持续时间
    const config = getCompletionAnimationConfig(level);
    const cellCount = cells.length;
    let totalDelay = 0;
    let currentDelay = config.sequence.stepDelay;
    
    // 计算总延迟时间
    for (let i = 0; i < cellCount; i++) {
      totalDelay += currentDelay;
      currentDelay = Math.max(
        currentDelay * config.sequence.accelerationFactor,
        config.sequence.minStepDelay
      );
    }
    
    // 完成特效总时长 = 序列延迟 + 单个单元格动画时长 + 余晖时长
    const singleCellDuration = config.flash.duration + config.flash.holdDuration + config.flash.fadeOutDuration;
    const afterglowDuration = config.afterglow.enabled ? config.afterglow.duration : 0;
    const totalDuration = totalDelay + singleCellDuration + afterglowDuration;
    
    SudokuBoardCompletion.playCompletionSequence(
      this.scene,
      cells,
      type,
      (r, c) => this.flashCell(r, c),
      level,
      type === 'box' ? (cells) => this.playFragmentAnimation(cells) : undefined
    );
    
    // 在完成特效结束后发送事件并重置数字尺寸
    this.scene.time.delayedCall(totalDuration, () => {
      if (!this.scene || !this.scene.tweens) {
        return;
      }

      this.resetCompletionEffectCellSizes(cells);
      
      this.activeCompletionEffects = Math.max(0, this.activeCompletionEffects - 1);
      
      this.tryEmitCompletionEffectEnd();
    });
  }

  /**
   * 当完成特效和破碎动画都结束时，才发出 completion-effect-end
   */
  private tryEmitCompletionEffectEnd(): void {
    if (this.activeCompletionEffects === 0 && this.activeFragmentAnimations === 0) {
      EventBus.emit('completion-effect-end');
    }
  }

  /**
   * 把因破碎动画移出的 3x3 数字还原回各自格子
   */
  private restoreFragment3x3Numbers(): void {
    const halfW = this.metrics.cellSize.width / 2;
    const halfH = this.metrics.cellSize.height / 2;
    for (const { view, numberSprite } of this.fragmentRestoreList) {
      if (view.container && numberSprite && !(numberSprite as any).destroyed) {
        view.container.add(numberSprite);
        numberSprite.setPosition(halfW, halfH);
      }
    }
    this.fragmentRestoreList = [];
  }

  /**
   * 播放破碎动画（3x3区域完成时）
   * 渲染顺序：破碎在己格 3x3 的数字下面，在其他所有东西（含其他格子数字）上面。
   */
  private playFragmentAnimation(cells: CellPosition[]): void {
    if (!this.scene) {
      console.warn('[SudokuBoard] playFragmentAnimation: scene 不存在');
      return;
    }

    // 第一关（4x4）不播放破碎动画
    if (this.config.boardType === '4x4') {
      return;
    }

    if (!this.scene.anims.exists('fragment-break')) {
      console.warn('[SudokuBoard] playFragmentAnimation: 动画 "fragment-break" 不存在');
      return;
    }

    const level = this.config.boardType === '9x9' ? GameLevel.LEVEL_2 : GameLevel.LEVEL_1;
    const config = getCompletionAnimationConfig(level);

    if (!config.fragment?.enabled) {
      console.log('[SudokuBoard] playFragmentAnimation: 破碎动画已禁用');
      return;
    }

    // 若已有一次破碎在播，先还原上次移出的数字并清空破碎层
    this.restoreFragment3x3Numbers();
    this.fragmentLayer.removeAll(true);

    // 把该 3x3 的数字临时移到 numbers3x3TopLayer，使破碎画在它们下面
    const halfW = this.metrics.cellSize.width / 2;
    const halfH = this.metrics.cellSize.height / 2;
    for (const { row, col } of cells) {
      const view = this.cells[row]?.[col];
      const numberSprite = view?.numberSprite;
      if (!view || !numberSprite) continue;
      const topLeft = this.calculateCellTopLeft(row, col);
      const localX = topLeft.x + halfW;
      const localY = topLeft.y + halfH;
      view.container.remove(numberSprite);
      numberSprite.setPosition(localX, localY);
      this.numbers3x3TopLayer.add(numberSprite);
      this.fragmentRestoreList.push({ view, numberSprite, row, col });
    }

    // 计算 3x3 中心（世界坐标）再转为棋盘局部坐标
    const minRow = Math.min(...cells.map(cell => cell.row));
    const maxRow = Math.max(...cells.map(cell => cell.row));
    const minCol = Math.min(...cells.map(cell => cell.col));
    const maxCol = Math.max(...cells.map(cell => cell.col));
    const centerCellRow = Math.floor((minRow + maxRow) / 2);
    const centerCellCol = Math.floor((minCol + maxCol) / 2);
    const centerPos = this.getCellWorldCenter(centerCellRow, centerCellCol);
    if (!centerPos) {
      this.restoreFragment3x3Numbers();
      return;
    }
    const localX = centerPos.x - this.x + (config.fragment.offsetX || 0);
    const localY = centerPos.y - this.y + (config.fragment.offsetY || 0);

    const fragmentSprite = this.scene.add.sprite(localX, localY, 'fragment-0');
    fragmentSprite.setScale(config.fragment.scale || 1.0);
    fragmentSprite.setVisible(true);
    this.fragmentLayer.add(fragmentSprite);

    this.activeFragmentAnimations++;

    const onFragmentDone = (): void => {
      this.restoreFragment3x3Numbers();
      this.activeFragmentAnimations = Math.max(0, this.activeFragmentAnimations - 1);
      this.tryEmitCompletionEffectEnd();
    };
    fragmentSprite.once('animationcomplete', onFragmentDone);
    fragmentSprite.once('destroy', () => {
      this.restoreFragment3x3Numbers();
      this.activeFragmentAnimations = Math.max(0, this.activeFragmentAnimations - 1);
      this.tryEmitCompletionEffectEnd();
    });

    fragmentSprite.play('fragment-break');
  }

  private flashCell(row: number, col: number): void {
    const cellView = this.cells[row]?.[col];
    if (!cellView) {
      return;
    }
    
    // 根据棋盘类型判断关卡：4x4是第一关，9x9是第二关
    const level = this.config.boardType === '9x9' ? GameLevel.LEVEL_2 : GameLevel.LEVEL_1;
    
    SudokuBoardCompletion.flashCell(
      this.scene,
      row,
      col,
      cellView,
      this.cellOriginalStates,
      level
    );
  }

  /**
   * 重置完成特效中所有单元格的数字尺寸
   * 在完成特效结束后调用，确保数字尺寸恢复到正确状态
   */
  private resetCompletionEffectCellSizes(cells: CellPosition[]): void {
    // 检查场景是否存在，如果场景已被销毁则直接返回
    if (!this.scene || !this.scene.tweens) {
      return;
    }

    for (const { row, col } of cells) {
      const cellView = this.cells[row]?.[col];
      if (!cellView || !cellView.numberSprite) {
        continue;
      }

      const numberSprite = cellView.numberSprite;
      
      // 检查数字精灵是否仍然有效（scene 是否存在）
      if (!numberSprite.scene) {
        continue;
      }

      const key = `${row}-${col}`;
      const originalState = this.cellOriginalStates.get(key);

      // 停止可能正在进行的缩放动画
      this.scene.tweens.killTweensOf(numberSprite);

      // 如果有原始状态记录，使用原始尺寸；否则重新计算正确尺寸
      if (originalState && originalState.scale !== undefined) {
        // 检查当前尺寸是否与原始尺寸一致（允许小的误差）
        const currentScale = numberSprite.scale;
        const scaleDiff = Math.abs(currentScale - originalState.scale);
        
        // 如果尺寸差异超过阈值（0.01），则重置
        if (scaleDiff > 0.01) {
          numberSprite.setScale(originalState.scale);
        }
      } else {
        // 如果没有原始状态记录，使用 fitNumberSpriteToCell 重新计算正确尺寸
        this.fitNumberSpriteToCell(cellView);
      }
    }
  }

  private getCellsBounds(cells: CellPosition[]): { x: number; y: number; width: number; height: number } | null {
    if (cells.length === 0) {
      return null;
    }

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    const cellWidth = this.metrics.cellSize.width;
    const cellHeight = this.metrics.cellSize.height;

    for (const { row, col } of cells) {
      const topLeft = this.calculateCellTopLeft(row, col);
      minX = Math.min(minX, topLeft.x);
      minY = Math.min(minY, topLeft.y);
      maxX = Math.max(maxX, topLeft.x + cellWidth);
      maxY = Math.max(maxY, topLeft.y + cellHeight);
    }

    if (!isFinite(minX) || !isFinite(minY) || !isFinite(maxX) || !isFinite(maxY)) {
      return null;
    }

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY
    };
  }

  private getRowCells(row: number): CellPosition[] {
    return SudokuBoardCompletion.getRowCells(row, this.metrics.gridSize);
  }

  private getColumnCells(col: number): CellPosition[] {
    return SudokuBoardCompletion.getColumnCells(col, this.metrics.gridSize);
  }

  private getSubgridCells(row: number, col: number): CellPosition[] {
    return SudokuBoardCompletion.getSubgridCells(row, col, this.metrics.subGridSize);
  }

  private getBoxKey(row: number, col: number): string {
    return SudokuBoardCompletion.getBoxKey(row, col, this.metrics.subGridSize);
  }

  private resetCompletionTracking(): void {
    this.completedRows.clear();
    this.completedCols.clear();
    this.completedBoxes.clear();
  }

  private recalculateCompletionStates(): void {
    this.resetCompletionTracking();

    // 支持4x4和9x9棋盘的行列和子区域完成效果
    if (this.config.boardType !== '4x4' && this.config.boardType !== '9x9') {
      return;
    }

    const { gridSize, subGridSize } = this.metrics;

    for (let row = 0; row < gridSize; row++) {
      if (SudokuBoardCompletion.isGroupComplete(this.getRowCells(row), this.gridData)) {
        this.completedRows.add(row.toString());
      }
    }

    for (let col = 0; col < gridSize; col++) {
      if (SudokuBoardCompletion.isGroupComplete(this.getColumnCells(col), this.gridData)) {
        this.completedCols.add(col.toString());
      }
    }

    for (let row = 0; row < gridSize; row += subGridSize) {
      for (let col = 0; col < gridSize; col += subGridSize) {
        const key = this.getBoxKey(row, col);
        if (SudokuBoardCompletion.isGroupComplete(this.getSubgridCells(row, col), this.gridData)) {
          this.completedBoxes.add(key);
        }
      }
    }
  }

  private updateCellVisual(row: number, col: number, animateNumber: boolean = false): void {
    this.updateCellBackground(row, col);
    this.updateCellNumber(row, col, animateNumber);
  }

  private updateCellBackground(row: number, col: number): void {
    const cell = this.gridData[row]?.[col];
    const view = this.cells[row]?.[col];
    if (!cell || !view) return;
    SudokuBoardCellManagement.updateCellBackground(
      row,
      col,
      cell,
      view,
      this.cellColorConfig
    );
  }

  private updateCellNumber(row: number, col: number, animate: boolean = false): void {
    // 检查 scene 是否存在
    if (!this.scene) {
      console.warn('[SudokuBoard] updateCellNumber: scene 未定义，无法更新单元格数字');
      return;
    }
    
    const cell = this.gridData[row]?.[col];
    const view = this.cells[row]?.[col];
    if (!cell || !view) return;
    SudokuBoardCellManagement.updateCellNumber(
      this.scene,
      row,
      col,
      cell,
      view,
      this.metrics,
      this.config.depth,
      animate,
      (v, spriteOverride) => this.fitNumberSpriteToCell(v, spriteOverride)
    );
  }

  private fitNumberSpriteToCell(view: CellView, spriteOverride?: NumberSprite): void {
    SudokuBoardCellManagement.fitNumberSpriteToCell(view, this.metrics, spriteOverride);
  }

  private redrawBoardBase(): void {
    // 确保 gridGraphics 的 alpha 值重置为 1（防止淡入动画后 alpha 值不是 1）
    this.gridGraphics.setAlpha(1);
    
    // 如果启用了渐进式渲染，则根据当前阶段绘制部分网格线
    if (this.progressiveRenderController?.isEnabled()) {
      const stage = this.progressiveRenderController.getCurrentStage();
      const config = this.progressiveRenderController.getConfig();
      const visibleBounds = this.progressiveRenderController.getVisibleBounds();
      SudokuBoardRendering.redrawBoardBasePartial(
        this.gridGraphics,
        this.metrics,
        visibleBounds,
        stage,
        config
      );
    } else {
      SudokuBoardRendering.redrawBoardBase(this.gridGraphics, this.metrics);
    }
  }

  private updateCellLayout(animate: boolean): void {
    for (let row = 0; row < this.cells.length; row++) {
      for (let col = 0; col < this.cells[row].length; col++) {
        const view = this.cells[row][col];
        const position = this.calculateCellTopLeft(row, col);

        if (animate) {
          this.scene.tweens.add({
            targets: view.container,
            x: position.x,
            y: position.y,
            duration: 200,
            ease: 'Sine.easeOut'
          });
        } else {
          view.container.setPosition(position.x, position.y);
        }

        view.background.setSize(this.metrics.cellSize.width, this.metrics.cellSize.height);
        view.highlight.setSize(this.metrics.cellSize.width, this.metrics.cellSize.height);
        const padding = Math.max(0, this.cellColorConfig.whiteOverlayPadding ?? 0);
        if (view.whiteOverlayPadding && padding > 0) {
          view.whiteOverlayPadding.setPosition(-padding, -padding);
          view.whiteOverlayPadding.setSize(
            this.metrics.cellSize.width + 2 * padding,
            this.metrics.cellSize.height + 2 * padding
          );
        }
        if (view.whiteOverlay) {
          view.whiteOverlay.setSize(this.metrics.cellSize.width, this.metrics.cellSize.height);
        }

        this.configureCellInteraction(view.container, row, col);
        // 更新已存在的数字精灵位置和大小（根据新的单元格尺寸调整）
        if (view.numberSprite && view.numberSprite.scene) {
          view.numberSprite.setPosition(
            this.metrics.cellSize.width / 2,
            this.metrics.cellSize.height / 2
          );
          // 根据新的单元格尺寸调整数字精灵的大小
          this.fitNumberSpriteToCell(view);
        }
      }
    }
  }

  private calculateCellTopLeft(row: number, col: number): { x: number; y: number } {
    return SudokuBoardMetricsCalculator.calculateCellTopLeft(row, col, this.metrics);
  }

  private emitEvent(eventType: string, data?: any): void {
    const callbacks = this.eventListeners.get(eventType);
    if (!callbacks || callbacks.length === 0) {
      return;
    }

    callbacks.forEach(callback =>
      callback({
        type: eventType,
        data,
        source: this
      } as BoardEvent)
    );
  }

  // ==================== 渐进式渲染公共API ====================

  /**
   * 获取渐进式渲染控制器
   */
  public getProgressiveRenderController(): ProgressiveRenderController | undefined {
    return this.progressiveRenderController;
  }

  /**
   * 检查单元格是否可交互（考虑渐进式渲染）
   */
  public isCellInteractive(row: number, col: number): boolean {
    if (this.progressiveRenderController?.isEnabled()) {
      return this.progressiveRenderController.isCellInteractive(row, col);
    }
    return true;
  }

  /**
   * 检查并触发区域扩展
   */
  public checkAndTriggerRegionExpansion(): void {
    if (!this.progressiveRenderController?.isEnabled()) {
      return;
    }

    const shouldExpand = this.progressiveRenderController.checkAndTriggerExpansion(this.gridData);
    // checkAndTriggerExpansion会发送regionComplete事件
    // 实际的动画播放在事件监听器中处理
  }

  // ==================== 渐进式渲染私有方法 ====================

  /**
   * 设置渐进式渲染事件监听
   */
  private setupProgressiveRenderEvents(): void {
    if (!this.progressiveRenderController) {
      return;
    }

    // 监听区域完成事件
    this.progressiveRenderController.addEventListener('regionComplete', async (data: any) => {
      const { region, result } = data;
      console.log(`[SudokuBoard] 区域 ${region} 填满，触发扩展动画`, result);

      // 播放扩展动画
      await this.progressiveRenderController!.playExpansionAnimation(
        this.cells,
        this.metrics,
        this.gridGraphics,
        this, // 使用SudokuBoard自身作为父容器
        (view) => this.fitNumberSpriteToCell(view)
      );

      // 发送棋盘级事件，供游戏场景监听
      this.emitEvent('progressiveStageChanged', {
        fromStage: region,
        toStage: region + 1
      });
    });

    // 监听阶段变化事件（动画完成后调用）
    this.progressiveRenderController.addEventListener('stageChanged', (data: any) => {
      const { fromStage, toStage, newRegion } = data;
      console.log(`[SudokuBoard] 阶段变化：${fromStage} -> ${toStage}，新区域：${newRegion}`);
      
      // 动画完成后重绘完整网格线
      this.redrawBoardBase();
    });
  }
}

