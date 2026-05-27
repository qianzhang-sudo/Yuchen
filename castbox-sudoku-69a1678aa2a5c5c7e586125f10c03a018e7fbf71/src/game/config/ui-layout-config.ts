/**
 * UI布局配置文件
 * 
 * 统一管理游戏中所有UI元素的布局参数
 * 支持横竖屏分离配置，便于调整和维护
 * 
 * @author 开发者
 * @date 2025-09-03
 */

import {
  MasterLayoutConfig,
  UIElementConfig,
  BoardLayoutConfig,
  NumberSelectorLayoutConfig,
  StarBoardConfig,
} from './layout-types';
import { GameLevel } from '../types/GameTypes';

/**
 * 完整的UI布局配置
 */
export const uiLayoutConfig: MasterLayoutConfig = {
  // 画布配置
  canvas: {
    portrait: {
      size: { width: 1080, height: 1920 },
      centerX: 540,
      centerY: 960,
      safeMargin: 60
    },
    landscape: {
      size: { width: 1920, height: 1080 },
      centerX: 960,
      centerY: 540,
      safeMargin: 90
    }
  },

  // UI元素布局配置
  ui: {
    // 竖屏布局
    portrait: {
      // 标题相关
      title: {
        position: { x: 107, y: 160 },
        scale: 1.0,
        depth: 600,
        textStyle: {
          fontSize: '72px',
          fontFamily: 'Arial Black',
          color: '#000000',
          fontStyle: 'bold',
          fontWeight: 'bold',
          align: 'left',
          text: 'FILL THE NUMBERS'
        }
      },
      titleTransition: {
        position: { x: 66, y: 210 },
        scale: 1.0,
        depth: 600
      },
      titleLevel2: {
        position: { x: 64, y: 210 },
        scale: 1.0,
        depth: 600
      },

      // 星星显示板
      starBoard: {
        position: { x: 425, y: 425 },
        scale: 1.0,
        depth: 500,
        
        // 星星分数专用配置
        initialStars: 0,      // 初始0颗星
        maxStars: 3,          // 最多3颗星
        showScore: true,
        initialScore: 0,
        
        // 星星图标配置
        starScale: 1.2,       // 稍微减小单颗星星尺寸
        starSpacing: 100,     // 星星之间的间距
        
        // 分数文本样式配置
        scoreTextStyle: {
          fontSize: '96px',
          fontFamily: 'Arial Black',
          color: '#ffd736',
          fontStyle: 'bold',
          fontWeight: 'bold'
        },
        
        // 布局间距配置
        spacing: 80,
        textOffset: {
          x: 320,  // 竖屏时文本相对星星组的X偏移（3颗星后）
          y: 6   // 文本相对星星的Y偏移（垂直微调）
        },
        
        // 动画配置
        animationConfig: {
          entrance: true,
          duration: 500,
          delay: 200
        }
      } as StarBoardConfig,

      // 棋盘相关
      board3x3: {
        position: { x: 190, y: 620 },
        depth: 300,
        // 网格配置
        cellSize: { width: 224, height: 222 },
        cellSpacing: 0,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 20, height: 20 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 6, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 6, color: 0x7282a6, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 6, color: 0x000000, alpha: 1 }           // 外边框
        }
      } as any,
      board4x4: {
        position: { x: 145, y: 520 },
        depth: 300,
        // 网格配置
        cellSize: { width: 200, height: 200 },
        cellSpacing: 4,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 20, height: 20 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 6, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 6, color: 0x000000, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 8, color: 0x000000, alpha: 1 }            // 外边框
        }
      } as any,
      board9x9: {
        position: { x: 75, y: 523 },
        depth: 300,
        // 网格配置
        cellSize: { width: 101, height: 100 },
        cellSpacing: 2,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 0, height: 0 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 4, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 4, color: 0x000000, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 6, color: 0x000000, alpha: 1 }           // 外边框
        }
      } as any,

      // 数字选择器（集成拖拽功能）
      numberSelector: {
        position: { x: 220, y: 1540 },  // 默认值（向后兼容）
        // 按关卡区分的 position 配置
        positionByLevel: {
          level1: { x: 190, y: 1540 },  // 第一关（4个数字）的位置
          level2: { x: 100, y: 1540 }   // 第二关（9个数字）的位置
        },
        size: { width: 920, height: 88 },
        totalSize: { width: 920, height: 88 },
        singleSize: { width: 88, height: 88 },
        spacing: 200,  // 默认值（向后兼容）
        // 按关卡区分的 spacing 配置
        spacingByLevel: {
          level1: 230,  // 第一关（4个数字）：更大的间距
          level2: 108   // 第二关（9个数字）：较小的间距
        },
        count: 9,
        layout: 'horizontal',
        scale: 1.0,
        numberScale: 1.0,
        depth: 450,
        enableDrag: true
      } as any,  // 包含扩展属性

      // 底部UI（修复边界问题）
      productInfo: {
        position: { x: 90, y: 1748 },
        scale: 1.0,
        depth: 200
      },
      interactiveButton: {
        position: { x: 814, y: 1830 },
        scale: 1.0,
        depth: 200
      },

      // 引导元素
      fingerGuide: {
        position: { x: 400, y: 800 },
        scale: 1.0,
        alpha: 0.8,
        depth: 800
      },

      // 背景
      background: {
        position: { x: 0, y: 0 },
        scale: 1.0,
        depth: 0
      }
    } as any,  // 使用any类型来包含扩展属性

    // 横屏布局
    landscape: {
      // 标题相关
      title: {
        position: { x: 1100, y: 180 },
        scale: 0.7,
        depth: 600,
        textStyle: {
          fontSize: '56px',
          fontFamily: 'Arial Black',
          color: '#000000',
          fontStyle: 'bold',
          fontWeight: 'bold',
          align: 'left',
          text: 'FILL THE NUMBERS'
        }
      },
      titleTransition: {
        position: { x: 900, y: 190 },
        scale: 0.9,
        depth: 600
      },
      titleLevel2: {
        position: { x: 1000, y: 190 },
        scale: 0.9,
        depth: 600
      },

      // 星星显示板
      starBoard: {
        position: { x: 450, y: 120 },
        scale: 1,
        depth: 500,
        
        // 星星分数专用配置
        initialStars: 0,      // 初始0颗星
        maxStars: 3,          // 最多3颗星
        showScore: true,
        initialScore: 0,
        
        // 星星图标配置
        starScale: 0.7,       // 稍微减小单颗星星尺寸
        starSpacing: 60,      // 星星之间的间距
        
        // 分数文本样式配置
        scoreTextStyle: {
          fontSize: '72px',
          fontFamily: 'Arial Black',
          color: '#ffd736',
        },
        
        // 布局间距配置
        spacing: 30,
        textOffset: {
          x: 180,  // 横屏时文本相对星星组的X偏移（3颗星后）
          y: 6   // 文本相对星星的Y偏移（垂直微调）
        },
        
        // 动画配置
        animationConfig: {
          entrance: true,
          duration: 500,
          delay: 200
        }
      } as StarBoardConfig,

      // 棋盘相关
      board3x3: {
        position: { x: 270, y: 390 },
        depth: 300,
        // 网格配置
        cellSize: { width: 160, height: 160 },
        cellSpacing: 4,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 20, height: 20 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 4, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 3, color: 0x7282a6, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 8, color: 0x000000, alpha: 1 }            // 外边框
        }
      } as any,
      board4x4: {
        position: { x: 240, y: 210 },
        depth: 300,
        // 网格配置
        cellSize: { width: 170, height: 170 },
        cellSpacing: 4,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 20, height: 20 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 3, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 5, color: 0x000000, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 6, color: 0x000000, alpha: 1 }           // 外边框
        }
      } as any,
      board9x9: {
        position: { x: 160, y: 200 },
        depth: 300,
        // 网格配置
        cellSize: { width: 80, height: 80 },
        cellSpacing: 4,
        gridOffset: { x: 0, y: 0 }, // 使用自绘网格，不需要偏移
        interactionPadding: { width: 0, height: 0 },
        // 网格线条样式配置
        gridStyle: {
          normalLine: { width: 1, color: 0x9aa6c2, alpha: 1 },      // 普通线条
          groupLine: { width: 5, color: 0x000000, alpha: 1 },       // 2x2或3x3区域加重线条
          border: { width: 5, color: 0x000000, alpha: 1 }           // 外边框
        }
      } as any,

      // 数字选择器（集成拖拽功能）
      numberSelector: {
        position: { x: 1160, y: 496 },  // 默认值（向后兼容）
        // 按关卡区分的 position 配置
        positionByLevel: {
          level1: { x: 1120, y: 496 },  // 第一关（4个数字）的位置
          level2: { x: 1020, y: 496 }   // 第二关（9个数字）的位置
        },
        size: { width: 635, height: 88 },
        totalSize: { width: 635, height: 88 },
        singleSize: { width: 55, height: 75 },
        spacing: 160,  // 默认值（向后兼容）
        // 按关卡区分的 spacing 配置
        spacingByLevel: {
          level1: 180,  // 第一关（4个数字）：更大的间距
          level2: 96   // 第二关（9个数字）：较小的间距
        },
        count: 9,
        layout: 'horizontal',
        scale: 1,
        numberScale: 1,
        depth: 450,
        enableDrag: true
      } as any,  // 包含扩展属性

      // 底部UI
      productInfo: {
        position: { x: 1040, y: 746 },
        scale: 0.8,
        depth: 200
      },
      interactiveButton: {
        position: { x: 1660, y: 816 },
        scale: 0.9,
        depth: 200
      },

      // 引导元素
      fingerGuide: {
        position: { x: 570, y: 490 },
        scale: 1.0,
        alpha: 0.8,
        depth: 800
      },

      // 背景
      background: {
        position: { x: 0, y: 0 },
        scale: 1.0,
        depth: 0
      }
    }
  },

  // 动画配置
  animations: {
    title: {
      alpha: {
        from: 0,
        to: 1,
        duration: 500,
        ease: 'Back.easeOut'
      },
      scale: {
        from: 1.2,
        to: 1.0,
        duration: 500,
        ease: 'Back.easeOut'
      }
    },
    starBoard: {
      scale: {
        from: 0.8,
        to: 1.2,
        duration: 300,
        ease: 'Back.easeOut'
      }
    },
    fingerGuide: {
      scale: {
        from: 0.8,
        to: 1.2,
        duration: 1000,
        ease: 'Sine.easeInOut'
      },
      alpha: {
        from: 0.6,
        to: 1.0,
        duration: 1000,
        ease: 'Sine.easeInOut'
      }
    },
    numberSelector: {
      alpha: {
        from: 0,
        to: 1,
        duration: 300,
        ease: 'Power2.easeOut'
      }
    },
    board: {
      scale: {
        from: 0.9,
        to: 1.0,
        duration: 400,
        ease: 'Back.easeOut'
      },
      alpha: {
        from: 0,
        to: 1,
        duration: 400,
        ease: 'Power2.easeOut'
      }
    }
  },

  // 响应式配置
  responsive: {
    enabled: true,
    breakpoints: {
      landscape: { width: 1920, height: 1080 },
      portrait: { width: 1080, height: 1920 }
    },
    adaptationRules: {
      scaleWithScreen: true,
      maintainAspectRatio: true,
      centerOnResize: false
    }
  },

  // 验证配置
  validation: {
    enabled: true,
    boundaryCheck: true,
    overlapCheck: false,
    minSizeCheck: true
  },

  // 调试配置
  debug: {
    showDebugInfo: false,
    showBounds: false,
    showCenterPoints: false,
    debugColor: '#ff0000'
  }
};

