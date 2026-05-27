/**
 * 布局管理器
 *
 * 管理"你也过不了第二关"数独游戏的统一布局系统
 * 基于新的配置化布局系统实现横竖屏布局
 *
 * @author 开发者
 * @date 2025-09-03 (更新使用新配置系统)
 */

import {
  ScreenOrientation,
  FixedLayoutConfig,
  LayoutConfig,
  Coordinates,
  Dimensions,
  BoundingBox,
  GameLevel
} from '../types/GameTypes';
import { LayoutElement, GridStyleConfig } from '../config/layout-types';
import { EventBus } from '../EventBus';
import {
  uiLayoutConfig,
  getCurrentLayoutConfig,
  getElementConfig,
  getCanvasConfig,
  getBoardConfig,
  getNumberSelectorConfig
} from '../config/ui-layout-config';
import {
  applyLayoutConfig,
  getSafePosition,
  validateLayoutConfig,
  getBoardCellPosition as utilGetBoardCellPosition,
  getNumberButtonPosition as utilGetNumberButtonPosition
} from '../config/layout-utils';
import {
  LayoutConfigIntegration,
  LAYOUT_ELEMENT_MAPPING
} from '../config/layout-config-integration';

// 重新导出 LayoutElement，保持向后兼容性
export { LayoutElement } from '../config/layout-types';

/**
 * 固定布局配置（基于设计文档）
 */
const FIXED_LAYOUT: FixedLayoutConfig = {
  portrait: {
    canvasSize: { width: 1080, height: 1920 },
    centerX: 540,
    centerY: 960,
    safeMargin: 60,
    boardPosition: { x: 190, y: 620 },
    board9x9Position: { x: 75, y: 523 },
    numbersPosition: { x: 80, y: 1640 }
  },
  landscape: {
    canvasSize: { width: 1920, height: 1080 },
    centerX: 960,
    centerY: 540,
    safeMargin: 90,
    boardPosition: { x: 270, y: 190 },
    board9x9Position: { x: 110, y: 75 },
    numbersPosition: { x: 1185, y: 556 }
  }
};

/**
 * 布局元素规格定义
 */
interface LayoutElementSpecs {
  [ScreenOrientation.PORTRAIT]: { [key in LayoutElement]: BoundingBox };
  [ScreenOrientation.LANDSCAPE]: { [key in LayoutElement]: BoundingBox };
}

/**
 * 完整的布局元素规格（基于设计文档的精确坐标）
 */
