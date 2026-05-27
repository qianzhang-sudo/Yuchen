import type { GameObjects, Scene } from 'phaser';

const OPERATOR_TEXTURE_KEYS: Record<string, string> = {
    '+': 'op-plus',
    '-': 'op-minus',
    '=': 'op-equal',
    '×': 'op-multiply',
    x: 'op-multiply',
    '÷': 'op-divide',
    d: 'op-divide'
};

export const CELL_VALUE_IMAGE_NAME = 'cell-value-image';
export const CELL_VALUE_TEXT_NAME = 'cell-value-text-fallback';
export const OPERATOR_IMAGE_NAME = 'operator-image';
export const OPERATOR_TEXT_NAME = 'operator-text-fallback';
export const POOL_VALUE_IMAGE_NAME = 'pool-number-image';
export const POOL_VALUE_TEXT_NAME = 'pool-number-text-fallback';

export function normalizeOperatorSymbol(operator: string): string {
    if (operator === 'x') return '×';
    if (operator === 'd') return '÷';
    return operator;
}

export function getNumberTextureKey(value: string | number): string | null {
    const num = Number(String(value));
    return Number.isFinite(num) ? `num-${num}` : null;
}

export function getOperatorTextureKey(operator: string): string | null {
    return OPERATOR_TEXTURE_KEYS[normalizeOperatorSymbol(operator)] ?? null;
}

export function hasTexture(scene: Scene, textureKey: string | null): textureKey is string {
    return !!textureKey && scene.textures.exists(textureKey);
}

export function getNumberImageSize(width: number, height: number): number {
    return Math.min(width, height) * 0.62;
}

export function getOperatorImageSize(width: number, height: number): number {
    return Math.min(width, height) * 0.46;
}

/** 与原先 setDisplaySize(s,s) 相同的方形外包框，用于等比「塞进框内」 */
export function getNumberImageMaxBox(cellW: number, cellH: number): { maxW: number; maxH: number } {
    const s = getNumberImageSize(cellW, cellH);
    return { maxW: s, maxH: s };
}

export function getOperatorImageMaxBox(cellW: number, cellH: number): { maxW: number; maxH: number } {
    const s = getOperatorImageSize(cellW, cellH);
    return { maxW: s, maxH: s };
}

const isValidTextureScale = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0;

/** 数字池 / 填入格绿色 num-*、运算符 op-*：仅查 numberImageScales，不与 board-num-* 互通 */
export function getNumberImageTextureScale(
    scales: Record<string, number> | undefined,
    textureKey: string | null
): number {
    if (!textureKey || !scales) return 1;

    const exact = scales[textureKey];
    if (isValidTextureScale(exact)) return exact;

    return 1;
}

/**
 * 棋盘黑色数字 board-num-* 的 fit 倍率，读 blackNumberImageScales；
 * key 可写 board-num-17 或 num-17（二者互为别名，仅在此表内）。
 */
export function getBlackBoardNumberImageTextureScale(
    scales: Record<string, number> | undefined,
    textureKey: string | null
): number {
    if (!textureKey || !scales) return 1;

    const exact = scales[textureKey];
    if (isValidTextureScale(exact)) return exact;

    if (textureKey.startsWith('board-num-')) {
        const baseNumKey = textureKey.replace(/^board-/, '');
        const fallback = scales[baseNumKey];
        if (isValidTextureScale(fallback)) return fallback;
    }

    if (textureKey.startsWith('num-')) {
        const boardKey = `board-${textureKey}`;
        const alt = scales[boardKey];
        if (isValidTextureScale(alt)) return alt;
    }

    return 1;
}

/** 在不超过 maxWidth×maxHeight 的前提下统一缩放，不拉抻变形；textureScale 为配置里的 per-key 倍率 */
export function applyUniformFitToImage(
    image: GameObjects.Image,
    maxWidth: number,
    maxHeight: number,
    textureScale: number = 1
): void {
    image.setScale(1);
    const fw = image.frame.width;
    const fh = image.frame.height;
    if (fw <= 0 || fh <= 0) return;
    const base = Math.min(maxWidth / fw, maxHeight / fh);
    const mult = typeof textureScale === 'number' && Number.isFinite(textureScale) && textureScale > 0 ? textureScale : 1;
    image.setScale(Math.max(base, 0.0001) * mult);
}