/**
 * 获取当前方向的UI布局配置
 * @param isLandscape 是否为横屏
 * @returns 当前方向的布局配置
 */
export function getCurrentLayoutConfig(isLandscape: boolean) {
  return isLandscape ? uiLayoutConfig.ui.landscape : uiLayoutConfig.ui.portrait;
}

/**
 * 获取元素配置
 * @param elementName 元素名称
 * @param isLandscape 是否为横屏
 * @returns 元素配置
 */
export function getElementConfig(elementName: string, isLandscape: boolean): UIElementConfig | undefined {
  const layout = getCurrentLayoutConfig(isLandscape);
  return layout[elementName];
}

/**
 * 获取画布配置
 * @param isLandscape 是否为横屏
 * @returns 画布配置
 */
export function getCanvasConfig(isLandscape: boolean) {
  return isLandscape ? uiLayoutConfig.canvas.landscape : uiLayoutConfig.canvas.portrait;
}

/**
 * 获取棋盘配置
 * @param isLandscape 是否为横屏
 * @returns 棋盘配置
 */
export function getBoardConfig(isLandscape: boolean): BoardLayoutConfig | undefined {
  // 棋盘配置已直接合并到主配置中，不再使用 specialConfigs
  // 直接从 portrait/landscape 配置中返回棋盘相关配置
  const layout = isLandscape ? uiLayoutConfig.ui.landscape : uiLayoutConfig.ui.portrait;
  
  // 返回包含 board3x3、board4x4 和 board9x9 的配置对象
  return {
    board3x3: layout.board3x3,
    board4x4: layout.board4x4,
    board9x9: layout.board9x9
  } as any;
}