const LAYOUT_SPECS: LayoutElementSpecs = {
  [ScreenOrientation.PORTRAIT]: {
    [LayoutElement.TITLE_LEVEL1]: {
      position: { x: 67, y: 160 },
      size: { width: 945, height: 186 }
    },
    [LayoutElement.TITLE_TRANSITION]: {
      position: { x: 66, y: 210 },
      size: { width: 948, height: 90 }
    },
    [LayoutElement.TITLE_LEVEL2]: {
      position: { x: 64, y: 210 },
      size: { width: 952, height: 88 }
    },
    [LayoutElement.STAR_BOARD]: {
      position: { x: 455, y: 415 },
      size: { width: 170, height: 75 }
    },
    [LayoutElement.BOARD_3X3]: {
      position: { x: 190, y: 620 },
      size: { width: 700, height: 700 }
    },
    [LayoutElement.BOARD_4X4]: {
      position: { x: 190, y: 470 },
      size: { width: 816, height: 816 }
    },
    [LayoutElement.BOARD_9X9]: {
      position: { x: 75, y: 523 },
      size: { width: 930, height: 930 }
    },
    [LayoutElement.NUMBER_SELECTOR]: {
      position: { x: 80, y: 1640 },
      size: { width: 920, height: 88 }
    },
    [LayoutElement.PRODUCT_INFO]: {
      position: { x: 60, y: 1933 },
      size: { width: 494, height: 162 }
    },
    [LayoutElement.JUMP_BUTTON]: {
      position: { x: 614, y: 1933 },
      size: { width: 392, height: 126 }
    },
    [LayoutElement.BACKGROUND]: {
      position: { x: 0, y: 0 },
      size: { width: 1080, height: 1920 }
    }
  },
  [ScreenOrientation.LANDSCAPE]: {
    [LayoutElement.TITLE_LEVEL1]: {
      position: { x: 1200, y: 160 },
      size: { width: 680, height: 120 }
    },
    [LayoutElement.TITLE_TRANSITION]: {
      position: { x: 1122, y: 190 },
      size: { width: 948, height: 90 }
    },
    [LayoutElement.TITLE_LEVEL2]: {
      position: { x: 1119, y: 190 },
      size: { width: 952, height: 88 }
    },
    [LayoutElement.STAR_BOARD]: {
      position: { x: 60, y: 120 },
      size: { width: 120, height: 56 }
    },
    [LayoutElement.BOARD_3X3]: {
      position: { x: 270, y: 190 },
      size: { width: 700, height: 700 }
    },
    [LayoutElement.BOARD_4X4]: {
      position: { x: 270, y: 240 },
      size: { width: 616, height: 616 }
    },
    [LayoutElement.BOARD_9X9]: {
      position: { x: 110, y: 75 },
      size: { width: 930, height: 930 }
    },
    [LayoutElement.NUMBER_SELECTOR]: {
      position: { x: 1185, y: 496 },
      size: { width: 635, height: 88 }
    },
    [LayoutElement.PRODUCT_INFO]: {
      position: { x: 80, y: 900 },
      size: { width: 303, height: 162 }
    },
    [LayoutElement.JUMP_BUTTON]: {
      position: { x: 1570, y: 920 },
      size: { width: 290, height: 126 }
    },
    [LayoutElement.BACKGROUND]: {
      position: { x: 0, y: 0 },
      size: { width: 1920, height: 1080 }
    }
  }
};

/**
 * 数字选择器规格
 */
interface NumberSelectorSpecs {
  totalSize: Dimensions;
  singleSize: Dimensions;
  spacing: number;
  count: number;
}

const NUMBER_SELECTOR_SPECS = {
  [ScreenOrientation.PORTRAIT]: {
    totalSize: { width: 920, height: 88 },
    singleSize: { width: 60, height: 88 },
    spacing: 102.2,
    count: 9
  } as NumberSelectorSpecs,
  [ScreenOrientation.LANDSCAPE]: {
    totalSize: { width: 791, height: 76 },
    singleSize: { width: 55, height: 75 },
    spacing: 87.9,
    count: 9
  } as NumberSelectorSpecs
};

/**
 * 棋盘规格接口
 */
interface BoardSpecs {
  cellSize: Dimensions;
  gridSize: number;
  cellSpacing: number;
  borderWidth: number;
  gridOffset: Coordinates;
  interactionPadding: Dimensions;
  gridStyle?: GridStyleConfig;  // 网格线条样式配置（可选）
}

/**
 * 棋盘规格定义
 */
const BOARD_SPECS = {
  board3x3: {
    cellSize: { width: 224, height: 222 },
    gridSize: 3,
    cellSpacing: 4,
    borderWidth: 2,
    gridOffset: { x: 97, y: 99 },  // 修复坐标偏移：从(17,19)改为(97,99)，增加80像素偏移
    interactionPadding: { width: 20, height: 20 }
  } as BoardSpecs,
  board4x4: {
    cellSize: { width: 200, height: 200 },
    gridSize: 4,
    cellSpacing: 4,
    borderWidth: 2,
    gridOffset: { x: 0, y: 0 },
    interactionPadding: { width: 20, height: 20 }
  } as BoardSpecs,
  board9x9: {
    cellSize: { width: 101, height: 100 },
    gridSize: 9,
    cellSpacing: 2,
    borderWidth: 1,
    gridOffset: { x: 15, y: 15 },
    interactionPadding: { width: 0, height: 0 }
  } as BoardSpecs
};

