/**
 * 高亮效果系统
 * 
 * 负责管理数独棋盘的各种高亮效果
 * 包括选中高亮、区域高亮、数字高亮、错误高亮等
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { Scene, GameObjects } from 'phaser';
import {
  CellPosition,
  HighlightType,
  CellData
} from '../types/GameTypes';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { AssetManager } from '../managers/AssetManager';
import { EventBus } from '../EventBus';

/**
 * 高亮配置接口
 */
export interface HighlightConfig {
  /** 是否启用高亮 */
  enabled: boolean;
  /** 动画配置 */
  animationConfig: {
    /** 是否启用渐变动画 */
    enableFade: boolean;
    /** 动画持续时间 */
    duration: number;
    /** 是否启用脉冲动画 */
    enablePulse: boolean;
    /** 脉冲间隔 */
    pulseInterval: number;
  };
  /** 深度层级 */
  depth: number;
}

/**
 * 高亮精灵接口
 */
interface HighlightSprite extends GameObjects.Image {
  highlightType: HighlightType;
  cellRow: number;
  cellCol: number;
  animationTween?: Phaser.Tweens.Tween;
}

/**
 * 高亮规则接口
 */
export interface HighlightRule {
  /** 高亮类型 */
  type: HighlightType;
  /** 影响的单元格位置列表 */
  affectedCells: CellPosition[];
  /** 优先级（数字越大优先级越高） */
  priority: number;
}

/**
 * 高亮效果系统类
 */
export class HighlightSystem {
  private scene: Scene;
  private layoutManager: LayoutManager;
  private assetManager: AssetManager;
  private config: HighlightConfig;
  private boardElement: LayoutElement;
  
  // 高亮层和精灵
  private highlightLayer: GameObjects.Container;
  private highlightSprites: Map<string, HighlightSprite> = new Map();
  private orientationListener?: () => void;
  
  // 状态管理
  private currentRules: HighlightRule[] = [];
  private boardType: '3x3' | '4x4' | '9x9';
  private isAnimating: boolean = false;

  /**
   * 构造函数
   * @param scene Phaser场景
   * @param boardType 棋盘类型
   * @param config 高亮配置
   */
  constructor(scene: Scene, boardType: '3x3' | '4x4' | '9x9', config: HighlightConfig) {
    this.scene = scene;
    this.boardType = boardType;
    this.config = config;
    this.layoutManager = LayoutManager.getInstance();
    this.assetManager = AssetManager.getInstance();
    this.boardElement = this.boardType === '3x3' ? LayoutElement.BOARD_3X3 : this.boardType === '4x4' ? LayoutElement.BOARD_4X4 : LayoutElement.BOARD_9X9;
    
    this.setupHighlightLayer();
    this.registerOrientationListener();
  }

  /**
   * 设置高亮层
   */
  private setupHighlightLayer(): void {
    this.highlightLayer = this.scene.add.container(0, 0);
    this.highlightLayer.setDepth(this.config.depth);
    
    this.syncHighlightLayerPosition();
  }

  /**
   * 添加高亮规则
   * @param rule 高亮规则
   */
  public addHighlightRule(rule: HighlightRule): void {
    // 移除同类型的旧规则
    this.currentRules = this.currentRules.filter(r => r.type !== rule.type);
    
    // 添加新规则
    this.currentRules.push(rule);
    
    // 按优先级排序
    this.currentRules.sort((a, b) => b.priority - a.priority);
    
    this.updateHighlights();
  }

  /**
   * 移除高亮规则
   * @param type 高亮类型
   */
  public removeHighlightRule(type: HighlightType): void {
    this.currentRules = this.currentRules.filter(r => r.type !== type);
    this.updateHighlights();
  }

  /**
   * 清除所有高亮
   */
  public clearAllHighlights(): void {
    this.currentRules = [];
    this.updateHighlights();
  }

  /**
   * 更新高亮显示
   */
  private updateHighlights(): void {
    if (!this.config.enabled) {
      return;
    }

    this.syncHighlightLayerPosition();

    // 清除现有高亮
    this.clearHighlightSprites();

    // 计算需要高亮的单元格
    const highlightMap = this.calculateHighlightMap();

    // 创建高亮精灵
    for (const [cellKey, highlightType] of highlightMap) {
      const [row, col] = cellKey.split('-').map(Number);
      this.createHighlightSprite(row, col, highlightType);
    }
  }

  /**
   * 计算高亮映射
   */
  private calculateHighlightMap(): Map<string, HighlightType> {
    const highlightMap = new Map<string, HighlightType>();

    // 按优先级处理规则
    for (const rule of this.currentRules) {
      for (const cell of rule.affectedCells) {
        const cellKey = `${cell.row}-${cell.col}`;
        
        // 如果单元格还没有高亮，或者当前规则优先级更高，则应用高亮
        if (!highlightMap.has(cellKey)) {
          highlightMap.set(cellKey, rule.type);
        }
      }
    }

    return highlightMap;
  }

