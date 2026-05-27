/**
 * UI组件
 *
 * 负责管理游戏中的各种UI元素
 * 包括标题、星星、按钮、产品信息等
 * 使用新的统一配置系统
 *
 * @author 开发者
 * @date 2025-09-03 (更新使用新配置系统)
 */

import { Scene, GameObjects } from 'phaser';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { AssetManager } from '../managers/AssetManager';
import { EventBus } from '../EventBus';
import { ScreenOrientation } from '../types/GameTypes';
import {
  getElementConfig,
  getCurrentLayoutConfig,
  getAnimationConfig
} from '../config/ui-layout-config';
import {
  applyLayoutConfig,
  applyResponsiveLayout
} from '../config/layout-utils';
import {
  LayoutConfigIntegration,
  UI_ELEMENT_KEY_MAPPING
} from '../config/layout-config-integration';
import download from '../scenes/constants/download';
import { getBoardOffset } from '../config/progressive-render-config';

/**
 * UI元素类型枚举
 */
export enum UIElementType {
  TITLE = 'title',
  STAR_BOARD = 'star-board',
  PRODUCT_INFO = 'product-info',
  JUMP_BUTTON = 'jump-button',
  FINGER_GUIDE = 'finger-guide'
}

/**
 * 标题类型枚举
 */
export enum TitleType {
  LEVEL1 = 'level1',
  TRANSITION = 'transition',
  LEVEL2 = 'level2'
}

/**
 * UI元素配置接口
 */
export interface UIElementConfig {
  type: UIElementType;
  visible: boolean;
  interactive: boolean;
  depth: number;
  animationConfig?: {
    entrance?: boolean;
    duration?: number;
    delay?: number;
  };
}

/**
 * 星星显示板配置
 * 支持"⭐[分数]"格式显示
 */
// 导入配置类型，替换本地定义
import { StarBoardConfig } from '../config/layout-types';

/**
 * 星星显示板完整配置接口
 */
export interface StarBoardElementConfig extends UIElementConfig {
  // 基础配置
  initialStars: number;
  maxStars: number;
  showScore: boolean;
  initialScore?: number;
  
  // 星星配置
  starScale: number;
  starSpacing?: number;
  
  // 分数文本配置
  scoreTextStyle: {
    fontSize: string;
    fontFamily: string;
    color: string;
    fontStyle?: string;
    fontWeight?: string;
  };
  
  // 布局配置
  spacing: number;
  textOffset: {
    x: number;
    y: number;
  };
}

/**
 * 手指引导配置
 */
export interface FingerGuideConfig extends UIElementConfig {
  targetPosition: { x: number; y: number };
  pulseAnimation: boolean;
  autoHide: boolean;
  hideDelay?: number;
}

/**
 * UI事件接口
 */
export interface UIEvent {
  type: 'click' | 'animationComplete' | 'stateChange';
  element: UIElementType;
  data?: any;
}

/**
 * 基础UI元素类
 */
abstract class BaseUIElement extends GameObjects.Container {
  protected layoutManager: LayoutManager;
  protected assetManager: AssetManager;
  protected config: UIElementConfig;
  protected isAnimating: boolean = false;
  protected eventListeners: Map<string, Function[]> = new Map();
  protected isResponsive: boolean = true;
  private orientationListener?: Function;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, 0, 0);
    
    this.config = config;
    this.layoutManager = LayoutManager.getInstance();
    this.assetManager = AssetManager.getInstance();
    
    this.setDepth(config.depth);
    this.setVisible(config.visible);
    
    scene.add.existing(this);
    
    // 延迟初始化，让子类完成设置后再调用
    
    // 使用微任务确保子类构造函数完成
    Promise.resolve().then(() => {
      this.initialize();
    });
    
    // 注册方向变化监听
    if (this.isResponsive) {
      this.registerOrientationListener();
    }
  }

  /**
   * 初始化方法 - 确保子类完全构造完成后调用
   */
  private initialize(): void {
    this.setupElement();
    
    if (this.config.animationConfig?.entrance) {
      this.playEntranceAnimation();
    }
  }

  protected abstract setupElement(): void;

  protected playEntranceAnimation(): void {
    if (this.isAnimating) return;
    
    this.isAnimating = true;
    const duration = this.config.animationConfig?.duration || 500;
    const delay = this.config.animationConfig?.delay || 0;
    
    // 获取配置的目标scale值
    let targetScale = 1; // 默认值
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const elementConfig = getElementConfig(configName, isLandscape);
      
      if (elementConfig && elementConfig.scale !== undefined) {
        targetScale = typeof elementConfig.scale === 'number'
          ? elementConfig.scale
          : elementConfig.scale.x || elementConfig.scale.y || targetScale;
        
        
      }
    }
    
    this.setAlpha(0);
    this.setScale(1.2);
    
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      scaleX: targetScale,  // 修复：使用配置的scale值
      scaleY: targetScale,  // 修复：使用配置的scale值
      duration: duration,
      delay: delay,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.isAnimating = false;
        this.emitEvent('animationComplete', { type: 'entrance' });
        
      }
    });
  }

  public addEventListener(eventType: string, callback: Function): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  protected emitEvent(eventType: string, data?: any): void {
    if (this.eventListeners.has(eventType)) {
      const callbacks = this.eventListeners.get(eventType)!;
      callbacks.forEach(callback => callback({
        type: eventType,
        element: this.config.type,
        data
      } as UIEvent));
    }
  }

  /**
   * 注册方向变化监听
   */
  private registerOrientationListener(): void {
    this.orientationListener = (event: any) => {
      this.onOrientationChanged(event.orientation);
    };
    EventBus.on('layout:orientation-changed', this.orientationListener);
  }

  /**
   * 方向变化处理
   * @param newOrientation 新的屏幕方向
   */
  protected onOrientationChanged(newOrientation: ScreenOrientation): void {
    
    this.updateResponsiveLayout(newOrientation);
  }

  /**
   * 响应式布局更新（子类可重写）
   * @param orientation 当前屏幕方向
   */
  protected updateResponsiveLayout(orientation: ScreenOrientation): void {
    // 使用新的配置集成系统
    const elementName = this.getElementConfigName();
    if (elementName) {
      
      const success = LayoutConfigIntegration.applyConfigToElement(this, elementName, orientation);
      if (!success) {
        this.updatePosition();
      } else {
        // 成功应用配置后，确保scale等属性正确
        const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
        const config = getElementConfig(elementName, isLandscape);
        if (config?.scale !== undefined) {
          
        }
      }
    } else {
      // 兼容性：使用原有方法
      this.updatePosition();
    }
  }

  /**
   * 获取元素配置名称（子类可重写）
   * @returns 配置名称
   */
  protected getElementConfigName(): string | null {
    return null;
  }

  /**
   * 位置更新方法（子类必须实现）
   */
  protected abstract updatePosition(): void;

  /**
   * 销毁时清理监听器
   */
  public destroy(): void {
    if (this.orientationListener) {
      EventBus.off('layout:orientation-changed', this.orientationListener);
      this.orientationListener = undefined;
    }
    super.destroy();
  }
}