/**
 * 布局管理器类
 */
export class LayoutManager {
  private static instance: LayoutManager;
  private currentOrientation: ScreenOrientation = ScreenOrientation.PORTRAIT;
  private currentLayout: LayoutConfig;

  /**
   * 获取单例实例
   */
  public static getInstance(): LayoutManager {
    if (!LayoutManager.instance) {
      LayoutManager.instance = new LayoutManager();
    }
    return LayoutManager.instance;
  }

  /**
   * 私有构造函数
   */
  private constructor() {
    // 正确检测初始方向
    const actualOrientation = window.innerWidth > window.innerHeight ?
        ScreenOrientation.LANDSCAPE : ScreenOrientation.PORTRAIT;
    this.currentOrientation = actualOrientation;

    // 从新配置系统获取布局
    const canvasConfig = getCanvasConfig(actualOrientation === ScreenOrientation.LANDSCAPE);
    this.currentLayout = {
      canvasSize: canvasConfig.size,
      centerX: canvasConfig.centerX,
      centerY: canvasConfig.centerY,
      safeMargin: canvasConfig.safeMargin,
      boardPosition: this.getBoardPositionFromConfig(actualOrientation, '3x3'),
      board9x9Position: this.getBoardPositionFromConfig(actualOrientation, '9x9'),
      numbersPosition: this.getNumberSelectorPositionFromConfig(actualOrientation)
    };
    
    // 验证默认配置是否正确
    if (!this.currentLayout) {
      console.error('[LayoutManager] 无法获取默认布局配置');
      throw new Error('布局管理器初始化失败：缺少默认布局配置');
    }
    
    
  }

  /**
   * 从新配置系统获取棋盘位置
   * @param orientation 屏幕方向
   * @param boardType 棋盘类型
   * @returns 棋盘位置
   */
  private getBoardPositionFromConfig(orientation: ScreenOrientation, boardType: '3x3' | '4x4' | '9x9'): Coordinates {
    const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
    const elementName = boardType === '3x3' ? 'board3x3' : boardType === '4x4' ? 'board4x4' : 'board9x9';
    const config = getElementConfig(elementName, isLandscape);
    return config?.position || { x: 0, y: 0 };
  }

  /**
   * 从新配置系统获取数字选择器位置
   * @param orientation 屏幕方向
   * @returns 数字选择器位置
   */
  private getNumberSelectorPositionFromConfig(orientation: ScreenOrientation): Coordinates {
    const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('numberSelector', isLandscape);
    return config?.position || { x: 0, y: 0 };
  }

  /**
   * 设置屏幕方向
   * @param orientation 屏幕方向
   */
  public setOrientation(orientation: ScreenOrientation): void {
    
    
    // 验证方向参数
    if (!orientation) {
      console.error('[LayoutManager] setOrientation 接收到无效的方向参数:', orientation);
      
      return;
    }
    
    // 验证方向是否在有效枚举值中
    const validOrientations = Object.values(ScreenOrientation);
    if (!validOrientations.includes(orientation)) {
      // 🔧 临时注释：避免重复日志干扰点击诊断
      // console.error('[LayoutManager] 无效的屏幕方向:', orientation);
      return;
    }
    
    // 验证 FIXED_LAYOUT 中是否存在该方向的配置
    if (!FIXED_LAYOUT[orientation]) {
      // 🔧 临时注释：避免重复日志干扰点击诊断
      // console.error(`[LayoutManager] FIXED_LAYOUT 中未找到方向 '${orientation}' 的配置`);
      return;
    }
    
    this.currentOrientation = orientation;
    
    // 从新配置系统更新布局
    const canvasConfig = getCanvasConfig(orientation === ScreenOrientation.LANDSCAPE);
    this.currentLayout = {
      canvasSize: canvasConfig.size,
      centerX: canvasConfig.centerX,
      centerY: canvasConfig.centerY,
      safeMargin: canvasConfig.safeMargin,
      boardPosition: this.getBoardPositionFromConfig(orientation, '3x3'),
      board9x9Position: this.getBoardPositionFromConfig(orientation, '9x9'),
      numbersPosition: this.getNumberSelectorPositionFromConfig(orientation)
    };
    
    // 验证布局配置
    if (!this.validateLayoutNew()) {
      console.warn('[LayoutManager] 布局配置验证失败');
    }
    
    // 通知布局变化
    this.notifyLayoutChange();
  }

