/**
 * 全局布局配置
 * 统一管理所有尺寸、比例和布局相关的常量
 */

import { getGuideConfig, getAnimationConfig, getPuzzleConfig } from '@/config/outputConfig';

// 设计稿基准尺寸
export const LayoutConfig = {
  // 设计稿尺寸（用于比例计算）
  DESIGN_WIDTH: 1080,
  DESIGN_HEIGHT: 1920,
  DESIGN_WIDTH_LANDSCAPE: 1920,
  DESIGN_HEIGHT_LANDSCAPE: 1080,
  
  // 边距和间距比例
  MARGIN_RATIO: 0.05, // 5%边距
  PADDING_RATIO: 0.037, // 40/1080 ≈ 3.7%
  
  // 内容偏移配置（用于1920x1920画布中居中显示原1080x1920内容）
  CONTENT_OFFSET_X: 0, // (1920-1080)/2 = 420，向右偏移以居中
  
  // 瓶子配置
  BOTTLE: {
    ROWS: 3,
    COLUMNS: 6,
    POUR_DISTANCE_RATIO: 0.324, // 350/1080 ≈ 32.4%
    POUR_DISTANCE_RATIO_LANDSCAPE: 0.130, // 250/1920 ≈ 13%
    MAX_COLORS: 4, // 🔴 瓶子中最大液体层数（关键配置）
    WATER_LINE_WIDTH: 10,
    BOTTOM_OFFSET_RATIO: 0.12, // 高脚杯底部偏移量比例（相对于瓶子高度），用于液体位置计算
    STREAM_ARC_RADIUS_RATIO: 0.15, // 水柱顶端四分之一圆弧的半径（相对于瓶子宽度的比例）
    
    // 间距配置
    GAP: {
      HORIZONTAL_RATIO: 0.043, // 横向间距比例 (100/1080 ≈ 9.3%)
      VERTICAL_RATIO: 0.037,   // 纵向间距比例 (40/1080 ≈ 3.7%)
      MIN_HORIZONTAL: 50,      // 最小横向间距（像素）
      MAX_HORIZONTAL: 150,     // 最大横向间距（像素）
      MIN_VERTICAL: 20,        // 最小纵向间距（像素）
      MAX_VERTICAL: 80         // 最大纵向间距（像素）
    },
    
    // 位置配置
    POSITION: {
      // 水平居中配置
      CENTER_X: true,          // 是否水平居中
      X_OFFSET: 0,             // X轴偏移量（像素）
      X_OFFSET_RATIO: 0,       // X轴偏移比例（相对于屏幕宽度）
      
      // 垂直居中配置
      CENTER_Y: true,          // 是否垂直居中
      Y_OFFSET: 30,            // Y轴偏移量（像素）
      Y_OFFSET_RATIO: 0.016,   // Y轴偏移比例（相对于屏幕高度，30/1920 ≈ 1.6%）
      
      // 布局区域配置
      LAYOUT_WIDTH_RATIO: 0.9,  // 布局区域宽度比例（相对于屏幕宽度）
      LAYOUT_HEIGHT_RATIO: 0.7, // 布局区域高度比例（相对于屏幕高度）
      
      // 内容偏移（用于1920x1920画布中居中显示原1080x1920内容）
      CONTENT_OFFSET_X: 0,   // 内容X轴偏移（像素）
      CONTENT_OFFSET_X_RATIO: 0.219 // 内容X轴偏移比例（420/1920 ≈ 21.9%）
    }
  },

  // 液体配置
  LIQUID: {
    MAX_LAYERS: 4, // 🔴 每个瓶子最大液体层数（与BOTTLE.MAX_COLORS保持一致）
    LAYER_SPACING_RATIO: -0.04, // 液体层之间的间距补正值比例（相对于瓶子高度，用于处理素材凹陷）- 原值-14基于1920高度计算
    TOP_IMAGE_SPACING_RATIO: 0.12, // 顶部泡沫图片的Y轴偏移比例（相对于瓶子高度）- 调整为更小值以适应4层
    SIDE_WIDTH_RATIO: 0.8, // 侧面液体宽度相对于瓶子宽度的比例
    POURING_WIDTH_RATIO: 10.0, // 倒水时液体宽度比例（增大到10倍以适应更大的倾斜角度）
    SURFACE_WAVE: {
      AMPLITUDE_RATIO: 0.06, // 初始液面波动幅度（占瓶子高度的比例）
      DAMPING: 0.55,         // 每个周期的衰减系数
      CYCLE_COUNT: 4,        // 波动周期数量
      CYCLE_DURATION: 200,   // 单个周期时长（毫秒）
      SETTLE_DURATION: 220,  // 恢复到静止状态的时间（毫秒）
      HORIZONTAL_RATIO: 0.28, // 横向位移相对于纵向幅度的比例
      ANGLE_DEGREES: 2.2,    // 液面倾角的最大幅度（角度）
      FIRST_OVERSHOOT: 1.15, // 初始周期的超调系数
      LAST_SWING_RATIO: 0.35, // 最后一次摆动的幅度系数
      EASE: 'Sine.easeOut',  // 周期内的缓动函数
      SETTLE_EASE: 'Quad.easeOut', // 回归静止时的缓动函数
      TRIGGER_DELAY: 70,     // 动作完成后延迟触发波动的时间（毫秒）
      MIN_TRIGGER_DISTANCE: 2 // 小于该位移时不触发余晃动画（像素）
    },

    // 深度层级配置
    DEPTH: {
      // 正常状态
      NORMAL: {
        CONTAINER: 0,           // 瓶子容器
        BOTTLE_SHAPE: 0,        // 瓶子形状
        MASK: 0,               // 遮罩
        LIQUID_SIDE: 1,        // 液体侧面
        LIQUID_TOP: 5,         // 液体顶部泡沫
        BOTTLE_SURFACE: 10,    // 瓶子表面
        BOTTLE_HIGHLIGHT: 11   // 高亮效果
      },
      // 倒水状态
      POURING: {
        CONTAINER: 15,              // 瓶子容器
        BOTTLE_SHAPE: 15,           // 瓶子形状
        MASK: 15,                   // 遮罩
        WATER_FLOW: 14,             // 水流（圆弧）- 在杯子和液体后面
        LIQUID_SIDE: 16,            // 液体侧面
        TEMP_LIQUID: 18,            // 临时液体层（水位下降动画）
        LIQUID_TOP: 20,             // 液体顶部泡沫
        REMAINING_LIQUID_SIDE: 21,  // 剩余液体侧面（不倒出的部分）
        REMAINING_LIQUID_TOP: 22,   // 剩余液体顶部（不倒出的部分）
        BOTTLE_SURFACE: 25,         // 瓶子表面
        BOTTLE_HIGHLIGHT: 26,       // 高亮效果
        TARGET_LIQUID: 30,          // 目标瓶子新液体
        WATER_SPLASH: 31            // 水花粒子
      }
    },

    // 倾倒动画配置
    POUR_OFFSETS: {
      X_DEFAULT: -110, // 默认X轴偏移
      Y_DEFAULT: 280, // 默认Y轴偏移（目标瓶子上方的距离）
      Y_LANDSCAPE: 100, // 横屏模式Y轴偏移
      X_EDGE: 230, // 边缘瓶子的额外X轴偏移
      EDGE_THRESHOLD: 200 // 判定为边缘瓶子的阈值
    },

    // 水流线动画配置
    WATER_LINE: {
      INITIAL_HEIGHT: 10, // 初始高度
      INITIAL_WIDTH: 1, // 初始宽度（细）
      MAX_WIDTH: 3, // 最大宽度（粗）
      FINAL_WIDTH: 0, // 最终宽度（最细）
      MAX_HEIGHT_RATIO: 0.93, // 最大高度比例
      LENGTH_OFFSET: 40 // 水流长度补正值，用于补偿液体层素材的空白边缘（宁可超过也不能少）
    },

    // 高亮效果配置
    HIGHLIGHT_SCALE: 1.05, // 选中瓶子时的高亮缩放比例

    // 吸管动画配置
    STRAW: {
      SCALE: 0.85, // 吸管缩放比例
      SCALE_LANDSCAPE: 0.6, // 横屏时吸管缩放比例
      INITIAL_Y_OFFSET: 0, // 初始Y偏移（相对于瓶子顶部）
      FINAL_Y_OFFSET: 90, // 最终Y偏移（插入后的位置）
      X_OFFSET: 25, // X轴偏移
      ANIMATION_DURATION: 800 // 动画时长（毫秒）
    }
  },

  // 游戏配置
  GAME: {
    MAX_STEPS_BEFORE_POPUP: 15, // 默认步数阈值，实际值可通过 output-config.json 覆盖
  },
  
  // UI元素比例
  UI: {
    HEAD_SIZE_RATIO: 0.139, // 150/1080 ≈ 13.9%
    LOGO_SCALE_PORTRAIT: 0.5,
    LOGO_SCALE_LANDSCAPE: 1.0,
    TEXT_CONTAINER_Y_RATIO: 0.885, // 1700/1920 ≈ 88.5%
    BOTTLE_Y_RATIO: 0.219, // 420/1920 ≈ 21.9%
    BAR_CONTAINER_Y_OFFSET: 0.052, // 100/1920 ≈ 5.2%

    // Logo左上角配置
    LOGO_TOP_LEFT: {
      X: 20, // X坐标（像素）- 20 + 420偏移
      Y: 20, // Y坐标（像素）
      SCALE_PORTRAIT: 0.7, // 竖屏缩放
      SCALE_LANDSCAPE: 0.25, // 横屏缩放
    },

    // Download按钮配置（替代原来的右下角Logo和Name）
    DOWNLOAD_BUTTON: {
      X_PORTRAIT: 695, // 竖屏X偏移（相对于屏幕中心，275 + 420偏移）
      Y_PORTRAIT: 800, // 竖屏Y偏移（相对于屏幕中心）
      X_LANDSCAPE: 720, // 横屏X偏移（相对于屏幕中心，300 + 420偏移）
      Y_LANDSCAPE: 200, // 横屏Y偏移（相对于屏幕中心）
      SCALE_PORTRAIT: 0.3,
      SCALE_LANDSCAPE: 0.5,
    },

    // 标题文本配置
    TITLE_TEXT: {
      Y_PORTRAIT: 200, // 竖屏Y坐标
      Y_LANDSCAPE: 0, // 横屏Y坐标
      SCALE_PORTRAIT: 1.0,
      SCALE_LANDSCAPE: 1.0,
    }
  },
  
  // Splash场景布局比例
  SPLASH: {
    PORTRAIT: {
      BACKGROUND: { x: 0.5625, y: 0.5625 }, // (540+420)/1920, 1080/1920
      LIQUID_FLOW: { x: 0.5625, y: 0.5625 },
      TITLE: { x: 0.5625, y: 0.417 }, // (540+420)/1920, 800/1920
      INSTRUCTION: { x: 0.5625, y: 0.9375 } // (540+420)/1920, 1800/1920
    },
    LANDSCAPE: {
      BACKGROUND: { x: 0.5625, y: 0.5 }, // (540+420)/1920, 540/1080
      LIQUID_FLOW: { x: 0.5625, y: 0.5 },
      TITLE: { x: 0.5625, y: 0.278 }, // (540+420)/1920, 300/1080
      INSTRUCTION: { x: 0.5625, y: 0.741 } // (540+420)/1920, 800/1080
    }
  },
  
  // 引导系统配置
  GUIDE: {
    FINGER_OFFSET_RATIO: { x: 0.229, y: -0.0156 }, // (20+420)/1920, -30/1920
    FINGER_OFFSET_RATIO_LANDSCAPE: { x: 0.229, y: -0.0278 }, // (20+420)/1920, -30*0.7/1080
    CIRCLE_SCALE: { min: 0.8, max: 1.2 },
    ANIMATION_DURATION: 1000,
    IDLE_TIMEOUT: 5000
  },
  
  // 弹框系统配置
  POPUP: {
    BUTTON_SPACING_RATIO_PORTRAIT: 0.093, // 100/1080
    BUTTON_SPACING_RATIO_LANDSCAPE: 0.0625, // 120/1920
    PRODUCT_INFO_Y_RATIO_PORTRAIT: -0.026, // -50/1920
    PRODUCT_INFO_Y_RATIO_LANDSCAPE: -0.0278, // -30/1080
    BUTTON_Y_RATIO_PORTRAIT: 0.052, // 100/1920
    BUTTON_Y_RATIO_LANDSCAPE: 0.056, // 60/1080
    ANIMATION_DURATION: 500
  },
  
  // 动画配置
  ANIMATION: {
    DURATION_SHORT: 200,
    DURATION_MEDIUM: 500,
    DURATION_LONG: 1000,
    DURATION_BOTTLE_MOVE: 300,  // 水瓶移动和倾斜时长
    DURATION_POUR: 600,  // 倒水过程时长（液体减少）
    DURATION_WATER_FLOW: 600,  // 水流线动画时长
    TRANSITION_DURATION: 500,
    PICKUP_OFFSET: 100,
    TILT_ANGLE: 30,
    TILT_ANGLE_LANDSCAPE: -32,

    // 每层液体的倾斜角度配置（可调整）
    // 每个层位置包含两个角度：
    // - initial: 倒水开始时的倾斜角度
    // - pour: 液面开始下降时的倾斜角度（比initial增加5度）
    LAYER_TILT_ANGLES: {
      // 竖屏模式下的倾斜角度（从底层到顶层）
      // 索引0=第1层（底层），索引3=第4层（顶层）
      PORTRAIT: [
        { initial: 82, pour: 87 },  // 第1层（底层）- 最大倾斜角度
        { initial: 75, pour: 80 },  // 第2层
        { initial: 60, pour: 65 },  // 第3层
        { initial: 50, pour: 55 }   // 第4层（顶层）- 最小倾斜角度
      ],
      // 横屏模式下的倾斜角度（从底层到顶层）
      // 索引0=第1层（底层），索引3=第4层（顶层）
      LANDSCAPE: [
        { initial: -82, pour: -87 }, // 第1层（底层）- 最大倾斜角度
        { initial: -75, pour: -80 }, // 第2层
        { initial: -60, pour: -65 }, // 第3层
        { initial: -50, pour: -55 }  // 第4层（顶层）- 最小倾斜角度
      ]
    },

    // 瓶子倾斜时的旋转原点配置
    BOTTLE_ORIGIN: {
      // 倾斜时使用右上角附近作为旋转原点
      TILT: { x: 1, y: 0 },
      // 正常状态使用中心点
      NORMAL: { x: 0.5, y: 0.5 }
    },

    // 倒水位置配置（相对于杯子的相对坐标）
    // (0, 0) = 左上角, (1, 1) = 右下角, (0.5, 0.5) = 中心
    // 向右倾斜时使用 POUR_POSITION_RIGHT（例如 (1, 0) 表示右上角）
    // 向左倾斜时使用 POUR_POSITION_LEFT（例如 (0, 0) 表示左上角）
    // 注意：配置的是圆弧的上方端点（非水柱对接端），实际使用的值通过 getPourPositionConfig() 函数获取，支持从 output-config.json 配置
    POUR_POSITION_RIGHT: {
      x: 1,   // X轴相对位置（0-1，1表示右边缘）- 默认值，对应圆弧右侧端点
      y: 0    // Y轴相对位置（0-1，0表示上边缘）- 默认值
    },
    POUR_POSITION_LEFT: {
      x: 0,   // X轴相对位置（0-1，0表示左边缘）- 默认值，对应圆弧左侧端点
      y: 0    // Y轴相对位置（0-1，0表示上边缘）- 默认值
    }
  }
};