/**
 * 标题组件
 */
export class TitleElement extends BaseUIElement {
  private titleImage: GameObjects.Image;
  private currentTitleType: TitleType;

  constructor(scene: Scene, titleType: TitleType, config: UIElementConfig) {
    super(scene, config);
    
    
    // 验证 titleType 参数
    if (!titleType) {
      this.currentTitleType = TitleType.LEVEL1;
    } else if (!Object.values(TitleType).includes(titleType)) {
      this.currentTitleType = TitleType.LEVEL1;
    } else {
      this.currentTitleType = titleType;
    }
    
    
  }

  protected setupElement(): void {
    this.updatePosition();
    this.createTitleImage();
    
    // 应用完整的配置（包括scale）
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config) {
        // 应用scale属性
        if (config.scale !== undefined) {
          
          if (typeof config.scale === 'number') {
            this.setScale(config.scale);
          } else {
            this.setScale(config.scale.x, config.scale.y);
          }
          
        }
        
        // 应用其他配置属性
        if (config.alpha !== undefined) {
          this.setAlpha(config.alpha);
        }
        if (config.rotation !== undefined) {
          this.setRotation(config.rotation);
        }
        if (config.visible !== undefined) {
          this.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          this.setDepth(config.depth);
        }
      }
    }
  }

  protected updatePosition(): void {
    // 首先尝试使用新配置系统
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config?.position) {
        this.setPosition(config.position.x, config.position.y);
        return;
      }
    }

    // 兼容性：使用原有的布局元素映射
    let layoutElement: LayoutElement;
    
    switch (this.currentTitleType) {
      case TitleType.LEVEL1:
        layoutElement = LayoutElement.TITLE_LEVEL1;
        break;
      case TitleType.TRANSITION:
        layoutElement = LayoutElement.TITLE_TRANSITION;
        break;
      case TitleType.LEVEL2:
        layoutElement = LayoutElement.TITLE_LEVEL2;
        break;
      default:
        layoutElement = LayoutElement.TITLE_LEVEL1;
        break;
    }
    
    try {
      const position = this.layoutManager.getElementPosition(layoutElement);
      this.setPosition(position.x, position.y);
    } catch (error) {
      this.setPosition(100, 100);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    switch (this.currentTitleType) {
      case TitleType.LEVEL1:
        return 'title';
      case TitleType.TRANSITION:
        return 'titleTransition';
      case TitleType.LEVEL2:
        return 'titleLevel2';
      default:
        return 'title';
    }
  }

  private createTitleImage(): void {
    
    
    try {
      // 验证 currentTitleType 是否有效
      if (!this.currentTitleType) {
        return;
      }
      
      const imageKey = this.assetManager.getTitleKey(this.currentTitleType);
      
      
      this.titleImage = this.scene.add.image(0, 0, imageKey);
      this.titleImage.setOrigin(0, 0);
      this.add(this.titleImage);
      
      
    } catch (error) {
      // 创建一个占位符文本作为后备方案
      const placeholderText = this.scene.add.text(0, 0, `Title: ${this.currentTitleType}`, {
        fontSize: '32px',
        color: '#000000'
      });
      placeholderText.setOrigin(0, 0);
      this.add(placeholderText);
      
    }
  }

  public changeTitleType(newType: TitleType, animate: boolean = false): void {
    if (newType === this.currentTitleType) return;
    
    this.currentTitleType = newType;
    
    if (animate) {
      this.playTitleChangeAnimation();
    } else {
      this.updateTitleImage();
      this.updatePosition();
    }
  }

  private updateTitleImage(): void {
    const newImageKey = this.assetManager.getTitleKey(this.currentTitleType);
    this.titleImage.setTexture(newImageKey);
  }

  private playTitleChangeAnimation(): void {
    if (this.isAnimating) return;
    
    this.isAnimating = true;
    
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 200,
      ease: 'Power1.easeIn',
      onComplete: () => {
        this.updateTitleImage();
        this.updatePosition();
        
        this.scene.tweens.add({
          targets: this,
          alpha: 1,
          duration: 200,
          ease: 'Power1.easeOut',
          onComplete: () => {
            this.isAnimating = false;
            this.emitEvent('animationComplete', { type: 'titleChange' });
          }
        });
      }
    });
  }
}

/**
 * 星星显示板组件 - 支持填充进度
 */
export class StarBoardElement extends BaseUIElement {
  protected starBoardConfig: StarBoardElementConfig;
  private backgroundImage: GameObjects.Image;
  private starContainers: Phaser.GameObjects.Container[] = [];  // 每颗星星的容器
  private stars: Phaser.GameObjects.Image[] = [];               // 星星边框图片数组
  private fillStars: Phaser.GameObjects.Image[] = [];           // 填充星星图片数组（使用setCrop）
  private fillPercentages: number[] = [0, 0, 0];                // 每颗星星的填充百分比
  private scoreText?: GameObjects.Text;
  private currentStars: number;
  private currentScore: number;
  private boardReference: Phaser.GameObjects.GameObject | null = null;
  private offsetY: number = 100; // 棋盘上方的偏移距离
  
  // 填充相关常量
  private readonly FILL_COLOR = 0xffd736;  // 填充颜色 #ffd736
  
  // 动态星级阈值配置（用于关卡切换）
  private starThresholds: [number, number, number] = [25, 50, 125];
  
  // 跟踪每个星星是否正在执行起伏动画
  private starAnimating: boolean[] = [false, false, false];

  constructor(scene: Scene, config: StarBoardElementConfig) {
    // 构造基础UI配置
    const baseConfig: UIElementConfig = {
      type: config.type,
      visible: config.visible,
      interactive: config.interactive,
      depth: config.depth,
      animationConfig: config.animationConfig
    };
    
    super(scene, baseConfig);
    
    // 保存完整的StarBoard配置
    this.starBoardConfig = {
      ...config,
      // 应用默认值
      maxStars: config.maxStars || 3,  // 默认3颗星
      showScore: config.showScore !== false,
      starScale: config.starScale || 0.8,
      spacing: config.spacing || 35,
      scoreTextStyle: {
        ...config.scoreTextStyle,
        // 确保必要的默认值
        fontSize: config.scoreTextStyle?.fontSize || '28px',
        fontFamily: config.scoreTextStyle?.fontFamily || 'Arial Black',
        color: config.scoreTextStyle?.color || '#000000',
        fontStyle: config.scoreTextStyle?.fontStyle || 'bold',
        fontWeight: config.scoreTextStyle?.fontWeight || 'bold'
      },
      textOffset: config.textOffset || { x: 35, y: -2 }
    };
    
    this.currentStars = 0;  // 初始无星星
    this.currentScore = config.initialScore || 0;
  }