  /**
   * 创建高亮精灵
   */
  private createHighlightSprite(row: number, col: number, type: HighlightType): void {
    const cellKey = `${row}-${col}`;
    
    // 获取单元格位置
    const cellPosition = this.layoutManager.getBoardCellPosition(this.boardType, row, col);
    const specs = this.layoutManager.getBoardSpecs(this.boardType);
    const boardPosition = this.layoutManager.getElementPosition(this.boardElement);
    
    // 获取高亮纹理
    const textureKey = this.getHighlightTextureKey(type);
    
    // 计算精灵的最终位置
    const spriteX = cellPosition.x - boardPosition.x + specs.cellSize.width / 2;
    const spriteY = cellPosition.y - boardPosition.y + specs.cellSize.height / 2;
    
    // 创建高亮精灵
    const highlight = this.scene.add.image(
      spriteX,
      spriteY,
      textureKey
    ) as HighlightSprite;
    
    highlight.setOrigin(0.5, 0.5);
    highlight.setDisplaySize(specs.cellSize.width, specs.cellSize.height);
    
    // 设置精灵属性
    highlight.highlightType = type;
    highlight.cellRow = row;
    highlight.cellCol = col;
    
    // 添加到容器
    this.highlightLayer.add(highlight);
    this.highlightSprites.set(cellKey, highlight);
    
    // 播放动画
    if (this.config.animationConfig.enableFade) {
      this.playFadeInAnimation(highlight);
    }
    
    if (this.config.animationConfig.enablePulse && type === HighlightType.SELECTED) {
      this.playPulseAnimation(highlight);
    }
  }

  /**
   * 获取高亮纹理键名
   */
  private getHighlightTextureKey(type: HighlightType): string {
    switch (type) {
      case HighlightType.SELECTED:
        return this.assetManager.getHighlightKey('selected');
      case HighlightType.RELATED:
        return this.assetManager.getHighlightKey('related');
      case HighlightType.SAME_NUMBER:
        return this.assetManager.getHighlightKey('same');
      case HighlightType.ERROR:
        return this.assetManager.getHighlightKey('error');
      default:
        return this.assetManager.getHighlightKey('selected');
    }
  }

  /**
   * 播放渐入动画
   */
  private playFadeInAnimation(sprite: HighlightSprite): void {
    sprite.setAlpha(0);
    
    sprite.animationTween = this.scene.tweens.add({
      targets: sprite,
      alpha: 1,
      duration: this.config.animationConfig.duration,
      ease: 'Power1.easeOut'
    });
  }

  /**
   * 播放脉冲动画
   */
  private playPulseAnimation(sprite: HighlightSprite): void {
    sprite.animationTween = this.scene.tweens.add({
      targets: sprite,
      alpha: 0.5,
      duration: this.config.animationConfig.pulseInterval,
      yoyo: true,
      repeat: -1,
      ease: 'Power1.easeInOut'
    });
  }

  /**
   * 清除高亮精灵
   */
  private clearHighlightSprites(): void {
    for (const [cellKey, sprite] of this.highlightSprites) {
      if (sprite.animationTween) {
        sprite.animationTween.stop();
      }
      sprite.destroy();
    }
    this.highlightSprites.clear();
  }

  /**
   * 根据选中单元格生成高亮规则
   * @param selectedCell 选中的单元格
   * @param gridData 网格数据
   */
  public generateHighlightRulesForSelection(
    selectedCell: CellPosition,
    gridData: CellData[][]
  ): HighlightRule[] {
    const rules: HighlightRule[] = [];
    const gridSize = this.boardType === '3x3' ? 3 : this.boardType === '4x4' ? 4 : 9;

    // 选中单元格高亮
    rules.push({
      type: HighlightType.SELECTED,
      affectedCells: [selectedCell],
      priority: 100
    });

    // 相关区域高亮（行、列、3x3区域）
    const relatedCells = this.getRelatedCells(selectedCell, gridSize);
    if (relatedCells.length > 0) {
      rules.push({
        type: HighlightType.RELATED,
        affectedCells: relatedCells,
        priority: 50
      });
    }

    // 相同数字高亮
    const selectedCellData = gridData[selectedCell.row]?.[selectedCell.col];
    if (selectedCellData && selectedCellData.value > 0) {
      const sameNumberCells = this.getSameNumberCells(selectedCellData.value, gridData);
      const errorCells = sameNumberCells.filter(cell => {
        const cellData = gridData[cell.row]?.[cell.col];
        return cellData?.state === 'error';
      });
      const correctCells = sameNumberCells.filter(cell => {
        const cellData = gridData[cell.row]?.[cell.col];
        return cellData?.state !== 'error';
      });

      if (errorCells.length > 0) {
        rules.push({
          type: HighlightType.ERROR,
          affectedCells: errorCells,
          priority: 90
        });
      }

      if (correctCells.length > 0) {
        rules.push({
          type: HighlightType.SAME_NUMBER,
          affectedCells: correctCells,
          priority: 70
        });
      }
    }

    return rules;
  }