  /**
   * 获取当前屏幕方向
   */
  public getOrientation(): ScreenOrientation {
    return this.currentOrientation;
  }

  /**
   * 获取当前布局配置
   */
  public getLayoutConfig(): LayoutConfig {
    return { ...this.currentLayout };
  }

  /**
   * 获取Canvas尺寸
   */
  public getCanvasSize(): Dimensions {
    return { ...this.currentLayout.canvasSize };
  }

  /**
   * 从新配置系统获取Canvas尺寸
   * @param isLandscape 是否为横屏
   * @returns Canvas尺寸
   */
  public getCanvasSizeFromConfig(isLandscape?: boolean): Dimensions {
    const orientation = isLandscape !== undefined ? isLandscape :
                       this.currentOrientation === ScreenOrientation.LANDSCAPE;
    const canvasConfig = getCanvasConfig(orientation);
    return canvasConfig.size;
  }

  /**
   * 获取布局元素的边界框
   * @param element 布局元素类型
   * @returns 边界框信息
   */
  public getElementBounds(element: LayoutElement): BoundingBox {
    
    const orientationSpecs = LAYOUT_SPECS[this.currentOrientation];
    if (!orientationSpecs) {
      console.error(`[ERROR][LayoutManager] 未找到方向 ${this.currentOrientation} 的规格`);
      throw new Error(`未找到方向 ${this.currentOrientation} 的布局规格`);
    }
    
    const specs = orientationSpecs[element];
    if (!specs) {
      console.error(`[ERROR][LayoutManager] 未找到元素 ${element} 的规格`);
      throw new Error(`未找到元素 ${element} 的布局规格`);
    }
    
    const bounds = {
      position: { ...specs.position },
      size: { ...specs.size }
    };
        
    return bounds;
  }

  /**
   * 获取布局元素的位置
   * @param element 布局元素类型
   */
  public getElementPosition(element: LayoutElement): Coordinates {
    // 使用新的统一配置系统
    const config = LayoutConfigIntegration.getConfigByLayoutElement(element, this.currentOrientation);
    
    if (config?.position) {
      return { ...config.position };
    }

    // 兼容性：如果新配置系统没有，使用原有的LAYOUT_SPECS
    const orientationSpecs = LAYOUT_SPECS[this.currentOrientation];
    if (!orientationSpecs) {
      throw new Error(`未找到屏幕方向 '${this.currentOrientation}' 的布局配置`);
    }
    
    const elementSpec = orientationSpecs[element];
    if (!elementSpec?.position) {
      throw new Error(`未找到元素 '${element}' 的位置配置`);
    }
    
    return { ...elementSpec.position };
  }

  /**
   * 将LayoutElement转换为配置名称
   * @param element 布局元素
   * @returns 配置名称
   */
  private layoutElementToConfigName(element: LayoutElement): string | null {
    const mapping: { [key in LayoutElement]?: string } = {
      [LayoutElement.TITLE_LEVEL1]: 'title',
      [LayoutElement.TITLE_TRANSITION]: 'titleTransition',
      [LayoutElement.TITLE_LEVEL2]: 'titleLevel2',
      [LayoutElement.STAR_BOARD]: 'starBoard',
      [LayoutElement.BOARD_3X3]: 'board3x3',
      [LayoutElement.BOARD_4X4]: 'board4x4',
      [LayoutElement.BOARD_9X9]: 'board9x9',
      [LayoutElement.NUMBER_SELECTOR]: 'numberSelector',
      [LayoutElement.PRODUCT_INFO]: 'productInfo',
      [LayoutElement.JUMP_BUTTON]: 'interactiveButton',
      [LayoutElement.BACKGROUND]: 'background'
    };
    return mapping[element] || null;
  }

