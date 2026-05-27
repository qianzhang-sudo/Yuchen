/**
 * 全局调试接口类型声明
 */
interface GameDebugInterface {
  testMaskEffect(bottleIndex?: number): any;
  forceGeometryMask(bottleIndex?: number): any;
  fixBitmapMask(bottleIndex?: number): any;
  disableMask(bottleIndex?: number): void;
  getMaskFixSuggestions(bottleIndex?: number): any;
  getBottleInfo(bottleIndex?: number): any;
  help(): void;
}

declare global {
  interface Window {
    gameDebug?: GameDebugInterface;
  }
}

export {};