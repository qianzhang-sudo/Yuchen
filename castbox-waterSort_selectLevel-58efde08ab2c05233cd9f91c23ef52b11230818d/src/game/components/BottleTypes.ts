import { Colors } from '@/constants/stats';
import { Palette, PaletteAssets, ColorIds } from '@/constants/palette';

// 简化的液体接口定义 - 只使用side图片，由瓶子遮罩裁剪形状
export interface LiquidLayer {
  side: Phaser.GameObjects.Image;
  top?: Phaser.GameObjects.Image; // 顶部图片，只有最上层液体需要
}

export interface LiquidStack {
  color: Colors;
  layers: LiquidLayer;
  position: number; // 在瓶子中的位置
}

export const colorToAssetMapping: Record<Colors, PaletteAssets> = ColorIds.reduce(
  (acc, colorId) => {
    const resolvedColor = (Colors as Record<string, Colors | undefined>)[colorId];
    if (!resolvedColor) {
      return acc;
    }

    acc[resolvedColor] = Palette[colorId].assets;
    return acc;
  },
  {} as Record<Colors, PaletteAssets>,
);