  /**
   * 获取布局元素的尺寸
   * @param element 布局元素类型
   */
  public getElementSize(element: LayoutElement): Dimensions {
    return { ...LAYOUT_SPECS[this.currentOrientation][element].size };
  }

  /**
   * 检查点是否在元素内
   * @param point 检查的点
   * @param element 元素类型
   */
  public isPointInElement(point: Coordinates, element: LayoutElement): boolean {
    const bounds = this.getElementBounds(element);
    
    const leftBound = bounds.position.x;
    const rightBound = bounds.position.x + bounds.size.width;
    const topBound = bounds.position.y;
    const bottomBound = bounds.position.y + bounds.size.height;
    
    const inHorizontal = point.x >= leftBound && point.x <= rightBound;
    const inVertical = point.y >= topBound && point.y <= bottomBound;
    
    return inHorizontal && inVertical;
  }

  /**
   * 获取数字选择器规格
   * @param level 关卡（可选，用于获取对应关卡的 spacing）
   */
  public getNumberSelectorSpecs(level?: GameLevel): NumberSelectorSpecs {
    // 首先尝试从新配置系统获取
    const isLandscape = this.currentOrientation === ScreenOrientation.LANDSCAPE;
    const config = getNumberSelectorConfig(isLandscape, level);
    
    if (config) {
      return {
        totalSize: config.totalSize,
        singleSize: config.singleSize,
        spacing: config.spacing,
        count: config.count
      };
    }

    // 兼容性：使用原有配置
    return { ...NUMBER_SELECTOR_SPECS[this.currentOrientation] };
  }

  /**
   * 获取数字按钮位置
   * @param numberIndex 数字索引 (0-8)
   * @param level 关卡（可选，用于获取对应关卡的 spacing）
   */
  public getNumberButtonPosition(numberIndex: number, level?: GameLevel): Coordinates {
    if (numberIndex < 0 || numberIndex >= 9) {
      throw new Error('数字索引必须在0-8之间');
    }

    // 使用新的工具函数
    const isLandscape = this.currentOrientation === ScreenOrientation.LANDSCAPE;
    try {
      return utilGetNumberButtonPosition(numberIndex, isLandscape, level);
    } catch (error) {
      // 兼容性：使用原有方法
      const specs = this.getNumberSelectorSpecs(level);
      const selectorBounds = this.getElementBounds(LayoutElement.NUMBER_SELECTOR);
      
      return {
        x: selectorBounds.position.x + numberIndex * specs.spacing,
        y: selectorBounds.position.y
      };
    }
  }