  protected setupElement(): void {
    const position = this.layoutManager.getElementPosition(LayoutElement.STAR_BOARD);
    this.setPosition(position.x, position.y);
    
    this.createStars();
    
    if (this.starBoardConfig.showScore) {
      this.createScoreText();
    }
    
    // 应用居中对齐
    this.centerContent();
  }

  /**
   * 设置棋盘引用，用于相对定位
   * @param board 棋盘对象
   */
  public setBoardReference(board: Phaser.GameObjects.GameObject | null): void {
    this.boardReference = board;
    this.updatePosition();
  }

  /**
   * 公共方法：更新计分板位置（基于棋盘位置）
   * 用于在方向切换时确保位置正确
   */
  public refreshPosition(): void {
    this.updatePosition();
  }

  protected updatePosition(): void {
    const isLandscape = this.scene.scale.isLandscape;

    // 只使用棋盘引用定位，不使用config
    if (this.boardReference) {
      const boardBounds = (this.boardReference as any).getBounds?.();
      if (boardBounds) {
        let centerX = boardBounds.centerX;
        let topY = boardBounds.top;

        // 获取棋盘类型（如果存在getBoardType方法）
        const boardType = (this.boardReference as any).getBoardType?.();

        // 如果是第一关（4x4棋盘）且启用了渐进式渲染，需要减去渐进式偏移
        // 这样计分板的位置基于棋盘的"原始位置"而不是偏移后的位置
        if (boardType === '4x4') {
          const controller = (this.boardReference as any).getProgressiveRenderController?.();
          if (controller?.isEnabled()) {
            const metrics = (this.boardReference as any).metrics;
            if (metrics) {
              const stage = controller.getCurrentStage();
              const progressiveOffset = getBoardOffset(
                stage,
                metrics.cellSize.width,
                metrics.cellSize.height,
                metrics.cellSpacing
              );
              // 减去渐进式偏移，使用棋盘的"原始位置"计算
              // getBounds返回的坐标已包含board.x/y的偏移，所以要完整减去
              centerX -= progressiveOffset.x;
              topY -= progressiveOffset.y;
            }
          }
        }

        // 根据棋盘类型使用不同的偏移量，以适应不同尺寸的棋盘
        const offsetY = 100;
        const y = Math.max(50, topY - offsetY);

        this.setPosition(centerX, y);
      }
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    return 'starBoard';
  }

  protected updateResponsiveLayout(orientation: ScreenOrientation): void {
    // 🔧 修复：先更新其他配置，最后直接设置位置（不使用动画）
    
    // 使用新配置系统获取当前方向的StarBoard配置
    const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('starBoard', isLandscape) as any;
    
    if (config && config.scoreTextStyle) {
      // 更新配置以匹配当前方向
      this.starBoardConfig = {
        ...this.starBoardConfig,
        ...config,
        scoreTextStyle: {
          ...this.starBoardConfig.scoreTextStyle,
          ...config.scoreTextStyle
        },
        textOffset: config.textOffset || this.starBoardConfig.textOffset,
        spacing: config.spacing || this.starBoardConfig.spacing,
        starScale: config.starScale || this.starBoardConfig.starScale
      };
      
      // 应用缩放和深度等非位置属性（同步，不使用动画）
      if (config.scale !== undefined) {
        if (typeof config.scale === 'number') {
          this.setScale(config.scale);
        } else {
          this.setScale(config.scale.x, config.scale.y);
        }
      }
      
      if (config.depth !== undefined) {
        this.setDepth(config.depth);
      }
      
      // 重新创建文本以应用新样式
      if (this.scoreText) {
        this.scoreText.destroy();
        this.createScoreText();
      }
      
      // 重新创建星星以应用新缩放
      if (this.starContainers.length > 0) {
        this.starContainers.forEach(container => container.destroy());
        this.starContainers = [];
        this.stars = [];
        this.fillStars = [];
        this.createStars();
      }
      
      // 重新应用居中对齐
      this.centerContent();
    }
    
    // 🔧 修复：最后直接设置位置（不使用动画），确保位置更新是同步的
    this.updatePosition();
  }

  private repositionStars(spacing: number): void {
    this.starContainers.forEach((container, index) => {
      container.setPosition(index * spacing, 0);
    });
  }

  private createStars(): void {
    const borderKey = this.assetManager.getUIKey('yellow-star');  // 边框星星
    const fillKey = this.assetManager.getUIKey('star-filled');    // 填充星星
    
    // 获取星星配置
    const starScale = this.starBoardConfig.starScale;
    const maxStars = this.starBoardConfig.maxStars;
    
    // 动态计算间距：先创建一个临时星星来获取实际尺寸
    const tempStar = this.scene.add.image(0, 0, borderKey);
    tempStar.setScale(starScale);
    const starWidth = tempStar.displayWidth;
    const starHeight = tempStar.displayHeight;
    tempStar.destroy();
    
    // 间距 = 星星宽度 * 30%
    const spacing = starWidth * 0.3;
    
    
    for (let i = 0; i < maxStars; i++) {
      const starContainer = this.scene.add.container(0, 0);
      
      // 1. 创建填充星星（底层，使用setCrop）
      const fillStar = this.scene.add.image(0, 0, fillKey);
      fillStar.setScale(starScale);
      fillStar.setOrigin(0.5, 1);  // 锚点在底部中心
      fillStar.setDepth(1);
      
      // 获取原始纹理尺寸（用于setCrop）
      const originalWidth = fillStar.width;
      const originalHeight = fillStar.height;
      
      // 计算显示高度（用于调整fillStar位置，使其视觉中心与边框对齐）
      const displayHeight = originalHeight * starScale;
      
      // 调整fillStar的y坐标，使其视觉中心与starBorder对齐
      // 由于fillStar的锚点在底部(0.5,1)，需要向下偏移显示高度的一半
      fillStar.y = displayHeight / 2;
      
      // 初始化：完全裁剪（0%填充）
      // ✅ 修复：setCrop 必须使用原始纹理尺寸，而不是缩放后的显示尺寸
      fillStar.setCrop(0, originalHeight, originalWidth, 0);  // cropHeight=0
      
      // 2. 创建边框星星（顶层，完整显示，保持默认锚点）
      const starBorder = this.scene.add.image(0, 0, borderKey);
      starBorder.setScale(starScale);
      // 不设置origin，使用默认的(0.5, 0.5)
      starBorder.setDepth(2);
      
      // 3. 添加到容器：填充在下，边框在上
      starContainer.add(fillStar);
      starContainer.add(starBorder);
      
      // 4. 计算位置（使用显示宽度）
      const displayWidth = originalWidth * starScale;
      const x = i * (displayWidth + spacing);
      starContainer.setPosition(x, 0);
      
      // 5. 添加到主容器
      this.add(starContainer);
      
      // 保存引用
      this.stars.push(starBorder);
      this.fillStars.push(fillStar);
      this.starContainers.push(starContainer);
    }
    
    // 应用居中对齐
    this.centerContent();
  }

  private createScoreText(): void {
    // 计算所有星星的总宽度
    if (this.stars.length === 0) {
      return;
    }
    
    const starWidth = this.stars[0].displayWidth;
    const spacing = starWidth * 0.3;
    const maxStars = this.starBoardConfig.maxStars;
    
    // 总宽度 = (星星数量 * 星星宽度) + ((星星数量-1) * 间距)
    const totalStarsWidth = (maxStars * starWidth) + ((maxStars - 1) * spacing);
    
    // 文字位置 = 星星总宽度 + (星星宽度 * 20% 作为间距)
    const textX = totalStarsWidth + (starWidth * 0.2);
    const textY = 0;  // 与星星垂直居中对齐
    
    const textStyle = this.starBoardConfig.scoreTextStyle;
    
    this.scoreText = this.scene.add.text(
      textX,
      textY,
      this.currentScore.toString(),
      {
        fontFamily: textStyle.fontFamily,
        fontSize: textStyle.fontSize,
        color: textStyle.color,
        fontStyle: textStyle.fontStyle
      }
    );
    
    this.scoreText.setOrigin(0, 0.5);
    this.add(this.scoreText);
    
    
  }

  /**
   * 计算整体内容的总宽度并应用居中偏移
   * 使所有元素相对于Container中心(0,0)对称排列
   */
  private centerContent(): void {
    if (this.stars.length === 0 || !this.scoreText) return;
    
    // 计算星星的总宽度
    const starWidth = this.stars[0].displayWidth;
    const spacing = starWidth * 0.3;
    const maxStars = 3;
    const totalStarsWidth = (maxStars * starWidth) + ((maxStars - 1) * spacing);
    
    // 计算分数文字的总宽度（包括与星星的间距）
    const textGap = starWidth * 0.2;
    const scoreTextWidth = this.scoreText.displayWidth;
    
    // 总宽度 = 星星总宽 + 间距 + 文字宽度
    const totalWidth = totalStarsWidth + textGap + scoreTextWidth;
    
    // 计算左偏移量（使内容中心对齐到Container的(0,0)）
    // 整个内容的左边缘应该在 -totalWidth/2 位置
    const offsetX = -totalWidth / 2;
    
    // 重新定位所有星星Container，使第一个星星从 offsetX 开始
    this.starContainers.forEach((starContainer, index) => {
      const x = offsetX + index * (starWidth + spacing);
      starContainer.setPosition(x, 0);
    });
    
    // 重新定位分数文字，使其在星星后面
    const scoreTextX = offsetX + totalStarsWidth + textGap;
    this.scoreText.setPosition(scoreTextX, 0);
  }

  public updateStars(newStarCount: number, animate: boolean = false): void {
    // 限制星星数量在0-maxStars范围内
    const clampedStarCount = Math.max(0, Math.min(newStarCount, this.starBoardConfig.maxStars));
    const oldStars = this.currentStars;
    this.currentStars = clampedStarCount;
    
    
    // 星星数量变化时更新所有填充状态
    this.updateAllStarFills(this.currentScore, animate);
  }

  public updateScore(newScore: number, animate: boolean = true): void {
    const oldScore = this.currentScore;
    this.currentScore = newScore;
    
    // 只要分数发生变化且有scoreText，就使用动画
    if (this.scoreText && oldScore !== newScore) {
      if (animate) {
        this.playScoreUpdateAnimation(oldScore);
      } else {
        // 即使 animate=false，也使用快速动画而不是直接更新
        this.playScoreUpdateAnimation(oldScore);
      }
    } else if (this.scoreText) {
      // 分数没变化时直接设置
      this.scoreText.setText(newScore.toString());
    }
    
    // 更新星星填充
    this.updateAllStarFills(newScore, animate);
    
    // ✅ 已删除重复的事件触发
    // UI组件只负责显示，不应触发业务事件
    // scoreUpdated 事件由 GameState 统一触发，避免事件循环
  }

  /**
   * 计算星星填充百分比
   */
  private calculateStarFillPercentage(starIndex: number, score: number): number {
    // 确定该星星的分数范围
    const minScore = starIndex === 0 ? 0 : this.starThresholds[starIndex - 1];
    const maxScore = this.starThresholds[starIndex];
    
    // 计算填充百分比
    if (score < minScore) {
        return 0;
    }
    if (score >= maxScore) {
        return 100;
    }
    
    const percentage = ((score - minScore) / (maxScore - minScore)) * 100;
    
    return percentage;
  }

  /**
   * 更新单颗星星的填充
   * 使用起伏动画增强视觉反馈
   */
  private updateStarFill(starIndex: number, percentage: number, animate: boolean = true): void {
    if (starIndex < 0 || starIndex >= this.fillStars.length) return;
    
    // 限制百分比在0-100范围内
    percentage = Math.max(0, Math.min(100, percentage));
    
    const oldPercentage = this.fillPercentages[starIndex];
    
    // 无动画时直接更新
    if (!animate) {
      this.fillPercentages[starIndex] = percentage;
      this.drawStarFill(starIndex, percentage);
      return;
    }
    
    // ✅ 如果该星星正在执行动画，跳过新的动画创建
    if (this.starAnimating[starIndex]) {
      return;
    }
    
    // ✅ 在动画开始前更新 fillPercentages，确保记录最新值
    this.fillPercentages[starIndex] = percentage;
    
    // 只有当填充增加时才使用起伏效果
    if (percentage > oldPercentage) {
      // 计算超过目标的峰值
      // 低于20%时使用更大的起伏幅度(40%)，让低进度时动画更明显
      // 高于20%时使用常规起伏幅度(20%)
      const overshootAmount = percentage < 20 ? 40 : 20;
      const overshoot = Math.min(percentage + overshootAmount, 100);
      
      // ✅ 标记为正在动画
      this.starAnimating[starIndex] = true;
      
      // 第一阶段：快速增加到峰值
      this.scene.tweens.addCounter({
        from: oldPercentage,
        to: overshoot,
        duration: 150,
        ease: 'Power2.easeOut',
        onUpdate: (tween) => {
          const value = tween.getValue();
          if (value !== null) {
            this.drawStarFill(starIndex, value);
          }
        },
        onComplete: () => {
          // 第二阶段：回落到实际值
          this.scene.tweens.addCounter({
            from: overshoot,
            to: percentage,
            duration: 200,
            ease: 'Back.easeOut',
            onUpdate: (tween) => {
              const value = tween.getValue();
              if (value !== null) {
                this.drawStarFill(starIndex, value);
              }
            },
            onComplete: () => {
              // ✅ 动画完成，解除标记
              this.starAnimating[starIndex] = false;
              
              // 检查是否达到100%
              if (percentage >= 100 && oldPercentage < 100) {
                this.triggerStarFullEffect(starIndex);
              }
            }
          });
        }
      });
    } else {
      // 填充减少时使用普通动画
      // ✅ 标记为正在动画
      this.starAnimating[starIndex] = true;
      
      this.scene.tweens.addCounter({
        from: oldPercentage,
        to: percentage,
        duration: 300,
        ease: 'Power2.easeOut',
        onUpdate: (tween) => {
          const value = tween.getValue();
          if (value !== null) {
            this.drawStarFill(starIndex, value);
          }
        },
        onComplete: () => {
          // ✅ 动画完成，解除标记
          this.starAnimating[starIndex] = false;
        }
      });
    }
  }

  /**
   * 绘制星星填充 - 使用setCrop
   */
  private drawStarFill(starIndex: number, percentage: number): void {
    if (starIndex < 0 || starIndex >= this.fillStars.length) return;
    
    const fillStar = this.fillStars[starIndex];
    
    // 获取原始纹理尺寸
    const originalWidth = fillStar.width;
    const originalHeight = fillStar.height;
    
    // 将游戏进度（0-100）映射到视觉有效区间（10-90）
    // 映射公式：视觉填充高度 = 10 + (游戏进度百分比 × 0.8)
    const visualPercentage = 20 + (percentage * 0.5);
    
    // ✅ 修复：计算裁剪区域时使用原始纹理尺寸，而不是缩放后的显示尺寸
    // cropY从originalHeight减小到0（从底部向上显示）
    const cropY = originalHeight * (1 - visualPercentage / 100);
    const cropHeight = originalHeight * (visualPercentage / 100);
    
    // 应用裁剪：从cropY开始，高度为cropHeight
    // setCrop 参数必须使用原始纹理坐标系统
    fillStar.setCrop(0, cropY, originalWidth, cropHeight);
  }

  /**
   * 触发满星效果
   */
  private triggerStarFullEffect(starIndex: number): void {
    if (starIndex >= this.starContainers.length) return;
    
    const starContainer = this.starContainers[starIndex];
    const starBorder = starContainer.list[0] as Phaser.GameObjects.Image;  // 第一个元素是边框
    
    // 创建幽灵星星（使用yellow-star边框图片）
    const ghostStar = this.scene.add.image(
      starContainer.x + this.x,
      starContainer.y + this.y,
      this.assetManager.getUIKey('yellow-star')
    );
    ghostStar.setOrigin(0.5, 0.5);
    ghostStar.setScale(starBorder.scaleX);
    ghostStar.setTint(this.FILL_COLOR);
    ghostStar.setDepth(this.depth + 10);
    
    // 放大淡出动画
    this.scene.tweens.add({
      targets: ghostStar,
      scale: starBorder.scaleX * 1.8,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        ghostStar.destroy();
      }
    });
  }

