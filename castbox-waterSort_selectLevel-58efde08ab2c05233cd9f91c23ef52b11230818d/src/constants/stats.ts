import { ColorIds, DEFAULT_COLOR_ID, Palette } from '@/constants/palette';
import { getLayoutConfig } from '@/config/outputConfig';

export const Colors = Object.freeze(
  ColorIds.reduce(
    (acc, key) => ({
      ...acc,
      [key]: key,
    }),
    {} as Record<(typeof ColorIds)[number], (typeof ColorIds)[number]>,
  ),
);

export type Colors = typeof Colors[keyof typeof Colors];

export const DEFAULT_COLOR: Colors = Colors[DEFAULT_COLOR_ID];

function sanitizeHex(hex?: string): number {
  if (!hex) {
    return 0xffffff;
  }

  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  const hexValue = parseInt(normalized, 16);
  return Number.isNaN(hexValue) ? 0xffffff : hexValue;
}

export const ColorValues: Record<Colors, number> = ColorIds.reduce((acc, key) => {
  const paletteEntry = Palette[key];
  acc[Colors[key]] = sanitizeHex(paletteEntry?.hex);
  return acc;
}, {} as Record<Colors, number>);

function resolveColorId(colorId: string): Colors {
  return (Colors as Record<string, Colors>)[colorId] ?? DEFAULT_COLOR;
}

function normalizeLayout(layout: string[][][]): Colors[][][] {
  return layout.map(row =>
    row.map(bottle => bottle.map(colorId => resolveColorId(colorId))),
  );
}

// 从配置中获取随机谜题
const layoutConfig = getLayoutConfig();
const randomPuzzle = layoutConfig.bottles;

const Stats = {
  bottles: normalizeLayout(randomPuzzle),
};

export default Stats;
