import { Colors, DEFAULT_COLOR } from "@/constants/stats";
import { AssetKeys, AssetPaths } from "@/constants/assets";
import { GameObjects } from "phaser";
import ShiningPoint from "./point";
import { EventBus } from "../EventBus";
import { ResponsiveHelper, LayoutConfig } from "@/constants/layout";
import { LiquidStack, colorToAssetMapping } from "./BottleTypes";
import { BottleDebugUtils } from "./BottleDebugUtils";
import { BottleMaskManager } from "./BottleMaskManager";
import { BottleLiquidManager } from "./BottleLiquidManager";
import { WaterSplashEffect } from "./WaterSplashEffect";
import { CompletionEffects } from '../effects/CompletionEffects';
import { getLiquidColor, initializeLiquidColorCache } from '@/game/utils/LiquidColorCache';

export default class Bottle extends GameObjects.Container {

  contents: string[];
  bottleWidth: number;
  bottleHeight: number;
  private baseBottleWidth: number;  // 原始瓶子宽度（用于缩放计算）
  private baseBottleHeight: number;  // 原始瓶子高度（用于缩放计算）
  colors: Colors[] = [];
  waterHeight: number;
  maxColors: number = LayoutConfig.LIQUID.MAX_LAYERS;  // 从配置中读取
  
  // 倾倒位置偏移量配置 - 从配置文件读取
  private POUR_OFFSET_X_DEFAULT: number = LayoutConfig.LIQUID.POUR_OFFSETS.X_DEFAULT;
  private POUR_OFFSET_Y_DEFAULT: number = LayoutConfig.LIQUID.POUR_OFFSETS.Y_DEFAULT;
  private POUR_OFFSET_Y_LANDSCAPE: number = LayoutConfig.LIQUID.POUR_OFFSETS.Y_LANDSCAPE;
  private POUR_OFFSET_X_EDGE: number = LayoutConfig.LIQUID.POUR_OFFSETS.X_EDGE;
  private POUR_EDGE_THRESHOLD: number = LayoutConfig.LIQUID.POUR_OFFSETS.EDGE_THRESHOLD;
  
  // 水流线动画配置 - 从配置文件读取
  private WATER_LINE_INITIAL_HEIGHT: number = LayoutConfig.LIQUID.WATER_LINE.INITIAL_HEIGHT;
  private WATER_LINE_INITIAL_WIDTH: number = LayoutConfig.LIQUID.WATER_LINE.INITIAL_WIDTH;
  private WATER_LINE_MAX_WIDTH: number = LayoutConfig.LIQUID.WATER_LINE.MAX_WIDTH;
  private WATER_LINE_FINAL_WIDTH: number = LayoutConfig.LIQUID.WATER_LINE.FINAL_WIDTH;
  private WATER_LINE_MAX_HEIGHT_RATIO: number = LayoutConfig.LIQUID.WATER_LINE.MAX_HEIGHT_RATIO;
  private WATER_LINE_LENGTH_OFFSET: number = LayoutConfig.LIQUID.WATER_LINE.LENGTH_OFFSET;
  
  // 倒水时液体宽度配置 - 从配置文件读取
  private POURING_LIQUID_WIDTH_RATIO: number = LayoutConfig.LIQUID.POURING_WIDTH_RATIO;
  
  // 高亮效果配置 - 从配置文件读取
  private HIGHLIGHT_SCALE: number = LayoutConfig.LIQUID.HIGHLIGHT_SCALE;
  
  // 吸管配置 - 从配置文件读取
  private STRAW_SCALE: number = LayoutConfig.LIQUID.STRAW.SCALE;
  private STRAW_SCALE_LANDSCAPE: number = LayoutConfig.LIQUID.STRAW.SCALE_LANDSCAPE;
  private STRAW_INITIAL_Y_OFFSET: number = LayoutConfig.LIQUID.STRAW.INITIAL_Y_OFFSET;
  private STRAW_FINAL_Y_OFFSET: number = LayoutConfig.LIQUID.STRAW.FINAL_Y_OFFSET;
  private STRAW_X_OFFSET: number = LayoutConfig.LIQUID.STRAW.X_OFFSET;
  private STRAW_ANIMATION_DURATION: number = LayoutConfig.LIQUID.STRAW.ANIMATION_DURATION;
  // 吸管宽度比例（相对于瓶子宽度）
  private STRAW_WIDTH_RATIO: number = 1.2;
  // 吸管底部高于瓶子底部的距离比例（相对于瓶子高度）
  private STRAW_BOTTOM_OFFSET_RATIO: number = 0.28; // 吸管底部高于瓶子底部30%的瓶子高度
  // 吸管X方向偏移比例（相对于瓶子宽度）
  private STRAW_X_OFFSET_RATIO: number = 0.3; // X方向偏移比例，0表示在瓶子中心
  
  // 调试工具实例
  private debugUtils: BottleDebugUtils;
  
  /**
   * 初始化液体颜色缓存（保留旧接口）
   */
  public static initializeColorCache(scene: Phaser.Scene): void {
    initializeLiquidColorCache(scene);
  }
  
  // 遮罩管理器实例
  public maskManager: BottleMaskManager;

  // 液体管理器实例
  public liquidManager: BottleLiquidManager;

  // 水花效果实例
  private splashEffect: WaterSplashEffect;

  // 完成效果管理器
  private completionEffects: CompletionEffects;

  // 当前水柱 Graphics 对象（用于管理，避免重复创建）
  private currentStreamGraphics: Phaser.GameObjects.Graphics | null = null;

  // Shader水流管理器（全局静态实例）
  
  // 🐛 强制调试验证方法
  public forceLiquidLayerSpacingDebug(): void {
    return this.debugUtils.forceLiquidLayerSpacingDebug();
  }

  // 🧪 动态调整间距值的方法
  public adjustLiquidSpacing(newSpacing: number): void {
    
    this.liquidManager.liquidLayerSpacingValue = newSpacing;
    this.liquidManager.updateLiquidPositions();
    
  }

  /**
   * 调试方法：获取当前液体间距值
   */
  public getLiquidSpacing(): number {
    return this.liquidManager.getLiquidSpacing();
  }

  /**
   * 调试方法：快速调整液体间距（推荐使用）
   * @param newSpacing 新的间距值
   */
  public setLiquidSpacing(newSpacing: number): void {
    this.liquidManager.adjustLiquidSpacing(newSpacing);
  }

  /**
   * 调试方法：调整顶部图片间距
   * @param newSpacing 新的顶部图片间距值
   */
  public setTopImageSpacing(newSpacing: number): void {
    this.liquidManager.adjustTopImageSpacing(newSpacing);
  }

  /**
   * 调试方法：获取当前顶部图片间距值
   */
  public getTopImageSpacing(): number {
    return this.liquidManager.getTopImageSpacing();
  }
  
  /**
   * 调试方法：设置倾倒位置偏移量
   * @param xDefault 默认X轴偏移
   * @param yDefault 默认Y轴偏移
   * @param yLandscape 横屏Y轴偏移
   * @param xEdge 边缘额外X轴偏移
   * @param edgeThreshold 边缘阈值
   */
  public setPourOffsets(xDefault?: number, yDefault?: number, yLandscape?: number, xEdge?: number, edgeThreshold?: number): void {
    if (xDefault !== undefined) this.POUR_OFFSET_X_DEFAULT = xDefault;
    if (yDefault !== undefined) this.POUR_OFFSET_Y_DEFAULT = yDefault;
    if (yLandscape !== undefined) this.POUR_OFFSET_Y_LANDSCAPE = yLandscape;
    if (xEdge !== undefined) this.POUR_OFFSET_X_EDGE = xEdge;
    if (edgeThreshold !== undefined) this.POUR_EDGE_THRESHOLD = edgeThreshold;
    
  }
  
  /**
   * 调试方法：获取当前倾倒位置偏移量
   */
  public getPourOffsets(): { xDefault: number, yDefault: number, yLandscape: number, xEdge: number, edgeThreshold: number } {
    return {
      xDefault: this.POUR_OFFSET_X_DEFAULT,
      yDefault: this.POUR_OFFSET_Y_DEFAULT,
      yLandscape: this.POUR_OFFSET_Y_LANDSCAPE,
      xEdge: this.POUR_OFFSET_X_EDGE,
      edgeThreshold: this.POUR_EDGE_THRESHOLD
    };
  }
  
  
  /**
   * 调试方法：设置水流动画参数
   * @param initialHeight 初始高度
   * @param initialWidth 初始宽度
   * @param maxWidth 最大宽度
   * @param finalWidth 最终宽度
   * @param maxHeightRatio 最大高度比例
   * @param pouringLiquidWidthRatio 倒水时液体宽度比例
   */
  public setWaterFlowParams(initialHeight?: number, initialWidth?: number, maxWidth?: number, finalWidth?: number, maxHeightRatio?: number, pouringLiquidWidthRatio?: number): void {
    if (initialHeight !== undefined) this.WATER_LINE_INITIAL_HEIGHT = initialHeight;
    if (initialWidth !== undefined) this.WATER_LINE_INITIAL_WIDTH = initialWidth;
    if (maxWidth !== undefined) this.WATER_LINE_MAX_WIDTH = maxWidth;
    if (finalWidth !== undefined) this.WATER_LINE_FINAL_WIDTH = finalWidth;
    if (maxHeightRatio !== undefined) this.WATER_LINE_MAX_HEIGHT_RATIO = maxHeightRatio;
    if (pouringLiquidWidthRatio !== undefined) this.POURING_LIQUID_WIDTH_RATIO = pouringLiquidWidthRatio;

  }

  /**
   * 调试方法：获取当前水流动画参数
   */
  public getWaterFlowParams(): { initialHeight: number, initialWidth: number, maxWidth: number, finalWidth: number, maxHeightRatio: number, pouringLiquidWidthRatio: number } {
    return {
      initialHeight: this.WATER_LINE_INITIAL_HEIGHT,
      initialWidth: this.WATER_LINE_INITIAL_WIDTH,
      maxWidth: this.WATER_LINE_MAX_WIDTH,
      finalWidth: this.WATER_LINE_FINAL_WIDTH,
      maxHeightRatio: this.WATER_LINE_MAX_HEIGHT_RATIO,
      pouringLiquidWidthRatio: this.POURING_LIQUID_WIDTH_RATIO
    };
  }
  
  /**
   * 调试方法：设置高亮缩放比例
   * @param scale 缩放比例
   */
  public setHighlightScale(scale: number): void {
    this.HIGHLIGHT_SCALE = scale;
    if (this.bottleHighlight.visible) {
      this.bottleHighlight.setScale(scale);
    }
  }
  
  /**
   * 调试方法：获取高亮缩放比例
   */
  public getHighlightScale(): number {
    return this.HIGHLIGHT_SCALE;
  }
  
  /**
   * 调试方法：设置吸管参数
   * @param scale 吸管缩放比例
   * @param initialYOffset 初始Y偏移
   * @param finalYOffset 最终Y偏移
   * @param xOffset X轴偏移
   * @param duration 动画时长
   */
  public setStrawParams(params: {
    scale?: number,
    scaleLandscape?: number,
    initialYOffset?: number,
    finalYOffset?: number,
    xOffset?: number,
    duration?: number
  }): void {
    const { scale, scaleLandscape, initialYOffset, finalYOffset, xOffset, duration } = params;
    
    if (scale !== undefined) this.STRAW_SCALE = scale;
    if (scaleLandscape !== undefined) this.STRAW_SCALE_LANDSCAPE = scaleLandscape;
    if (initialYOffset !== undefined) this.STRAW_INITIAL_Y_OFFSET = initialYOffset;
    if (finalYOffset !== undefined) this.STRAW_FINAL_Y_OFFSET = finalYOffset;
    if (xOffset !== undefined) this.STRAW_X_OFFSET = xOffset;
    if (duration !== undefined) this.STRAW_ANIMATION_DURATION = duration;
    
  }
  
  /**
   * 调试方法：获取吸管参数
   */
  public getStrawParams(): object {
    return {
      scale: this.STRAW_SCALE,
      scaleLandscape: this.STRAW_SCALE_LANDSCAPE,
      initialYOffset: this.STRAW_INITIAL_Y_OFFSET,
      finalYOffset: this.STRAW_FINAL_Y_OFFSET,
      xOffset: this.STRAW_X_OFFSET,
      duration: this.STRAW_ANIMATION_DURATION
    };
  }

  /**
   * 更新顶部液体的top图片
   */
  public updateTopLiquidImage(): void {
    this.liquidManager.updateTopLiquidImage();
  }

  /**
   * 安全地设置top图片 - 确保只有一个top图片
   * @param newTopImage 新的top图片
   * @param forceUpdate 是否强制更新（忽略高度检查）
   */
  private setTopImage(newTopImage: Phaser.GameObjects.Image | null, forceUpdate: boolean = false): void {
    // 如果不是强制更新，且已有top图片，需要比较高度
    if (!forceUpdate && this.currentTopImage && newTopImage) {
      // Y坐标越小，位置越高
      if (newTopImage.y > this.currentTopImage.y) {
        console.log(`【top图片管理】新top图片位置(Y=${newTopImage.y})低于现有top图片(Y=${this.currentTopImage.y})，跳过更新`);
        // 销毁新创建的图片，保留原有的高位置图片
        newTopImage.destroy();
        return;
      }
    }

    // 如果已经有top图片，先销毁它
    if (this.currentTopImage && this.currentTopImage !== newTopImage) {
      console.log(`【top图片管理】清理旧的top图片(Y=${this.currentTopImage.y})`);
      this.currentTopImage.destroy();
      this.currentTopImage = null;
    }

    // 设置新的top图片
    this.currentTopImage = newTopImage;
    if (newTopImage) {
      console.log(`【top图片管理】设置新的top图片，Y坐标: ${newTopImage.y}`);
    }
  }

  /**
   * 获取当前的top图片
   */
  public getCurrentTopImage(): Phaser.GameObjects.Image | null {
    return this.currentTopImage;
  }

  /**
   * 清理top图片
   */
  public clearTopImage(): void {
    if (this.currentTopImage) {
      console.log(`【top图片管理】清理top图片`);
      this.currentTopImage.destroy();
      this.currentTopImage = null;
    }
  }

  /**
   * 为指定的液体层创建top图片
   * @param stack 液体层
   * @param forceUpdate 是否强制更新（忽略高度检查）
   */
  private createTopImageForStack(stack: LiquidStack, forceUpdate: boolean = false): void {
    const assetMapping = colorToAssetMapping[stack.color];
    const x = this.bottleWidth / 2;
    const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
    const baseY = this.bottleHeight - bottomOffset;
    const position = stack.position;
    const stackBottom = baseY - (position * this.waterHeight) + (position * (-this.liquidManager.getLiquidSpacing()));
    const centerY = stackBottom - this.waterHeight / 2;
    const topImageSpacing = this.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
    const topY = centerY - this.waterHeight / 2 + topImageSpacing;

    // 如果已有top图片且不是强制更新，先检查高度
    if (!forceUpdate && this.currentTopImage) {
      // Y坐标越小，位置越高
      if (topY > this.currentTopImage.y) {
        console.log(`【top图片管理】新位置(Y=${topY})低于现有top图片(Y=${this.currentTopImage.y})，保留现有top图片`);
        // 不创建新的，但要更新stack的引用
        stack.layers.top = this.currentTopImage;
        return;
      }
    }

    console.log(`【top图片管理】为液体层创建top图片，颜色: ${stack.color}, Y=${topY}`);
    const top = this.scene.add.image(x, topY, assetMapping.top);
    // 根据 waterHeight 计算高度方向的缩放，保持宽高比
    const targetHeight = this.waterHeight;
    const heightScale = targetHeight / top.height;
    top.setScale(heightScale);
    top.setDepth(5);
    this.add(top);

    // 确保瓶子表面在 top-sprite 之上（Container 顺序问题）
    if (this.bottleSurface) {
      this.bringToTop(this.bottleSurface);
      if (this.bottleHighlight) {
        this.bringToTop(this.bottleHighlight);
      }
    }

    // 使用管理机制设置top图片（会自动处理旧图片的清理）
    this.setTopImage(top, forceUpdate);

    // 只有成功设置后才更新stack的引用
    if (this.currentTopImage === top) {
      stack.layers.top = top;
    }
  }

  /**
   * 调试方法：设置水花效果参数
   * @param config 水花效果配置
   */
  public setWaterSplashParams(config: any): void {
    if (this.splashEffect) {
      this.splashEffect.updateConfig(config);
    }
  }

  /**
   * 调试方法：手动触发水花效果测试
   * @param color 液体颜色
   */
  public testWaterSplash(color?: Colors): void {
    const testColor = color || this.getTopColor() || DEFAULT_COLOR;
    const splashX = this.x + this.bottleWidth * 0.5;
    const splashY = this.y + this.bottleHeight * 0.5;

    this.splashEffect.create(
      splashX,
      splashY,
      testColor,
      this.x,
      this.y,
      this.bottleWidth,
      this.bottleHeight
    );
  }
  
  /**
   * 获取视觉上的顶部液体层
   * @returns 视觉顶部的液体层，如果没有则返回null
   */
  public getTopLiquidStack(): LiquidStack | null {
    // liquidStacks数组按照视觉顺序排列：索引0是底部，最后一个是顶部
    if (this.liquidStacks.length === 0) {
      return null;
    }
    return this.liquidStacks[this.liquidStacks.length - 1];
  }
  
  /**
   * 获取逻辑上的顶部液体颜色
   * @returns 顶部液体的颜色，如果没有则返回null
   */
  public getTopColor(): Colors | null {
    // colors数组：索引0是逻辑顶部
    if (this.colors.length === 0) {
      return null;
    }
    return this.colors[0];
  }
  
  /**
   * 从顶部移除指定数量的液体层
   * @param count 要移除的液体层数量
   * @returns 被移除的液体层
   */
  public removeTopLiquidStacks(count: number): LiquidStack[] {
    // 从liquidStacks数组末尾（视觉顶部）移除
    const startIndex = this.liquidStacks.length - count;
    const removed = this.liquidStacks.splice(startIndex, count);
    // 同步移除colors数组的顶部
    this.colors.splice(0, count);
    return removed;
  }
  
  /**
   * 判断某个液体层是否是顶部液体
   * @param stack 要判断的液体层
   * @returns 是否是顶部液体
   */
  public isTopLiquidStack(stack: LiquidStack): boolean {
    const topStack = this.getTopLiquidStack();
    return topStack !== null && topStack === stack;
  }