  /**
   * 更新所有星星的填充
   */
  private updateAllStarFills(score: number, animate: boolean = true): void {
    for (let i = 0; i < this.starBoardConfig.maxStars; i++) {
      const percentage = this.calculateStarFillPercentage(i, score);
      this.updateStarFill(i, percentage, animate);
    }
  }

  /**
   * 获取下一个未满的星星索引
   */
  public getNextUnfilledStarIndex(): number {
    for (let i = 0; i < this.fillPercentages.length; i++) {
      if (this.fillPercentages[i] < 100) {
        return i;
      }
    }
    return this.fillPercentages.length - 1; // 如果都满了，返回最后一颗
  }

  /**
   * 播放粒子飞向星星的动画（多个粒子从格子附近飞向星星）
   * @param sourceX 起始X坐标（格子中心世界坐标）
   * @param sourceY 起始Y坐标（格子中心世界坐标）
   * @param targetStarIndex 目标星星索引
   * @param particleCount 粒子数量（对应得分）
   * @param onComplete 粒子到达后的回调函数
   */
  public playParticleToStar(
    sourceX: number,
    sourceY: number,
    targetStarIndex: number,
    particleCount: number,
    onComplete?: () => void
  ): void {
    if (targetStarIndex >= this.starContainers.length) return;
    
    // 获取目标星星的世界位置
    const starWorldPos = this.getStarWorldPosition(targetStarIndex);
    if (!starWorldPos) return;
    
    // 粒子数量由参数传入（1分 = 1个粒子）
    
    for (let i = 0; i < particleCount; i++) {
      // 所有粒子从格子中心位置创建
      const particle = this.scene.add.image(
        sourceX,
        sourceY,
        'yellow-star'
      );
      
      // 初始粒子大小
      const initialScale = Phaser.Math.FloatBetween(0.5, 0.7);
      particle.setScale(initialScale);
      particle.setDepth(2000);
      particle.setAlpha(1); // 立即显示，不需要淡入
      
      // 添加发光效果（金黄色）
      particle.setTint(0xFFD700);
      
      // 计算随机爆发方向和距离
      const angle = Math.random() * Math.PI * 2; // 随机角度
      
      // 动态调整爆发半径：根据粒子数量增大分布范围，避免粒子密集
      const baseMinRadius = 60;
      const baseMaxRadius = 100;
      
      // 粒子越多，半径越大（每个粒子增加约1.6像素）
      const radiusBonus = Math.min(120, particleCount * 1.6);  // 最多增加120像素
      
      const minRadius = baseMinRadius + radiusBonus * 0.5;  // 最小半径也增长，但增幅较小
      const maxRadius = baseMaxRadius + radiusBonus;
      
      const distance = Phaser.Math.Between(
        Math.floor(minRadius),
        Math.floor(maxRadius)
      ); // 动态爆发距离
      const burstX = sourceX + Math.cos(angle) * distance;
      const burstY = sourceY + Math.sin(angle) * distance;
      
      // 阶段1：向四周爆发散开（0-300ms，所有粒子同时开始）
      this.scene.tweens.add({
        targets: particle,
        x: burstX,
        y: burstY,
        scale: initialScale * 1.2, // 稍微放大
        duration: 300,
        ease: 'Cubic.easeOut', // 快速扩散后减速
      });
      
      // 阶段2：从散开位置飞向星星（300-800ms）
      this.scene.tweens.add({
        targets: particle,
        x: starWorldPos.x,
        y: starWorldPos.y,
        scale: 0.3, // 恢复较小尺寸
        alpha: 0.9,
        delay: 300, // 等待爆发完成
        duration: 500,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          // 到达星星时的消失动画
          this.scene.tweens.add({
            targets: particle,
            alpha: 0,
            scale: 0.6,
            duration: 100,
            ease: 'Power2.easeOut',
            onComplete: () => {
              particle.destroy();
              
              // 最后一个粒子到达时的处理
              if (i === particleCount - 1) {
                // 移除爆炸效果，避免额外的8个粒子
                
                // 触发回调，通知粒子已到达
                if (onComplete) {
                  onComplete();
                }
              }
            }
          });
        }
      });
      
      // 添加旋转动画（与爆发和飞行同步）
      this.scene.tweens.add({
        targets: particle,
        angle: 360,
        duration: 800, // 匹配总动画时长（300ms爆发 + 500ms飞行）
        ease: 'Linear'
      });
    }
  }
  
  /**
   * 创建星星爆炸效果
   * @param x 爆炸中心X坐标
   * @param y 爆炸中心Y坐标
   */
  private createStarBurstEffect(x: number, y: number): void {
    // 创建8个向外扩散的小星星
    const burstCount = 8;
    for (let i = 0; i < burstCount; i++) {
      const angle = (Math.PI * 2 * i) / burstCount;
      const distance = 40;
      
      const burstParticle = this.scene.add.image(x, y, 'yellow-star');
      burstParticle.setScale(0.15);
      burstParticle.setDepth(2001);
      burstParticle.setTint(0xFFD700);
      burstParticle.setAlpha(1);
      
      // 向外扩散动画
      this.scene.tweens.add({
        targets: burstParticle,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        scale: 0.05,
        alpha: 0,
        duration: 400,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          burstParticle.destroy();
        }
      });
      
      // 旋转
      this.scene.tweens.add({
        targets: burstParticle,
        angle: Phaser.Math.Between(180, 360),
        duration: 400,
        ease: 'Linear'
      });
    }
  }

  /**
   * 获取指定星星的世界坐标
   * @param starIndex 星星索引
   * @returns 星星的世界坐标，如果索引无效则返回null
   */
  public getStarWorldPosition(starIndex: number): { x: number; y: number } | null {
    if (starIndex < 0 || starIndex >= this.starContainers.length) {
      return null;
    }
    
    const starContainer = this.starContainers[starIndex];
    // 计算世界坐标：容器位置 + 星星在容器中的相对位置
    return {
      x: this.x + starContainer.x,
      y: this.y + starContainer.y
    };
  }

  private playStarUpdateAnimation(oldStars: number): void {
    if (this.isAnimating) return;
    
    this.isAnimating = true;
    
    // 放大缩小动画
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 300,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.isAnimating = false;
        this.emitEvent('animationComplete', { type: 'starUpdate', oldStars });
      }
    });
  }

  private playScoreUpdateAnimation(oldScore: number): void {
    if (!this.scoreText) return;
    
    // 1. 缩放跳动动画
    this.scene.tweens.add({
      targets: this.scoreText,
      scale: { from: 1.0, to: 1.2 },
      duration: 100,
      yoyo: true,
      ease: 'Cubic.easeOut'
    });
    
    // 2. 数字平滑递增动画
    const diff = this.currentScore - oldScore;
    
    // 根据分数差异动态调整动画时长，让变化更平滑
    // 小变化（1-10分）：300ms
    // 中等变化（11-50分）：500ms
    // 大变化（>50分）：800ms
    const duration = diff <= 10 ? 300 : (diff <= 50 ? 500 : 800);
    
    this.scene.tweens.addCounter({
      from: oldScore,
      to: this.currentScore,
      duration: duration,
      ease: 'Cubic.easeOut',  // 使用更平滑的缓动函数
      onUpdate: (tween) => {
        const tweenValue = tween.getValue();
        if (tweenValue !== null) {
          const value = Math.floor(tweenValue);
          this.scoreText!.setText(value.toString());
        }
      },
      onComplete: () => {
        // 确保最终显示准确的分数
        this.scoreText!.setText(this.currentScore.toString());
      }
    });
  }
    /**
     * 淡出动画
     * @param duration 动画时长（默认300ms）
     * @param onComplete 完成回调
     */
    public fadeOut(duration: number = 300, onComplete?: () => void): void {
        this.scene.tweens.add({
            targets: this,
            alpha: 0,
            duration: duration,
            ease: 'Power1.easeOut',
            onComplete: () => {
                this.setVisible(false);
                onComplete?.();
            }
        });
    }

    /**
     * 淡入动画
     * @param duration 动画时长（默认300ms）
     * @param delay 延迟时长（默认0ms）
     */
    public fadeIn(duration: number = 300, delay: number = 0): void {
        this.setVisible(true);
        this.setAlpha(0);
        this.scene.tweens.add({
            targets: this,
            alpha: 1,
            duration: duration,
            delay: delay,
            ease: 'Power1.easeIn'
        });
    }

    /**
     * 重置状态（不含动画）
     * 用于关卡切换时重置显示
     */
    public resetState(): void {
        // 重置分数为0
        this.currentScore = 0;
        if (this.scoreText) {
            this.scoreText.setText('0');
        }
        
        // 重置所有星星填充为0%
        this.fillPercentages = [0, 0, 0];
        for (let i = 0; i < this.fillStars.length; i++) {
            this.drawStarFill(i, 0);
        }
        
        // 重置星星数量
        this.currentStars = 0;
        
        // 重置动画状态
        this.starAnimating = [false, false, false];
        
        
    }

    /**
     * 关卡切换动画序列（已废弃，使用updateForLevelTransition代替）
     * @param newBoardReference 新棋盘引用
     * @param onComplete 完成回调
     * @deprecated 使用updateForLevelTransition和fadeIn代替
     */
    public playLevelTransitionAnimation(
        newBoardReference: Phaser.GameObjects.GameObject,
        onComplete?: () => void
    ): void {
        // 1. 淡出
        this.fadeOut(300, () => {
            // 2. 重置状态
            this.resetState();
            
            // 3. 更新棋盘引用和位置
            this.setBoardReference(newBoardReference);
            
            // 4. 淡入
            this.fadeIn(300, 100);
            
            // 5. 完成回调
            if (onComplete) {
                this.scene.time.delayedCall(500, () => {
                    onComplete();
                });
            }
        });
    }

    /**
     * 更新计分板为关卡切换做准备（不使用动画）
     * 在淡出状态下调用此方法来更新配置和位置
     * @param newBoardReference 新棋盘引用
     * @param thresholds 新的星级阈值 [1星, 2星, 3星]
     */
    public updateForLevelTransition(
        newBoardReference: Phaser.GameObjects.GameObject,
        thresholds: [number, number, number]
    ): void {
        // 1. 重置状态
        this.resetState();
        
        // 2. 更新星级阈值
        this.starThresholds = thresholds;
        
        // 3. 更新棋盘引用和位置（这会触发位置重新计算）
        this.setBoardReference(newBoardReference);
        
        
    }

    /**
     * 更新星级阈值配置（用于关卡切换）
     * @param thresholds 新的星级阈值 [1星, 2星, 3星]
     */
    public updateStarThresholds(thresholds: [number, number, number]): void {
        this.starThresholds = thresholds;
        
        // 重新计算当前分数的填充状态
        this.updateAllStarFills(this.currentScore, false);
    }

}

