import Phaser from 'phaser';
import { Colors } from '@/constants/stats';
import { colorToAssetMapping } from '@/game/components/BottleTypes';

const colorCache = new Map<Colors, number>();
let sceneRef: Phaser.Scene | null = null;
const DEFAULT_COLOR = 0x6666ff;

/**
 * 初始化液体颜色缓存。
 * 会读取各颜色对应 side 纹理中心像素的颜色值，并缓存结果。
 */
export function initializeLiquidColorCache(scene: Phaser.Scene): void {
    sceneRef = scene;

    Object.entries(colorToAssetMapping).forEach(([colorKey, assets]) => {
        const color = colorKey as Colors;
        const sampledColor = sampleTextureCenterColor(scene, assets.side);
        if (sampledColor !== null) {
            colorCache.set(color, sampledColor);
        } else {
            colorCache.delete(color);
        }
    });
}

/**
 * 获取指定颜色的液体颜色值（0xRRGGBB）。
 * 若缓存中没有，则尝试即时采样（需已初始化），最终回落到默认蓝色。
 */
export function getLiquidColor(color: Colors): number {
    const cached = colorCache.get(color);
    if (cached !== undefined) {
        return cached;
    }

    if (sceneRef) {
        const mapping = colorToAssetMapping[color];
        if (mapping) {
            const sampled = sampleTextureCenterColor(sceneRef, mapping.side);
            if (sampled !== null) {
                colorCache.set(color, sampled);
                return sampled;
            }
        }
    }

    return DEFAULT_COLOR;
}

/**
 * 清空颜色缓存（主要用于调试或重载场景）。
 */
export function resetLiquidColorCache(): void {
    colorCache.clear();
    sceneRef = null;
}

/**
 * 直接获取纹理中心像素的颜色值，返回 null 表示失败。
 */
export function sampleTextureCenterColor(scene: Phaser.Scene, textureKey: string): number | null {
    const texture = scene.textures.get(textureKey);
    if (!texture) {
        return null;
    }

    const source = texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement | null;
    if (!source) {
        return null;
    }

    const centerX = Math.floor(source.width / 2);
    const centerY = Math.floor(source.height / 2);
    const sampled = scene.textures.getPixel(centerX, centerY, textureKey);

    return sampled ? sampled.color : null;
}
