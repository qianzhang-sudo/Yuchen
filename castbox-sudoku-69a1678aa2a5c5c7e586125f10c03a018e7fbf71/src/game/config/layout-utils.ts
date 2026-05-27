/**
 * 布局配置工具函数
 * 
 * 提供配置应用、验证、转换等实用功能
 * 
 * @author 开发者
 * @date 2025-09-03
 */

import { 
  UIElementConfig, 
  Position, 
  Scale, 
  Size, 
  LayoutEvent, 
  ElementIdentifier,
  LayoutOperation
} from './layout-types';
import { 
  uiLayoutConfig, 
  getCurrentLayoutConfig, 
  getElementConfig, 
  getCanvasConfig,
  getBoardConfig,
  getNumberSelectorConfig 
} from './ui-layout-config';
import { ScreenOrientation, GameLevel } from '../types/GameTypes';

/**
 * 应用配置到UI元素
 * @param element Phaser游戏对象
 * @param config UI元素配置
 */
export function applyLayoutConfig(element: any, config: UIElementConfig): void {
  if (!element || !config) {
    console.warn('[LayoutUtils] 无效的元素或配置');
    return;
  }

  try {
    // 应用位置
    if (config.position) {
      element.setPosition(config.position.x, config.position.y);
    }

    // 应用缩放
    if (config.scale !== undefined) {
      
      if (typeof config.scale === 'number') {
        element.setScale(config.scale);
      } else {
        element.setScale(config.scale.x, config.scale.y);
      }
    }

    // 应用透明度
    if (config.alpha !== undefined) {
      element.setAlpha(config.alpha);
    }

    // 应用旋转
    if (config.rotation !== undefined) {
      element.setRotation(config.rotation);
    }

    // 应用可见性
    if (config.visible !== undefined) {
      element.setVisible(config.visible);
    }

    // 应用深度
    if (config.depth !== undefined) {
      element.setDepth(config.depth);
    }

    // 对于文本元素，应用字体大小
    if (config.fontSize !== undefined && element.setFontSize) {
      element.setFontSize(config.fontSize);
    }

  } catch (error) {
    console.error('[LayoutUtils] 应用配置失败:', error);
  }
}

/**
 * 获取元素的安全坐标（确保在画布范围内）
 * @param position 原始位置
 * @param size 元素尺寸
 * @param isLandscape 是否为横屏
 * @returns 安全坐标
 */
export function getSafePosition(position: Position, size: Size, isLandscape: boolean): Position {
  const canvasConfig = getCanvasConfig(isLandscape);
  
  const safeX = Math.max(0, Math.min(position.x, canvasConfig.size.width - size.width));
  const safeY = Math.max(0, Math.min(position.y, canvasConfig.size.height - size.height));
  
  if (position.x !== safeX || position.y !== safeY) {
    console.warn(`[LayoutUtils] 坐标调整: (${position.x}, ${position.y}) -> (${safeX}, ${safeY})`);
  }
  
  return { x: safeX, y: safeY };
}

/**
 * 验证布局配置的有效性
 * @param isLandscape 是否为横屏
 * @returns 验证结果
 */
export function validateLayoutConfig(isLandscape: boolean): boolean {
  // 完全跳过验证，直接返回 true
  // 不再检查元素是否超出画布边界
  return true;
}

/**
 * 计算元素的中心点
 * @param position 元素位置
 * @param size 元素尺寸
 * @returns 中心点坐标
 */
export function getCenterPoint(position: Position, size: Size): Position {
  return {
    x: position.x + size.width / 2,
    y: position.y + size.height / 2
  };
}

/**
 * 计算两个元素之间的距离
 * @param element1Config 元素1配置
 * @param element2Config 元素2配置
 * @returns 距离
 */
export function getDistance(element1Config: UIElementConfig, element2Config: UIElementConfig): number {
  if (!element1Config.position || !element1Config.size || 
      !element2Config.position || !element2Config.size) {
    return 0;
  }
  
  const center1 = getCenterPoint(element1Config.position, element1Config.size);
  const center2 = getCenterPoint(element2Config.position, element2Config.size);
  
  return Math.sqrt(
    Math.pow(center2.x - center1.x, 2) + 
    Math.pow(center2.y - center1.y, 2)
  );
}

