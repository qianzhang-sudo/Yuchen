/**
 * 数字面板组件
 * 
 * 负责显示数字1-9的可选择面板，支持拖拽交互
 * 提供横竖屏自适应布局
 * 
 * @author 开发者
 * @date 2025-09-04
 */

import { Scene, GameObjects } from 'phaser';
import { NumberSprite, NumberSpriteConfig } from './NumberSprite';
import { NumberState } from '../managers/AssetManager';
import { ScreenOrientation } from '../types/GameTypes';
import { LayoutManager } from '../managers/LayoutManager';

/**
 * 数字面板配置接口
 */
export interface NumberPanelConfig {
  /** 屏幕方向 */
  orientation: ScreenOrientation;
  /** 面板位置 */
  position: { x: number; y: number };
  /** 布局类型 */
  layout: 'horizontal' | 'grid';
  /** 数字间距 */
  spacing: number;
  /** 数字缩放 */
  numberScale: number;
  /** 深度层级 */
  depth: number;
  /** 是否启用拖拽 */
  enableDrag: boolean;
  /** 动画配置 */
  animationConfig?: {
    enableEntrance?: boolean;
    enableStateChange?: boolean;
    duration?: number;
  };
}

/**
 * 数字面板事件接口
 */
export interface NumberPanelEvent {
  type: 'numberSelected' | 'dragStart' | 'dragEnd' | 'panelReady';
  data?: {
    number?: number;
    sprite?: NumberSprite;
    position?: { x: number; y: number };
  };
}

/**
 * 数字面板类
 */
export class NumberPanel extends GameObjects.Container {
  private config: NumberPanelConfig;
  private layoutManager: LayoutManager;
  
  // 数字精灵数组
  private numberSprites: NumberSprite[] = [];
  
  // 当前选中的数字
  private selectedNumber: number | null = null;
  
  // 拖拽处理器
  private dragHandler?: any; // 将在后续步骤中定义具体类型
  
  // 事件监听器
  private eventListeners: Map<string, Function[]> = new Map();

  /**
   * 构造函数
   * @param scene Phaser场景
   * @param config 数字面板配置
   */
  constructor(scene: Scene, config: NumberPanelConfig) {
    super(scene, config.position.x, config.position.y);
    
    
    
    this.config = config;
    this.layoutManager = LayoutManager.getInstance();
    
    try {
      this.validateConfig();
      
      
      this.createNumberSprites();
      
      
      this.setupLayout();
      
      
      this.setDepth(this.config.depth);
      
      
      // 入场动画
      if (this.config.animationConfig?.enableEntrance) {
        
        this.playEntranceAnimation();
      }
      
      
      this.emitEvent('panelReady', {});
    } catch (error) {
      console.error(`[ERROR][NumberPanel] 数字面板创建失败:`, error);
      throw error;
    }
  }

  /**
   * 验证配置
   */
  private validateConfig(): void {
    if (!this.config.position) {
      throw new Error('数字面板配置必须包含position');
    }
    if (this.config.spacing <= 0) {
      throw new Error('数字间距必须大于0');
    }
    if (this.config.numberScale <= 0) {
      throw new Error('数字缩放必须大于0');
    }
  }

  /**
   * 创建数字精灵
   */
  private createNumberSprites(): void {
    
    
    this.numberSprites = [];
    
    for (let i = 1; i <= 9; i++) {
      const spriteConfig: NumberSpriteConfig = {
        number: i,
        initialState: NumberState.SELECTED, // 使用待选数字状态
        interactive: true,
        depth: this.config.depth + 10,
        animationConfig: this.config.animationConfig
      };
      
      const numberSprite = new NumberSprite(this.scene, 0, 0, spriteConfig);
      
      // 设置缩放
      numberSprite.setScale(this.config.numberScale);
      
      // 设置交互
      this.setupNumberInteraction(numberSprite, i);
      
      // 添加到容器
      this.add(numberSprite);
      this.numberSprites.push(numberSprite);
      
      
    }
    
    
  }

  /**
   * 设置数字交互
   */
  private setupNumberInteraction(sprite: NumberSprite, number: number): void {
    // 添加点击事件监听
    sprite.addEventListener('click', (event: any) => {
      if (event.data?.action === 'up') {
        this.selectNumber(number);
      }
    });
    
    // 如果启用拖拽，设置拖拽属性
    if (this.config.enableDrag) {
      this.enableDragForSprite(sprite, number);
    }
  }