  /**
   * 获取相关单元格（同行、同列、同3x3区域）
   */
  private getRelatedCells(selectedCell: CellPosition, gridSize: number): CellPosition[] {
    const relatedCells: CellPosition[] = [];
    const { row, col } = selectedCell;

    // 同行同列
    for (let i = 0; i < gridSize; i++) {
      // 同行
      if (i !== col) {
        relatedCells.push({ row, col: i });
      }
      // 同列
      if (i !== row) {
        relatedCells.push({ row: i, col });
      }
    }

    // 4x4和9x9棋盘的子区域高亮
    if (this.boardType === '4x4' || this.boardType === '9x9') {
      const subGridSize = this.boardType === '4x4' ? 2 : 3;
      const boxStartRow = Math.floor(row / subGridSize) * subGridSize;
      const boxStartCol = Math.floor(col / subGridSize) * subGridSize;

      for (let r = boxStartRow; r < boxStartRow + subGridSize; r++) {
        for (let c = boxStartCol; c < boxStartCol + subGridSize; c++) {
          if (r !== row && c !== col) {
            // 避免重复添加同行同列的单元格
            const isDuplicate = relatedCells.some(cell => 
              cell.row === r && cell.col === c
            );
            if (!isDuplicate) {
              relatedCells.push({ row: r, col: c });
            }
          }
        }
      }
    }

    return relatedCells;
  }

  /**
   * 获取相同数字的单元格
   */
  private getSameNumberCells(number: number, gridData: CellData[][]): CellPosition[] {
    const sameNumberCells: CellPosition[] = [];
    
    for (let row = 0; row < gridData.length; row++) {
      for (let col = 0; col < gridData[row].length; col++) {
        const cellData = gridData[row][col];
        if (cellData && cellData.value === number) {
          sameNumberCells.push({ row, col });
        }
      }
    }

    return sameNumberCells;
  }

  /**
   * 设置高亮规则（批量设置）
   * @param rules 高亮规则数组
   */
  public setHighlightRules(rules: HighlightRule[]): void {
    this.currentRules = [...rules];
    this.currentRules.sort((a, b) => b.priority - a.priority);
    this.updateHighlights();
  }

  /**
   * 获取当前高亮规则
   */
  public getCurrentRules(): HighlightRule[] {
    return [...this.currentRules];
  }

  /**
   * 检查单元格是否被高亮
   * @param row 行
   * @param col 列
   */
  public isCellHighlighted(row: number, col: number): boolean {
    const cellKey = `${row}-${col}`;
    return this.highlightSprites.has(cellKey);
  }

  /**
   * 获取单元格的高亮类型
   * @param row 行
   * @param col 列
   */
  public getCellHighlightType(row: number, col: number): HighlightType | null {
    const cellKey = `${row}-${col}`;
    const sprite = this.highlightSprites.get(cellKey);
    return sprite ? sprite.highlightType : null;
  }

  /**
   * 启用/禁用高亮系统
   * @param enabled 是否启用
   */
  public setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    
    if (enabled) {
      this.updateHighlights();
    } else {
      this.clearHighlightSprites();
    }
  }

  /**
   * 更新棋盘类型
   * @param boardType 新的棋盘类型
   */
  public updateBoardType(boardType: '3x3' | '4x4' | '9x9'): void {
    if (this.boardType !== boardType) {
      this.boardType = boardType;
      
      // 重新定位高亮层
      const boardElement = boardType === '3x3' ? 'board-3x3' : boardType === '4x4' ? 'board-4x4' : 'board-9x9';
      const position = this.layoutManager.getElementPosition(boardElement as any);
      this.highlightLayer.setPosition(position.x, position.y);
      
      // 清除现有高亮并重新生成
      this.clearAllHighlights();
    }
  }

  /**
   * 获取高亮层容器
   */
  public getHighlightLayer(): GameObjects.Container {
    return this.highlightLayer;
  }

  /**
   * 更新配置
   * @param config 新的配置
   */
  public updateConfig(config: Partial<HighlightConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.enabled !== undefined) {
      this.setEnabled(config.enabled);
    }
  }

  /**
   * 销毁高亮系统
   */
  public destroy(): void {
    this.clearHighlightSprites();
    this.highlightLayer.destroy();
    
    if (this.orientationListener) {
      EventBus.off('layout:orientation-changed', this.orientationListener);
      this.orientationListener = undefined;
    }
    
    this.currentRules = [];
  }

  private syncHighlightLayerPosition(): void {
    const position = this.layoutManager.getElementPosition(this.boardElement);
    this.highlightLayer.setPosition(position.x, position.y);
  }

  private registerOrientationListener(): void {
    this.orientationListener = () => {
      this.updateHighlights();
    };
    EventBus.on('layout:orientation-changed', this.orientationListener);
  }
}

/**
 * 默认高亮配置
 */
export const DEFAULT_HIGHLIGHT_CONFIG: HighlightConfig = {
  enabled: true,
  animationConfig: {
    enableFade: true,
    duration: 200,
    enablePulse: true,
    pulseInterval: 1000
  },
  depth: 200
};
