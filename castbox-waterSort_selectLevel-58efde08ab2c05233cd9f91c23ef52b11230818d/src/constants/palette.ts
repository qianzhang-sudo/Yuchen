export interface PaletteAssets {
  side: string;
  top?: string;
  bottom?: string;
}

export interface PaletteEntry {
  hex: string;
  label: string;
  assets: PaletteAssets;
}

export const ColorIds = ['color1', 'color2', 'color3', 'color4'] as const;
export type ColorId = (typeof ColorIds)[number];

export const DEFAULT_COLOR_ID: ColorId = 'color1';

export const Palette: Record<ColorId, PaletteEntry> = {
  color1: {
    hex: '#dc0807',
    label: 'Color 1',
    assets: {
      side: 'liquid-red-side',
      top: 'liquid-red-top',
      bottom: 'liquid-red-bottom',
    },
  },
  color2: {
    hex: '#8fba35',
    label: 'Color 2',
    assets: {
      side: 'liquid-green-side',
      top: 'liquid-green-top',
      bottom: 'liquid-green-bottom',
    },
  },
  color3: {
    hex: '#057ed5',
    label: 'Color 3',
    assets: {
      side: 'liquid-blue-side',
      top: 'liquid-blue-top',
      bottom: 'liquid-blue-bottom',
    },
  },
  color4: {
    hex: '#f4b30b',
    label: 'Color 4',
    assets: {
      side: 'liquid-yellow-side',
      top: 'liquid-yellow-top',
      bottom: 'liquid-yellow-bottom',
    },
  },
};