  /**
   * 为精灵启用拖拽
   */
  private enableDragForSprite(sprite: NumberSprite, number: number): void {
    // 设置为可拖拽
    sprite.setInteractive(true);
    
    // 配置拖拽输入
    this.scene.input.setDraggable(sprite);
    
    
  }

  /**
   * 设置布局
   */
  private setupLayout(): void {
    
    
    if (this.config.layout === 'horizontal') {
      this.setupHorizontalLayout();
    } else if (this.config.layout === 'grid') {
      this.setupGridLayout();
    }
    
    
  }

  /**
   * 设置横向布局
   */
  private setupHorizontalLayout(): void {
    const totalWidth = (this.numberSprites.length - 1) * this.config.spacing;
    const startX = -totalWidth / 2;
    
    this.numberSprites.forEach((sprite, index) => {
      const x = startX + index * this.config.spacing;
      const y = 0;
      sprite.setPosition(x, y);
      
      
    });
  }

  /**
   * 设置网格布局（3x3）
   */
  private setupGridLayout(): void {
    const rows = 3;
    const cols = 3;
    const totalWidth = (cols - 1) * this.config.spacing;
    const totalHeight = (rows - 1) * this.config.spacing;
    const startX = -totalWidth / 2;
    const startY = -totalHeight / 2;
    
    this.numberSprites.forEach((sprite, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const x = startX + col * this.config.spacing;
      const y = startY + row * this.config.spacing;
      sprite.setPosition(x, y);
      
      
    });
  }

  /**
   * 选择数字（支持点击交互）
   * @param number 数字值
   */
  public selectNumber(number: number): void {
    if (number < 1 || number > 9) {
      console.warn(`[NumberPanel] 无效数字选择: ${number}`);
      return;
    }
    
    
    
    // 取消之前的选择
    if (this.selectedNumber !== null) {
      const prevSprite = this.numberSprites[this.selectedNumber - 1];
      prevSprite.setNumberState(NumberState.SELECTED, false);
    }
    
    // 设置新选择
    this.selectedNumber = number;
    const currentSprite = this.numberSprites[number - 1];
    // 这里可以添加选中状态的视觉效果，比如高亮
    currentSprite.playHighlightAnimation();
    
    // 触发两个事件：旧的 numberSelected 和新的 numberClick（用于点击交互）
    this.emitEvent('numberSelected', { number, sprite: currentSprite });
    this.emitEvent('numberClick', { number, sprite: currentSprite });
  }
  