/**
 * 素材尺寸管理器
 * 动态获取实际素材尺寸
 */
export class AssetDimensionManager {
  static getActualBottleSize(scene: Phaser.Scene): { width: number; height: number } {
    // 检查scene和textures是否存在
    if (!scene || !scene.textures) {
      console.warn('Scene or textures not available, using default bottle size');
      return { width: 120, height: 160 }; // 默认瓶子尺寸
    }
    
    const texture = scene.textures.get('bottle-cocktail'); // 使用实际的瓶子素材key
    if (!texture) {
      console.warn('Bottle texture not found, using default bottle size');
      return { width: 120, height: 160 }; // 默认瓶子尺寸
    }
    
    const frame = texture.get();
    if (!frame) {
      console.warn('Bottle frame not found, using default bottle size');
      return { width: 120, height: 160 }; // 默认瓶子尺寸
    }
    
    return {
      width: frame.width,
      height: frame.height
    };
  }
}

/**
 * 响应式辅助工具类
 */
export class ResponsiveHelper {
  /**
   * 获取当前屏幕的缩放因子 - 始终使用竖屏模式
   */
  static getScaleFactor(gameSize: { width: number; height: number }): number {
    return Math.min(
      gameSize.width / LayoutConfig.DESIGN_WIDTH,
      gameSize.height / LayoutConfig.DESIGN_HEIGHT
    );
  }
  