  /**
   * 🔍 深度调试：分析视觉问题的根本原因
   */
  public deepVisualDebug(): void {
    return this.debugUtils.deepVisualDebug();
  }
  particles: ShiningPoint[] = [];
  bound: GameObjects.Rectangle;
  picked: boolean = false;
  id: string;
  prevPosition: number[] = [];
  finished: boolean = false;
  bottleShape: Phaser.GameObjects.Sprite;
  bottleSurface: Phaser.GameObjects.Image;
  bottleHighlight: Phaser.GameObjects.Image; // 瓶子高亮效果
  hitZone: Phaser.GameObjects.Rectangle; // 点击区域
  handling: boolean = false;
  needsUpdate: boolean = false; // 优化：条件性Update标志
  displayScale: number = 1;
  unicorn: Phaser.GameObjects.Image;
  starEffect: Phaser.GameObjects.Image; // 星星特效
  straw: Phaser.GameObjects.Image | null; // 吸管装饰
  particleEmitter: Phaser.GameObjects.Particles.ParticleEmitter; // 粒子发射器
  strawFloatTween: Phaser.Tweens.Tween | null; // 吸管浮动动画
  strawRotationTween: Phaser.Tweens.Tween | null; // 吸管旋转摇晃动画
  strawScaleTween: Phaser.Tweens.Tween | null; // 吸管缩放动画
  strawShakeAnimationStarted: boolean = false; // 防止重复创建摇晃动画的标志

  // 倒水队列机制相关属性
  private pourQueue: Array<{color: Colors, count: number, timestamp: number}> = []; // 倒水请求队列
  private isProcessingPour: boolean = false; // 是否正在处理倒水动画