/**
 * 获取数字选择器配置
 * @param isLandscape 是否为横屏
 * @param level 关卡（可选，用于获取对应关卡的 spacing 和 position）
 * @returns 数字选择器配置
 */
export function getNumberSelectorConfig(isLandscape: boolean, level?: GameLevel): NumberSelectorLayoutConfig | undefined {
  const config = isLandscape ?
    uiLayoutConfig.ui.landscape.numberSelector :
    uiLayoutConfig.ui.portrait.numberSelector;
  
  if (!config) {
    return undefined;
  }
  
  // 如果有关卡参数，使用对应关卡的配置
  const configWithLevel = { ...config } as any;
  if (level) {
    const levelKey = level === GameLevel.LEVEL_1 ? 'level1' : 'level2';
    
    // 使用对应关卡的 spacing
    if (configWithLevel.spacingByLevel && configWithLevel.spacingByLevel[levelKey] !== undefined) {
      configWithLevel.spacing = configWithLevel.spacingByLevel[levelKey];
    }
    
    // 使用对应关卡的 position
    if (configWithLevel.positionByLevel && configWithLevel.positionByLevel[levelKey]) {
      configWithLevel.position = { ...configWithLevel.positionByLevel[levelKey] };
    }
  }
  
  // 返回数字选择器的完整配置
  return configWithLevel as NumberSelectorLayoutConfig;
}

/**
 * 获取动画配置
 * @param elementName 元素名称
 * @returns 动画配置
 */
export function getAnimationConfig(elementName: string) {
  return uiLayoutConfig.animations?.[elementName];
}

// 导出默认配置
export default uiLayoutConfig;