  /**
   * 根据屏幕尺寸缩放数值
   */
  static scaleValue(value: number, gameSize: { width: number; height: number }): number {
    return value * this.getScaleFactor(gameSize);
  }
  
  /**
   * 根据屏幕宽度计算比例值
   */
  static getWidthRatio(ratio: number, gameSize: { width: number; height: number }): number {
    return gameSize.width * ratio;
  }
  
  /**
   * 根据屏幕高度计算比例值
   */
  static getHeightRatio(ratio: number, gameSize: { width: number; height: number }): number {
    return gameSize.height * ratio;
  }
  
  /**
   * 获取瓶子尺寸 - 完全基于displaySize动态计算，应用bottleScale
   */
  static getBottleSize(gameSize: { width: number; height: number }, scene: Phaser.Scene): { width: number; height: number } {
    const actualSize = AssetDimensionManager.getActualBottleSize(scene);
    const actualAspectRatio = actualSize.height / actualSize.width;
    const posConfig = LayoutConfig.BOTTLE.POSITION;
    
    // 从配置读取行列数和bottleScale
    const puzzleConfig = getPuzzleConfig();
    const cols = puzzleConfig.cols ?? LayoutConfig.BOTTLE.COLUMNS;
    const rows = puzzleConfig.rows ?? LayoutConfig.BOTTLE.ROWS;
    const bottleScale = puzzleConfig.bottleScale ?? 1.0;
    
    // 基于配置的布局区域计算杯子尺寸
    const availableWidth = gameSize.width * posConfig.LAYOUT_WIDTH_RATIO;
    const availableHeight = gameSize.height * posConfig.LAYOUT_HEIGHT_RATIO;
    
    // 根据配置的行列数计算单个杯子的最大尺寸
    const maxBottleWidth = availableWidth / cols;
    const maxBottleHeight = availableHeight / rows;
    
    // 选择较小的尺寸以确保杯子完全可见
    let bottleWidth, bottleHeight;
    if (maxBottleWidth * actualAspectRatio <= maxBottleHeight) {
      bottleWidth = maxBottleWidth * 0.8; // 留出间距
      bottleHeight = bottleWidth * actualAspectRatio;
    } else {
      bottleHeight = maxBottleHeight * 0.8; // 留出间距
      bottleWidth = bottleHeight / actualAspectRatio;
    }
    
    // 应用bottleScale
    return { 
      width: bottleWidth * bottleScale, 
      height: bottleHeight * bottleScale 
    };
  }
  
