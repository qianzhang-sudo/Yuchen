/**
 * 颜色提取工具
 * 用于从图片纹理中提取像素颜色
 */

import { Scene } from 'phaser';

/**
 * 从纹理中获取指定位置像素的颜色
 * @param scene Phaser场景
 * @param textureKey 纹理键名
 * @param x 像素X坐标（相对于纹理）
 * @param y 像素Y坐标（相对于纹理）
 * @returns 颜色值（0xRRGGBB格式），如果失败则返回null
 */
export function getPixelColorFromTexture(
  scene: Scene,
  textureKey: string,
  x: number,
  y: number
): number | null {
  try {
    // 检查纹理是否存在
    if (!scene.textures.exists(textureKey)) {
      console.warn(`[ColorExtractor] 纹理不存在: ${textureKey}`);
      return null;
    }

    const texture = scene.textures.get(textureKey);
    const source = texture.source[0];
    
    // 获取源图像
    const image = source.image as HTMLImageElement | HTMLCanvasElement;
    
    // 创建临时canvas来读取像素
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      console.warn('[ColorExtractor] 无法获取canvas上下文');
      return null;
    }

    // 设置canvas尺寸
    canvas.width = image.width || source.width;
    canvas.height = image.height || source.height;

    // 绘制图像到canvas
    ctx.drawImage(image, 0, 0);

    // 确保坐标在有效范围内
    const pixelX = Math.floor(Math.max(0, Math.min(x, canvas.width - 1)));
    const pixelY = Math.floor(Math.max(0, Math.min(y, canvas.height - 1)));

    // 获取像素数据
    const imageData = ctx.getImageData(pixelX, pixelY, 1, 1);
    const [r, g, b] = imageData.data;

    // 转换为0xRRGGBB格式
    const color = (r << 16) | (g << 8) | b;
    
    return color;
  } catch (error) {
    console.error(`[ColorExtractor] 提取颜色失败: ${textureKey}`, error);
    return null;
  }
}

/**
 * 从纹理中获取中心像素的颜色
 * @param scene Phaser场景
 * @param textureKey 纹理键名
 * @returns 颜色值（0xRRGGBB格式），如果失败则返回null
 */
export function getCenterPixelColor(
  scene: Scene,
  textureKey: string
): number | null {
  try {
    if (!scene.textures.exists(textureKey)) {
      console.warn(`[ColorExtractor] 纹理不存在: ${textureKey}`);
      return null;
    }

    const texture = scene.textures.get(textureKey);
    const source = texture.source[0];
    
    // 计算中心坐标
    const centerX = Math.floor((source.width || 0) / 2);
    const centerY = Math.floor((source.height || 0) / 2);

    return getPixelColorFromTexture(scene, textureKey, centerX, centerY);
  } catch (error) {
    console.error(`[ColorExtractor] 提取中心颜色失败: ${textureKey}`, error);
    return null;
  }
}