/**
 * 手指引导组件
 */
export class FingerGuideElement extends BaseUIElement {
  protected fingerGuideConfig: FingerGuideConfig;
  private fingerImage: GameObjects.Image;
  private pulseTween?: Phaser.Tweens.Tween;

  constructor(scene: Scene, config: FingerGuideConfig) {
    super(scene, config);
    this.fingerGuideConfig = config;
  }

  protected setupElement(): void {
    this.createFingerImage();
    this.setPosition(this.fingerGuideConfig.targetPosition.x, this.fingerGuideConfig.targetPosition.y);
    
    if (this.fingerGuideConfig.pulseAnimation) {
      this.startPulseAnimation();
    }
    
    if (this.fingerGuideConfig.autoHide && this.fingerGuideConfig.hideDelay) {
      this.scene.time.delayedCall(this.fingerGuideConfig.hideDelay, () => {
        this.hide(true);
      });
    }
  }

  protected updatePosition(): void {
    // FingerGuide使用配置中的targetPosition，不使用LayoutManager
    this.setPosition(this.fingerGuideConfig.targetPosition.x, this.fingerGuideConfig.targetPosition.y);
  }

  private createFingerImage(): void {
    const fingerKey = this.assetManager.getUIKey('finger');
    this.fingerImage = this.scene.add.image(0, 0, fingerKey);
    this.fingerImage.setOrigin(0, 0);
    this.add(this.fingerImage);
  }