  /**
   * 获取瓶子间距 - 横向间距基于配置，纵向间距使用配置的rowGap
   */
  static getBottleGap(gameSize: { width: number; height: number }): { gapX: number; gapY: number } {
    // 基于配置计算横向间距
    const gapConfig = LayoutConfig.BOTTLE.GAP;
    
    // 横向间距：基于比例计算，但限制在最小/最大值范围内
    const horizontalRatio = gapConfig.HORIZONTAL_RATIO;
    const gapX = Math.max(
      gapConfig.MIN_HORIZONTAL,
      Math.min(
        gapConfig.MAX_HORIZONTAL,
        gameSize.width * horizontalRatio
      )
    );
    
    // 纵向间距：从配置读取rowGap，限制在最小/最大值范围内
    const puzzleConfig = getPuzzleConfig();
    const rowGapRatio = puzzleConfig.rowGap ?? gapConfig.VERTICAL_RATIO;
    const gapY = Math.max(
      gapConfig.MIN_VERTICAL,
      Math.min(
        gapConfig.MAX_VERTICAL,
        gameSize.height * rowGapRatio
      )
    );
    
    return { gapX, gapY };
  }
  
  /**
   * 计算瓶子位置 - 基于配置的行列数布局，游戏区域居中
   */
  static calculateBottlePositions(gameSize: { width: number; height: number }, scene: Phaser.Scene): Array<{ x: number; y: number; row: number; col: number }> {
    const { width: bottleWidth, height: bottleHeight } = this.getBottleSize(gameSize, scene);
    const { gapX, gapY } = this.getBottleGap(gameSize);
    const positions = [];
    const posConfig = LayoutConfig.BOTTLE.POSITION;

    // 从配置读取行列数
    const puzzleConfig = getPuzzleConfig();
    const cols = puzzleConfig.cols ?? LayoutConfig.BOTTLE.COLUMNS;
    const rows = puzzleConfig.rows ?? LayoutConfig.BOTTLE.ROWS;

    // 计算整个网格的总尺寸
    const totalGridWidth = bottleWidth * cols + gapX * (cols - 1);
    const totalGridHeight = bottleHeight * rows + gapY * (rows - 1);

    // 计算X轴起始位置 - 始终居中
    let startX: number;
    if (posConfig.CENTER_X) {
      // 水平居中
      startX = (gameSize.width - totalGridWidth) / 2;
    } else {
      // 使用固定偏移
      startX = posConfig.X_OFFSET + gameSize.width * posConfig.X_OFFSET_RATIO;
    }
    
    // 添加内容偏移（用于1920x1920画布中居中显示原1080x1920内容）
    startX += posConfig.CONTENT_OFFSET_X;

    // 计算Y轴起始位置 - 始终居中
    let startY: number;
    if (posConfig.CENTER_Y) {
      // 垂直居中
      startY = (gameSize.height - totalGridHeight) / 2;
    } else {
      // 使用固定偏移
      startY = posConfig.Y_OFFSET + gameSize.height * posConfig.Y_OFFSET_RATIO;
    }
    
    // 添加Y轴偏移
    startY += posConfig.Y_OFFSET;
    
    // 生成基于配置行列数的布局位置
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = startX + col * (bottleWidth + gapX);
        const y = startY + row * (bottleHeight + gapY);
        positions.push({ x, y, row, col });
      }
    }
    
    return positions;
  }
  
  /**
   * 获取Splash场景布局
   */
  static getSplashLayout(gameSize: { width: number; height: number }) {
    const isLandscape = gameSize.width > gameSize.height;
    const layout = isLandscape ? LayoutConfig.SPLASH.LANDSCAPE : LayoutConfig.SPLASH.PORTRAIT;
    
    return {
      background: {
        x: gameSize.width * layout.BACKGROUND.x,
        y: gameSize.height * layout.BACKGROUND.y
      },
      liquidFlow: {
        x: gameSize.width * layout.LIQUID_FLOW.x,
        y: gameSize.height * layout.LIQUID_FLOW.y
      },
      title: {
        x: gameSize.width * layout.TITLE.x,
        y: gameSize.height * layout.TITLE.y
      },
      instruction: {
        x: gameSize.width * layout.INSTRUCTION.x,
        y: gameSize.height * layout.INSTRUCTION.y
      }
    };
  }
  
  /**
   * 获取引导系统配置
   */
  static getGuideConfig(gameSize: { width: number; height: number }) {
    const isLandscape = gameSize.width > gameSize.height;
    const offsetRatio = isLandscape
      ? LayoutConfig.GUIDE.FINGER_OFFSET_RATIO_LANDSCAPE
      : LayoutConfig.GUIDE.FINGER_OFFSET_RATIO;
    
    // 从 output-config.json 读取引导配置
    const guideConfig = getGuideConfig();
    
    return {
      fingerOffset: {
        x: gameSize.width * offsetRatio.x,
        y: gameSize.height * offsetRatio.y
      },
      circleScale: LayoutConfig.GUIDE.CIRCLE_SCALE,
      animationDuration: LayoutConfig.GUIDE.ANIMATION_DURATION,
      idleTimeout: guideConfig.displayInterval
    };
  }
  
  /**
   * 获取弹框系统配置
   */
  static getPopupConfig(gameSize: { width: number; height: number }) {
    const isLandscape = gameSize.width > gameSize.height;
    
    return {
      buttonSpacing: isLandscape 
        ? gameSize.width * LayoutConfig.POPUP.BUTTON_SPACING_RATIO_LANDSCAPE
        : gameSize.width * LayoutConfig.POPUP.BUTTON_SPACING_RATIO_PORTRAIT,
      productInfoY: isLandscape
        ? gameSize.height * LayoutConfig.POPUP.PRODUCT_INFO_Y_RATIO_LANDSCAPE
        : gameSize.height * LayoutConfig.POPUP.PRODUCT_INFO_Y_RATIO_PORTRAIT,
      buttonY: isLandscape
        ? gameSize.height * LayoutConfig.POPUP.BUTTON_Y_RATIO_LANDSCAPE
        : gameSize.height * LayoutConfig.POPUP.BUTTON_Y_RATIO_PORTRAIT,
      animationDuration: LayoutConfig.POPUP.ANIMATION_DURATION
    };
  }

  /**
   * 获取倒水位置配置
   * 优先从 output-config.json 读取配置，如果没有则使用默认值
   */
  /**
   * 获取倒水位置配置（按层）
   * @param layerIndex 层索引（0-3，0=第1层底层，3=第4层顶层）
   * @param isRight 是否向右倒水
   * @returns 瓶口位置配置
   */
  static getPourPositionConfigByLayer(layerIndex: number, isRight: boolean): { x: number; y: number } {
    try {
      const animationConfig = getAnimationConfig();
      const defaultConfig = isRight 
        ? LayoutConfig.ANIMATION.POUR_POSITION_RIGHT
        : LayoutConfig.ANIMATION.POUR_POSITION_LEFT;
      
      // 获取对应方向的配置数组
      const positionArray = isRight 
        ? animationConfig.pourPositionRight
        : animationConfig.pourPositionLeft;
      
      // 如果配置了数组且索引有效，使用对应层的配置
      if (positionArray && Array.isArray(positionArray) && layerIndex >= 0 && layerIndex < positionArray.length) {
        return positionArray[layerIndex];
      }
      
      // 否则使用默认配置
      return defaultConfig;
    } catch (error) {
      console.warn('获取倒水位置配置失败，使用默认值', error);
      return isRight 
        ? LayoutConfig.ANIMATION.POUR_POSITION_RIGHT
        : LayoutConfig.ANIMATION.POUR_POSITION_LEFT;
    }
  }

  /**
   * 获取倒水位置配置（向后兼容方法，返回默认值）
   */
  static getPourPositionConfig(): {
    right: { x: number; y: number };
    left: { x: number; y: number };
  } {
    return {
      right: LayoutConfig.ANIMATION.POUR_POSITION_RIGHT,
      left: LayoutConfig.ANIMATION.POUR_POSITION_LEFT
    };
  }
}