  // top图片管理 - 确保每个瓶子只有一个top图片
  private currentTopImage: Phaser.GameObjects.Image | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, width: number, height: number, colors: Colors[], id: string) {
    super(scene, x, y);
    this.bottleWidth = width;
    this.bottleHeight = height;
    this.baseBottleWidth = width;  // 保存原始宽度
    this.baseBottleHeight = height;  // 保存原始高度
    this.colors = colors;
    this.waterHeight = (this.bottleHeight - this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO) / this.maxColors;
    this.scene.add.existing(this);

    
    // 初始化遮罩管理器
    this.maskManager = new BottleMaskManager(scene, this);

    // 初始化液体管理器
    this.liquidManager = new BottleLiquidManager(scene, this);

    // 初始化水花效果（作为容器的子元素，这样会跟随容器的深度变化）
    this.splashEffect = new WaterSplashEffect(scene, undefined, this);

    // 初始化完成效果管理器
    this.completionEffects = new CompletionEffects(scene);

    this.init();
    // this.updateBounds();
    // this.generateParticle();
    this.prevPosition = [x, y];
    this.id = id;
    this.setDepth(0); // 默认深度设为0，让选中的瓶子能在上层
    
    // 初始化调试工具
    this.debugUtils = new BottleDebugUtils(this);
    
    // 初始化吸管相关变量
    this.straw = null; // 在complete()方法中创建
    this.strawFloatTween = null;
    this.strawRotationTween = null;
    this.strawScaleTween = null;
    this.strawShakeAnimationStarted = false;
  }

  updateBounds(x = this.x, y = this.y) {
    if (this.bound) this.bound.destroy();
    const isLandScape = this.displayScale !== 1;
    const offsetY = isLandScape ? 188 : 0;
    const offsetX = isLandScape ? 16 : 0;
    this.bound = this.scene.add.rectangle(
      x + this.bottleWidth * this.displayScale + offsetX, 
      y + this.bottleHeight * this.displayScale + offsetY, 
      this.bottleWidth * this.displayScale, 
      this.waterHeight * this.colors.length )
      .setOrigin(1, 1);
  }

  onPointerup() {
    if (!this.handling && !this.finished) {
      // 保留原有的EventBus，因为需要处理音效等其他逻辑
      EventBus.emit('bottle-clicked', this);
    }
  }

  updatePosition(x: number, y: number) {
    super.setPosition(x, y);
    this.prevPosition = [x, y];
    
    // 智能更新遮罩位置
    this.maskManager.updateMaskPosition(x, y);
    
    // 使用新的分层液体系统更新位置
    this.liquidManager.updateLiquidPositions();
    
    // 保持向后兼容，更新waters数组 - 使用间距修正
    this.waters.forEach((w, index) => {
      const x = this.bottleWidth / 2;
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      const baseY = this.bottleHeight - bottomOffset;
      const stackBottom = baseY - (index * this.waterHeight) + (index * this.liquidLayerSpacing);
      const y = stackBottom - this.waterHeight / 2;
      
      w.setPosition(x, y);
    });

    // 如果瓶子已完成，更新吸管位置和状态
    if (this.finished) {
      this.updateCompletedBottleEffects();
    }
  }

  /**
   * 更新已完成瓶子的特效位置和状态
   * 始终使用竖屏模式
   */
  private updateCompletedBottleEffects() {
    // 始终使用竖屏模式
    const offsetY = 0;
    
    // 更新吸管位置和缩放
    if (this.straw) {
      // X坐标：瓶子中心 + X偏移（相对于瓶子宽度）
      // Y坐标：吸管底部高于瓶子底部一定比例的瓶子高度
      const strawX = this.x + this.bottleWidth / 2 + this.bottleWidth * this.STRAW_X_OFFSET_RATIO;
      const strawTexture = this.scene.textures.get(AssetKeys.BOTTLE_STRAW);
      const strawFrame = strawTexture ? strawTexture.get() : null;
      const strawOriginalWidth = strawFrame ? strawFrame.width : 100; // 默认值，如果获取失败
      const strawOriginalHeight = strawFrame ? strawFrame.height : 100;
      
      // 根据瓶子宽度自动计算吸管scale（瓶子宽度的90%）
      const targetStrawWidth = this.bottleWidth * this.STRAW_WIDTH_RATIO;
      const strawScale = targetStrawWidth / strawOriginalWidth;
      const strawHeight = strawOriginalHeight * strawScale;
      
      // 计算Y坐标
      const strawBottomY = this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO;
      const strawY = strawBottomY - strawHeight / 2; // 锚点在中心
      
      this.straw.setPosition(strawX, strawY);
      this.straw.setScale(strawScale);
    }
    
    // 更新星星特效位置
    if (this.starEffect) {
      this.starEffect.setPosition(this.bottleWidth / 2, this.bottleHeight / 2 + offsetY);
    }
    
    // 更新独角兽位置（向后兼容）
    if (this.unicorn) {
      // X坐标：瓶子中心 + X偏移（相对于瓶子宽度）
      // Y坐标：吸管底部高于瓶子底部一定比例的瓶子高度
      const strawX = this.x + this.bottleWidth / 2 + this.bottleWidth * this.STRAW_X_OFFSET_RATIO;
      const strawTexture = this.scene.textures.get(AssetKeys.BOTTLE_STRAW);
      const strawFrame = strawTexture ? strawTexture.get() : null;
      const strawOriginalWidth = strawFrame ? strawFrame.width : 100; // 默认值，如果获取失败
      const strawOriginalHeight = strawFrame ? strawFrame.height : 100;
      
      // 根据瓶子宽度自动计算吸管scale（瓶子宽度的90%）
      const targetStrawWidth = this.bottleWidth * this.STRAW_WIDTH_RATIO;
      const strawScale = targetStrawWidth / strawOriginalWidth;
      const strawHeight = strawOriginalHeight * strawScale;
      
      // 计算Y坐标
      const strawBottomY = this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO;
      const strawY = strawBottomY - strawHeight / 2; // 锚点在中心
      
      this.unicorn.setPosition(strawX, strawY);
      this.unicorn.setScale(strawScale);
    }
  }

  /**
   * 智能更新遮罩位置
   * 支持位图遮罩和几何遮罩
   */
  private updateMaskPosition(x: number, y: number) {
    const shapeX = this.bottleWidth / 2, shapeY = this.bottleHeight / 2;
    const offsetX = x, offsetY = y;
    
    try {
      if (this.maskImage) {
        // 位图遮罩更新
        this.maskImage.setPosition(shapeX + offsetX, shapeY + offsetY);
        if (this.bottleMask) {
          this.bottleMask.destroy();
        }
        this.bottleMask = this.maskImage.createBitmapMask();
        this.setMask(this.bottleMask);
      } else if (this.maskShape) {
        // 几何遮罩更新
        this.maskShape.setPosition(offsetX, offsetY);
        // 几何遮罩不需要重新创建，只需要更新位置
      }
    } catch (error) {
      // 如果更新失败，尝试重新创建遮罩
      this.maskManager.recreateMask();
    }
  }

  /**
   * 重新创建遮罩的辅助方法
   */

  /**
   * 智能更新遮罩尺寸
   * 支持位图遮罩和几何遮罩的缩放
   */

  /**
   * 设置 Container 的缩放，并正确更新所有子元素和液体位置
   * 这个方法会依次缩放每个元素，确保液体重合符合逻辑
   */
  setBottleContainerScale(scaleX: number, scaleY: number): void {
    // 设置 Container 的缩放
    this.scaleX = scaleX;
    this.scaleY = scaleY;
    
    // 基于原始尺寸计算新的显示尺寸
    const displayWidth = this.baseBottleWidth * scaleX;
    const displayHeight = this.baseBottleHeight * scaleY;
    
    // 更新瓶子尺寸属性（用于液体位置计算）
    this.bottleWidth = displayWidth;
    this.bottleHeight = displayHeight;
    this.waterHeight = (displayHeight - displayHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO) / this.maxColors;
    
    // 更新瓶子外观元素的显示尺寸（相对于 Container 的本地坐标）
    // 注意：由于 Container 已经缩放了，子元素需要使用原始尺寸
    this.bottleShape.setDisplaySize(this.baseBottleWidth, this.baseBottleHeight);
    this.bottleSurface.setDisplaySize(this.baseBottleWidth, this.baseBottleHeight);
    this.bottleHighlight.setDisplaySize(this.baseBottleWidth, this.baseBottleHeight);
    
    // 计算缩放比例（相对于原始尺寸）
    const scale = scaleX; // 使用 scaleX 作为主要缩放比例
    
    // 更新遮罩尺寸（使用显示尺寸）
    this.maskManager.updateMaskScale(displayWidth, displayHeight, scale);
    
    // // 更新液体尺寸和位置（这会重新计算液体位置，确保重合正确）
    this.liquidManager.updateLiquidSizes();
    this.liquidManager.updateLiquidPositions();
  }

  setScale(bottleWidth: number, bottleHeight: number) {
    // 保存旧的宽度用于计算scale
    const oldBottleWidth = this.bottleWidth;
    
    // 更新瓶子尺寸
    this.bottleWidth = bottleWidth;
    this.bottleHeight = bottleHeight;
    
    // 更新基础尺寸（如果这是第一次调用 setScale，可能需要更新 baseBottleWidth/baseBottleHeight）
    // 但通常 setScale 是用于响应式布局调整，不应该改变 base 尺寸
    
    this.waterHeight = (bottleHeight - bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO) / this.maxColors;
    this.bottleShape.setDisplaySize(bottleWidth, bottleHeight);
    this.bottleSurface.setDisplaySize(bottleWidth, bottleHeight);
    this.bottleHighlight.setDisplaySize(bottleWidth, bottleHeight);
    
    const scale = oldBottleWidth > 0 ? bottleWidth / oldBottleWidth : 1;
    
    // 智能更新遮罩尺寸
    this.maskManager.updateMaskScale(bottleWidth, bottleHeight, scale);
    
    // 更新液体层间距（根据新的瓶子高度）
    this.liquidManager.updateLiquidSizes();
    
    // 更新分层液体的尺寸和位置 - 简化版本
    this.liquidStacks.forEach((stack, index) => {
      const { side, top } = stack.layers;
      side.setDisplaySize(bottleWidth * 0.8, this.waterHeight);
      side.setDepth(1); // 确保侧面深度正确
      
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      
      // 使用间距修正处理素材凹陷（使用更新后的间距）
      const baseY = bottleHeight - bottomOffset;
      const stackBottom = baseY - (this.waterHeight + this.liquidLayerSpacing) * index;
      const stackTop = stackBottom - this.waterHeight;
      const centerY = (stackBottom + stackTop) / 2;
      const landscapeOffset = (scale !== 1 ? 188 : 0);
      const finalY = centerY + landscapeOffset;
      
      
      
      side.setPosition(side.x, finalY);
      
      // 更新顶部图片（如果存在）
      if (top) {
        // 使用统一的scale，保持原始宽高比
        const scale = (bottleWidth * 0.8) / top.width;
        top.setScale(scale);
        top.setDepth(5);
        const topY = finalY - this.waterHeight / 2 + this.liquidManager.getTopImageSpacing();
        top.setPosition(bottleWidth / 2, topY);
        
      }
    });
    
    // 保持向后兼容，更新waters数组 - 使用间距修正
    this.waters.forEach((w, index) => {
      w.setDisplaySize(w.displayWidth, this.waterHeight);
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      const baseY = bottleHeight - bottomOffset;
      const stackBottom = baseY - (this.waterHeight + this.liquidLayerSpacing) * index;
      const y = stackBottom - this.waterHeight / 2 + (scale !== 1 ? 188 : 0);
      
      w.setPosition(w.x, y);
    });
    
    this.displayScale = scale;
    
    // 更新完成状态的特效位置
    if (this.finished) {
      const isLandScape = this.displayScale !== 1;
      const offsetY = isLandScape ? 188 : 0;
      
      if (this.straw) {
        // X坐标：瓶子中心
        // Y坐标：吸管底部高于瓶子底部40%的瓶子高度
        const strawX = this.x + this.bottleWidth / 2 + this.bottleWidth * this.STRAW_X_OFFSET_RATIO;
        const strawTexture = this.scene.textures.get(AssetKeys.BOTTLE_STRAW);
        const strawFrame = strawTexture ? strawTexture.get() : null;
        const strawOriginalWidth = strawFrame ? strawFrame.width : 100; // 默认值，如果获取失败
        const strawOriginalHeight = strawFrame ? strawFrame.height : 100;
        
        // 根据瓶子宽度自动计算吸管scale（瓶子宽度的90%）
        const targetStrawWidth = this.bottleWidth * this.STRAW_WIDTH_RATIO;
        const strawScale = targetStrawWidth / strawOriginalWidth;
        const strawHeight = strawOriginalHeight * strawScale;
        
        // 计算Y坐标
        const strawBottomY = this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO;
        const strawY = strawBottomY - strawHeight / 2; // 锚点在中心
        
        this.straw.setPosition(strawX, strawY);
        this.straw.setScale(strawScale);
      }
      
      if (this.starEffect) {
        // 星星特效现在是容器的子元素，使用相对坐标
        this.starEffect.setPosition(this.bottleWidth / 2, this.bottleHeight / 2 + offsetY);
      }
      
      // 保持向后兼容
      if (this.unicorn) {
        // X坐标：瓶子中心
        // Y坐标：吸管底部高于瓶子底部40%的瓶子高度
        const strawX = this.x + this.bottleWidth / 2 + this.bottleWidth * this.STRAW_X_OFFSET_RATIO;
        const strawTexture = this.scene.textures.get(AssetKeys.BOTTLE_STRAW);
        const strawFrame = strawTexture ? strawTexture.get() : null;
        const strawOriginalWidth = strawFrame ? strawFrame.width : 100; // 默认值，如果获取失败
        const strawOriginalHeight = strawFrame ? strawFrame.height : 100;
        
        // 根据瓶子宽度自动计算吸管scale（瓶子宽度的90%）
        const targetStrawWidth = this.bottleWidth * this.STRAW_WIDTH_RATIO;
        const strawScale = targetStrawWidth / strawOriginalWidth;
        const strawHeight = strawOriginalHeight * strawScale;
        
        // 计算Y坐标
        const strawBottomY = this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO;
        const strawY = strawBottomY - strawHeight / 2; // 锚点在中心
        
        this.unicorn.setPosition(strawX, strawY);
        this.unicorn.setScale(strawScale);
      }
    }
    
    return this;
  }

  init() {
    const x = this.bottleWidth / 2, y = this.bottleHeight / 2;
    const offsetX = this.x, offsetY = this.y;
    
    // 初始化分层液体系统
    this.initLiquidLayers();
    
    // 创建瓶子外观
    this.bottleShape = this.scene.add.sprite(x, y, AssetKeys.BOTTLE_COCKTAIL).setDisplaySize(this.bottleWidth, this.bottleHeight);
    this.bottleSurface = this.scene.add.image(x, y, AssetKeys.BOTTLE_COCKTAIL).setDisplaySize(this.bottleWidth, this.bottleHeight).setDepth(10);
    
    // 创建瓶子高亮效果（初始隐藏）
    this.bottleHighlight = this.scene.add.image(x, y, AssetKeys.BOTTLE_HIGHLIGHT).setDisplaySize(this.bottleWidth, this.bottleHeight).setDepth(11).setVisible(false);
    
    this.add([this.bottleShape, this.bottleSurface, this.bottleHighlight]);
    
    // 智能遮罩初始化
    this.maskManager.initSmartMask(x + offsetX, y + offsetY);

    // 优化：使用矩形碰撞盒替代默认的像素级检测
    // 恢复原始方案，但使用更简单的方式
    this.bottleShape.setInteractive();
    this.bottleShape.on('pointerup', this.onPointerup, this);

    // 注：原本想优化点击检测性能，但Phaser的setInteractive()默认已经使用了矩形碰撞盒
    // 对于sprite对象，它会自动使用其显示边界作为点击区域，性能已经足够好
  }

  /**
   * 智能遮罩初始化方法
   * 自动检测遮罩格式并应用最佳修复方案
   */
  private initSmartMask(x: number, y: number) {
    
    
    // 检查遮罩资源是否存在
    if (!this.scene.textures.exists(AssetKeys.BOTTLE_MASK)) {
      this.createGeometryMask();
      return;
    }

    // 创建遮罩图像 - 遮罩尺寸与瓶子完全一致（1:1比例）
    this.maskImage = new GameObjects.Sprite(this.scene, x, y, AssetKeys.BOTTLE_MASK)
      .setDisplaySize(this.bottleWidth, this.bottleHeight);
    
    // 检测遮罩格式并应用修复
    this.detectAndFixMaskFormat();
  }

  /**
   * 检测遮罩格式并自动修复
   * 根据Debug模式分析，遮罩可能是"白色透明背景的杯子轮廓"格式
   */
  private detectAndFixMaskFormat() {
    
    
    try {
      // 获取遮罩纹理信息
      const texture = this.scene.textures.get(AssetKeys.BOTTLE_MASK);
      if (!texture || !texture.source[0]) {
        throw new Error('无法获取遮罩纹理');
      }

      const source = texture.source[0];

      // 方案1：尝试标准位图遮罩
      if (this.tryStandardBitmapMask()) {
        
        return;
      }

      // 方案2：检测并修复轮廓格式遮罩
      if (this.tryInvertedMask()) {
        
        return;
      }

      // 方案3：使用几何遮罩作为降级方案
      
      this.createGeometryMask();

    } catch (error) {
      
      this.createGeometryMask();
    }
  }

  /**
   * 尝试创建标准位图遮罩
   */
  private tryStandardBitmapMask(): boolean {
    try {
      
      
      if (this.bottleMask) {
        this.bottleMask.destroy();
      }
      
      this.bottleMask = this.maskImage?.createBitmapMask() || null;
      if (this.bottleMask) {
        this.setMask(this.bottleMask);
      }
      
      // 延迟验证遮罩效果
      this.scene.time.delayedCall(100, () => {
        if (!this.validateMaskEffectiveness()) {
          
          this.tryInvertedMask() || this.createGeometryMask();
        }
      });
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 尝试创建反转遮罩（针对轮廓格式）
   * 增强版本，支持多种修复策略
   */
  private tryInvertedMask(): boolean {
    try {
      
      
      const originalTexture = this.scene.textures.get(AssetKeys.BOTTLE_MASK);
      if (!originalTexture || !originalTexture.source[0]) {
        
        return false;
      }

      // 创建反转纹理的唯一键名
      const invertedKey = `inverted-bottle-mask-${this.id}`;
      
      // 如果已存在反转纹理，直接使用
      if (this.scene.textures.exists(invertedKey)) {
        
        this.maskImage?.setTexture(invertedKey);
        this.bottleMask = this.maskImage?.createBitmapMask() || null;
        if (this.bottleMask) {
          this.setMask(this.bottleMask);
        }
        return true;
      }

      // 分析原始纹理特征
      const source = originalTexture.source[0];

      // 创建反转纹理
      const canvas = this.scene.textures.createCanvas(invertedKey, source.width, source.height);
      
      if (!canvas || !canvas.canvas) {
        
        return false;
      }

      const context = canvas.canvas.getContext('2d');
      if (!context) {
        
        return false;
      }

      // 绘制原始图像
      const img = source.image;
      if (!(img instanceof HTMLImageElement || img instanceof HTMLCanvasElement)) {
        
        return false;
      }

      context.drawImage(img, 0, 0);
      
      // 获取图像数据
      const imageData = context.getImageData(0, 0, canvas.canvas.width, canvas.canvas.height);
      const data = imageData.data;
      
      // 分析像素数据以确定最佳修复策略
      let transparentPixels = 0;
      let opaquePixels = 0;
      let semiTransparentPixels = 0;
      
      for (let i = 3; i < data.length; i += 4) {
        const alpha = data[i];
        if (alpha === 0) {
          transparentPixels++;
        } else if (alpha === 255) {
          opaquePixels++;
        } else {
          semiTransparentPixels++;
        }
      }
      
      const totalPixels = data.length / 4;
      const transparentRatio = transparentPixels / totalPixels;
      const opaqueRatio = opaquePixels / totalPixels;
      
      
      // 根据分析结果选择修复策略
      let fixStrategy = 'invert'; // 默认反转策略
      
      if (transparentRatio > 0.8) {
        // 如果透明像素占大部分，说明是轮廓格式，需要反转
        fixStrategy = 'invert';
        
      } else if (opaqueRatio > 0.8) {
        // 如果不透明像素占大部分，可能是填充格式，尝试直接使用
        fixStrategy = 'direct';
        
      } else {
        // 混合格式，使用增强反转策略
        fixStrategy = 'enhanced';
        
      }
      
      // 应用修复策略
      if (fixStrategy === 'invert') {
        // 标准反转：透明变不透明，不透明变透明
        for (let i = 3; i < data.length; i += 4) {
          data[i] = 255 - data[i];
        }
      } else if (fixStrategy === 'enhanced') {
        // 增强策略：创建实心填充遮罩
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const alpha = data[i + 3];
          
          // 如果是轮廓线（有颜色且不透明），将其周围区域也设为不透明
          if (alpha > 128 && (r > 128 || g > 128 || b > 128)) {
            // 这是轮廓线，保持不透明
            data[i + 3] = 255;
          } else if (alpha < 128) {
            // 透明区域，如果在瓶子内部，设为不透明
            // 简单的内部检测：距离边缘一定距离的透明像素
            const x = (i / 4) % canvas.canvas.width;
            const y = Math.floor((i / 4) / canvas.canvas.width);
            const centerX = canvas.canvas.width / 2;
            const centerY = canvas.canvas.height / 2;
            const distanceFromCenter = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);
            const maxRadius = Math.min(canvas.canvas.width, canvas.canvas.height) * 0.35;
            
            if (distanceFromCenter < maxRadius) {
              // 在瓶子内部，设为不透明白色
              data[i] = 255;     // R
              data[i + 1] = 255; // G
              data[i + 2] = 255; // B
              data[i + 3] = 255; // A
            }
          }
        }
      }
      // direct策略不修改数据，直接使用原始纹理
      
      if (fixStrategy !== 'direct') {
        context.putImageData(imageData, 0, 0);
        canvas.refresh();
        
        // 使用修复后的纹理创建遮罩
        this.maskImage?.setTexture(invertedKey);
      }
      
      if (this.bottleMask) {
        this.bottleMask.destroy();
      }
      
      this.bottleMask = this.maskImage?.createBitmapMask() || null;
      if (this.bottleMask) {
        this.setMask(this.bottleMask);
      }
      
      
      return true;
      
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证遮罩效果
   * 这是一个简单的验证方法，实际项目中可以根据需要扩展
   */
  private validateMaskEffectiveness(): boolean {
    // 增强的遮罩效果验证
    if (!this.mask) {
      
      return false;
    }
    
    // 检查遮罩类型和状态
    const maskType = this.mask.constructor.name;
    
    
    if (maskType === 'BitmapMask') {
      if (!this.bottleMask || !this.maskImage) {
        
        return false;
      }
      
      // 检查遮罩图像的纹理状态
      const texture = this.maskImage.texture;
      if (!texture || !texture.source[0]) {
        
        return false;
      }
      
      
      // 检查是否是反转遮罩
      const isInverted = texture.key.includes('inverted');
      
      
      return true;
    } else if (maskType === 'GeometryMask') {
      if (!this.maskShape) {
        
        return false;
      }
      
      
      return true;
    }
    
    
    return false;
  }

  /**
   * 修复遮罩问题的方法（兼容旧版本API）
   * 现在使用新的智能遮罩系统
   */
  fixMaskIssue() {
    
    
    // 清除现有遮罩
    this.clearMask();
    
    // 使用新的智能遮罩初始化
    const x = this.x + this.bottleWidth / 2;
    const y = this.y + this.bottleHeight / 2;
    this.initSmartMask(x, y);
  }

  /**
   * 手动调用遮罩修复的公共方法
   * 用户可以通过控制台调用此方法来测试不同的遮罩方案
   */
  public debugMask() {
    return this.debugUtils.debugMask();
  }

  /**
   * 创建几何遮罩作为替代方案
   * 优化后的几何遮罩，更精确地模拟瓶子形状
   */
  public createGeometryMask() {
    
    
    // 清除现有遮罩
    this.clearMask();
    
    // 创建几何遮罩图形
    const maskShape = this.scene.add.graphics();
    maskShape.fillStyle(0xffffff);
    
    // 更精确的瓶子形状参数
    const centerX = this.bottleWidth / 2;
    const centerY = this.bottleHeight / 2;
    const bottleNeckWidth = this.bottleWidth * 0.25;  // 瓶颈更窄
    const bottleShoulderWidth = this.bottleWidth * 0.85; // 瓶肩
    const bottleBodyWidth = this.bottleWidth * 0.75;   // 瓶身
    const neckHeight = this.bottleHeight * 0.15;       // 瓶颈高度
    const shoulderHeight = this.bottleHeight * 0.25;   // 瓶肩高度
    
    maskShape.beginPath();
    
    // 瓶口（顶部）
    const topY = centerY - this.bottleHeight / 2;
    maskShape.moveTo(centerX - bottleNeckWidth / 2, topY);
    maskShape.lineTo(centerX + bottleNeckWidth / 2, topY);
    
    // 瓶颈右侧
    maskShape.lineTo(centerX + bottleNeckWidth / 2, topY + neckHeight);
    
    // 瓶肩右侧（使用直线近似曲线）
    maskShape.lineTo(centerX + bottleShoulderWidth / 2, topY + shoulderHeight);
    maskShape.lineTo(centerX + bottleBodyWidth / 2, topY + shoulderHeight + this.bottleHeight * 0.1);
    
    // 瓶身右侧
    maskShape.lineTo(centerX + bottleBodyWidth / 2, centerY + this.bottleHeight / 2 - this.bottleHeight * 0.15);
    
    // 瓶底右侧（使用弧线）
    const bottomCenterY = centerY + this.bottleHeight / 2 - this.bottleHeight * 0.1;
    maskShape.arc(centerX, bottomCenterY, bottleBodyWidth / 2, 0, Math.PI, false);
    
    // 瓶身左侧
    maskShape.lineTo(centerX - bottleBodyWidth / 2, topY + shoulderHeight + this.bottleHeight * 0.1);
    
    // 瓶肩左侧（使用直线近似曲线）
    maskShape.lineTo(centerX - bottleShoulderWidth / 2, topY + shoulderHeight);
    maskShape.lineTo(centerX - bottleNeckWidth / 2, topY + neckHeight);
    
    // 瓶颈左侧
    maskShape.lineTo(centerX - bottleNeckWidth / 2, topY);
    
    maskShape.closePath();
    maskShape.fillPath();
    
    // 设置遮罩位置
    maskShape.setPosition(this.x, this.y);
    this.add(maskShape);
    
    // 创建几何遮罩
    const geometryMask = maskShape.createGeometryMask();
    this.setMask(geometryMask);
    
    // 保存遮罩图形引用以便后续更新
    this.maskShape = maskShape;
    
    
    return geometryMask;
  }

  /**
   * 简化的遮罩问题快速修复方法
   * 推荐用户首先尝试此方法
   */
  public quickFixMask() {
    
    
    // 方案1：禁用遮罩（最简单的解决方案）
    
    this.clearMask();
    
    
    // 如果用户需要边界限制，可以尝试几何遮罩
    
    
    return true;
  }

  // 新的分层液体初始化方法
  initLiquidLayers() {
    // 清空旧的液体系统
    this.waters.forEach(water => water.destroy());
    this.waters = [];
    this.liquidStacks = [];

    // 为每种颜色创建分层液体
    // 重要约定：
    // - colors数组：索引0是逻辑顶部（最先倒出的）
    // - liquidStacks数组：索引0是视觉底部，最后一个是视觉顶部
    // - 使用reverse()将colors的顺序反转，使得视觉底部对应colors的最后一个元素
    [...this.colors].reverse().forEach((color, index) => {
      const isBottom = index === 0; // 反转后第一个是底部
      const isTop = index === this.colors.length - 1; // 反转后最后一个是顶部
      const liquidStack = this.liquidManager.createLiquidLayer(color, index, isBottom, isTop);
      this.liquidStacks.push(liquidStack);
    });
    
    // 调试顶部液体状态
    this.liquidManager.debugTopLiquids();
  }

  // 创建单个液体分层 - 委托给液体管理器
  createLiquidLayer(color: Colors, position: number, isBottom: boolean, isTop: boolean): LiquidStack {
    return this.liquidManager.createLiquidLayer(color, position, isBottom, isTop);
  }

  // 更新液体位置 - 委托给液体管理器
  updateLiquidPositions(): void {
    this.liquidManager.updateLiquidPositions();
  }

  // 液体倾倒动画
  animateLiquidPour(fromColor: Colors, toBottle: Bottle): void {
    // 创建倾倒液体的视觉效果
    const assets = colorToAssetMapping[fromColor];
    const gameSize = this.scene.scale.gameSize;
    const waterLineWidth = ResponsiveHelper.scaleValue(LayoutConfig.BOTTLE.WATER_LINE_WIDTH, gameSize);
    
    const pourEffect = this.scene.add.image(
      this.x + this.bottleWidth / 2,
      this.y + this.bottleHeight / 4,
      assets.side
    ).setDisplaySize(waterLineWidth, this.bottleHeight / 2).setDepth(10);

    // 倾倒动画
    this.scene.tweens.add({
      targets: [pourEffect],
      x: toBottle.x + toBottle.bottleWidth / 2,
      y: toBottle.y + toBottle.bottleHeight / 2,
      duration: LayoutConfig.ANIMATION.DURATION_MEDIUM + 300,
      ease: 'Power2.easeInOut',
      onComplete: () => {
        pourEffect.destroy();
      }
    });
  }

  // 保持向后兼容的initColors方法
  initColors(scale: number = 1) {
    this.liquidManager.initColors(scale);
  }

  updateColors () {
    // 更新分层液体系统
    this.liquidManager.updateLiquidPositions();
    
    // 保持向后兼容，更新waters数组
    this.waters.forEach((w, index) => {
      w.setDisplaySize(w.displayWidth, this.waterHeight);
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      const y = this.bottleHeight * this.displayScale - bottomOffset - w.displayHeight * (index + 1) + w.displayHeight / 2 + (this.displayScale !== 1 ? 188 : 0);
      w.setAlpha(1);
      w.setOrigin(0.5, 0.5);
      w.setPosition(w.x, y);
    });
  }


  generateParticle() {
    const particleCount = ResponsiveHelper.scaleValue(40, this.scene.scale.gameSize);
    Array.from({ length: Math.floor(particleCount) }, () => this.createPoint());
  }
  update(time: number, delta: number): void {
    // 优化：只在需要时才执行update
    if (!this.needsUpdate) return;

    // 更新原有的粒子系统
    this.particles.forEach((point, index) => {
      // point.update();
      if (!Phaser.Geom.Rectangle.Contains(this.bound.getBounds(), point.x * 2, point.y * 2)) {
        point.destroy();
        this.particles.splice(index, 1);
        // this.createPoint();
      }
    });

    // 更新水花效果
    if (this.splashEffect && this.splashEffect.active) {
      this.splashEffect.update(delta);
      // 如果水花效果结束，检查是否还需要继续update
      if (!this.splashEffect.active) {
        // 确保最后一帧也被渲染清理
        this.splashEffect.update(0);
        this.checkUpdateStatus();
      }
    }
  }

  /**
   * 检查是否还需要继续update
   */
  private checkUpdateStatus(): void {
    // 如果没有活动的动画或效果，停止update
    if (!this.handling &&
        this.particles.length === 0 &&
        (!this.splashEffect || !this.splashEffect.active)) {
      this.needsUpdate = false;

      // 最终清理水花效果，确保Graphics被清空
      if (this.splashEffect && !this.splashEffect.active) {
        this.splashEffect.clear();
      }
    }
  }

  createPoint() {
    if (this.colors.length) {
      const x = (Math.random() * this.bottleWidth) + this.x - this.bottleWidth / 2;
      // const y = (Math.random() * this.waterHeight * this.colors.length) + this.y - this.bottleHeight / 2;
      const yOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      const y = this.y + this.bottleHeight / 2 - (Math.random() * this.waterHeight * this.colors.length) - yOffset;
      const p = new ShiningPoint(this.scene, x + this.bottleWidth * this.displayScale / 2, y + this.bottleHeight * this.displayScale / 2);
      this.particles.push(p);
      p.update()
    }
  }

  fill() {

  }

  private scheduleSurfaceRipple(direction: 'up' | 'down', movementMagnitude: number): void {
    if (!this.liquidManager) {
      return;
    }

    const waveConfig = LayoutConfig.LIQUID.SURFACE_WAVE;
    if (!waveConfig) {
      return;
    }

    const distance = Math.abs(movementMagnitude);
    const minDistance = waveConfig.MIN_TRIGGER_DISTANCE ?? 0;
    if (distance < minDistance) {
      return;
    }

    const trigger = () => {
      this.liquidManager.playSurfaceRipple({ initialDirection: direction });
    };

    const delay = waveConfig.TRIGGER_DELAY ?? 0;
    if (delay > 0) {
      this.scene.time.delayedCall(delay, trigger);
    } else {
      trigger();
    }
  }

  pickUp() {
    if (this.handling) return;
    this.needsUpdate = true; // 开始动画，需要update

    // 智能Update调度：注册到活动瓶子集合
    const gameScene = this.scene as any;
    if (gameScene.registerActiveBottle) {
        gameScene.registerActiveBottle(this);
    }
    this.setDepth(15); // 设置合理的深度值
    this.bottleShape.setDepth(15);
    this.maskImage?.setDepth(15);
    this.bottleSurface.setDepth(25);
    
    // 显示高亮效果
    this.bottleHighlight.setVisible(true);
    this.bottleHighlight.setScale(this.HIGHLIGHT_SCALE);
    this.bottleHighlight.setDepth(26); // 设置到最前面
    
    // 更新分层液体系统的深度
    this.liquidStacks.forEach(stack => {
      stack.layers.side.setDepth(16);
      if (stack.layers.top) {
        stack.layers.top.setDepth(20);
      }
    });
    
    // 保持向后兼容
    this.waters.forEach(w => w.setDepth(16));
    
    const pickupOffset = ResponsiveHelper.scaleValue(LayoutConfig.ANIMATION.PICKUP_OFFSET, this.scene.scale.gameSize);
    
    this.scene.tweens.add({
      targets: [this],
      y: this.y - pickupOffset,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      onComplete: () => {
        this.scheduleSurfaceRipple('down', pickupOffset);
      }
    });
    this.scene.tweens.add({
      targets: [this.maskImage],
      y: (this.maskImage?.y || 0) - pickupOffset,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
    });
    this.bound.y -= pickupOffset;
    this.picked = true;
    this.particles.forEach(p => {
      this.scene.tweens.add({
        targets: [p],
        y: p.y - pickupOffset,
        duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      });
    })
  }

  dropDown() {
    this.needsUpdate = true; // 开始动画，需要update

    // 智能Update调度：注册到活动瓶子集合
    const gameScene = this.scene as any;
    if (gameScene.registerActiveBottle) {
        gameScene.registerActiveBottle(this);
    }
    this.setDepth(0);
    this.bottleShape.setDepth(0);
    this.maskImage?.setDepth(0);
    this.bottleSurface.setDepth(10);
    
    // 恢复分层液体系统的正确深度
    this.liquidStacks.forEach(stack => {
      stack.layers.side.setDepth(1);
      if (stack.layers.top) {
        stack.layers.top.setDepth(5);
      }
    });
    
    // 保持向后兼容
    this.waters.forEach(w => w.setDepth(1));
    
    // 隐藏瓶子高亮效果
    this.bottleHighlight.setVisible(false);
    
    const step = this.prevPosition[1] - this.y;
    const travelDistance = Math.abs(step);
    this.scene.tweens.add({
      targets: [this],
      y: this.prevPosition[1],
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      onComplete: () => {
        this.scheduleSurfaceRipple('up', travelDistance);
      }
    });
    this.scene.tweens.add({
      targets: [this.maskImage],
        y: (this.maskImage?.y || 0) + step,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
    });
    this.bound.y += step;
    this.picked = false;
    this.particles.forEach(p => {
      this.scene.tweens.add({
        targets: [p],
        y: p.y + step,
        duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      });
    })
  }


  pour(target: Bottle) {
    this.needsUpdate = true; // 开始倒水动画
    target.needsUpdate = true; // 目标瓶子也需要update

    // 智能Update调度：注册两个瓶子到活动集合
    const gameScene = this.scene as any;
    if (gameScene.registerActiveBottle) {
        gameScene.registerActiveBottle(this);
        gameScene.registerActiveBottle(target);
    }
    // 设置两个瓶子都处于handling状态，防止倒水过程中被点击
    this.handling = true;  // 源瓶子也要设置handling
    target.handling = true;
    // 移除这里的音效触发，改到瓶子移动完成后
    // EventBus.emit('pour');
    this.picked = false;
    const isLandScape = this.displayScale !== 1;
    const gameSize = this.scene.scale.gameSize;
    const pourDistance = isLandScape
      ? ResponsiveHelper.getWidthRatio(LayoutConfig.BOTTLE.POUR_DISTANCE_RATIO_LANDSCAPE, gameSize)
      : ResponsiveHelper.getWidthRatio(LayoutConfig.BOTTLE.POUR_DISTANCE_RATIO, gameSize);
    
    // 计算要倒出的液体层数
    const topColor = this.getTopColor();
    let layersToPour = 0;
    if (topColor) {
      // 计算连续相同颜色的层数
      for (let i = 0; i < this.colors.length; i++) {
        if (this.colors[i] === topColor &&
            target.colors.length + i + 1 <= target.maxColors) {
          layersToPour++;
        } else {
          break;
        }
      }
    }

    // 根据要倒出液体的最底层位置计算倾斜角度
    const currentLayers = this.liquidStacks.length || this.colors.length;
    const bottomLayerToPour = currentLayers - layersToPour + 1; // 要倒出的最底层位置（从底部数）

    // 倾斜动画
    const pickupOffset = ResponsiveHelper.scaleValue(LayoutConfig.ANIMATION.PICKUP_OFFSET, gameSize);
    
    // 根据层数选择角度配置
    const angleConfig = isLandScape
      ? LayoutConfig.ANIMATION.LAYER_TILT_ANGLES.LANDSCAPE
      : LayoutConfig.ANIMATION.LAYER_TILT_ANGLES.PORTRAIT;

    const angleConfigItem = bottomLayerToPour > 0 && bottomLayerToPour <= 4
      ? angleConfig[bottomLayerToPour - 1]
      : angleConfig[angleConfig.length - 1];
    
    // 使用初始角度（倒水开始时的角度）
    let angle = angleConfigItem.initial;
    
    // 保存第二个角度（液面下降时的角度）到实例变量，供reduceWater使用
    (this as any)._pourAngle = angleConfigItem.pour;
    
    // 调试信息：显示使用的角度配置

    // 计算前两列瓶子的X坐标范围
    const bottlePositions = ResponsiveHelper.calculateBottlePositions(gameSize, this.scene);
    const { width: bottleWidth } = ResponsiveHelper.getBottleSize(gameSize, this.scene);
    const { gapX } = ResponsiveHelper.getBottleGap(gameSize);
    
    // 前两列的范围：从第一列开始到第二列结束
    const firstColumnX = bottlePositions[0].x; // 第一列第一个瓶子的X坐标
    const secondColumnEndX = firstColumnX + 2 * (bottleWidth + gapX); // 第二列最后一个瓶子的X坐标
    
    // 判断目标瓶子是否在前两列
    const isEdgePour = target.x >= firstColumnX && target.x <= secondColumnEndX;
    
    // 调试信息：显示边缘判断结果
    
    if (isEdgePour) {
      // 边缘情况：镜像角度（同时镜像两个角度）
      angle = -Math.abs(angle);
      (this as any)._pourAngle = -Math.abs((this as any)._pourAngle);
    }

    // 将角度转换为弧度
    const angleRad = angle * Math.PI / 180;
    
    // 使用优化方法计算倒水瓶子的最佳位置
    const optimalPosition = this.calculateOptimalPourPosition(target, angleRad, isEdgePour);
    let x = optimalPosition.x;
    let y = optimalPosition.y;
    
    // 横屏模式的Y坐标调整
    if (isLandScape) {
      y = target.y - ResponsiveHelper.scaleValue(this.POUR_OFFSET_Y_LANDSCAPE, gameSize);
    }
    
    // 调试日志：输出最终的倾倒位置
    this.bound.angle = angle;
    // 深度已在pickUp时设置，这里不需要重复设置
    
    this.scene.tweens.add({
      targets: [this.maskImage],
      x: x + this.bottleWidth / 2,
      y: y + this.bottleHeight / 2,
      angle,
      duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE,
    });
    // bound也需要动画移动，不能瞬移
    this.scene.tweens.add({
      targets: [this.bound],
      x: x - this.bottleWidth/4,
      y: y + this.bottleHeight,
      angle: angle,
      duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE,
    });
    this.scene.tweens.add({
      targets: [this.bottleShape, this.bottleSurface, this.bottleHighlight],
      angle,
      duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE,
      onUpdate: () => {
        // 应用旋转补偿到所有液体层
        this.applyRotationCompensation(this.bottleShape.angle);
      }
    });
    
    // 暂时注释掉填充层，先解决旋转补偿问题
    /*
    // 创建底部填充色块（仅在向左倾斜且有液体时）
    let bottomFillBlock: Phaser.GameObjects.Image | null = null;
    console.log(`【填充层调试】检查是否创建填充层 - liquidStacks.length: ${this.liquidStacks.length}, angle: ${angle}, isEdgePour: ${isEdgePour}`);

    // 只有向左倾斜（angle < 0 或 isEdgePour为true）时才创建填充层
    if (this.liquidStacks.length > 0 && (angle < 0 || isEdgePour)) {
      console.log(`【填充层调试】创建填充层 - 向左倾斜`);

      // 获取底部液体的颜色
      const bottomStack = this.liquidStacks[0];
      const bottomColor = bottomStack.color;

      // 创建填充色块，增大覆盖范围
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      // 填充块应该在瓶子底部以下，用于填充底部空隙
      const baseY = this.bottleHeight - bottomOffset;
      const fillBlockY = baseY - this.waterHeight * 1.8; // 填充层在底部以下

      console.log(`【填充层调试】Y坐标计算 - bottleHeight: ${this.bottleHeight}, bottomOffset: ${bottomOffset}, baseY: ${baseY}`);
      console.log(`【填充层调试】Y坐标计算 - waterHeight: ${this.waterHeight}, fillBlockY: ${fillBlockY}`);

      // 打印所有液体层的位置信息进行对比
      console.log(`【填充层调试】液体层数量: ${this.liquidStacks.length}`);
      this.liquidStacks.forEach((liquid, index) => {
        console.log(`【填充层调试】液体层[${index}] - x: ${liquid.layers.side.x}, y: ${liquid.layers.side.y}, 颜色: ${liquid.color}`);
      });

      // 特别打印底部液体层的详细信息
      if (this.liquidStacks.length > 0) {
        const bottomLiquid = this.liquidStacks[0];
        console.log(`【填充层调试】底部液体层详细 - x: ${bottomLiquid.layers.side.x}, y: ${bottomLiquid.layers.side.y}`);
        console.log(`【填充层调试】底部液体层尺寸 - 宽度: ${bottomLiquid.layers.side.displayWidth}, 高度: ${bottomLiquid.layers.side.displayHeight}`);
        console.log(`【填充层调试】底部液体层锚点 - originX: ${bottomLiquid.layers.side.originX}, originY: ${bottomLiquid.layers.side.originY}`);
      }

      console.log(`【填充层调试】创建填充层 - 角度: ${angle}, isEdgePour: ${isEdgePour}, 颜色: ${bottomColor}`);
      console.log(`【填充层调试】填充层初始位置 - x: ${this.bottleWidth / 2}, y: ${fillBlockY}`);
      console.log(`【填充层调试】容器位置 - x: ${this.x}, y: ${this.y}`);

      // 创建填充层在容器内
      bottomFillBlock = this.scene.add.image(
        this.bottleWidth / 2,
        fillBlockY,
        colorToAssetMapping[bottomColor].side
      );

      // 设置锚点为顶部中心(0.5, 0)，这样高度增加时会向下延伸
      bottomFillBlock.setOrigin(0.5, 0);

      // 增大填充色块的尺寸，但不要太宽，避免超出遮罩范围
      const initialWidth = this.bottleWidth * 100; // 缩小到1.5倍，确保在遮罩内
      const initialHeight = this.waterHeight * 1; // 填充层高度与水层高度相同

      console.log(`【填充层调试】设置初始尺寸 - 宽度: ${initialWidth}, 高度: ${initialHeight}`);
      console.log(`【填充层调试】填充层锚点 - originX: ${bottomFillBlock.originX}, originY: ${bottomFillBlock.originY}`);

      bottomFillBlock.setDisplaySize(
        initialWidth, // 设置为瓶子宽度的10倍，确保向左倾斜时也能完全覆盖
        initialHeight // 增加高度到120%
      );
      bottomFillBlock.setAlpha(1);
      bottomFillBlock.setDepth(-2); // 设置为最底层

      // 添加到容器，确保层级正确：填充块在瓶子形状之上，但在液体层之下
      this.add(bottomFillBlock);

      // 确保填充层在瓶子形状之上
      this.sendToBack(this.bottleShape); // 瓶子形状最底层
      this.sendToBack(bottomFillBlock);  // 填充层次底层
      this.moveAbove(this.bottleShape, bottomFillBlock); // 填充层在瓶子形状上面

      console.log(`【填充层调试】层级设置完成 - 容器子元素数量: ${this.list.length}`);
      console.log(`【填充层调试】填充层在容器中的索引: ${this.getIndex(bottomFillBlock)}`);
      console.log(`【填充层调试】瓶子形状在容器中的索引: ${this.getIndex(this.bottleShape)}`);

      // 确保液体层在填充层之上
      this.liquidStacks.forEach(stack => {
        this.bringToTop(stack.layers.side);
        if (stack.layers.top) {
          this.bringToTop(stack.layers.top);
        }
      });
      console.log(`【填充层调试】液体层已移至顶层`);

      // 保存引用以便后续清理
      (this as any)._bottomFillBlock = bottomFillBlock;


      // 让填充色块也适应倾斜，但不要太宽
      const fillBlockScaleWidth = 1 + Math.abs(Math.sin(angle * Math.PI / 180)) * 0.5; // 减小动态调整系数
      const targetWidth = this.bottleWidth * 1.5 * fillBlockScaleWidth; // 基于1.5倍宽度

      console.log(`【填充层调试】开始动画 - 目标宽度: ${targetWidth}, 缩放系数: ${fillBlockScaleWidth}`);
      console.log(`【填充层调试】填充层当前状态 - visible: ${bottomFillBlock.visible}, alpha: ${bottomFillBlock.alpha}, depth: ${bottomFillBlock.depth}`);
      console.log(`【填充层调试】填充层世界坐标 - x: ${bottomFillBlock.x}, y: ${bottomFillBlock.y}`);

      // 填充层保持水平，不旋转，但需要调整宽度
      this.scene.tweens.add({
        targets: [bottomFillBlock],
        displayWidth: targetWidth,
        // 不设置angle，保持水平
        duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE,
        onUpdate: () => {
          console.log(`【填充层调试】动画中 - 宽度: ${bottomFillBlock.displayWidth}, 位置: (${bottomFillBlock.x}, ${bottomFillBlock.y})`);
        },
        onComplete: () => {
          console.log(`【填充层调试】动画完成 - 最终宽度: ${bottomFillBlock.displayWidth}, 最终位置: (${bottomFillBlock.x}, ${bottomFillBlock.y})`);
          console.log(`【填充层调试】最终状态 - visible: ${bottomFillBlock.visible}, alpha: ${bottomFillBlock.alpha}, depth: ${bottomFillBlock.depth}`);
        }
      });
    } else {
      console.log(`【填充层调试】不创建填充层 - 向右倾斜或没有液体`);
    }
    */

    // 调整液体宽度以适应倾斜的遮罩，防止出现空隙
    // 只调整宽度，不调整高度
    const scaleFactorWidth = 1 + Math.abs(Math.sin(angle * Math.PI / 180)) * 3.5; // 大幅增加宽度系数到3.0


    this.liquidStacks.forEach((stack, index) => {
      const newWidth = this.bottleWidth * 0.8 * scaleFactorWidth;
      
      // 调试信息：记录移动开始时的液体层位置
      
      this.scene.tweens.add({
        targets: [stack.layers.side],
        displayWidth: newWidth,
        duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE, // 统一使用相同时长
        onUpdate: () => {
          // 调试信息：跟踪移动过程中的位置变化
        },
        onComplete: () => {
          // 调试信息：记录移动完成时的液体层位置
        }
      });
      
      // 如果有顶部图片，也需要调整其缩放
      if (stack.layers.top) {
        const topScale = (newWidth / stack.layers.top.width) * 1.2; // 顶部图片也要放大
        this.scene.tweens.add({
          targets: [stack.layers.top],
          scale: topScale,
          duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE, // 统一使用相同时长
        });
      }
    });
    
    this.scene.tweens.add({
      targets: [this],
      x,
      y,
      duration: LayoutConfig.ANIMATION.DURATION_BOTTLE_MOVE, // 统一使用相同时长
      onUpdate: () => {
        // 调试信息：跟踪容器移动过程中的位置变化
      },
      onComplete: () => {
        // 调试信息：记录容器移动完成时的位置
        // 瓶子移动到位后，触发倒水音效
        EventBus.emit('pour');
        // 根据液体类型播放不同的倒水音效
        const topColor = this.getTopColor();
        if (topColor) {
          // 这里可以根据颜色判断是水还是汽水
          // 暂时默认使用倒水音效
          EventBus.emit('pour-water');
        }
        //水减少动画
        this.reduceWater(target, isEdgePour);
      }
    });
  }

  /**
   * 重置液体层的原始位置，用于瓶子回到正常状态时
   */
  private resetLiquidLayerOriginalPositions(): void {
    this.liquidStacks.forEach((stack, index) => {
      const liquidLayer = stack.layers.side as any;
      
      // 清除存储的原始位置
      delete liquidLayer.originalX;
      delete liquidLayer.originalY;
      
      // 调试信息
      if (index === 0) {
      }
    });
  }

  /**
   * 应用旋转补偿到液体层，防止液体层在旋转时产生位移
   * @param currentAngle 当前瓶子倾斜角度（度）
   */
  private applyRotationCompensation(currentAngle: number): void {
    // 简化后的旋转补偿逻辑
    // 由于临时层位置已经正确计算，液体层只需要保持其相对位置即可

    const radians = currentAngle * Math.PI / 180;

    // 为每个液体层应用简化的补偿
    this.liquidStacks.forEach((stack, index) => {
      const liquidLayer = stack.layers.side as any;

      // 存储原始位置
      if (!liquidLayer.originalY) {
        liquidLayer.originalY = liquidLayer.y;
      }

      const originalY = liquidLayer.originalY;

      // 简化的补偿计算：只需要保持液体层在视觉上的正确位置
      // 使用统一的补偿系数，避免复杂的条件判断
      const compensationFactor = 0.3;

      // 计算旋转造成的Y轴偏移
      const rotationOffset = originalY * (1 - Math.cos(radians));

      // 应用补偿
      liquidLayer.y = originalY - rotationOffset * compensationFactor;

      // 简化的调试日志
      if (index === 0 && Math.abs(currentAngle) > 45) {
        console.log(`【旋转补偿】液体层${index} - 角度: ${currentAngle}°, Y补偿: ${rotationOffset * compensationFactor}`);
      }
    });
  }

  /**
   * 计算瓶子倾斜后的瓶口世界坐标（统一方法）
   * 注意：返回的是圆弧的上方端点（非水柱对接端）
   * 向右倒水时返回圆弧右侧端点，向左倒水时返回圆弧左侧端点
   * @param bottleX 瓶子X坐标
   * @param bottleY 瓶子Y坐标
   * @param angle 倾斜角度（弧度）
   * @param layerIndex 液体层索引（已废弃，保留用于兼容性）
   * @param isEdgePour 是否为边缘倒水（已废弃，保留用于兼容性）
   * @returns 圆弧上方端点的世界坐标
   */
  private calculateSpoutWorldPosition(bottleX: number, bottleY: number, angle: number, layerIndex?: number, isEdgePour?: boolean): { x: number, y: number } {
    // 瓶子的旋转中心（锚点）位置（瓶子中心）
    const rotationCenterX = bottleX + this.bottleWidth / 2;
    const rotationCenterY = bottleY + this.bottleHeight / 2;

    // 根据倾斜方向选择对应的倒水位置配置
    // angle > 0 表示向右倾斜，使用 POUR_POSITION_RIGHT
    // angle < 0 表示向左倾斜，使用 POUR_POSITION_LEFT
    // 使用配置化的倒水位置（支持从 output-config.json 读取）
    // 注意：这里使用默认配置（向后兼容），实际倒水时使用按层配置
    const pourPositionConfig = ResponsiveHelper.getPourPositionConfig();
    const pourPosition = angle >= 0 
      ? pourPositionConfig.right
      : pourPositionConfig.left;
    
    // 将相对坐标转换为瓶子本地坐标（相对于瓶子中心）
    // 相对坐标 (0, 0) = 左上角, (1, 1) = 右下角, (0.5, 0.5) = 中心
    // 本地坐标：中心为 (0, 0)，左上角为 (-width/2, -height/2)，右下角为 (width/2, height/2)
    const spoutLocalX = (pourPosition.x - 0.5) * this.bottleWidth;
    const spoutLocalY = (pourPosition.y - 0.5) * this.bottleHeight;

    // 应用旋转变换（瓶子绕其中心点旋转）
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rotatedX = spoutLocalX * cos - spoutLocalY * sin;
    const rotatedY = spoutLocalX * sin + spoutLocalY * cos;

    // 转换到世界坐标
    const worldX = rotationCenterX + rotatedX;
    const worldY = rotationCenterY + rotatedY;

    return {
      x: worldX,
      y: worldY
    };
  }

  /**
   * 获取瓶子倾斜后瓶口的世界坐标
   * @param layerIndex 当前倒出的液体层索引（已废弃，保留用于兼容性）
   * @param isEdgePour 是否为边缘倒水（已废弃，保留用于兼容性）
   */
  private getSpoutWorldPosition(layerIndex?: number, isEdgePour?: boolean): { x: number, y: number } {
    // 获取瓶子的实际倾斜角度
    const tiltAngle = this.bottleShape.angle * Math.PI / 180; // 转换为弧度
    
    // 使用统一的瓶口位置计算方法
    return this.calculateSpoutWorldPosition(this.x, this.y, tiltAngle);
  }

  /**
   * 计算倒水瓶子的最佳位置，使倾斜后水流的x坐标与目标瓶子中心对齐
   * 反推逻辑：基于瓶子倾斜后的最终位置，反推瓶子在倾斜前应该移动到的位置
   * @param target 目标瓶子
   * @param angle 倾斜角度（弧度）
   * @param isEdgePour 是否为边缘倒水（已废弃，保留用于兼容性）
   * @returns 倒水瓶子的最佳位置
   */
  private calculateOptimalPourPosition(target: Bottle, angle: number, isEdgePour?: boolean): { x: number, y: number } {
    // 目标瓶子的中心x坐标
    const targetCenterX = target.x + target.bottleWidth / 2;
    
    // 假设瓶子在原点位置 (0, 0)，计算倾斜后倒水点的世界坐标
    // 这样可以计算出旋转后倒水点相对于瓶子中心的x偏移量
    const spoutPosAtOrigin = this.calculateSpoutWorldPosition(0, 0, angle);
    
    // 当瓶子在原点时，瓶子中心x = bottleWidth/2
    // 倒水点世界x = 瓶子中心x + 旋转后的x偏移 = bottleWidth/2 + rotatedX
    // 所以：rotatedX = spoutPosAtOrigin.x - bottleWidth/2
    const rotatedX = spoutPosAtOrigin.x - this.bottleWidth / 2;
    
    // 反推：要求倒水点的x坐标 = 目标瓶子中心x坐标
    // 即：pourX + bottleWidth/2 + rotatedX = targetCenterX
    // 所以：pourX = targetCenterX - bottleWidth/2 - rotatedX
    const optimalX = targetCenterX - this.bottleWidth / 2 - rotatedX;
    
    // Y坐标保持原有的逻辑，在目标瓶子上方悬停
    const gameSize = this.scene.scale.gameSize;
    const optimalY = target.y - ResponsiveHelper.scaleValue(this.POUR_OFFSET_Y_DEFAULT, gameSize);
    
    return { x: optimalX, y: optimalY };
  }

  /**
   * 创建水流对象 - 使用裁剪的液体纹理或纯色图形
   * @param color 液体颜色
   * @param width 水流宽度
   * @param height 水流高度
   * @returns 水流对象
   */
  private createWaterFlowFromColor(color: Colors, width: number, height: number): Phaser.GameObjects.Graphics {
    // 获取颜色值
    const colorValue = getLiquidColor(color);

    // 使用简单的 Graphics 绘制
    const waterFlow = this.scene.add.graphics();
    waterFlow.fillStyle(colorValue);
    waterFlow.fillRect(-width/2, 0, width, height);
    waterFlow.setAlpha(1);

    return waterFlow;
  }

  /**
   * 获取目标瓶子的接收点位置
   * @param target 目标瓶子
   * @param addedLayers 即将添加的层数（用于计算最终液面高度）
   */
  private getTargetReceivePosition(target: Bottle, addedLayers: number = 0): { x: number, y: number } {
    const bottomOffset = target.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;

    // 计算当前液面高度（包括即将添加的层）
    const totalLayers = target.colors.length + addedLayers;

    if (totalLayers > 0) {
      // 液面顶部位置
      const liquidTop = target.y + target.bottleHeight - bottomOffset - (totalLayers * target.waterHeight);
      return {
        x: target.x + target.bottleWidth * 0.5, // 瓶子中心
        y: liquidTop
      };
    }

    // 如果瓶子为空，接收点在瓶底附近
    return {
      x: target.x + target.bottleWidth * 0.5,
      y: target.y + target.bottleHeight * 0.85
    };
  }

  reduceWater(target: Bottle, isEdgePour?: boolean) {
    const isLandScape = this.displayScale !== 1;
    const gameSize = this.scene.scale.gameSize;

    // 使用抽象方法获取顶部颜色
    const color = this.getTopColor();
    if (!color) return; // 如果没有液体，直接返回

    let sameColorCount = 1;
    for (let i = 1; i < this.colors.length; i++) {
      if (this.colors[i] === color) {
        sameColorCount++;
      } else {
        break;
      }
    }
    if (sameColorCount > target.maxColors - target.colors.length) {
      sameColorCount = target.maxColors - target.colors.length;
    }
    
    // 调试信息
    
    
    
    
    // 显示连续相同颜色的检测过程
    
    for (let i = 0; i < this.colors.length; i++) {
      const isSame = i === 0 || this.colors[i] === this.colors[i-1];
      
    }
    
    // 计算当前液体层的索引（从底部开始）
    const currentLayers = this.colors.length;

    // 使用与pour方法中相同的角度计算逻辑
    // 计算要倒出的最底层位置
    const bottomLayerToPour = currentLayers - sameColorCount + 1; // 要倒出的最底层位置（从底部数）
    const actualLayerIndex = bottomLayerToPour - 1; // 转换为0基索引

    // 获取目标瓶子中心X（水柱必须从目标瓶子中心开始，保证在杯子中心）
    const targetCenterX = target.x + target.bottleWidth / 2;
    
    // 如果已经有 graphics 对象在绘制，先销毁它
    if (this.currentStreamGraphics) {
      this.currentStreamGraphics.destroy();
      this.currentStreamGraphics = null;
    }
    
    // 创建统一的 Graphics 对象用于绘制水柱和圆弧
    const graphics = this.scene.add.graphics();
    this.currentStreamGraphics = graphics; // 保存引用
    const colorValue = getLiquidColor(color);
    const bottleWidth = this.bottleWidth;
    const arcRadius = bottleWidth * LayoutConfig.BOTTLE.STREAM_ARC_RADIUS_RATIO;
    
    // 获取当前瓶子的倾斜角度，判断倒水方向
    const currentAngle = this.bound.angle || this.bottleShape.angle || 0;
    const angleRad = currentAngle * Math.PI / 180; // 转换为弧度
    const isPouringLeft = currentAngle < 0; // 角度为负表示向左倒水
    
    // 根据目标中心X和配置的瓶口位置，反推瓶口应该在哪里
    // 我们需要让瓶口X对齐到目标中心X（保证水柱在杯子中心）
    // 同时Y位置应该根据配置的瓶口位置和旋转角度独立计算
    
    // 根据层索引获取对应的瓶口位置配置（相对坐标）
    const isRight = angleRad >= 0;
    const pourPosition = ResponsiveHelper.getPourPositionConfigByLayer(actualLayerIndex, isRight);
    
    // 将相对坐标转换为瓶子本地坐标（相对于瓶子中心）
    const spoutLocalX = (pourPosition.x - 0.5) * this.bottleWidth;
    const spoutLocalY = (pourPosition.y - 0.5) * this.bottleHeight;
    
    // 应用旋转变换（瓶子绕其中心点旋转）
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const rotatedX = spoutLocalX * cos - spoutLocalY * sin;
    const rotatedY = spoutLocalX * sin + spoutLocalY * cos;
    
    // 当前瓶子中心位置（用于计算Y）
    const currentBottleCenterY = this.y + this.bottleHeight / 2;
    
    // 计算瓶口的世界坐标Y位置
    // 这个Y位置是基于配置的Y值和旋转角度的，会随着配置变化而变化
    const spoutWorldY = currentBottleCenterY + rotatedY;
    
    // 我们需要让瓶口X对齐到目标中心X，但保持Y位置不变（使用配置的Y）
    // 目标瓶口X = targetCenterX（固定，保证水柱在杯子中心）
    // 目标瓶口Y = 基于配置计算的瓶口Y（会随着配置的Y值变化而变化）
    const targetSpoutX = targetCenterX;
    const targetSpoutY = spoutWorldY;
    
    // 配置的瓶口位置是圆弧的上方端点（非水柱对接端）
    // 从上方端点反推圆弧中心：
    // 向右倒水：圆弧中心 = (上方端点.x - arcRadius, 上方端点.y)
    // 向左倒水：圆弧中心 = (上方端点.x + arcRadius, 上方端点.y)
    const arcCenterX = isPouringLeft ? targetSpoutX + arcRadius : targetSpoutX - arcRadius;
    const arcCenterY = targetSpoutY;
    
    // 水柱起始位置（目标瓶子中心X，圆弧中心Y）
    const startX = targetCenterX;
    const startY = arcCenterY;
    
    // 设置深度：圆弧应该在杯子和液体后面渲染
    const waterFlowDepth = LayoutConfig.LIQUID.DEPTH.POURING.WATER_FLOW;
    graphics.setDepth(waterFlowDepth);
    
    // 在倒水开始时记录目标瓶子的初始液面位置（倒水前的水位）
    const bottomOffset = target.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
    let initialStreamEndPoint: number;
    
    const topLiquidStack = target.getTopLiquidStack();
    if (topLiquidStack && topLiquidStack.layers.side) {
      // 如果有顶部液体层，使用其实际位置（倒水前的状态）
      const liquidWorldY = target.y + (topLiquidStack.layers.side.y * target.scaleY);
      const liquidTopY = liquidWorldY - (topLiquidStack.layers.side.displayHeight * target.scaleY) / 2;
      
      // 检查是否有 topSprite（顶部泡沫图片）
      if (topLiquidStack.layers.top && topLiquidStack.layers.top.visible) {
        const topSprite = topLiquidStack.layers.top;
        const topSpriteWorldY = target.y + (topSprite.y * target.scaleY);
        const topSpriteTopEdge = topSpriteWorldY - (topSprite.displayHeight * target.scaleY) / 2;
        // 水柱应该到达 topSprite 顶部，加上穿透深度（增大到0.3，确保能到达液面）
        const penetrationDepth = topSprite.displayHeight * target.scaleY * 0.3;
        initialStreamEndPoint = topSpriteTopEdge + penetrationDepth;
      } else {
        // 如果没有 topSprite，使用液面顶部，加上穿透深度（增大到0.3，确保能到达液面）
        const penetrationDepth = topLiquidStack.layers.side.displayHeight * target.scaleY * 0.3;
        initialStreamEndPoint = liquidTopY + penetrationDepth;
      }
    } else {
      // 如果没有液体层，水柱终点应该到达高脚杯的底部（根据BOTTOM_OFFSET_RATIO计算）
      const baseY = target.y + target.bottleHeight - bottomOffset;
      initialStreamEndPoint = baseY;
    }
    
    // 添加长度补正值，补偿液体层素材的空白边缘（仅对有液体的瓶子）
    if (target.colors.length > 0) {
      const lengthOffset = ResponsiveHelper.scaleValue(this.WATER_LINE_LENGTH_OFFSET, gameSize);
      initialStreamEndPoint = initialStreamEndPoint + lengthOffset;
    }
    // 空瓶子时，水柱终点已经直接设置为高脚杯底部，不需要额外补正
    
    // 计算水柱终点位置的函数（使用倒水前的初始位置）
    const calculateStreamEndPoint = () => {
      return initialStreamEndPoint;
    };
    // 倒水动画时长固定为800ms，无论层数多少
    const animDuration = LayoutConfig.ANIMATION.DURATION_POUR; // 800ms

    // 水柱宽度配置
    const cylinderWidth = 10;
    const maxWidth = ResponsiveHelper.scaleValue(this.WATER_LINE_MAX_WIDTH, gameSize);
    const finalWidth = ResponsiveHelper.scaleValue(this.WATER_LINE_FINAL_WIDTH, gameSize);

    // 开始目标瓶子的倒入效果
    setTimeout(() => {
      target.pouring(color, sameColorCount);
    }, animDuration * 0.2);

    // 使用 tweens.addCounter 在 onUpdate 中每帧绘制水柱和圆弧
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: animDuration,
      onUpdate: (tween) => {
        const progress = tween.getValue() || 0;
        graphics.clear();
        
        // 计算水柱终点（使用倒水前的初始位置）
        const currentStreamEndPoint = calculateStreamEndPoint();
        const maxStreamLength = currentStreamEndPoint - startY;
        
        // 计算水柱长度和宽度倍数
        let streamLength = 0;
        let widthMultiplier = 1;
        
        if (progress < 0.3) {
          const extendProgress = progress / 0.3;
          streamLength = maxStreamLength * extendProgress;
          widthMultiplier = extendProgress;
        } else if (progress < 0.7) {
          streamLength = maxStreamLength;
          widthMultiplier = 1;
        } else {
          streamLength = maxStreamLength;
          widthMultiplier = 1 - ((progress - 0.7) / 0.3);
        }
        
        if (streamLength > 0 && widthMultiplier > 0) {
          // 提取颜色分量
          const r = (colorValue >> 16) & 0xFF;
          const g = (colorValue >> 8) & 0xFF;
          const b = colorValue & 0xFF;
          
          // 计算圆弧宽度
          const arcWidth = cylinderWidth * widthMultiplier;
          const innerRadius = arcRadius - arcWidth / 2;
          const outerRadius = arcRadius + arcWidth / 2;
          const leftBoundary = arcRadius + arcWidth * 0.25;
          const rightBoundary = arcRadius - arcWidth * 0.25;
          
          // 根据倒水方向确定圆弧的起始和结束角度
          // 向右倒水：圆弧中心在左侧，从 -Math.PI/2（下方）到 0（右侧），逆时针
          // 向左倒水：圆弧中心在右侧，从 -Math.PI（左侧）到 -Math.PI/2（下方），逆时针（镜像翻转）
          const startAngle = isPouringLeft ? -Math.PI : -Math.PI / 2;
          const endAngle = isPouringLeft ? -Math.PI / 2 : 0;
          const arcDirection = false; // 始终保持逆时针方向
          
          // 绘制圆弧
          const shadowFactor = 0.7;
          const shadowR = r * shadowFactor;
          const shadowG = g * shadowFactor;
          const shadowB = b * shadowFactor;
          const shadowColor = (shadowR << 16) | (shadowG << 8) | shadowB;
          
          graphics.fillStyle(shadowColor, 0.9);
          graphics.beginPath();
          graphics.arc(arcCenterX, arcCenterY, outerRadius, startAngle, endAngle, arcDirection);
          graphics.arc(arcCenterX, arcCenterY, leftBoundary, endAngle, startAngle, !arcDirection);
          graphics.closePath();
          graphics.fillPath();
          
          const highlightFactor = 1.3;
          const highlightR = Math.min(255, r * highlightFactor);
          const highlightG = Math.min(255, g * highlightFactor);
          const highlightB = Math.min(255, b * highlightFactor);
          const highlightColor = (highlightR << 16) | (highlightG << 8) | highlightB;
          
          graphics.fillStyle(highlightColor, 0.9);
          graphics.beginPath();
          graphics.arc(arcCenterX, arcCenterY, leftBoundary, startAngle, endAngle, arcDirection);
          graphics.arc(arcCenterX, arcCenterY, rightBoundary, endAngle, startAngle, !arcDirection);
          graphics.closePath();
          graphics.fillPath();
          
          const midtoneFactor = 0.85;
          const midtoneR = r * midtoneFactor;
          const midtoneG = g * midtoneFactor;
          const midtoneB = b * midtoneFactor;
          const midtoneColor = (midtoneR << 16) | (midtoneG << 8) | midtoneB;
          
          graphics.fillStyle(midtoneColor, 0.9);
          graphics.beginPath();
          graphics.arc(arcCenterX, arcCenterY, rightBoundary, startAngle, endAngle, arcDirection);
          graphics.arc(arcCenterX, arcCenterY, innerRadius, endAngle, startAngle, !arcDirection);
          graphics.closePath();
          graphics.fillPath();
          
          // 绘制水柱
          const segmentWidth = cylinderWidth * widthMultiplier;
          const highlightFactor2 = 1.3;
          const highlightR2 = Math.min(255, r * highlightFactor2);
          const highlightG2 = Math.min(255, g * highlightFactor2);
          const highlightB2 = Math.min(255, b * highlightFactor2);
          const highlightColor2 = (highlightR2 << 16) | (highlightG2 << 8) | highlightB2;
          
          const shadowFactor2 = 0.7;
          const shadowR2 = r * shadowFactor2;
          const shadowG2 = g * shadowFactor2;
          const shadowB2 = b * shadowFactor2;
          const shadowColor2 = (shadowR2 << 16) | (shadowG2 << 8) | shadowB2;
          
          const midtoneFactor2 = 0.85;
          const midtoneR2 = r * midtoneFactor2;
          const midtoneG2 = g * midtoneFactor2;
          const midtoneB2 = b * midtoneFactor2;
          const midtoneColor2 = (midtoneR2 << 16) | (midtoneG2 << 8) | midtoneB2;
          
          graphics.fillStyle(shadowColor2, 0.9);
          graphics.fillRect(startX - segmentWidth / 2, startY, segmentWidth * 0.25, streamLength);
          
          graphics.fillStyle(highlightColor2, 0.9);
          graphics.fillRect(startX - segmentWidth * 0.25, startY, segmentWidth * 0.5, streamLength);
          
          graphics.fillStyle(midtoneColor2, 0.9);
          graphics.fillRect(startX + segmentWidth * 0.25, startY, segmentWidth * 0.25, streamLength);
        }
      },
      onComplete: () => {
        // 动画结束后销毁图形
        graphics.destroy();
        // 清除引用
        if (this.currentStreamGraphics === graphics) {
          this.currentStreamGraphics = null;
        }
        
        // 注意：液体层深度恢复在pouring方法的动画完成回调中处理
      }
    });
    
    // 修复：源瓶子液体从顶部逐层缩小动画
    // 使用抽象方法获取要移除的顶部液体层
    const startIndex = this.liquidStacks.length - sameColorCount;
    const liquidStacksToRemove = this.liquidStacks.slice(startIndex);
    
    // 调试信息
    
    
    // 注意：不要在这里立即修改colors数组，等动画完成后再修改
    // this.colors.splice(0, sameColorCount);
    
    // 同时更新waters数组以保持向后兼容
    const watersToRemove = this.waters.splice(0, sameColorCount);
    
    // 创建统一的水位下降动画
    // 首先完全隐藏要移除的液体层
    liquidStacksToRemove.forEach(stack => {
      stack.layers.side.setAlpha(0); // 完全隐藏原始液体
      if (stack.layers.top) {
        stack.layers.top.setAlpha(0);
      }
    });
    
    // 调整倒出瓶子中剩余液体层（不需要倒出的液体层）的深度，确保它们高于临时液体层
    const remainingLiquidStacks = this.liquidStacks.slice(0, startIndex);
    remainingLiquidStacks.forEach(stack => {
      stack.layers.side.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.REMAINING_LIQUID_SIDE); // 设置高于临时液体层的深度
      if (stack.layers.top) {
        stack.layers.top.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.REMAINING_LIQUID_TOP); // 顶部图片深度略高于侧面图片
      }
    });
    
    // 创建一个临时的合并液体对象来显示水位下降效果
    // 注意：bottomOffset 已经在上面声明过了
    const baseY = this.bottleHeight - bottomOffset;
    
    // 计算合并液体的初始高度和位置
    // 临时层的高度应该是要倒出的层数的高度
    const totalHeight = this.waterHeight * sameColorCount;

    // 获取液体层间距
    const liquidLayerSpacing = this.liquidManager.getLiquidSpacing();

    // 获取最底层要倒出的液体的实际位置作为参考（连续同色时是最底层）
    const bottomStackToRemove = liquidStacksToRemove[0]; // 最底层要倒出的液体
    const bottomLiquidCenterY = bottomStackToRemove.layers.side.y; // 底层液体的中心Y坐标（已包含spacing）
    const bottomLiquidBottomY = bottomLiquidCenterY + this.waterHeight / 2; // 底层液体的底部Y坐标

    // 临时液体的底部应该对齐最底层要倒出液体的底部
    // 不需要额外的偏移，直接使用底部位置
    const mergedBottomY = bottomLiquidBottomY;
    
    // 创建临时的合并液体显示对象
    // 将锚点设置为底部中心(0.5, 1)，这样液体从底部向上生长/收缩

    // 新的位置计算方法：正确计算倾斜状态下临时层应该在的位置
    // 注意：currentAngle 已经在上面声明过了，直接使用
    const radians = currentAngle * Math.PI / 180;

    // 计算临时层的正确位置
    // 关键思路：临时层应该准确覆盖要倒出的液体层
    // 1. 获取要倒出的液体层的实际显示位置（已经包含了倾斜效果）
    // 2. 临时层直接使用这个位置，不需要额外补偿

    // 使用底层液体的实际Y坐标作为临时层的底部位置
    // 底层液体已经应用了旋转补偿，所以其位置是正确的
    let tempLayerY = bottomLiquidBottomY;

    // 根据倾斜角度微调临时层位置，确保完美覆盖
    // 当瓶子倾斜时，由于旋转中心的影响，需要微调位置
    if (Math.abs(currentAngle) > 0) {
      // 计算旋转中心到临时层底部的距离
      const rotationCenterY = this.bottleHeight / 2;
      const distanceFromCenter = tempLayerY - rotationCenterY;

      // 根据倾斜角度计算偏移量
      // 使用简单的三角函数计算，避免复杂的补偿逻辑
      const offsetY = distanceFromCenter * (1 - Math.cos(radians));

      // 应用偏移，向下移动临时层以准确对齐
      tempLayerY = tempLayerY + offsetY * 0.5; // 使用0.5系数微调

      console.log(`【倒水动画】临时层位置计算 - 角度: ${currentAngle}°, 偏移: ${offsetY * 0.5}`);
    }

    const mergedLiquid = this.scene.add.image(
      this.bottleWidth / 2,
      tempLayerY, // 使用新的位置计算方法
      colorToAssetMapping[color].side
    );
    mergedLiquid.setOrigin(0.5, 1); // 设置锚点为底部中心
    
    // 应用倾斜时的宽度和高度调整（使用当前瓶子的角度）
    const scaleFactorWidth = 1 + Math.abs(Math.sin(currentAngle * Math.PI / 180)) * 3.0; // 使用相同的大系数
    // 高度不需要额外缩放，直接使用实际高度
    const adjustedWidth = this.bottleWidth * this.POURING_LIQUID_WIDTH_RATIO * scaleFactorWidth;
    const adjustedHeight = totalHeight; // 使用实际高度，不进行缩放
    
    mergedLiquid.setDisplaySize(adjustedWidth, adjustedHeight);
    mergedLiquid.setAngle(0); // 确保液体不倾斜，保持水平
    mergedLiquid.setVisible(true); // 确保可见
    mergedLiquid.setAlpha(1); // 确保不透明
    mergedLiquid.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.TEMP_LIQUID); // 设置低于剩余液体层的深度，确保剩余液体层在临时层上方

    // 关键修复：将临时液体层添加到瓶子Container中，使其跟随瓶子移动
    this.add(mergedLiquid);
    const expectedCenterY = baseY - this.waterHeight / 2;
    const difference = bottomLiquidCenterY - expectedCenterY;

    // 关键：将临时层移到瓶子形状之后（最底层），这样其他液体层会渲染在它上面
    this.sendToBack(mergedLiquid);
    this.sendToBack(this.bottleShape); // 确保瓶子形状在最底层

    // 将bottleSurface移到最前面，确保液体在瓶子内部显示
    this.bringToTop(this.bottleSurface);
    if (this.bottleHighlight.visible) {
      this.bringToTop(this.bottleHighlight);
    }
    
    
    // 水位下降动画：从满高度逐渐缩小到0，底部位置不变，顶部下降
    // 使用与水流相同的动画时长（根据层数计算）
    const dropAnimDuration = animDuration;
    
    // 在液面开始下降时，将瓶子从初始角度倾斜到第二个角度
    const pourAngle = (this as any)._pourAngle;
    if (pourAngle !== undefined) {
      // 获取当前瓶子的倾斜角度
      const currentTiltAngle = this.bound.angle || this.bottleShape.angle || 0;
      
      // 只有当目标角度与当前角度不同时才执行倾斜动画
      if (Math.abs(pourAngle - currentTiltAngle) > 0.1) {
        // 计算倾斜动画的时长，与液面下降动画同步
        const tiltDuration = dropAnimDuration;
        
        // 更新所有相关对象的倾斜角度
        this.scene.tweens.add({
          targets: [this.maskImage],
          angle: pourAngle,
          duration: tiltDuration,
        });
        
        this.scene.tweens.add({
          targets: [this.bound],
          angle: pourAngle,
          duration: tiltDuration,
        });
        
        this.scene.tweens.add({
          targets: [this.bottleShape, this.bottleSurface, this.bottleHighlight],
          angle: pourAngle,
          duration: tiltDuration,
          onUpdate: () => {
            // 应用旋转补偿到所有液体层
            this.applyRotationCompensation(this.bottleShape.angle);
          }
        });
      }
    }
    
    // 液体高度动画
    this.scene.tweens.add({
      targets: mergedLiquid,
      duration: dropAnimDuration,
      displayHeight: 0,
      // Y位置不需要改变，因为锚点在底部
      ease: 'Linear', // 使用线性缓动，确保均匀变化
      onComplete: () => {
        // 销毁临时对象
        mergedLiquid.destroy();
        
        // 销毁原始液体层
        liquidStacksToRemove.forEach(stack => {
          stack.layers.side.destroy();
          if (stack.layers.top) {
            stack.layers.top.destroy();
          }
        });
        
        // 更新数据结构
        this.liquidStacks.splice(startIndex, sameColorCount);
        this.colors.splice(0, sameColorCount);
        
        // 恢复剩余液体层的深度到正常值
        const remainingLiquidStacks = this.liquidStacks.slice(0, startIndex);
        remainingLiquidStacks.forEach(stack => {
          stack.layers.side.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.LIQUID_SIDE); // 恢复正常的深度
          if (stack.layers.top) {
            stack.layers.top.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.LIQUID_TOP); // 恢复顶部图片的正常深度
          }
        });
        
        // 更新位置
        this.liquidManager.updateLiquidPositions(true, true);

        // 更新顶部液体的top图片（源瓶子需要更新，因为移除了液体）
        this.updateTopLiquidImage();
        this.placeToPrevious();
      }
    });
  }

  placeToPrevious() { //回到原位
    const [x, y] = this.prevPosition;
    this.scene.tweens.add({
      targets: this,
      x, y,
      angle: 0,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
    });
    this.scene.tweens.add({
      targets: [this.maskImage],
      x: x + this.bottleWidth / 2,
      y: y + this.bottleHeight / 2,
      angle: 0,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      onComplete: () => {
        this.bound.angle = 0;
        // this.updateBounds();
        this.setDepth(0);
        this.bottleShape.setDepth(0);
        this.maskImage?.setDepth(0);
        this.bottleSurface.setDepth(10);
        
        // 隐藏高亮效果
        this.bottleHighlight.setVisible(false);
        this.bottleHighlight.setScale(1); // 恢复原始缩放
        
        // 恢复分层液体系统的正确深度
        this.liquidStacks.forEach(stack => {
          stack.layers.side.setDepth(1);
          if (stack.layers.top) {
            stack.layers.top.setDepth(5);
          }
        });
        
        // 保持向后兼容
        this.waters.forEach(w => w.setDepth(1));
      }
    });
    this.scene.tweens.add({
      targets: [this.bottleShape, this.bottleSurface, this.bottleHighlight],
      angle: 0,
      duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      onUpdate: () => {
        // 应用旋转补偿到所有液体层
        this.applyRotationCompensation(this.bottleShape.angle);
      },
      onComplete: () => {
        // 重置液体层的原始位置
        this.resetLiquidLayerOriginalPositions();

        // 清理底部填充色块
        if ((this as any)._bottomFillBlock) {
          (this as any)._bottomFillBlock.destroy();
          (this as any)._bottomFillBlock = null;
        }

        // 重置handling状态，允许瓶子再次被点击
        this.handling = false;
        console.log(`【倒水完成】源瓶子handling重置为false`);

        // 动画结束，检查是否还需要update
        this.checkUpdateStatus();
      }
    });
    
    // 恢复液体尺寸
    this.liquidStacks.forEach((stack) => {
      this.scene.tweens.add({
        targets: [stack.layers.side],
        displayWidth: this.bottleWidth * 0.8,
        displayHeight: this.waterHeight,
        duration: LayoutConfig.ANIMATION.DURATION_SHORT,
      });
      
      // 恢复顶部图片缩放
      if (stack.layers.top) {
        const originalScale = (this.bottleWidth * 0.8) / stack.layers.top.width;
        this.scene.tweens.add({
          targets: [stack.layers.top],
          scale: originalScale,
          duration: LayoutConfig.ANIMATION.DURATION_SHORT,
        });
      }
    });
  }

  /**
   * 验证倒水后液体深度，确保所有液体元素都在cocktail-glass瓶身之下
   */
  private validateLiquidDepthAfterPour(): void {
    const bottleSurfaceDepth = this.bottleSurface.depth;
    let hasDepthIssue = false;

    // 检查所有液体层的深度
    this.liquidStacks.forEach((stack, index) => {
      // 检查侧面图片深度
      if (stack.layers.side.depth >= bottleSurfaceDepth) {
        // 液体侧面图片深度异常
        stack.layers.side.setDepth(1); // 修正为正确深度
        hasDepthIssue = true;
      }

      // 检查顶部图片深度
      if (stack.layers.top && stack.layers.top.depth >= bottleSurfaceDepth) {
        stack.layers.top.setDepth(5); // 修正为正确深度
        hasDepthIssue = true;
      }
    });

    // 检查向后兼容的waters数组
    this.waters.forEach((water, index) => {
      if (water.depth >= bottleSurfaceDepth) {
        water.setDepth(1); // 修正为正确深度
        hasDepthIssue = true;
      }
    });

    if (hasDepthIssue) {
    } else {
    }
  }

  // 倒水队列入口 - 将倒水请求加入队列
  pouring(color: Colors, sameColorCount: number = 1) {
    console.log(`【倒水队列】收到倒水请求 - 颜色: ${color}, 数量: ${sameColorCount}`);

    // 将请求加入队列
    this.pourQueue.push({
      color,
      count: sameColorCount,
      timestamp: Date.now()
    });

    console.log(`【倒水队列】当前队列长度: ${this.pourQueue.length}, 正在处理: ${this.isProcessingPour}`);

    // 如果当前没有正在处理的倒水动画，立即开始处理
    if (!this.isProcessingPour) {
      this.processNextPour();
    }
  }

  // 处理队列中的下一个倒水请求
  private processNextPour() {
    // 如果队列为空或正在处理，直接返回
    if (this.pourQueue.length === 0 || this.isProcessingPour) {
      console.log(`【倒水队列】无法处理 - 队列长度: ${this.pourQueue.length}, 正在处理: ${this.isProcessingPour}`);
      return;
    }

    // 取出第一个请求
    const request = this.pourQueue.shift();
    if (!request) return;

    console.log(`【倒水队列】开始处理倒水请求 - 颜色: ${request.color}, 数量: ${request.count}`);

    // 标记为正在处理
    this.isProcessingPour = true;

    // 执行实际的倒水动画
    this._executePour(request.color, request.count);
  }

  // 实际执行倒水动画 - 原pouring方法的逻辑
  private _executePour(color: Colors, sameColorCount: number = 1) {
    const isLandScape = this.displayScale !== 1;
    
    // 计算水花效果位置 - 基于当前水位，使用间距修正
    const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
    const currentWaterLevel = this.y + this.bottleHeight - bottomOffset - (this.colors.length * this.waterHeight) + (this.colors.length * this.liquidLayerSpacing);
    
    // 移除水花效果 - 根据需求简化动画
    // const waterSurface = this.scene.add.sprite(
    //   this.x + this.bottleWidth / 2,
    //   currentWaterLevel,
    //   AssetKeys.LIQUID_WATER_FLOW
    // ).setScale(1.5).setDepth(4);
    
    // // 水花溅起效果
    // this.scene.tweens.add({
    //   targets: [waterSurface],
    //   alpha: { from: 1, to: 0 },
    //   scaleX: { from: 1.5, to: 2.5 },
    //   scaleY: { from: 1.5, to: 2.5 },
    //   y: currentWaterLevel - this.waterHeight,
    //   duration: LayoutConfig.ANIMATION.DURATION_MEDIUM,
    //   ease: 'Power2.easeOut',
    //   onComplete: () => {
    //     waterSurface.destroy();
    //   }
    // });

    // 🔍 检查机制：检测同色液体倒出情况
    const isSameColorPour = this.liquidManager.checkSameColorPour(color);
    
    if (isSameColorPour) {
      // 强制清理所有现有的top图片，避免重复显示
      this.liquidManager.forceCleanupTopImages();
    }

    // 先更新颜色数组
    for (let i = 0; i < sameColorCount; i++) {
      this.colors.unshift(color);
    }

    // 在添加新液体之前，先处理当前顶层的top图片引用
    // 注意：不清理实际的图片，只清理引用，让图片保留在屏幕上
    if (this.liquidStacks.length > 0) {
      const currentTop = this.liquidStacks[this.liquidStacks.length - 1];
      if (currentTop.layers.top) {
        console.log(`【top图片管理】倒水开始，清理顶层液体的top引用（保留图片）`);
        currentTop.layers.top = undefined;
        // 不销毁图片，让它继续显示
      }
    }

    // 倒水动画开始时，将现有液体层宽度调整为10倍以保持视觉一致性
    const existingLiquidStacks = this.liquidStacks.slice(); // 复制现有液体层数组
    existingLiquidStacks.forEach((stack, index) => {
      // 保存原始宽度用于动画结束后恢复
      (stack as any)._originalWidth = stack.layers.side.displayWidth;
      // 将现有液体层宽度调整为10倍
      const newWidth = this.bottleWidth * this.POURING_LIQUID_WIDTH_RATIO;
      stack.layers.side.setDisplaySize(newWidth, stack.layers.side.displayHeight);
      // 确保现有液体层在倒水动画中正确显示（深度设置为高于临时层）
      stack.layers.side.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.REMAINING_LIQUID_SIDE); // 设置高于临时层的深度，确保剩余液体在临时层上方

      // 如果有顶部图片，也设置正确的深度
      if (stack.layers.top) {
        stack.layers.top.setDepth(LayoutConfig.LIQUID.DEPTH.POURING.REMAINING_LIQUID_TOP);
      }

      // 调试信息
    });

    // 预先计算一些需要的值
    const baseY = this.bottleHeight - bottomOffset;
    const startPosition = this.liquidStacks.length;
    const liquidLayerSpacing = this.liquidManager.getLiquidSpacing();
    const oppositeSpacing = -liquidLayerSpacing; // 倒水时使用相反的补正值

    // 创建所有新液体层
    // 约定：新液体添加到顶部，所以要添加到liquidStacks数组的末尾
    const newLiquidStacks: any[] = [];
    for (let i = 0; i < sameColorCount; i++) {
      // 新液体层应该添加到视觉顶部
      const position = this.liquidStacks.length + i;

      // 判断是否为底层：当前瓶子原本为空且这是第一个添加的
      const isBottom = this.liquidStacks.length === 0 && i === 0;
      // 判断是否为顶层：这是最后一个添加的液体（将成为新的视觉顶部）
      // 但在倒水动画中，我们先不创建顶部图片
      const isTop = false; // 暂时设为false，动画结束后再添加顶部图片

      // 使用正确的position创建液体层，倒水时跳过初始位置设置
      const liquidStack = this.liquidManager.createLiquidLayer(color, position, isBottom, isTop, true);

      // 标记这是倒水动画创建的液体层
      (liquidStack as any)._isPourAnimation = true;

      // 初始设置为0高度和0透明度 - 处理side层
      liquidStack.layers.side.setDisplaySize(liquidStack.layers.side.displayWidth, 0);
      liquidStack.layers.side.setAlpha(0);
      liquidStack.layers.side.setVisible(false); // 确保完全不可见

      // 将液体层移到临时层下方，避免显示在临时层上方
      liquidStack.layers.side.setDepth(-1);

      // 记录是否应该有顶部图片（最后一层才有）
      if (i === sameColorCount - 1) {
        (liquidStack as any)._shouldHaveTop = true;
      }

      newLiquidStacks.push(liquidStack);
    }
    
    // 将所有新液体层添加到末尾（成为新的视觉顶部）
    this.liquidStacks.push(...newLiquidStacks);
    
    // 重新计算所有液体层的position属性
    this.liquidStacks.forEach((stack, index) => {
      stack.position = index;
    });
    
    // 更新所有液体层的位置，包括现有液体层（现在它们都是10倍宽度）
    this.liquidManager.updateLiquidPositions(true, true);

    // 计算水位动画相关位置
    const totalHeight = this.waterHeight * sameColorCount;
    const mergedY = baseY - (startPosition * this.waterHeight) + (startPosition * oppositeSpacing) - totalHeight / 2;

    // 调试：记录临时液体层的目标位置

    // 创建临时的合并液体显示对象（只用于视觉效果）
    const mergedLiquid = this.scene.add.image(
      this.bottleWidth / 2,
      mergedY + totalHeight / 2, // 从底部开始
      colorToAssetMapping[color].side
    );
    mergedLiquid.setDisplaySize(this.bottleWidth * this.POURING_LIQUID_WIDTH_RATIO, 0); // 使用配置的宽度比例
    mergedLiquid.setDepth(30); // 设置高深度，用于遮挡水流
    this.add(mergedLiquid);

    // 关键：将临时层移到瓶子形状之后（最底层），这样其他液体层会渲染在它上面
    this.sendToBack(mergedLiquid);
    this.sendToBack(this.bottleShape); // 确保瓶子形状在最底层

    // 临时提升整个Container的深度，确保mergedLiquid能遮挡水流
    const originalContainerDepth = this.depth;
    this.setDepth(30); // 提升Container深度
    
    
    // 不创建临时的顶部图片，动画结束后再显示真实的顶部图片
    
    // 初始隐藏所有新液体层
    newLiquidStacks.forEach((stack, index) => {
      stack.layers.side.setAlpha(0);
      stack.layers.side.setVisible(false); // 双重保险，同时设置visible为false
      if (stack.layers.top) {
        stack.layers.top.setAlpha(0);
        stack.layers.top.setVisible(false);
      }
    });
    
    // 倒水动画时长固定为800ms，无论层数多少
    const pouringDuration = LayoutConfig.ANIMATION.DURATION_POUR; // 800ms

    // 水位上升动画：从0逐渐增长到满高度
    this.scene.tweens.add({
      targets: mergedLiquid,
      duration: pouringDuration, // 使用根据层数计算的时长
      displayHeight: totalHeight,
      y: mergedY, // 向上移动，保持底部位置不变
      ease: 'Linear',
      onUpdate: (tween) => {
        // 计算当前液面顶部的世界坐标
        const progress = tween.progress;
        const currentHeight = totalHeight * progress;
        const liquidTopY = this.y + mergedY + totalHeight / 2 - currentHeight;

        // 根据层数决定水花触发频率
        // 1层：触发2次，2层：触发3次，3层：触发4次，4层：触发5次
        const splashCount = Math.min(sameColorCount + 1, 5);
        const splashInterval = 0.8 / splashCount; // 在10%-90%的进度范围内触发
        const currentStep = Math.floor((progress - 0.1) / splashInterval);
        const prevStep = Math.floor((progress - 0.1 - 0.016) / splashInterval); // 假设60fps，每帧约16ms

        if (currentStep > prevStep && currentStep >= 0 && progress > 0.1 && progress < 0.9) {
          // 在液面顶部创建水花
          const splashX = this.x + this.bottleWidth * 0.5;
          this.splashEffect.create(
            splashX,
            liquidTopY,
            color,
            this.x,
            this.y,
            this.bottleWidth,
            this.bottleHeight
          );
          // 确保水花效果创建后，瓶子需要update
          this.needsUpdate = true;

          // 智能Update调度：水花效果需要更新
          const gameScene = this.scene as any;
          if (gameScene.registerActiveBottle) {
              gameScene.registerActiveBottle(this);
          }
        }
        // 调试：检查现有液体层宽度是否被其他逻辑修改
        existingLiquidStacks.forEach((stack, index) => {
          const currentWidth = stack.layers.side.displayWidth;
          const expectedWidth = this.bottleWidth * this.POURING_LIQUID_WIDTH_RATIO;
          if (Math.abs(currentWidth - expectedWidth) > 1) {
            // 重新设置为10倍宽度
            stack.layers.side.setDisplaySize(expectedWidth, stack.layers.side.displayHeight);
          }
        });

        // 保持所有新液体层隐藏，直到动画完成
        // （已经在创建时设置为alpha=0，这里不需要改变）
        // 不再更新临时顶部图片，因为已经移除了
      },
      onComplete: () => {
        // 销毁临时对象
        mergedLiquid.destroy();
        
        // 恢复Container的原始深度
        this.setDepth(originalContainerDepth);

        // 在动画完成时，一次性显示所有真实的液体层
        // 清除倒水动画标记，并显示所有新液体层
        newLiquidStacks.forEach((stack, index) => {
          // 清除标记
          delete (stack as any)._isPourAnimation;

          // 显示液体层
          stack.layers.side.setAlpha(1);
          stack.layers.side.setVisible(true); // 恢复visible
          stack.layers.side.setDisplaySize(this.bottleWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO, this.waterHeight);
          stack.layers.side.setDepth(1); // 恢复正常的深度，确保在cocktail-glass瓶身之下

          // 如果这是最顶层，创建真实的顶部图片
          if ((stack as any)._shouldHaveTop) {
            // 使用createTopImageForStack方法，它会自动处理高度检查
            console.log(`【top图片管理】倒水动画完成，准备创建top图片`);
            this.createTopImageForStack(stack, false); // 不强制更新，会检查高度
            delete (stack as any)._shouldHaveTop;
          }
        });

        // 恢复现有液体层的原始宽度和深度
        existingLiquidStacks.forEach(stack => {
          const originalWidth = (stack as any)._originalWidth;
          if (originalWidth !== undefined) {
            stack.layers.side.setDisplaySize(originalWidth, stack.layers.side.displayHeight);
            stack.layers.side.setDepth(1); // 恢复正常的深度，确保在cocktail-glass瓶身之下
            delete (stack as any)._originalWidth; // 清理临时属性
          }
        });

        // 添加深度检查机制，确保所有液体元素都在cocktail-glass瓶身之下
        this.validateLiquidDepthAfterPour();

        // 现在更新所有位置
        this.liquidManager.updateLiquidPositions(true, true);

        // 确保顶层液体有 top 图片 - 只在没有currentTopImage时才创建
        const topLiquidStack = this.liquidStacks[this.liquidStacks.length - 1];
        if (topLiquidStack && !this.currentTopImage) {
          console.log(`【top图片管理】顶层液体缺少top图片，创建新的`);
          this.createTopImageForStack(topLiquidStack);
        }
      }
    });

    // 重新排列瓶子组件的层级
    this.remove([this.bottleSurface, this.bottleShape, this.bottleHighlight]);
    this.add([this.bottleSurface, this.bottleShape, this.bottleHighlight]);

    this.handling = false;
    this.checkUpdateStatus(); // 检查是否还需要继续update

    // 标记倒水处理完成，处理队列中的下一个请求
    this.isProcessingPour = false;
    console.log(`【倒水队列】当前倒水动画完成，检查队列...`);

    // 延迟一小段时间再处理下一个，避免动画重叠
    this.scene.time.delayedCall(100, () => {
      this.processNextPour();
    });

    // 检查完成条件
    if (this.colors.length >= this.maxColors) {
      let same = true;
      this.colors.forEach(c => {
        if (c !== this.colors[0]) {
          same = false;
        }
      })
        if (same) {
        this.complete();
      }
    }
  }

  complete() {
    EventBus.emit('complete');
    const isLandScape = this.displayScale !== 1;
    this.finished = true;
    const offsetX = isLandScape ? 16 : 0;
    const offsetY = isLandScape ? 188 : 0;

    // 计算需要等待的时间：倒水动画时长 + 额外缓冲
    // 倒水动画时长固定为800ms
    // 加上额外200ms缓冲，总共1000ms
    const waitTime = LayoutConfig.ANIMATION.DURATION_POUR + 200; // 800ms + 200ms = 1000ms

    // 延迟足够长的时间，确保 pouring 动画完全完成
    this.scene.time.delayedCall(waitTime, () => {
      // 检查顶部图片是否存在，但不要调用 updateTopLiquidImage
      // 因为它会删除并重建所有顶部图片
      const topStack = this.liquidStacks[this.liquidStacks.length - 1];
      if (topStack && !topStack.layers.top) {
        // 直接创建顶部图片，不删除现有的
        const x = this.bottleWidth / 2;
        const centerY = topStack.layers.side.y;
        const topImageSpacing = this.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
        const topY = centerY - this.waterHeight / 2 + topImageSpacing;

        const assetMapping = colorToAssetMapping[topStack.color];
        const top = this.scene.add.image(x, topY, assetMapping.top);
        const scale = (this.bottleWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO) / top.width;
        top.setScale(scale);
        top.setDepth(5);
        this.add(top);
        topStack.layers.top = top;

        // 确保瓶子表面在 top-sprite 之上（Container 顺序问题）
        if (this.bottleSurface) {
          this.bringToTop(this.bottleSurface);
        }
        if (this.bottleHighlight && this.bottleHighlight.visible) {
          this.bringToTop(this.bottleHighlight);
        }
      }

      // 确保顶部图片在正确的层级上（在粒子和瓶子表面之间）
      if (topStack && topStack.layers.top) {
        // 确保瓶子表面和高光在最上层
        if (this.bottleSurface) {
          this.bringToTop(this.bottleSurface);
        }
        if (this.bottleHighlight && this.bottleHighlight.visible) {
          this.bringToTop(this.bottleHighlight);
        }

        // 确保顶部图片可见
        topStack.layers.top.setVisible(true);
        topStack.layers.top.setAlpha(1);
      }

      // 创建瓶子完成时的动画效果
      if (this.completionEffects) {
        this.completionEffects.createCompletionAnimation(this);
      }
    });

    // 创建真正的白色光点粒子效果
    // 创建一个更大的白色圆形纹理作为粒子
    const particleKey = 'whiteParticle';
    if (!this.scene.textures.exists(particleKey)) {
      const graphics = this.scene.add.graphics();
      graphics.fillStyle(0xffffff, 1);
      graphics.fillCircle(8, 8, 8); // 16x16的白色圆形
      graphics.generateTexture(particleKey, 16, 16);
      graphics.destroy();
    }
    
    // 计算液体顶部位置
    const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
    const liquidTopY = this.bottleHeight - bottomOffset - this.waterHeight * this.colors.length;
    
    // 创建粒子发射器 - 作为容器的子元素，受遮罩裁剪，像气泡一样上升
    const particles = this.scene.add.particles(0, 0, particleKey, {
      x: this.bottleWidth / 2 + offsetX,
      y: this.bottleHeight - bottomOffset - 20, // 从接近底部开始
      speed: { min: 0, max: 30 }, // 增加初始速度
      scale: { start: 0.8, end: 1.2, ease: 'Power2' }, // 气泡从小变大，最大1.5倍（原始大小0.8-1.2）
      blendMode: 'ADD',
      lifespan: 2000, // 2秒生命周期
      quantity: 12, // 一次发射12个粒子
      frequency: 100, // 每100ms发射一次
      emitZone: {
        type: 'random',
        source: new Phaser.Geom.Rectangle(-30, 0, 60, 10) // 横向分散的发射区域
      },
      gravityY: -150, // 增加负重力，加快上升速度
      velocityX: { min: -15, max: 15 }, // 轻微的水平摆动
      velocityY: { min: -75, max: -45 }, // 增加初始向上速度
      alpha: { start: 1, end: 0, ease: 'Power2.easeIn' } // 完全不透明开始
    });

    // 将粒子系统添加到容器中
    this.add(particles);
    this.particleEmitter = particles;

    // 立即停止，等待吸管动画完成后再启动
    this.particleEmitter.stop();
    
    // 将粒子放在液体前面，瓶子表面后面
    this.bringToTop(particles);
    this.bringToTop(this.bottleSurface);
    if (this.bottleHighlight.visible) {
      this.bringToTop(this.bottleHighlight);
    }
    
    // 保留静态星星特效作为背景装饰
    this.starEffect = this.scene.add.image(
      this.bottleWidth / 2 + offsetX,
      this.bottleHeight / 2,
      AssetKeys.BOTTLE_STAR
    )
      .setScale(1.2)
      .setAlpha(0);
    
    this.add(this.starEffect);
    this.sendToBack(this.starEffect); // 放到最后面作为背景
    
    // 星星特效动画 - 淡入淡出作为背景
    this.scene.tweens.add({
      targets: [this.starEffect],
      alpha: { from: 0, to: 0.5 },
      scale: { from: 0.8, to: 1.3 },
      duration: LayoutConfig.ANIMATION.DURATION_MEDIUM + 300,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.starEffect.setAlpha(0.3);
      }
    });
    
    // 使用新的吸管装饰
    // X坐标：瓶子中心 + X偏移（相对于瓶子宽度）
    // Y坐标：吸管底部高于瓶子底部一定比例的瓶子高度
    const strawX = this.x + this.bottleWidth / 2 + this.bottleWidth * this.STRAW_X_OFFSET_RATIO;
    
    // 根据瓶子宽度自动计算吸管scale（瓶子宽度的90%）
    const targetStrawWidth = this.bottleWidth * this.STRAW_WIDTH_RATIO;
    const strawTexture = this.scene.textures.get(AssetKeys.BOTTLE_STRAW);
    const strawFrame = strawTexture ? strawTexture.get() : null;
    const strawOriginalWidth = strawFrame ? strawFrame.width : 100; // 默认值，如果获取失败
    const strawOriginalHeight = strawFrame ? strawFrame.height : 100; // 默认值，如果获取失败
    const strawScale = targetStrawWidth / strawOriginalWidth;
    const strawHeight = strawOriginalHeight * strawScale; // 吸管实际高度
    
    // 瓶子底部Y坐标：this.y + this.bottleHeight
    // 吸管底部Y坐标：this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO
    // 由于锚点在中心，吸管Y坐标需要减去一半高度
    const strawBottomY = this.y + this.bottleHeight - this.bottleHeight * this.STRAW_BOTTOM_OFFSET_RATIO;
    const strawFinalY = strawBottomY - strawHeight / 2; // 最终位置（锚点在中心）
    const strawInitialY = strawFinalY - this.bottleHeight * 0.3; // 初始位置：在最终位置上方30%瓶子高度处
    
    // 清理旧的吸管对象，避免重复创建导致的问题
    if (this.straw) {
      this.straw.destroy();
      this.straw = null;
    }
    
    // 清理旧的动画引用
    if (this.strawFloatTween) {
      this.strawFloatTween.stop();
      this.strawFloatTween = null;
    }
    if (this.strawRotationTween) {
      this.strawRotationTween.stop();
      this.strawRotationTween = null;
    }
    if (this.strawScaleTween) {
      this.strawScaleTween.stop();
      this.strawScaleTween = null;
    }
    
    // 重置摇晃动画标志
    this.strawShakeAnimationStarted = false;
    
    // 创建吸管作为独立的场景元素（不受容器遮罩影响）
    this.straw = this.scene.add.image(
      strawX, // X坐标：瓶子中心
      strawInitialY, // Y坐标：初始位置（动画用）
      AssetKeys.BOTTLE_STRAW
    )
      .setScale(strawScale)
      .setAlpha(0)
      .setDepth(-1); // 设置负深度，确保在瓶子后面

    // 吸管插入动画 - 从上方降落
    this.scene.tweens.add({
      targets: [this.straw],
      alpha: 1,
      y: strawFinalY, // 最终Y位置
      duration: this.STRAW_ANIMATION_DURATION,
      ease: 'Back.easeOut',
      delay: 200, // 延迟一点开始，让星星特效先显示
      onStart: () => {
      },
      onComplete: () => {
      },
      onUpdate: (tween) => {
        // 当吸管插入到50%时开始发射粒子（提前约400ms）
        if (tween.progress >= 0.5 && this.particleEmitter && !this.particleEmitter.emitting) {
          this.particleEmitter.start();

          // 计算第一个气泡到达水面的时间
          // 气泡从底部到液体顶部的距离
          const liquidHeight = this.waterHeight * this.colors.length;
          const bubbleDistance = liquidHeight - 20; // 气泡起始位置在底部上方20像素
          // 根据速度和重力计算到达时间（粗略估算）
          const avgVelocityY = 60; // 平均向上速度
          const bubbleReachTime = (bubbleDistance / avgVelocityY) * 1000; // 转换为毫秒，约800-1000ms

          // 防止重复创建摇晃动画
          if (!this.strawShakeAnimationStarted) {
            this.strawShakeAnimationStarted = true;
            
            // 当第一个气泡到达水面时，开始吸管浮动（延迟300ms）
            this.scene.time.delayedCall(Math.min(800, bubbleReachTime) + 300, () => {
              if (this.straw) {
                // 增强的吸管浮动动画 - 上下浮动
                this.strawFloatTween = this.scene.tweens.add({
                  targets: [this.straw],
                  y: strawFinalY - 8, // 增加浮动幅度到8像素
                  duration: 600,
                  ease: 'Sine.easeInOut',
                  yoyo: true,
                  repeat: -1 // 无限循环
                });

                // 吸管左右旋转摇晃动画 - 保存引用以便优雅停止
                this.strawRotationTween = this.scene.tweens.add({
                  targets: [this.straw],
                  angle: 3, // 左右旋转5度
                  duration: 800,
                  ease: 'Sine.easeInOut',
                  yoyo: true,
                  repeat: -1 // 无限循环
                });

                // 吸管轻微缩放动画（模拟呼吸效果）- 保存引用以便优雅停止
                this.strawScaleTween = this.scene.tweens.add({
                  targets: [this.straw],
                  scaleX: strawScale * 1.05, // 轻微放大
                  scaleY: strawScale * 1.05,
                  duration: 1000,
                  ease: 'Sine.easeInOut',
                  yoyo: true,
                  repeat: -1 // 无限循环
                });
              }
            });

            // 启动水面摇晃动画（独立运行，不影响吸管）- 与粒子动画同步延迟1300ms
            if (this.liquidManager) {
              this.scene.time.delayedCall(1300, () => {
                this.liquidManager.startWaterWaveAnimation();
              });
            }
          }

          // 发射500ms（发射5批，总共60个粒子），然后停止
          this.scene.time.delayedCall(500, () => {
            if (this.particleEmitter) {
              this.particleEmitter.stop();

              // 所有气泡消失后500ms停止浮动（再延迟300ms）
              // 气泡生命周期2000ms + 停止发射后的500ms + 额外500ms + 300ms = 3300ms
              this.scene.time.delayedCall(2800, () => {
                // 优雅地停止所有吸管动画，让它们自然完成当前循环
                if (this.strawFloatTween) {
                  this.strawFloatTween.stop();
                }
                if (this.strawRotationTween) {
                  this.strawRotationTween.stop();
                }
                if (this.strawScaleTween) {
                  this.strawScaleTween.stop();
                }

                // 恢复到原位和初始状态 - 使用平滑过渡而不是强制中断
                this.scene.tweens.add({
                  targets: [this.straw],
                  y: strawFinalY, // 恢复到最终位置
                  angle: 0,
                  scaleX: strawScale,
                  scaleY: strawScale,
                  duration: 500, // 增加过渡时间，让动画更平滑
                  ease: 'Sine.easeOut',
                  onComplete: () => {
                  }
                });

                // 停止水面摇晃动画（独立运行，不影响吸管）
                if (this.liquidManager) {
                  this.liquidManager.stopWaterWaveAnimation();
                }
              });
            }
          });
        }
      }
    });
    
    // 保持向后兼容
    this.unicorn = this.straw;
  }

  /**
   * 调试方法：测试遮罩效果
   * 用户可以通过控制台调用此方法来验证遮罩修复效果
   */
  public testMaskEffect() {
    return this.debugUtils.testMaskEffect();
  }

  /**
   * 调试方法：强制应用几何遮罩
   * 如果位图遮罩有问题，用户可以调用此方法强制使用几何遮罩
   */
  public forceGeometryMask() {
    return this.debugUtils.forceGeometryMask();
  }

  /**
   * 调试方法：尝试修复位图遮罩
   * 专门针对"白色透明背景的杯子轮廓"格式问题
   */
  public fixBitmapMask() {
    return this.debugUtils.fixBitmapMask();
  }

  /**
   * 调试方法：禁用遮罩
   * 完全移除遮罩限制，用于测试液体是否正常显示
   */
  public disableMask() {
    return this.debugUtils.disableMask();
  }

  /**
   * 调试方法：获取遮罩修复建议
   * 根据当前状态提供修复建议
   */
  public getMaskFixSuggestions() {
    return this.debugUtils.getMaskFixSuggestions();
  }

  /**
   * 🚀 一键诊断和修复遮罩问题
   * 专门针对"白色透明背景的杯子轮廓"格式问题
   */
  public diagnoseMaskIssue() {
    
    
    
    // 1. 基础状态检查
    const basicInfo = {
      瓶子ID: this.id,
      当前位置: { x: this.x, y: this.y },
      瓶子尺寸: { width: this.bottleWidth, height: this.bottleHeight },
      液体颜色数量: this.colors.length,
      是否有遮罩: !!this.mask,
      遮罩类型: this.mask?.constructor.name || 'None'
    };
    
    
    
    // 2. 遮罩资源检查
    const maskResourceExists = this.scene.textures.exists(AssetKeys.BOTTLE_MASK);
    
    
    if (maskResourceExists) {
      const texture = this.scene.textures.get(AssetKeys.BOTTLE_MASK);
      const source = texture.source[0];

    }
    
    // 3. 当前遮罩状态分析
    if (this.mask) {
      const maskType = this.mask.constructor.name;
      if (maskType === 'BitmapMask') {
      } else if (maskType === 'GeometryMask') {
      }
    }
    
    // 4. 问题诊断
    
    
    if (!this.mask) {
      
      
    } else if (this.mask.constructor.name === 'BitmapMask') {
      if (this.maskImage?.texture.key.includes('inverted')) {
        
        
      } else {
        
        
      }
    } else if (this.mask.constructor.name === 'GeometryMask') {
      
      
    }
    
    // 5. 提供修复方案
    
    
    
    
    
    
    // 6. 返回修复方法
    return {
      quickFix: () => this.quickFixMask(),
      fixBitmap: () => this.fixBitmapMask(),
      useGeometry: () => this.forceGeometryMask(),
      disable: () => this.disableMask(),
      retest: () => this.testMaskEffect()
    };
  }

  /**
   * 🎯 智能遮罩修复
   * 根据诊断结果自动选择最佳修复方案
   */
  public smartFixMask() {
    
    
    // 先进行诊断
    const diagnosis = this.diagnoseMaskIssue();
    
    // 根据诊断结果选择修复方案
    if (!this.mask) {
      
      return this.forceGeometryMask();
    }
    
    if (this.mask.constructor.name === 'BitmapMask') {
      if (!this.maskImage?.texture.key.includes('inverted')) {
        
        const success = this.fixBitmapMask();
        if (!success) {
          
          return this.forceGeometryMask();
        }
        return success;
      } else {
        
        return this.forceGeometryMask();
      }
    }
    
    
    return true;
  }

  /**
   * 🧪 实验性遮罩缩放功能
   * 用于验证遮罩是否真正起作用
   * @param scaleX 水平缩放比例，默认 1.0 (100%) - 与瓶子尺寸完全一致
   * @param scaleY 垂直缩放比例，默认 1.0 (100%) - 与瓶子尺寸完全一致
   */
  public experimentMaskScale(scaleX: number = 1.0, scaleY: number = 1.0) {
    
    
    if (!this.maskImage) {
      
      return false;
    }

    try {
      // 计算新的显示尺寸
      const newWidth = this.bottleWidth * scaleX;
      const newHeight = this.bottleHeight * scaleY;
      

      // 更新遮罩图像的显示尺寸
      this.maskImage.setDisplaySize(newWidth, newHeight);
      
      // 重新创建位图遮罩
      if (this.bottleMask) {
        this.bottleMask.destroy();
      }
      this.bottleMask = this.maskImage.createBitmapMask();
      this.setMask(this.bottleMask);
      
      
      
      
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 🔍 缩放同步问题诊断方法
   * 专门检查瓶子、液体、遮罩的缩放是否一致
   */
  public diagnoseScaleSync() {
    
    
    
    // 1. 基础缩放信息
    const scaleInfo = {
      瓶子ID: this.id,
      当前位置: { x: this.x, y: this.y },
      原始尺寸: { width: this.bottleWidth, height: this.bottleHeight },
      显示缩放: this.displayScale,
      水层高度: this.waterHeight
    };
    
    
    
    // 2. 瓶子组件缩放检查
    const bottleScales = {
      瓶身: {
        显示宽度: this.bottleShape?.displayWidth || 0,
        显示高度: this.bottleShape?.displayHeight || 0,
        缩放比例X: this.bottleShape?.scaleX || 0,
        缩放比例Y: this.bottleShape?.scaleY || 0
      },
      瓶面: {
        显示宽度: this.bottleSurface?.displayWidth || 0,
        显示高度: this.bottleSurface?.displayHeight || 0,
        缩放比例X: this.bottleSurface?.scaleX || 0,
        缩放比例Y: this.bottleSurface?.scaleY || 0
      },
      高亮: {
        显示宽度: this.bottleHighlight?.displayWidth || 0,
        显示高度: this.bottleHighlight?.displayHeight || 0,
        缩放比例X: this.bottleHighlight?.scaleX || 0,
        缩放比例Y: this.bottleHighlight?.scaleY || 0
      }
    };
    
    
    
    // 3. 液体层缩放检查
    const liquidScales = this.liquidStacks.map((stack, index) => ({
      层级: index,
      颜色: stack.color,
      侧面: {
        显示宽度: stack.layers.side.displayWidth,
        显示高度: stack.layers.side.displayHeight,
        位置: { x: stack.layers.side.x, y: stack.layers.side.y },
        缩放比例X: stack.layers.side.scaleX,
        缩放比例Y: stack.layers.side.scaleY
      },
      // 简化版本，只显示侧面信息
    }));
    
    
    
    // 4. 遮罩缩放检查
    const maskScales = {
      遮罩类型: this.mask?.constructor.name || 'None',
      位图遮罩: this.maskImage ? {
        显示宽度: this.maskImage.displayWidth,
        显示高度: this.maskImage.displayHeight,
        位置: { x: this.maskImage.x, y: this.maskImage.y },
        缩放比例X: this.maskImage.scaleX,
        缩放比例Y: this.maskImage.scaleY,
        纹理键: this.maskImage.texture.key
      } : null,
      几何遮罩: this.maskShape ? {
        位置: { x: this.maskShape.x, y: this.maskShape.y },
        缩放比例X: this.maskShape.scaleX,
        缩放比例Y: this.maskShape.scaleY
      } : null
    };
    
    
    
    // 5. 缩放一致性分析
    
    
    const issues = [];
    
    // 检查瓶子组件是否一致
    const bottleWidth = this.bottleShape?.displayWidth;
    const bottleHeight = this.bottleShape?.displayHeight;
    
    if (this.bottleSurface?.displayWidth !== bottleWidth || this.bottleSurface?.displayHeight !== bottleHeight) {
      issues.push('❌ 瓶面与瓶身尺寸不一致');
    }
    
    if (this.bottleHighlight?.displayWidth !== bottleWidth || this.bottleHighlight?.displayHeight !== bottleHeight) {
      issues.push('❌ 瓶子高亮与瓶身尺寸不一致');
    }
    
    // 检查遮罩与瓶子是否一致
    if (this.maskImage) {
      if (Math.abs(this.maskImage.displayWidth - bottleWidth) > 5 ||
          Math.abs(this.maskImage.displayHeight - bottleHeight) > 5) {
        issues.push('❌ 遮罩尺寸与瓶子尺寸不一致');
        
        
      }
    }
    
    // 检查液体层是否使用正确的缩放
    const expectedLiquidWidth = bottleWidth * 0.8;
    liquidScales.forEach((liquid, index) => {
      if (Math.abs(liquid.侧面.显示宽度 - expectedLiquidWidth) > 2) {
        issues.push(`❌ 液体层${index}宽度不正确 (期望: ${expectedLiquidWidth}, 实际: ${liquid.侧面.显示宽度})`);
      }
      
      if (Math.abs(liquid.侧面.显示高度 - this.waterHeight) > 2) {
        issues.push(`❌ 液体层${index}高度不正确 (期望: ${this.waterHeight}, 实际: ${liquid.侧面.显示高度})`);
      }
    });
    
    // 6. 输出诊断结果
    if (issues.length === 0) {
      
    } else {
      
      issues.forEach((issue, index) => {
        
      });
    }
    
    // 7. 提供修复建议
    
    
    
    
    
    return {
      基础信息: scaleInfo,
      瓶子缩放: bottleScales,
      液体缩放: liquidScales,
      遮罩缩放: maskScales,
      问题列表: issues,
      修复方法: {
        自动修复: () => this.fixScaleSync(),
        调试详情: () => this.debugScaleValues(),
        验证一致性: () => this.validateScaleConsistency()
      }
    };
  }

  /**
   * 🔧 修复缩放同步问题
   * 确保瓶子、液体、遮罩使用完全相同的缩放逻辑
   */
  public fixScaleSync() {
    
    
    try {
      // 获取当前瓶身的实际显示尺寸作为基准
      const targetWidth = this.bottleShape?.displayWidth || this.bottleWidth;
      const targetHeight = this.bottleShape?.displayHeight || this.bottleHeight;
      
      
      
      // 1. 同步瓶子组件
      if (this.bottleSurface) {
        this.bottleSurface.setDisplaySize(targetWidth, targetHeight);
      }
      if (this.bottleHighlight) {
        this.bottleHighlight.setDisplaySize(targetWidth, targetHeight);
      }
      
      // 2. 重新计算水层高度
      const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
      this.waterHeight = (targetHeight - bottomOffset) / this.maxColors;
      
      // 3. 同步液体层
      this.liquidStacks.forEach((stack, index) => {
        const liquidWidth = targetWidth * 0.8;
        
        // 更新侧面
        stack.layers.side.setDisplaySize(liquidWidth, this.waterHeight);
        
        // 使用间距修正处理素材凹陷
        const baseY = targetHeight - bottomOffset;
        const stackBottom = baseY - (this.waterHeight + this.liquidLayerSpacing) * index;
        const stackTop = stackBottom - this.waterHeight;
        const centerY = (stackBottom + stackTop) / 2;
        
        
        
        stack.layers.side.setPosition(targetWidth / 2, centerY);
        
        // 更新顶部图片（如果存在）
        if (stack.layers.top) {
          // 使用统一的scale，保持原始宽高比
          const scale = liquidWidth / stack.layers.top.width;
          stack.layers.top.setScale(scale);
          const topY = centerY - this.waterHeight / 2 + this.liquidManager.getTopImageSpacing();
          stack.layers.top.setPosition(targetWidth / 2, topY);
          
        }
      });
      
      // 4. 同步遮罩
      if (this.maskImage) {
        this.maskImage.setDisplaySize(targetWidth, targetHeight);
        
        // 重新创建位图遮罩
        if (this.bottleMask) {
          this.bottleMask.destroy();
        }
        this.bottleMask = this.maskImage.createBitmapMask();
        this.setMask(this.bottleMask);
      } else if (this.maskShape) {
        // 重新创建几何遮罩以匹配新尺寸
        this.maskShape.destroy();
        this.createGeometryMask();
      }
      
      // 5. 更新显示缩放比例
      this.displayScale = targetWidth / this.bottleWidth;
      
      // 6. 同步向后兼容的waters数组
      this.waters.forEach((water, index) => {
        water.setDisplaySize(targetWidth * 0.8, this.waterHeight);
        const y = targetHeight - bottomOffset - this.waterHeight * (index + 1) + this.waterHeight / 2;
        water.setPosition(targetWidth / 2, y);
      });
      
      
      
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 🐛 调试缩放计算过程
   * 显示详细的缩放计算步骤
   */
  public debugScaleValues() {
    return this.debugUtils.debugScaleValues();
  }

  /**
   * ✅ 验证缩放一致性
   * 快速检查所有组件是否使用相同的缩放
   */
  public validateScaleConsistency(): boolean {
    
    
    const tolerance = 2; // 允许2像素的误差
    let isConsistent = true;
    
    // 获取基准尺寸
    const baseWidth = this.bottleShape?.displayWidth || this.bottleWidth;
    const baseHeight = this.bottleShape?.displayHeight || this.bottleHeight;
    
    // 检查瓶子组件
    if (this.bottleSurface &&
        (Math.abs(this.bottleSurface.displayWidth - baseWidth) > tolerance ||
         Math.abs(this.bottleSurface.displayHeight - baseHeight) > tolerance)) {
      
      isConsistent = false;
    }
    
    if (this.bottleHighlight &&
        (Math.abs(this.bottleHighlight.displayWidth - baseWidth) > tolerance ||
         Math.abs(this.bottleHighlight.displayHeight - baseHeight) > tolerance)) {
      
      isConsistent = false;
    }
    
    // 检查遮罩
    if (this.maskImage &&
        (Math.abs(this.maskImage.displayWidth - baseWidth) > tolerance ||
         Math.abs(this.maskImage.displayHeight - baseHeight) > tolerance)) {
      
      isConsistent = false;
    }
    
    // 检查液体层
    const expectedLiquidWidth = baseWidth * 0.8;
    this.liquidStacks.forEach((stack, index) => {
      if (Math.abs(stack.layers.side.displayWidth - expectedLiquidWidth) > tolerance) {
        
        isConsistent = false;
      }
      
      if (Math.abs(stack.layers.side.displayHeight - this.waterHeight) > tolerance) {
        
        isConsistent = false;
      }
    });
    
    if (isConsistent) {
      
    } else {
      
    }
    
    return isConsistent;
  }
  /**
   * 调试top图片资源的专用方法
   * 检查top图片的加载、显示和尺寸状态
   */
  public debugTopImages() {
    

    // 检查每个液体层的side图片 - 简化版本
    this.liquidStacks.forEach((stack, index) => {
      const { color, layers } = stack;
      const { side } = layers;
      

      // 检查资源映射
      const assets = colorToAssetMapping[color];

      // 检查纹理是否已加载
      if (side && assets?.side) {
        const textureExists = this.scene.textures.exists(assets.side);
      }
    });

    // 检查容器中的所有子对象
    
    this.list.forEach((child, index) => {
      if (child instanceof Phaser.GameObjects.Image) {
        
      }
    });

    return {
      totalLiquidStacks: this.liquidStacks.length,
      sideImagesCount: this.liquidStacks.filter(stack => stack.layers.side).length,
      visibleSideImages: this.liquidStacks.filter(stack => stack.layers.side?.visible).length,
      sideImageDetails: this.liquidStacks.map((stack, index) => ({
        index,
        color: stack.color,
        hasSide: !!stack.layers.side,
        sideVisible: stack.layers.side?.visible,
        sideAlpha: stack.layers.side?.alpha,
        sideDepth: stack.layers.side?.depth
      }))
    };
  }

  /**
   * 强制显示所有液体图片的调试方法 - 简化版本
   */
  public forceShowLiquidImages() {
    return this.forceShowLiquidImagesDebug();
  }

  /**
   * 检查液体图片资源加载状态 - 简化版本
   */
  public checkLiquidImageResources() {
    
    
    const results = {
      allColorsChecked: [] as any[],
      loadedResources: [] as string[],
      missingResources: [] as string[],
      textureManagerStatus: {} as any
    };

    // 检查所有颜色的side资源
    Object.entries(colorToAssetMapping).forEach(([color, assets]) => {
      const sideKey = assets.side;
      const sidePath = AssetPaths[sideKey];
      const textureExists = this.scene.textures.exists(sideKey);
      
      results.allColorsChecked.push({
        color,
        sideKey,
        sidePath,
        textureExists
      });

      if (textureExists) {
        results.loadedResources.push(sideKey);
      } else {
        results.missingResources.push(sideKey);
      }

      results.textureManagerStatus[sideKey] = {
        exists: textureExists,
        inList: !!(this.scene.textures.list as any)[sideKey]
      };
    });

    
    return results;
  }

  /**
   * 调试方法：强制显示液体图片 - 简化版本
   * 用于测试液体图片的可见性
   */
  public forceShowLiquidImagesDebug() {
    
    
    this.liquidStacks.forEach((stack, index) => {
      const { side, top } = stack.layers;
      if (side) {
        // 强制设置可见性和属性
        side.setVisible(true);
        side.setAlpha(1);
        side.setDepth(10);
        
        // 使用间距修正处理素材凹陷
        const x = this.bottleWidth / 2;
        const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
        const baseY = this.bottleHeight - bottomOffset;
        const stackBottom = baseY - (this.waterHeight + this.liquidLayerSpacing) * index;
        const stackTop = stackBottom - this.waterHeight;
        const centerY = (stackBottom + stackTop) / 2;
        
        
        
        side.setPosition(x, centerY);
        side.setDisplaySize(this.bottleWidth * 0.8, this.waterHeight);
        
      }
      
      // 处理顶部图片（如果存在）
      if (top) {
        top.setVisible(true);
        top.setAlpha(1);
        top.setDepth(5);
        
        const x = this.bottleWidth / 2;
        const bottomOffset = this.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
        const baseY = this.bottleHeight - bottomOffset;
        const stackBottom = baseY - (this.waterHeight + this.liquidLayerSpacing) * index;
        const stackTop = stackBottom - this.waterHeight;
        const centerY = (stackBottom + stackTop) / 2;
        const topY = centerY - this.waterHeight / 2 + this.liquidManager.getTopImageSpacing();
        
        top.setPosition(x, topY);
        // 使用统一的scale，保持原始宽高比
        const scale = (this.bottleWidth * 0.8) / top.width;
        top.setScale(scale);
        
      }
    });
    
    return this;
  }

  /**
   * 🧪 简化的视觉变化测试
   */
  public testVisualChange(): void {
    
    
    
    // 记录原始位置
    const originalPositions = this.liquidStacks.map((stack, index) => ({
      index,
      color: stack.color,
      originalY: stack.layers.side.y
    }));
    
    
    originalPositions.forEach(pos => {
      
    });
    
    // 应用一个明显的测试变化（比-500更小但仍然明显）
    const testSpacing = -50; // 使用-50像素进行测试
    
    
    const originalSpacing = this.liquidLayerSpacing;
    this.liquidManager.liquidLayerSpacingValue = testSpacing;
    this.liquidManager.updateLiquidPositions();
    
    // 记录新位置
    const newPositions = this.liquidStacks.map((stack, index) => ({
      index,
      color: stack.color,
      newY: stack.layers.side.y,
      originalY: originalPositions[index].originalY,
      change: stack.layers.side.y - originalPositions[index].originalY
    }));
    
    
    newPositions.forEach(pos => {
      
    });
    
    // 检查是否有实际的视觉变化
    const hasVisualChange = newPositions.some(pos => Math.abs(pos.change) > 1);
    
    
    if (!hasVisualChange) {
      
      
      
      
      
    } else {
      
    }
    
    // 恢复原始间距
    this.liquidManager.liquidLayerSpacingValue = originalSpacing;
    this.liquidManager.updateLiquidPositions();
    
    
    
  }

  // 遮罩相关属性的访问器，保持向后兼容性
  get bottleMask(): Phaser.Display.Masks.BitmapMask | null {
    return this.maskManager.bottleMask;
  }

  set bottleMask(value: Phaser.Display.Masks.BitmapMask | null) {
    this.maskManager.bottleMask = value;
  }

  get maskImage(): Phaser.GameObjects.Image | null {
    return this.maskManager.maskImage;
  }

  set maskImage(value: Phaser.GameObjects.Image | null) {
    this.maskManager.maskImage = value;
  }

  get maskShape(): Phaser.GameObjects.Graphics | null {
    return this.maskManager.maskShape;
  }

  set maskShape(value: Phaser.GameObjects.Graphics | null) {
    this.maskManager.maskShape = value;
  }

  // 液体相关属性的访问器，保持向后兼容性
  get liquidStacks(): LiquidStack[] {
    return this.liquidManager.liquidStacks;
  }

  set liquidStacks(value: LiquidStack[]) {
    this.liquidManager.liquidStacks = value;
  }

  get waters(): GameObjects.Image[] {
    return this.liquidManager.waters;
  }

  set waters(value: GameObjects.Image[]) {
    this.liquidManager.waters = value;
  }

  get liquidLayerSpacing(): number {
    return this.liquidManager.liquidLayerSpacingValue;
  }

  set liquidLayerSpacing(value: number) {
    this.liquidManager.liquidLayerSpacingValue = value;
  }

}