  private startPulseAnimation(): void {
    this.pulseTween = this.scene.tweens.add({
      targets: this.fingerImage,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Power1.easeInOut'
    });
  }

  public moveToPosition(newPosition: { x: number; y: number }, animate: boolean = false): void {
    this.fingerGuideConfig.targetPosition = newPosition;
    
    if (animate) {
      this.scene.tweens.add({
        targets: this,
        x: newPosition.x,
        y: newPosition.y,
        duration: 500,
        ease: 'Power2.easeInOut'
      });
    } else {
      this.setPosition(newPosition.x, newPosition.y);
    }
  }

  public hide(animate: boolean = false): void {
    if (this.pulseTween) {
      this.pulseTween.stop();
      this.pulseTween = undefined;
    }
    
    if (animate) {
      this.scene.tweens.add({
        targets: this,
        alpha: 0,
        duration: 300,
        ease: 'Power1.easeOut',
        onComplete: () => {
          this.setVisible(false);
        }
      });
    } else {
      this.setVisible(false);
    }
  }

  public show(animate: boolean = false): void {
    if (animate) {
      this.setAlpha(0);
      this.setVisible(true);
      
      this.scene.tweens.add({
        targets: this,
        alpha: 1,
        duration: 300,
        ease: 'Power1.easeIn',
        onComplete: () => {
          if (this.fingerGuideConfig.pulseAnimation) {
            this.startPulseAnimation();
          }
        }
      });
    } else {
      this.setVisible(true);
      this.setAlpha(1);
      
      if (this.fingerGuideConfig.pulseAnimation) {
        this.startPulseAnimation();
      }
    }
  }
}