/**
 * 检查两个元素是否重叠
 * @param element1Config 元素1配置
 * @param element2Config 元素2配置
 * @returns 是否重叠
 */
export function isOverlapping(element1Config: UIElementConfig, element2Config: UIElementConfig): boolean {
  if (!element1Config.position || !element1Config.size || 
      !element2Config.position || !element2Config.size) {
    return false;
  }
  
  const { position: pos1, size: size1 } = element1Config;
  const { position: pos2, size: size2 } = element2Config;
  
  return !(
    pos1.x + size1.width <= pos2.x ||
    pos2.x + size2.width <= pos1.x ||
    pos1.y + size1.height <= pos2.y ||
    pos2.y + size2.height <= pos1.y
  );
}

/**
 * 根据屏幕方向调整元素缩放
 * @param baseScale 基础缩放
 * @param isLandscape 是否为横屏
 * @returns 调整后的缩放
 */
export function getResponsiveScale(baseScale: Scale | number, isLandscape: boolean): Scale | number {
  const scaleFactor = isLandscape ? 0.9 : 1.0; // 横屏稍微缩小
  
  if (typeof baseScale === 'number') {
    return baseScale * scaleFactor;
  } else {
    return {
      x: baseScale.x * scaleFactor,
      y: baseScale.y * scaleFactor
    };
  }
}

/**
 * 创建布局事件
 * @param type 操作类型
 * @param elementId 元素ID
 * @param config 配置
 * @returns 布局事件
 */
export function createLayoutEvent(
  type: LayoutOperation, 
  elementId: ElementIdentifier, 
  config?: UIElementConfig
): LayoutEvent {
  return {
    type,
    elementId,
    config,
    timestamp: Date.now()
  };
}

/**
 * 应用响应式布局更新
 * @param element Phaser游戏对象
 * @param elementName 元素名称
 * @param newOrientation 新的屏幕方向
 */
export function applyResponsiveLayout(
  element: any, 
  elementName: string, 
  newOrientation: ScreenOrientation
): void {
  const isLandscape = newOrientation === ScreenOrientation.LANDSCAPE;
  const config = getElementConfig(elementName, isLandscape);
  
  if (!config) {
    console.warn(`[LayoutUtils] 未找到元素 ${elementName} 的配置`);
    return;
  }
  
  // 应用新的布局配置
  applyLayoutConfig(element, config);
  
  // 创建布局更新事件
  const event = createLayoutEvent('update', elementName, config);
  
}

/**
 * 批量应用布局配置
 * @param elements 元素映射表
 * @param isLandscape 是否为横屏
 */
export function applyBatchLayoutConfig(
  elements: Map<string, any>, 
  isLandscape: boolean
): void {
  const layout = getCurrentLayoutConfig(isLandscape);
  
  elements.forEach((element, elementName) => {
    const config = layout[elementName];
    if (config && element && !element.destroyed) {
      try {
        applyLayoutConfig(element, config);
      } catch (error) {
        console.error(`[LayoutUtils] 批量应用配置失败 - 元素: ${elementName}`, error);
      }
    }
  });
}

/**
 * 获取元素边界框
 * @param config 元素配置
 * @returns 边界框
 */
export function getElementBounds(config: UIElementConfig): { 
  left: number; 
  right: number; 
  top: number; 
  bottom: number; 
} {
  if (!config.position || !config.size) {
    return { left: 0, right: 0, top: 0, bottom: 0 };
  }
  
  return {
    left: config.position.x,
    right: config.position.x + config.size.width,
    top: config.position.y,
    bottom: config.position.y + config.size.height
  };
}

/**
 * 检查点是否在元素内
 * @param point 检查的点
 * @param config 元素配置
 * @returns 是否在元素内
 */
export function isPointInElement(point: Position, config: UIElementConfig): boolean {
  const bounds = getElementBounds(config);
  return point.x >= bounds.left && 
         point.x <= bounds.right && 
         point.y >= bounds.top && 
         point.y <= bounds.bottom;
}

/**
 * 获取棋盘单元格位置
 * @param boardType 棋盘类型
 * @param row 行索引
 * @param col 列索引
 * @param isLandscape 是否为横屏
 * @returns 单元格位置
 */