/**
 * 动态尺寸管理器
 * 为场景提供统一的尺寸管理接口
 */
export class DynamicSizeManager {
  private scene: Phaser.Scene;
  
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }
  
  get gameSize() {
    return this.scene.scale.gameSize;
  }
  
  // 移除横屏检测，始终使用竖屏模式
  get isLandscape() {
    return false;
  }
  
  /**
   * 获取缩放因子
   */
  getScaleFactor(): number {
    return ResponsiveHelper.getScaleFactor(this.gameSize);
  }
  
  /**
   * 缩放数值
   */
  scaleValue(value: number): number {
    return ResponsiveHelper.scaleValue(value, this.gameSize);
  }
  
  /**
   * 获取瓶子尺寸
   */
  getBottleSize() {
    return ResponsiveHelper.getBottleSize(this.gameSize, this.scene);
  }
  
  /**
   * 获取瓶子位置
   */
  getBottlePositions() {
    return ResponsiveHelper.calculateBottlePositions(this.gameSize, this.scene);
  }
  
  /**
   * 获取UI元素尺寸
   */
  getUIElementSize(ratio: number): number {
    return ResponsiveHelper.getWidthRatio(ratio, this.gameSize);
  }
  
  /**
   * 获取边距
   */
  getPadding(): number {
    return ResponsiveHelper.getWidthRatio(LayoutConfig.PADDING_RATIO, this.gameSize);
  }
  
  /**
   * 获取倾倒距离 - 始终使用竖屏模式
   */
  getPourDistance(): number {
    const ratio = LayoutConfig.BOTTLE.POUR_DISTANCE_RATIO;
    return ResponsiveHelper.getWidthRatio(ratio, this.gameSize);
  }
  
  /**
   * 获取Splash布局
   */
  getSplashLayout() {
    return ResponsiveHelper.getSplashLayout(this.gameSize);
  }
  
  /**
   * 获取引导配置
   */
  getGuideConfig() {
    return ResponsiveHelper.getGuideConfig(this.gameSize);
  }
  
  /**
   * 获取弹框配置
   */
  getPopupConfig() {
    return ResponsiveHelper.getPopupConfig(this.gameSize);
  }
}