/**
 * 交互按钮组件
 */
export class InteractiveButtonElement extends BaseUIElement {
  private buttonImage: GameObjects.Image;
  private isPressed: boolean = false;
  private breatheTween?: Phaser.Tweens.Tween;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, config);
  }

  protected setupElement(): void {
    this.updatePosition();
    this.createButtonImage();
    
    // 应用完整的配置（包括scale）- 这很关键！
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config) {
        // 应用scale属性到Container
        if (config.scale !== undefined) {
          if (typeof config.scale === 'number') {
            this.setScale(config.scale);
          } else {
            this.setScale(config.scale.x, config.scale.y);
          }
        }
        
        // 应用其他配置属性
        if (config.alpha !== undefined) {
          this.setAlpha(config.alpha);
        }
        if (config.rotation !== undefined) {
          this.setRotation(config.rotation);
        }
        if (config.visible !== undefined) {
          this.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          this.setDepth(config.depth);
        }
      }
    }
    
    this.setupInteractions();
    this.startBreatheAnimation();
  }

  protected updatePosition(): void {
    // 使用新配置系统
    const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('interactiveButton', isLandscape);
    
    if (config?.position) {
      this.setPosition(config.position.x, config.position.y);
    } else {
      // 兼容性：使用原有方法
      const position = this.layoutManager.getElementPosition(LayoutElement.JUMP_BUTTON);
      this.setPosition(position.x, position.y);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    return 'interactiveButton';
  }

  private createButtonImage(): void {
    const buttonKey = this.assetManager.getUIKey('button');
    this.buttonImage = this.scene.add.image(0, 0, buttonKey);
    this.buttonImage.setOrigin(0.5, 0.5);  // 设置原点为中心
    this.add(this.buttonImage);
  }

  private startBreatheAnimation(): void {
    this.breatheTween = this.scene.tweens.add({
      targets: this.buttonImage,  // 直接对按钮图片进行动画
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  private setupInteractions(): void {
    if (!this.config.interactive) return;
    
    // 正确设置hitArea：
    // 在Phaser中，hitArea的坐标系是相对于texture左上角，不是origin
    // 即使origin是(0.5,0.5)，hitArea的(0,0)仍然是texture左上角
    const hitAreaScale = 1.1; // 扩大10%以覆盖呼吸动画(1.05倍)
    
    this.buttonImage.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(
        this.buttonImage.width * (1 - hitAreaScale) / 2,  // (1-1.1)/2 = -0.05，居中偏移
        this.buttonImage.height * (1 - hitAreaScale) / 2,
        this.buttonImage.width * hitAreaScale,
        this.buttonImage.height * hitAreaScale
      ),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true
    });
    
    // 由于交互设置在buttonImage上，需要监听buttonImage的事件
    this.buttonImage.on('pointerdown', this.onPointerDown, this);
    this.buttonImage.on('pointerup', this.onPointerUp, this);
    this.buttonImage.on('pointerout', this.onPointerOut, this);
  }

  private onPointerDown(): void {
    this.isPressed = true;
    // 暂停呼吸动画
    if (this.breatheTween) {
      this.breatheTween.pause();
    }
    this.buttonImage.setScale(0.95);  // 对按钮图片进行缩放
    this.buttonImage.setTint(0xdddddd);
  }

  private onPointerUp(): void {
    if (this.isPressed) {
      this.isPressed = false;
      // 恢复呼吸动画
      if (this.breatheTween) {
        this.buttonImage.setScale(1);  // 恢复按钮图片缩放
        this.breatheTween.resume();
      }
      this.buttonImage.clearTint();
      // 直接调用下载函数
      download();
    }
  }

  private onPointerOut(): void {
    this.isPressed = false;
    // 恢复呼吸动画
    if (this.breatheTween) {
      this.buttonImage.setScale(1);  // 恢复按钮图片缩放
      this.breatheTween.resume();
    }
    this.buttonImage.clearTint();
  }

  public destroy(): void {
    if (this.breatheTween) {
      this.breatheTween.stop();
      this.breatheTween = undefined;
    }
    super.destroy();
  }
}

/**
 * 产品信息组件
 */
export class ProductInfoElement extends BaseUIElement {
  private productImage: GameObjects.Image;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, config);
  }

  protected setupElement(): void {
    this.updatePosition();
    this.createProductImage();
    
    // 应用完整的配置（包括scale）
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config) {
        // 应用scale属性到Container
        if (config.scale !== undefined) {
          if (typeof config.scale === 'number') {
            this.setScale(config.scale);
          } else {
            this.setScale(config.scale.x, config.scale.y);
          }
        }
        
        // 应用其他配置属性
        if (config.alpha !== undefined) {
          this.setAlpha(config.alpha);
        }
        if (config.rotation !== undefined) {
          this.setRotation(config.rotation);
        }
        if (config.visible !== undefined) {
          this.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          this.setDepth(config.depth);
        }
      }
    }
    
    // 如果配置为可交互，设置交互性
    if (this.config.interactive) {
      this.setupInteractions();
    }
  }

  protected updatePosition(): void {
    // 使用新配置系统
    const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('productInfo', isLandscape);
    
    if (config?.position) {
      this.setPosition(config.position.x, config.position.y);
    } else {
      // 兼容性：使用原有方法
      const position = this.layoutManager.getElementPosition(LayoutElement.PRODUCT_INFO);
      this.setPosition(position.x, position.y);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    return 'productInfo';
  }

  private createProductImage(): void {
    const productKey = this.assetManager.getUIKey('product');
    this.productImage = this.scene.add.image(0, 0, productKey);
    this.productImage.setOrigin(0, 0);
    this.add(this.productImage);
  }

  /**
   * 设置交互性
   */
  private setupInteractions(): void {
    if (!this.config.interactive) return;
    
    // 设置图片为可交互
    this.productImage.setInteractive({
      useHandCursor: true
    });
    
    // 添加点击事件
    this.productImage.on('pointerup', this.onPointerUp, this);
  }

  /**
   * 点击事件处理
   */
  private onPointerUp(): void {
    // 直接调用下载函数
    download();
  }
}