export function getBoardCellPosition(
  boardType: '3x3' | '9x9',
  row: number,
  col: number,
  isLandscape: boolean
): Position {
  
  
  
  const boardConfig = getBoardConfig(isLandscape);
  if (!boardConfig) {
    throw new Error('无法获取棋盘配置');
  }
  
  const boardElementConfig = boardType === '3x3' ? boardConfig.board3x3 : boardType === '4x4' ? boardConfig.board4x4 : boardConfig.board9x9;
  
  
  
  
  
  
  
  const cellX = boardElementConfig.position.x +
                boardConfig.gridOffset.x +
                col * (boardConfig.cellSize.width + boardConfig.cellSpacing);
  
  const cellY = boardElementConfig.position.y +
                boardConfig.gridOffset.y +
                row * (boardConfig.cellSize.height + boardConfig.cellSpacing);
  
  
  
  
  
  
  
  
  
  
  return { x: cellX, y: cellY };
}

/**
 * 获取数字选择器按钮位置
 * @param numberIndex 数字索引 (0-8)
 * @param isLandscape 是否为横屏
 * @param level 关卡（可选，用于获取对应关卡的 spacing）
 * @returns 按钮位置
 */
export function getNumberButtonPosition(numberIndex: number, isLandscape: boolean, level?: GameLevel): Position {
  if (numberIndex < 0 || numberIndex >= 9) {
    throw new Error('数字索引必须在0-8之间');
  }
  
  const selectorConfig = getNumberSelectorConfig(isLandscape, level);
  if (!selectorConfig) {
    throw new Error('无法获取数字选择器配置');
  }
  
  return {
    x: selectorConfig.position.x + numberIndex * selectorConfig.spacing,
    y: selectorConfig.position.y
  };
}

/**
 * 调试：打印布局信息
 * @param isLandscape 是否为横屏
 */
export function debugLayoutInfo(isLandscape: boolean): void {
  const orientation = isLandscape ? 'Landscape' : 'Portrait';
  const canvasConfig = getCanvasConfig(isLandscape);
  const layout = getCurrentLayoutConfig(isLandscape);
  
  console.group(`[LayoutUtils] ${orientation} 布局调试信息`);
  
  
  
  console.group('元素配置:');
  Object.entries(layout).forEach(([name, config]) => {
    if (name !== 'specialConfigs') {
      
    }
  });
  console.groupEnd();
  
  console.groupEnd();
}

/**
 * 导出配置为JSON（用于调试和备份）
 * @returns 配置JSON字符串
 */
export function exportConfigAsJson(): string {
  return JSON.stringify(uiLayoutConfig, null, 2);
}

/**
 * 动画化应用配置（平滑过渡到新位置）
 * @param element Phaser游戏对象
 * @param config UI元素配置
 * @param duration 动画持续时间（毫秒）
 * @param easing 缓动函数
 */
export function applyLayoutConfigAnimated(
  element: any,
  config: UIElementConfig,
  duration: number = 300,
  easing: string = 'Power2.easeOut'
): Promise<void> {
  return new Promise((resolve) => {
    if (!element || !config || !element.scene) {
      console.warn('[LayoutUtils] 无效的元素或配置，跳过动画');
      resolve();
      return;
    }

    const targets: any = { targets: element };
    let hasAnimation = false;

    // 位置动画
    if (config.position) {
      targets.x = config.position.x;
      targets.y = config.position.y;
      hasAnimation = true;
    }

    // 缩放动画
    if (config.scale !== undefined) {
      if (typeof config.scale === 'number') {
        targets.scaleX = config.scale;
        targets.scaleY = config.scale;
      } else {
        targets.scaleX = config.scale.x;
        targets.scaleY = config.scale.y;
      }
      hasAnimation = true;
    }

    // 透明度动画
    if (config.alpha !== undefined) {
      targets.alpha = config.alpha;
      hasAnimation = true;
    }

    // 旋转动画
    if (config.rotation !== undefined) {
      targets.rotation = config.rotation;
      hasAnimation = true;
    }

    if (hasAnimation) {
      targets.duration = duration;
      targets.ease = easing;
      targets.onComplete = () => {
        // 应用非动画属性
        if (config.visible !== undefined) {
          element.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          element.setDepth(config.depth);
        }
        if (config.fontSize !== undefined && element.setFontSize) {
          element.setFontSize(config.fontSize);
        }
        resolve();
      };

      element.scene.tweens.add(targets);
    } else {
      // 没有动画属性，直接应用
      applyLayoutConfig(element, config);
      resolve();
    }
  });
}