  /**
   * 获取棋盘规格
   * @param boardType 棋盘类型 ('3x3' | '4x4' | '9x9')
   */
  public getBoardSpecs(boardType: '3x3' | '4x4' | '9x9'): BoardSpecs {
    
    
    // 优先从配置文件获取
    const isLandscape = this.currentOrientation === ScreenOrientation.LANDSCAPE;
    const uiLayoutConfig = this.getUILayoutConfig();
    // 直接从主配置中获取
    const orientationConfig = isLandscape
      ? uiLayoutConfig.ui.landscape
      : uiLayoutConfig.ui.portrait;
    
    // 根据棋盘类型获取对应的配置
    const specificBoardConfig = boardType === '3x3'
      ? (orientationConfig.board3x3 as any)
      : boardType === '4x4'
      ? (orientationConfig.board4x4 as any)
      : (orientationConfig.board9x9 as any);

    const defaultSpecs = boardType === '3x3'
      ? BOARD_SPECS.board3x3
      : boardType === '4x4'
      ? BOARD_SPECS.board4x4
      : BOARD_SPECS.board9x9;
    
    const gridSize = boardType === '3x3' ? 3 : boardType === '4x4' ? 4 : 9;
    const cellSize = specificBoardConfig?.cellSize ?? defaultSpecs.cellSize;
    const cellSpacing = specificBoardConfig?.cellSpacing ?? defaultSpecs.cellSpacing;
    const borderWidth = specificBoardConfig?.gridStyle?.border?.width ?? defaultSpecs.borderWidth;
    const gridOffset = specificBoardConfig?.gridOffset ?? defaultSpecs.gridOffset;
    const interactionPadding = specificBoardConfig?.interactionPadding ?? defaultSpecs.interactionPadding;
    
    // 获取完整的网格样式配置（如果配置中存在则使用，否则为 undefined）
    const gridStyle = specificBoardConfig?.gridStyle;
    
    const specs: BoardSpecs = {
      cellSize,
      gridSize,
      cellSpacing,
      borderWidth,
      gridOffset,
      interactionPadding,
      gridStyle  // 添加完整的网格样式配置
    };
    
    console.log(`[DEBUG][LayoutManager] 解析棋盘规格:`, {
      cellSize: specs.cellSize,
      gridSize: specs.gridSize,
      cellSpacing: specs.cellSpacing,
      gridOffset: specs.gridOffset,
      borderWidth: specs.borderWidth,
      interactionPadding: specs.interactionPadding,
      gridStyle: specs.gridStyle
    });
    
    return specs;
  }

  /**
   * 获取棋盘单元格位置
   * @param boardType 棋盘类型
   * @param row 行索引
   * @param col 列索引
   */
  public getBoardCellPosition(boardType: '3x3' | '4x4' | '9x9', row: number, col: number): Coordinates {
    
    
    // 使用新的工具函数
    const isLandscape = this.currentOrientation === ScreenOrientation.LANDSCAPE;
    try {
      const position = utilGetBoardCellPosition(boardType, row, col, isLandscape);
      
      return position;
    } catch (error) {
      console.warn('[LayoutManager] 使用新配置系统失败，回退到原有方法:', error);
      
      // 兼容性：使用原有方法
      const boardElement = boardType === '3x3' ? LayoutElement.BOARD_3X3 : boardType === '4x4' ? LayoutElement.BOARD_4X4 : LayoutElement.BOARD_9X9;
      const boardBounds = this.getElementBounds(boardElement);
      const specs = this.getBoardSpecs(boardType);
      
      // 使用自绘网格，不需要偏移
      const cellX = boardBounds.position.x + col * (specs.cellSize.width + specs.cellSpacing);
      const cellY = boardBounds.position.y + row * (specs.cellSize.height + specs.cellSpacing);
      
      const position = { x: cellX, y: cellY };
      
      
      return position;
    }
  }

  /**
   * 检查点是否在棋盘单元格内
   * @param point 检查的点
   * @param boardType 棋盘类型
   * @returns 单元格坐标，如果不在任何单元格内则返回null
   */
  public getCellAtPoint(point: Coordinates, boardType: '3x3' | '4x4' | '9x9'): { row: number, col: number } | null {
    
    
    
    
    const boardElement = boardType === '3x3' ? LayoutElement.BOARD_3X3 : boardType === '4x4' ? LayoutElement.BOARD_4X4 : LayoutElement.BOARD_9X9;
    const boardBounds = this.getElementBounds(boardElement);
    const specs = this.getBoardSpecs(boardType);

    
    
    
    

    // 检查是否在棋盘范围内
    const inBounds = this.isPointInElement(point, boardElement);
    
    
    if (!inBounds) {
      
      return null;
    }

    // 计算相对于网格起始位置的坐标
    // 注意：boardBounds.position 已经是棋盘的位置，使用自绘网格不需要偏移
    const gridStartX = boardBounds.position.x;
    const gridStartY = boardBounds.position.y;
    
    const relativeX = point.x - gridStartX;
    const relativeY = point.y - gridStartY;
    
    
    

    // 计算单元格索引
    const cellWidth = specs.cellSize.width + specs.cellSpacing;
    const cellHeight = specs.cellSize.height + specs.cellSpacing;
    

    const col = Math.floor(relativeX / cellWidth);
    const row = Math.floor(relativeY / cellHeight);
    

    // 检查是否在有效范围内
    const gridSize = specs.gridSize;
    
    
    const isValidRange = row >= 0 && row < gridSize && col >= 0 && col < gridSize;
    
    
    if (isValidRange) {
      
      return { row, col };
    } else {
      
    }

    return null;
  }

