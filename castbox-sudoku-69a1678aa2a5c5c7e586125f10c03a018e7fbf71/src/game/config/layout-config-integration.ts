/**
 * 布局配置集成工具
 * 
 * 统一新旧配置系统，确保配置应用的一致性
 * 提供完整的配置映射和应用逻辑
 * 
 * @author 开发者
 * @date 2025-09-03
 */

import { ScreenOrientation } from '../types/GameTypes';
import { LayoutElement } from './layout-types';
import {
  uiLayoutConfig,
  getCurrentLayoutConfig,
  getElementConfig,
  getCanvasConfig,
  getBoardConfig,
  getNumberSelectorConfig
} from './ui-layout-config';
import {
  applyLayoutConfig,
  validateLayoutConfig,
  applyResponsiveLayout,
  getBoardCellPosition,
  getNumberButtonPosition
} from './layout-utils';

/**
 * 完整的元素映射表
 */
export const LAYOUT_ELEMENT_MAPPING: { [key in LayoutElement]: string } = {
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

/**
 * UI元素键名映射表
 */
export const UI_ELEMENT_KEY_MAPPING: { [key: string]: string } = {
  'title': 'title',
  'title-level1': 'title',
  'title-transition': 'titleTransition',
  'titleTransition': 'titleTransition',
  'title-level2': 'titleLevel2',
  'titleLevel2': 'titleLevel2',
  'star-board': 'starBoard',
  'starBoard': 'starBoard',
  'board3x3': 'board3x3',
  'board4x4': 'board4x4',
  'board9x9': 'board9x9',
  'number-selector': 'numberSelector',
  'numberSelector': 'numberSelector',
  'product-info': 'productInfo',
  'productInfo': 'productInfo',
  'interactive-button': 'interactiveButton',
  'interactiveButton': 'interactiveButton',
  'jump-button': 'interactiveButton',
  'finger-guide': 'fingerGuide',
  'fingerGuide': 'fingerGuide',
  'background': 'background'
};

/**
 * 统一的配置获取接口
 */
export class LayoutConfigIntegration {
  
  /**
   * 根据LayoutElement获取配置
   * @param element 布局元素
   * @param orientation 屏幕方向
   * @returns 元素配置
   */
  static getConfigByLayoutElement(element: LayoutElement, orientation: ScreenOrientation) {
    const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
    const configName = LAYOUT_ELEMENT_MAPPING[element];
    return getElementConfig(configName, isLandscape);
  }

  /**
   * 根据UI元素键名获取配置
   * @param elementKey UI元素键名
   * @param orientation 屏幕方向
   * @returns 元素配置
   */
  static getConfigByElementKey(elementKey: string, orientation: ScreenOrientation) {
    const isLandscape = orientation === ScreenOrientation.LANDSCAPE;
    const configName = UI_ELEMENT_KEY_MAPPING[elementKey];
    
    if (!configName) {
      console.warn(`[LayoutConfigIntegration] 未找到元素键 ${elementKey} 的配置映射`);
      return null;
    }
    
    return getElementConfig(configName, isLandscape);
  }

  /**
   * 智能应用配置到元素
   * @param element Phaser游戏对象
   * @param elementIdentifier 元素标识符（可以是LayoutElement或字符串）
   * @param orientation 屏幕方向
   * @returns 是否成功应用配置
   */
  static applyConfigToElement(
    element: any, 
    elementIdentifier: LayoutElement | string, 
    orientation: ScreenOrientation
  ): boolean {
    if (!element) {
      console.warn('[LayoutConfigIntegration] 尝试应用配置到无效元素');
      return false;
    }

    let config;
    
    // 根据标识符类型获取配置
    if (typeof elementIdentifier === 'string') {
      config = this.getConfigByElementKey(elementIdentifier, orientation);
    } else {
      config = this.getConfigByLayoutElement(elementIdentifier, orientation);
    }

    if (!config) {
      console.warn(`[LayoutConfigIntegration] 未找到 ${elementIdentifier} 的配置`);
      return false;
    }

    try {
      applyLayoutConfig(element, config);
      
      return true;
    } catch (error) {
      console.error(`[LayoutConfigIntegration] 应用配置失败:`, error);
      return false;
    }
  }

  /**
   * 批量应用配置
   * @param elements 元素映射表
   * @param orientation 屏幕方向
   * @returns 应用结果统计
   */
  static applyBatchConfigs(
    elements: Map<string, any>, 
    orientation: ScreenOrientation
  ): { success: number; failed: number; total: number } {
    const result = { success: 0, failed: 0, total: 0 };
    
    elements.forEach((element, key) => {
      result.total++;
      
      if (this.applyConfigToElement(element, key, orientation)) {
        result.success++;
      } else {
        result.failed++;
      }
    });
    
    
    return result;
  }

  /**
   * 获取元素的响应式配置
   * @param elementIdentifier 元素标识符
   * @param fromOrientation 原始方向
   * @param toOrientation 目标方向
   * @returns 响应式配置差异
   */
  static getResponsiveConfigDiff(
    elementIdentifier: LayoutElement | string,
    fromOrientation: ScreenOrientation,
    toOrientation: ScreenOrientation
  ) {
    const fromConfig = typeof elementIdentifier === 'string' ?
      this.getConfigByElementKey(elementIdentifier, fromOrientation) :
      this.getConfigByLayoutElement(elementIdentifier, fromOrientation);
      
    const toConfig = typeof elementIdentifier === 'string' ?
      this.getConfigByElementKey(elementIdentifier, toOrientation) :
      this.getConfigByLayoutElement(elementIdentifier, toOrientation);

    if (!fromConfig || !toConfig) {
      return null;
    }

    return {
      position: {
        from: fromConfig.position,
        to: toConfig.position,
        delta: {
          x: toConfig.position.x - fromConfig.position.x,
          y: toConfig.position.y - fromConfig.position.y
        }
      },
      scale: {
        from: fromConfig.scale,
        to: toConfig.scale
      },
      fontSize: {
        from: fromConfig.fontSize,
        to: toConfig.fontSize
      }
    };
  }

  /**
   * 验证元素配置完整性
   * @param elementIdentifier 元素标识符
   * @returns 验证结果
   */
  static validateElementConfig(elementIdentifier: LayoutElement | string): {
    hasPortrait: boolean;
    hasLandscape: boolean;
    isComplete: boolean;
    missingFields: string[];
  } {
    const portraitConfig = typeof elementIdentifier === 'string' ?
      this.getConfigByElementKey(elementIdentifier, ScreenOrientation.PORTRAIT) :
      this.getConfigByLayoutElement(elementIdentifier, ScreenOrientation.PORTRAIT);
      
    const landscapeConfig = typeof elementIdentifier === 'string' ?
      this.getConfigByElementKey(elementIdentifier, ScreenOrientation.LANDSCAPE) :
      this.getConfigByLayoutElement(elementIdentifier, ScreenOrientation.LANDSCAPE);

    const missingFields: string[] = [];
    
    // 检查必需字段
    const requiredFields = ['position', 'size', 'scale', 'depth', 'visible'];
    
    if (portraitConfig) {
      requiredFields.forEach(field => {
        if (!(field in portraitConfig)) {
          missingFields.push(`portrait.${field}`);
        }
      });
    }
    
    if (landscapeConfig) {
      requiredFields.forEach(field => {
        if (!(field in landscapeConfig)) {
          missingFields.push(`landscape.${field}`);
        }
      });
    }

    return {
      hasPortrait: !!portraitConfig,
      hasLandscape: !!landscapeConfig,
      isComplete: !!portraitConfig && !!landscapeConfig && missingFields.length === 0,
      missingFields
    };
  }

  /**
   * 获取所有配置的验证报告
   * @returns 完整的验证报告
   */
  static generateValidationReport(): {
    elements: { [key: string]: ReturnType<typeof LayoutConfigIntegration.validateElementConfig> };
    summary: {
      total: number;
      complete: number;
      incomplete: number;
      missingPortrait: number;
      missingLandscape: number;
    };
  } {
    const elements: any = {};
    let complete = 0;
    let incomplete = 0;
    let missingPortrait = 0;
    let missingLandscape = 0;

    // 验证所有LayoutElement
    Object.values(LayoutElement).forEach(element => {
      const validation = this.validateElementConfig(element);
      elements[element] = validation;
      
      if (validation.isComplete) {
        complete++;
      } else {
        incomplete++;
        if (!validation.hasPortrait) missingPortrait++;
        if (!validation.hasLandscape) missingLandscape++;
      }
    });

    const total = Object.values(LayoutElement).length;

    return {
      elements,
      summary: {
        total,
        complete,
        incomplete,
        missingPortrait,
        missingLandscape
      }
    };
  }

  /**
   * 调试工具：打印配置映射信息
   */
  static debugConfigMappings(): void {
    console.group('🔍 [LayoutConfigIntegration] 配置映射调试信息');
    
    
    Object.entries(LAYOUT_ELEMENT_MAPPING).forEach(([element, config]) => {
      
    });
    
    
    Object.entries(UI_ELEMENT_KEY_MAPPING).forEach(([key, config]) => {
      
    });
    
    
    const report = this.generateValidationReport();
    
    
    
    
    
    
    console.groupEnd();
  }
}

// 导出便利方法
export const {
  applyConfigToElement,
  applyBatchConfigs,
  getConfigByLayoutElement,
  getConfigByElementKey,
  validateElementConfig,
  generateValidationReport
} = LayoutConfigIntegration;