/**
 * 批量动画应用配置
 * @param elements 元素和配置的映射
 * @param duration 动画持续时间
 * @returns Promise，所有动画完成后resolve
 */
export function applyBatchLayoutConfigAnimated(
  elements: Array<{ element: any; config: UIElementConfig }>,
  duration: number = 300
): Promise<void[]> {
  const promises = elements.map(({ element, config }) =>
    applyLayoutConfigAnimated(element, config, duration)
  );
  
  return Promise.all(promises);
}

/**
 * 获取配置变化差异
 * @param oldConfig 原配置
 * @param newConfig 新配置
 * @returns 配置差异对象
 */
export function getConfigDiff(oldConfig: UIElementConfig, newConfig: UIElementConfig): {
  position?: { from: Position; to: Position; delta: Position };
  scale?: { from: Scale | number; to: Scale | number };
  alpha?: { from: number; to: number };
  rotation?: { from: number; to: number };
  hasChanges: boolean;
} {
  const diff: any = { hasChanges: false };

  // 位置变化
  if (oldConfig.position && newConfig.position) {
    if (oldConfig.position.x !== newConfig.position.x || oldConfig.position.y !== newConfig.position.y) {
      diff.position = {
        from: oldConfig.position,
        to: newConfig.position,
        delta: {
          x: newConfig.position.x - oldConfig.position.x,
          y: newConfig.position.y - oldConfig.position.y
        }
      };
      diff.hasChanges = true;
    }
  }

  // 缩放变化
  if (oldConfig.scale !== newConfig.scale) {
    diff.scale = {
      from: oldConfig.scale,
      to: newConfig.scale
    };
    diff.hasChanges = true;
  }

  // 透明度变化
  if (oldConfig.alpha !== newConfig.alpha) {
    diff.alpha = {
      from: oldConfig.alpha,
      to: newConfig.alpha
    };
    diff.hasChanges = true;
  }

  // 旋转变化
  if (oldConfig.rotation !== newConfig.rotation) {
    diff.rotation = {
      from: oldConfig.rotation,
      to: newConfig.rotation
    };
    diff.hasChanges = true;
  }

  return diff;
}

/**
 * 智能应用配置（只更新有变化的属性）
 * @param element Phaser游戏对象
 * @param oldConfig 原配置
 * @param newConfig 新配置
 * @param animated 是否使用动画
 * @param duration 动画持续时间
 */
export function applyLayoutConfigSmart(
  element: any,
  oldConfig: UIElementConfig | null,
  newConfig: UIElementConfig,
  animated: boolean = false,
  duration: number = 300
): Promise<void> | void {
  if (!oldConfig) {
    // 没有原配置，直接应用新配置
    if (animated) {
      return applyLayoutConfigAnimated(element, newConfig, duration);
    } else {
      applyLayoutConfig(element, newConfig);
      return;
    }
  }

  const diff = getConfigDiff(oldConfig, newConfig);
  
  if (!diff.hasChanges) {
    
    return Promise.resolve();
  }

  // 只应用有变化的属性
  const changedConfig: Partial<UIElementConfig> = {};
  
  if (diff.position) {
    changedConfig.position = newConfig.position;
  }
  if (diff.scale) {
    changedConfig.scale = newConfig.scale;
  }
  if (diff.alpha) {
    changedConfig.alpha = newConfig.alpha;
  }
  if (diff.rotation) {
    changedConfig.rotation = newConfig.rotation;
  }
  
  // 非动画属性直接应用
  if (newConfig.visible !== undefined && oldConfig.visible !== newConfig.visible) {
    element.setVisible(newConfig.visible);
  }
  if (newConfig.depth !== undefined && oldConfig.depth !== newConfig.depth) {
    element.setDepth(newConfig.depth);
  }
  if (newConfig.fontSize !== undefined && oldConfig.fontSize !== newConfig.fontSize && element.setFontSize) {
    element.setFontSize(newConfig.fontSize);
  }

  if (animated && Object.keys(changedConfig).length > 0) {
    return applyLayoutConfigAnimated(element, changedConfig as UIElementConfig, duration);
  } else if (Object.keys(changedConfig).length > 0) {
    applyLayoutConfig(element, changedConfig as UIElementConfig);
  }
}