/**
 * UI管理器类
 */
export class UIManager {
  private scene: Scene;
  private layoutManager: LayoutManager;
  private elements: Map<string, BaseUIElement> = new Map();

  constructor(scene: Scene) {
    this.scene = scene;
    this.layoutManager = LayoutManager.getInstance();
  }

  /**
   * 创建标题元素
   */
  public createTitle(titleType: TitleType, config: UIElementConfig): TitleElement {
    const title = new TitleElement(this.scene, titleType, config);
    this.elements.set(`title-${titleType}`, title);
    return title;
  }

  /**
   * 创建星星显示板
   */
  public createStarBoard(config: StarBoardElementConfig): StarBoardElement {
    const starBoard = new StarBoardElement(this.scene, config);
    this.elements.set('star-board', starBoard);
    return starBoard;
  }

  /**
   * 创建手指引导
   */
  public createFingerGuide(config: FingerGuideConfig): FingerGuideElement {
    const fingerGuide = new FingerGuideElement(this.scene, config);
    this.elements.set('finger-guide', fingerGuide);
    return fingerGuide;
  }

  /**
   * 创建交互按钮
   */
  public createInteractiveButton(config: UIElementConfig): InteractiveButtonElement {
    const button = new InteractiveButtonElement(this.scene, config);
    this.elements.set('interactive-button', button);
    return button;
  }

  /**
   * 创建产品信息
   */
  public createProductInfo(config: UIElementConfig): ProductInfoElement {
    const productInfo = new ProductInfoElement(this.scene, config);
    this.elements.set('product-info', productInfo);
    return productInfo;
  }

  /**
   * 获取UI元素
   */
  public getElement<T extends BaseUIElement>(key: string): T | undefined {
    return this.elements.get(key) as T;
  }

  /**
   * 更新布局（用于横竖屏切换）
   */
  public updateLayout(orientation: ScreenOrientation): void {
    
    
    this.layoutManager.setOrientation(orientation);
    
    // 使用新的批量更新方法
    this.batchUpdateElements(orientation);
    
    
  }

  /**
   * 批量更新元素布局
   * @param orientation 屏幕方向
   */
  private batchUpdateElements(orientation: ScreenOrientation): void {
    // 使用新的配置集成系统进行批量更新
    const result = LayoutConfigIntegration.applyBatchConfigs(this.elements, orientation);
    
    
    // 对于失败的元素，尝试兼容性方法
    this.elements.forEach((element, key) => {
      if (element && element.scene && element.active) {
        // 检查元素是否已经正确应用了配置
        const elementName = this.getElementConfigName(key, element);
        if (!elementName) {
          // 兼容性：使用原有的响应式方法
          try {
            if (typeof (element as any).updateResponsiveLayout === 'function') {
              (element as any).updateResponsiveLayout(orientation);
            } else if (typeof (element as any).updatePosition === 'function') {
              (element as any).updatePosition();
            }
          } catch (error) {
            // 兼容性更新元素失败
          }
        }
      }
    });
  }

  /**
   * 获取元素的配置名称
   * @param key 元素键名
   * @param element 元素对象
   * @returns 配置名称
   */
  private getElementConfigName(key: string, element: any): string | null {
    // 如果元素有getElementConfigName方法，优先使用
    if (typeof element.getElementConfigName === 'function') {
      return element.getElementConfigName();
    }

    // 使用新的统一映射表
    return UI_ELEMENT_KEY_MAPPING[key] || null;
  }

  /**
   * 应用动画配置到元素
   * @param element 元素对象
   * @param elementName 元素名称
   */
  public applyElementAnimation(element: any, elementName: string): void {
    const animConfig = getAnimationConfig(elementName);
    if (!animConfig || !element.scene) return;

    
    try {
      // 应用入场动画
      if (animConfig.alpha) {
        
        element.setAlpha(animConfig.alpha.from);
        element.scene.tweens.add({
          targets: element,
          alpha: animConfig.alpha.to,
          duration: animConfig.alpha.duration,
          ease: animConfig.alpha.ease || 'Power2.easeOut'
        });
      }

      if (animConfig.scale) {
        
        
        // 修复：获取配置文件中的目标scale值，而不是使用硬编码的动画配置
        let targetScale = animConfig.scale.to; // 默认使用动画配置的值
        
        // 对于title元素，动态获取配置的scale值
        if (elementName === 'title' || elementName.startsWith('title')) {
          const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
          const elementConfig = getElementConfig(elementName, isLandscape);
          
          if (elementConfig && elementConfig.scale !== undefined) {
            targetScale = typeof elementConfig.scale === 'number'
              ? elementConfig.scale
              : elementConfig.scale.x || elementConfig.scale.y || targetScale;
            
            
          }
        }
        
        element.setScale(animConfig.scale.from);
        element.scene.tweens.add({
          targets: element,
          scaleX: targetScale,  // 修复：使用配置的scale值
          scaleY: targetScale,
          duration: animConfig.scale.duration,
          ease: animConfig.scale.ease || 'Back.easeOut',
          onComplete: () => {
            
          }
        });
        
        
      }
    } catch (error) {
      // 应用动画失败
    }
  }

  /**
   * 销毁所有UI元素
   */
  public destroy(): void {
    this.elements.forEach(element => element.destroy());
    this.elements.clear();
  }
}
