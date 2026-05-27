import { Colors } from "@/constants/stats";
import { AssetKeys, AssetPaths } from "@/constants/assets";
import { ResponsiveHelper, LayoutConfig } from "@/constants/layout";
import { LiquidStack, colorToAssetMapping } from "./BottleTypes";

/**
 * 瓶子调试工具类
 * 包含所有调试、测试和诊断方法
 */
export class BottleDebugUtils {
  private bottle: any; // 瓶子实例的引用

  constructor(bottle: any) {
    this.bottle = bottle;
  }

  /**
   * 🐛 强制调试验证方法
   */
  public forceLiquidLayerSpacingDebug(): void {
    
    
    
    
    // 强制更新所有液体位置以验证补正值是否生效
    this.bottle.updateLiquidPositions();
    
    // 输出每层液体的实际位置
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      console.log(`🔍 液体层 ${index}:`, {
        颜色: stack.color,
        side位置: { x: stack.layers.side.x, y: stack.layers.side.y },
        top位置: { x: stack.layers.top.x, y: stack.layers.top.y },
        bottom位置: stack.layers.bottom ? { x: stack.layers.bottom.x, y: stack.layers.bottom.y } : null
      });
    });
    
    
  }

  /**
   * 深度视觉调试分析
   */
  public deepVisualDebug(): void {
    
    console.log('📊 瓶子基本信息:', {
      id: this.bottle.id,
      位置: { x: this.bottle.x, y: this.bottle.y },
      尺寸: { width: this.bottle.bottleWidth, height: this.bottle.bottleHeight },
      显示缩放: this.bottle.displayScale,
      颜色数组: this.bottle.colors,
      液体层数: this.bottle.liquidStacks.length
    });

    // 分析每个液体层的详细状态
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      
      
      const { side, bottom, top } = stack.layers;
      
      console.log('  侧面图片:', {
        存在: !!side,
        可见: side?.visible,
        透明度: side?.alpha,
        位置: side ? { x: side.x, y: side.y } : null,
        尺寸: side ? { width: side.displayWidth, height: side.displayHeight } : null,
        纹理: side?.texture?.key
      });
      
      console.log('  底部图片:', {
        存在: !!bottom,
        可见: bottom?.visible,
        透明度: bottom?.alpha,
        位置: bottom ? { x: bottom.x, y: bottom.y } : null,
        尺寸: bottom ? { width: bottom.displayWidth, height: bottom.displayHeight } : null,
        纹理: bottom?.texture?.key
      });
      
      console.log('  顶部图片:', {
        存在: !!top,
        可见: top?.visible,
        透明度: top?.alpha,
        位置: top ? { x: top.x, y: top.y } : null,
        尺寸: top ? { width: top.displayWidth, height: top.displayHeight } : null,
        纹理: top?.texture?.key
      });
    });

    // 检查遮罩状态
    console.log('🎭 遮罩状态:', {
      有遮罩: !!this.bottle.mask,
      遮罩类型: this.bottle.mask?.constructor.name,
      位图遮罩: !!this.bottle.bottleMask,
      遮罩图像: !!this.bottle.maskImage,
      几何遮罩: !!this.bottle.maskShape
    });

    // 检查容器状态
    console.log('📦 容器状态:', {
      子对象数量: this.bottle.list.length,
      可见: this.bottle.visible,
      透明度: this.bottle.alpha,
      深度: this.bottle.depth
    });
  }

  /**
   * 调试遮罩状态
   */
  public debugMask() {
    console.log('🔍 当前遮罩状态:', {
      mask: !!this.bottle.mask,
      maskType: this.bottle.mask?.constructor.name,
      bottleMask: !!this.bottle.bottleMask,
      maskImage: !!this.bottle.maskImage,
      maskShape: !!this.bottle.maskShape
    });

    if (this.bottle.maskImage) {
      console.log('🖼️ 遮罩图像详情:', {
        texture: this.bottle.maskImage.texture.key,
        position: { x: this.bottle.maskImage.x, y: this.bottle.maskImage.y },
        size: { 
          width: this.bottle.maskImage.displayWidth, 
          height: this.bottle.maskImage.displayHeight 
        },
        visible: this.bottle.maskImage.visible,
        alpha: this.bottle.maskImage.alpha
      });
    }

    if (this.bottle.maskShape) {
      console.log('📐 几何遮罩详情:', {
        position: { x: this.bottle.maskShape.x, y: this.bottle.maskShape.y },
        visible: this.bottle.maskShape.visible
      });
    }

    const maskInfo = {
      hasMask: !!this.bottle.mask,
      maskType: this.bottle.mask?.constructor.name || 'None',
      maskImage: !!this.bottle.maskImage,
      maskShape: !!this.bottle.maskShape,
      bottleMask: !!this.bottle.bottleMask
    };

    if (!this.bottle.mask) {
      
      
    } else {
      
      if (maskInfo.maskType === 'BitmapMask') {
        
      } else if (maskInfo.maskType === 'GeometryMask') {
        
      }
    }
    
    return maskInfo;
  }

  /**
   * 测试遮罩效果
   */
  public testMaskEffect() {
    
    
    // 1. 检查遮罩基本状态
    const maskInfo = this.debugMask();
    
    // 2. 检查液体是否被正确遮罩
    
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      const { side, bottom, top } = stack.layers;
      
      
      
      
      
    });
    
    // 3. 提供修复建议
    if (!this.bottle.mask) {
      
      
      
      
    }
    
    return {
      maskInfo,
      liquidMaskStatus: this.bottle.liquidStacks.map((stack: any, index: number) => ({
        index,
        color: stack.color,
        sideMasked: !!stack.layers.side.mask,
        bottomMasked: !!stack.layers.bottom?.mask,
        topMasked: !!stack.layers.top.mask
      }))
    };
  }

  /**
   * 强制应用几何遮罩
   */
  public forceGeometryMask() {
    
    this.bottle.clearMask();
    return this.bottle.createGeometryMask();
  }

  /**
   * 尝试修复位图遮罩
   */
  public fixBitmapMask() {
    
    
    if (!this.bottle.scene.textures.exists(AssetKeys.BOTTLE_MASK)) {
      console.error('❌ 遮罩纹理不存在');
      return false;
    }
    
    // 尝试反转遮罩
    return this.bottle.tryInvertedMask();
  }

  /**
   * 禁用遮罩
   */
  public disableMask() {
    
    this.bottle.clearMask();
    
  }

  /**
   * 获取遮罩修复建议
   */
  public getMaskFixSuggestions() {
    const suggestions = [];
    
    if (!this.bottle.mask) {
      suggestions.push('当前没有遮罩，调用 forceGeometryMask() 创建几何遮罩');
    }
    
    if (this.bottle.maskImage && !this.bottle.bottleMask) {
      suggestions.push('位图遮罩图像存在但未应用，调用 fixBitmapMask() 尝试修复');
    }
    
    if (!this.bottle.scene.textures.exists(AssetKeys.BOTTLE_MASK)) {
      suggestions.push('遮罩纹理缺失，建议使用 forceGeometryMask() 作为替代方案');
    }
    
    suggestions.push('如果液体仍然溢出，调用 testMaskEffect() 查看详细状态');
    suggestions.push('作为最后手段，可以调用 disableMask() 完全禁用遮罩');
    
    
    suggestions.forEach((suggestion, index) => {
      
    });
    
    return suggestions;
  }

  /**
   * 调试top图片资源
   */
  public debugTopImages() {
    
    console.log('📊 瓶子基本信息:', {
      id: this.bottle.id,
      colors: this.bottle.colors,
      liquidStacksCount: this.bottle.liquidStacks.length,
      bottleWidth: this.bottle.bottleWidth,
      bottleHeight: this.bottle.bottleHeight,
      waterHeight: this.bottle.waterHeight,
      displayScale: this.bottle.displayScale
    });

    // 检查每个液体层的top图片
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      const { color, layers } = stack;
      const { top } = layers;
      
      console.log(`🎨 液体层 ${index} (${color}) top图片状态:`, {
        exists: !!top,
        visible: top?.visible,
        alpha: top?.alpha,
        depth: top?.depth,
        position: top ? { x: top.x, y: top.y } : null,
        scale: top ? { x: top.scaleX, y: top.scaleY } : null,
        displaySize: top ? { width: top.displayWidth, height: top.displayHeight } : null,
        texture: top?.texture?.key,
        frame: top?.frame?.name
      });

      // 检查资源映射
      const assets = colorToAssetMapping[color as Colors];
      console.log(`🗂️ 颜色 ${color} 的资源映射:`, {
        topAssetKey: assets?.top,
        topAssetPath: assets?.top ? (AssetPaths as any)[assets.top] : 'undefined'
      });

      // 检查纹理是否已加载
      if (top && assets?.top) {
        const textureExists = this.bottle.scene.textures.exists(assets.top);
        console.log(`📦 纹理 ${assets.top} 加载状态:`, {
          exists: textureExists,
          manager: (this.bottle.scene.textures.list as any)[assets.top] ? '已在管理器中' : '不在管理器中'
        });
      }
    });

    // 检查容器中的所有子对象
    
    this.bottle.list.forEach((child: any, index: number) => {
      if (child instanceof Phaser.GameObjects.Image) {
        
      }
    });

    return {
      totalLiquidStacks: this.bottle.liquidStacks.length,
      topImagesCount: this.bottle.liquidStacks.filter((stack: any) => stack.layers.top).length,
      visibleTopImages: this.bottle.liquidStacks.filter((stack: any) => stack.layers.top?.visible).length,
      topImageDetails: this.bottle.liquidStacks.map((stack: any, index: number) => ({
        index,
        color: stack.color,
        hasTop: !!stack.layers.top,
        topVisible: stack.layers.top?.visible,
        topAlpha: stack.layers.top?.alpha,
        topDepth: stack.layers.top?.depth
      }))
    };
  }

  /**
   * 强制显示所有top图片
   */
  public forceShowTopImages() {
    
    
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      const { top } = stack.layers;
      if (top) {
        // 强制设置为可见
        top.setVisible(true);
        top.setAlpha(1);
        top.setDepth(5); // 设置合适的深度，在cocktail-glass瓶身之下
        
        // 重新设置尺寸
        const originalScale = top.scaleX;
        top.setScale(Math.max(originalScale, 0.5)); // 确保不会太小
        
        console.log(`✅ 液体层 ${index} top图片已强制显示:`, {
          visible: top.visible,
          alpha: top.alpha,
          depth: top.depth,
          scale: { x: top.scaleX, y: top.scaleY }
        });
      } else {
        
      }
    });
  }

  /**
   * 检查top图片资源加载状态
   */
  public checkTopImageResources() {
    
    
    const results = {
      allColorsChecked: [] as any[],
      loadedResources: [] as string[],
      missingResources: [] as string[],
      textureManagerStatus: {} as any
    };

    // 检查所有颜色的top资源
    Object.entries(colorToAssetMapping).forEach(([color, assets]) => {
      const topKey = assets.top;
      const topPath = AssetPaths[topKey];
      const textureExists = this.bottle.scene.textures.exists(topKey);
      
      results.allColorsChecked.push({
        color,
        topKey,
        topPath,
        textureExists
      });

      if (textureExists) {
        results.loadedResources.push(topKey);
      } else {
        results.missingResources.push(topKey);
      }

      results.textureManagerStatus[topKey] = {
        exists: textureExists,
        inList: !!(this.bottle.scene.textures.list as any)[topKey]
      };
    });

    
    return results;
  }

  /**
   * 简化视觉变化测试
   */
  public testVisualChange(): void {
    
    
    // 1. 记录当前状态
    const beforeState = {
      liquidCount: this.bottle.liquidStacks.length,
      colors: [...this.bottle.colors],
      positions: this.bottle.liquidStacks.map((stack: any) => ({
        color: stack.color,
        sideY: stack.layers.side.y,
        topY: stack.layers.top.y
      }))
    };
    
    
    
    // 2. 执行一个简单的视觉变化（调整透明度）
    this.bottle.liquidStacks.forEach((stack: any, index: number) => {
      const originalAlpha = stack.layers.side.alpha;
      
      // 临时改变透明度
      stack.layers.side.setAlpha(0.5);
      stack.layers.top.setAlpha(0.5);
      if (stack.layers.bottom) {
        stack.layers.bottom.setAlpha(0.5);
      }
      
      
      
      // 1秒后恢复
      this.bottle.scene.time.delayedCall(1000, () => {
        stack.layers.side.setAlpha(originalAlpha);
        stack.layers.top.setAlpha(originalAlpha);
        if (stack.layers.bottom) {
          stack.layers.bottom.setAlpha(originalAlpha);
        }
        
      });
    });
    
    
  }

  /**
   * 缩放同步诊断
   */
  public diagnoseScaleSync() {
    
    
    
    // 1. 基础信息收集
    const gameSize = this.bottle.scene.scale.gameSize;
    const scaleInfo = {
      游戏尺寸: { width: gameSize.width, height: gameSize.height },
      瓶子原始尺寸: { width: this.bottle.bottleWidth, height: this.bottle.bottleHeight },
      当前显示缩放: this.bottle.displayScale,
      水层高度: this.bottle.waterHeight,
      液体层数: this.bottle.liquidStacks.length
    };
    
    
    
    return {
      基础信息: scaleInfo
    };
  }

  /**
   * 调试缩放计算过程
   */
  public debugScaleValues() {
    
    
    
    const gameSize = this.bottle.scene.scale.gameSize;
    const bottomOffset = this.bottle.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
    
    console.log('📐 基础计算参数:', {
      游戏尺寸: { width: gameSize.width, height: gameSize.height },
      原始瓶子尺寸: { width: this.bottle.bottleWidth, height: this.bottle.bottleHeight },
      底部偏移: bottomOffset,
      最大颜色数: this.bottle.maxColors,
      当前颜色数: this.bottle.colors.length
    });
    
    return {
      基础参数: { gameSize, bottomOffset, waterHeight: this.bottle.waterHeight }
    };
  }
}