  /**
   * 设置数字选中状态（用于点击交互管理器）
   * @param number 数字值（1-9）
   * @param selected 是否选中
   */
  public setNumberSelected(number: number, selected: boolean): void {
    if (number < 1 || number > 9) {
      console.warn(`[NumberPanel] 无效数字: ${number}`);
      return;
    }
    
    
    
    const sprite = this.numberSprites[number - 1];
    if (!sprite) {
      console.error(`[NumberPanel] 找不到数字精灵: ${number}`);
      return;
    }
    
    if (selected) {
      // 设置选中状态
      this.selectedNumber = number;
      
      // 添加选中视觉效果
      sprite.setAlpha(1.0);
      
      // 创建发光效果
      const glowEffect = this.scene.add.graphics();
      glowEffect.lineStyle(3, 0x00ff00, 0.8); // 绿色发光
      
      // 获取精灵边界
      const bounds = sprite.getBounds();
      const localX = bounds.x - this.x - sprite.x;
      const localY = bounds.y - this.y - sprite.y;
      const width = bounds.width;
      const height = bounds.height;
      
      glowEffect.strokeRect(localX - 5, localY - 5, width + 10, height + 10);
      
      // 添加到精灵容器
      sprite.add(glowEffect);
      
      // 保存引用以便清除
      (sprite as any).glowEffect = glowEffect;
      
      // 添加缩放动画
      this.scene.tweens.add({
        targets: sprite,
        scaleX: this.config.numberScale * 1.15,
        scaleY: this.config.numberScale * 1.15,
        duration: 200,
        ease: 'Back.easeOut'
      });
      
      // 添加脉冲动画
      this.scene.tweens.add({
        targets: glowEffect,
        alpha: { from: 0.8, to: 0.3 },
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
      
      
    } else {
      // 清除选中状态
      if (this.selectedNumber === number) {
        this.selectedNumber = null;
      }
      
      // 清除视觉效果
      const glowEffect = (sprite as any).glowEffect;
      if (glowEffect) {
        // 停止动画
        this.scene.tweens.killTweensOf(glowEffect);
        this.scene.tweens.killTweensOf(sprite);
        
        // 销毁发光效果
        glowEffect.destroy();
        delete (sprite as any).glowEffect;
      }
      
      // 恢复原始缩放
      sprite.setScale(this.config.numberScale);
      sprite.setAlpha(1.0);
      
      
    }
  }

  /**
   * 获取当前选中的数字
   */
  public getSelectedNumber(): number | null {
    return this.selectedNumber;
  }

  /**
   * 清除选择
   */
  public clearSelection(): void {
    if (this.selectedNumber !== null) {
      const sprite = this.numberSprites[this.selectedNumber - 1];
      sprite.setNumberState(NumberState.SELECTED, false);
      this.selectedNumber = null;
    }
  }

  /**
   * 设置拖拽处理器
   * @param dragHandler 拖拽处理器实例
   */
  public setDragHandler(dragHandler: any): void {
    this.dragHandler = dragHandler;
    
    if (this.config.enableDrag && this.dragHandler) {
      this.numberSprites.forEach((sprite, index) => {
        this.dragHandler.enableDrag(sprite, index + 1);
      });
      
    }
  }

  /**
   * 更新布局
   * @param orientation 新的屏幕方向
   * @param animate 是否播放动画
   */
  public updateLayout(orientation: ScreenOrientation, animate: boolean = false): void {
    
    
    this.config.orientation = orientation;
    
    if (animate) {
      this.updateLayoutAnimated();
    } else {
      this.setupLayout();
    }
  }

  /**
   * 带动画的布局更新
   */
  private updateLayoutAnimated(): void {
    const duration = this.config.animationConfig?.duration || 300;
    
    this.numberSprites.forEach((sprite, index) => {
      const newPos = this.calculateSpritePosition(index);
      
      this.scene.tweens.add({
        targets: sprite,
        x: newPos.x,
        y: newPos.y,
        duration: duration,
        ease: 'Power2.easeOut'
      });
    });
  }

  /**
   * 计算精灵位置
   */
  private calculateSpritePosition(index: number): { x: number; y: number } {
    if (this.config.layout === 'horizontal') {
      const totalWidth = (this.numberSprites.length - 1) * this.config.spacing;
      const startX = -totalWidth / 2;
      return { x: startX + index * this.config.spacing, y: 0 };
    } else {
      const rows = 3;
      const cols = 3;
      const totalWidth = (cols - 1) * this.config.spacing;
      const totalHeight = (rows - 1) * this.config.spacing;
      const startX = -totalWidth / 2;
      const startY = -totalHeight / 2;
      const row = Math.floor(index / cols);
      const col = index % cols;
      return { 
        x: startX + col * this.config.spacing, 
        y: startY + row * this.config.spacing 
      };
    }
  }

  /**
   * 播放入场动画
   */
  private playEntranceAnimation(): void {
    const duration = this.config.animationConfig?.duration || 500;
    
    // 初始状态：透明且稍大
    this.setAlpha(0);
    this.setScale(1.2);
    
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: duration,
      ease: 'Back.easeOut'
    });
    
    // 数字精灵依次出现
    this.numberSprites.forEach((sprite, index) => {
      sprite.setAlpha(0);
      this.scene.tweens.add({
        targets: sprite,
        alpha: 1,
        duration: 200,
        delay: index * 50,
        ease: 'Power2.easeOut'
      });
    });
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
   * 获取数字精灵
   * @param number 数字值 (1-9)
   */
  public getNumberSprite(number: number): NumberSprite | null {
    if (number < 1 || number > 9) {
      return null;
    }
    return this.numberSprites[number - 1];
  }

  /**
   * 获取所有数字精灵
   */
  public getAllNumberSprites(): NumberSprite[] {
    return [...this.numberSprites];
  }

  /**
   * 销毁组件
   */
  public destroy(): void {
    
    
    // 清理事件监听器
    this.eventListeners.clear();
    
    // 销毁数字精灵
    this.numberSprites.forEach(sprite => {
      sprite.destroy();
    });
    this.numberSprites = [];
    
    // 调用父类销毁方法
    super.destroy();
    
    
  }
}