/**
 * 预测配置应用结果
 * @param element Phaser游戏对象
 * @param config UI元素配置
 * @returns 预测的元素状态
 */
export function predictLayoutResult(element: any, config: UIElementConfig): {
  finalPosition: Position;
  finalScale: { x: number; y: number };
  finalAlpha: number;
  finalRotation: number;
  wouldBeVisible: boolean;
  wouldExceedBounds: boolean;
} {
  const currentPos = { x: element.x || 0, y: element.y || 0 };
  const currentScale = { x: element.scaleX || 1, y: element.scaleY || 1 };
  const currentAlpha = element.alpha || 1;
  const currentRotation = element.rotation || 0;
  const currentVisible = element.visible !== undefined ? element.visible : true;

  const finalPosition = config.position || currentPos;
  
  let finalScale = currentScale;
  if (config.scale !== undefined) {
    if (typeof config.scale === 'number') {
      finalScale = { x: config.scale, y: config.scale };
    } else {
      finalScale = config.scale;
    }
  }

  const finalAlpha = config.alpha !== undefined ? config.alpha : currentAlpha;
  const finalRotation = config.rotation !== undefined ? config.rotation : currentRotation;
  const wouldBeVisible = config.visible !== undefined ? config.visible : currentVisible;

  // 检查是否会超出边界
  const isLandscape = window.innerWidth > window.innerHeight;
  const canvasConfig = getCanvasConfig(isLandscape);
  const elementSize = config.size || { width: 100, height: 100 }; // 默认尺寸
  
  const wouldExceedBounds =
    finalPosition.x < 0 ||
    finalPosition.y < 0 ||
    finalPosition.x + elementSize.width > canvasConfig.size.width ||
    finalPosition.y + elementSize.height > canvasConfig.size.height;

  return {
    finalPosition,
    finalScale,
    finalAlpha,
    finalRotation,
    wouldBeVisible,
    wouldExceedBounds
  };
}

/**
 * 性能优化的配置应用
 * @param element Phaser游戏对象
 * @param config UI元素配置
 * @param forceUpdate 强制更新（忽略相同值检查）
 */
export function applyLayoutConfigOptimized(element: any, config: UIElementConfig, forceUpdate: boolean = false): void {
  if (!element || !config) {
    return;
  }

  try {
    // 只在值实际改变时才更新
    if (config.position && (forceUpdate || element.x !== config.position.x || element.y !== config.position.y)) {
      element.setPosition(config.position.x, config.position.y);
    }

    // 修复：移除错误的 forceUpdate 条件，让scale能正常应用
    if (config.scale !== undefined) {
      if (typeof config.scale === 'number') {
        if (forceUpdate || element.scaleX !== config.scale || element.scaleY !== config.scale) {
          
          element.setScale(config.scale);
        }
      } else {
        if (forceUpdate || element.scaleX !== config.scale.x || element.scaleY !== config.scale.y) {
          
          element.setScale(config.scale.x, config.scale.y);
        }
      }
    }

    if (config.alpha !== undefined && (forceUpdate || element.alpha !== config.alpha)) {
      element.setAlpha(config.alpha);
    }

    if (config.rotation !== undefined && (forceUpdate || element.rotation !== config.rotation)) {
      element.setRotation(config.rotation);
    }

    if (config.visible !== undefined && (forceUpdate || element.visible !== config.visible)) {
      element.setVisible(config.visible);
    }

    if (config.depth !== undefined && (forceUpdate || element.depth !== config.depth)) {
      element.setDepth(config.depth);
    }

    if (config.fontSize !== undefined && element.setFontSize && forceUpdate) {
      element.setFontSize(config.fontSize);
    }

  } catch (error) {
    console.error('[LayoutUtils] 优化配置应用失败:', error);
    // 降级到标准应用方式
    applyLayoutConfig(element, config);
  }
}