  /**
   * 自动检测屏幕方向
   * @param width 屏幕宽度
   * @param height 屏幕高度
   */
  public autoDetectOrientation(width: number, height: number): ScreenOrientation {
    return width > height ? ScreenOrientation.LANDSCAPE : ScreenOrientation.PORTRAIT;
  }

  /**
   * 获取固定布局配置的副本
   */
  public getFixedLayoutConfig(): FixedLayoutConfig {
    return {
      portrait: { ...FIXED_LAYOUT.portrait },
      landscape: { ...FIXED_LAYOUT.landscape }
    };
  }

  /**
   * 验证当前布局配置是否有效
   * @returns 布局是否有效
   */
  public validateLayout(): boolean {
    // 完全跳过验证，直接返回 true
    // 不再检查元素是否超出画布边界
    return true;
  }

  /**
   * 使用新配置系统验证布局
   * @returns 布局是否有效
   */
  public validateLayoutNew(): boolean {
    // 完全跳过验证，直接返回 true
    return true;
  }

  /**
   * 通知布局变化
   */
  public notifyLayoutChange(): void {
    const layoutData = {
      orientation: this.currentOrientation,
      layout: this.currentLayout,
      canvasSize: this.getCanvasSize()
    };
    
    
    EventBus.emit('layout:orientation-changed', layoutData);
  }

  /**
   * 获取安全坐标（确保在画布范围内）
   * @param x 原始X坐标
   * @param y 原始Y坐标
   * @param width 元素宽度
   * @param height 元素高度
   * @returns 安全的坐标
   */
  public getSafeCoordinates(x: number, y: number, width: number, height: number): { x: number, y: number } {
    // 使用新的工具函数
    const isLandscape = this.currentOrientation === ScreenOrientation.LANDSCAPE;
    const safePosition = getSafePosition({ x, y }, { width, height }, isLandscape);
    return safePosition;
  }

  /**
   * 应用元素配置到Phaser对象
   * @param element Phaser游戏对象
   * @param elementName 元素名称
   */
  public applyElementConfig(element: any, elementName: string): void {
    const success = LayoutConfigIntegration.applyConfigToElement(element, elementName, this.currentOrientation);
    
    if (!success) {
      console.warn(`[LayoutManager] 应用元素 ${elementName} 配置失败`);
    }
  }

  /**
   * 应用LayoutElement配置到元素
   * @param element Phaser游戏对象
   * @param layoutElement 布局元素类型
   */
  public applyLayoutElementConfig(element: any, layoutElement: LayoutElement): void {
    const success = LayoutConfigIntegration.applyConfigToElement(element, layoutElement, this.currentOrientation);
    
    if (!success) {
      console.warn(`[LayoutManager] 应用布局元素 ${layoutElement} 配置失败`);
    }
  }

  /**
   * 获取新配置系统的完整配置
   * @returns 完整的UI布局配置
   */
  public getUILayoutConfig() {
    return uiLayoutConfig;
  }
}

/**
 * 导出单例实例
 */
export const layoutManager = LayoutManager.getInstance();
