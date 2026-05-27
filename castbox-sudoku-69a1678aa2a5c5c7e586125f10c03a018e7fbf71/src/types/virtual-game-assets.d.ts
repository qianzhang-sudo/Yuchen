/**
 * 游戏资源虚拟模块类型声明
 */
declare module 'virtual:game-assets' {
  /**
   * 资源对象类型
   */
  interface Asset {
    /** 资源的完整URL或data URI */
    url: string;
    /** 资源类型 */
    type: string;
    /** 资源大小（字节） */
    size?: number;
    /** 原始路径 */
    originalPath?: string;
    /** MIME类型 */
    mimeType?: string;
  }

  /**
   * 所有可用资源的映射
   */
  const assets: Record<string, Asset>;
  
  /**
   * 分组资源映射
   */
  const groupedAssets: {
    images?: Record<string, Asset>;
    audio?: Record<string, Asset>;
    data?: Record<string, Asset>;
  };
  
  /**
   * 在Phaser场景中加载所有资源
   * @param scene Phaser场景对象
   */
  export function loadAllAssets(scene: Phaser.Scene): void;
  
  /**
   * 按分组加载资源
   * @param scene Phaser场景对象
   * @param groupName 分组名称（'images', 'audio', 'data'）
   */
  export function loadAssetGroup(scene: Phaser.Scene, groupName: string): void;
  
  /**
   * 获取指定资源
   * @param key 资源键名
   * @returns 资源对象或null（如果资源不存在）
   */
  export function getAsset(key: string): Asset | null;
  
  /**
   * 获取指定资源的URL
   * @param key 资源键名
   * @returns 资源URL或null（如果资源不存在）
   */
  export function getAssetUrl(key: string): string | null;
  
  /**
   * 获取分组资源
   * @param groupName 分组名称
   * @returns 分组资源映射
   */
  export function getAssetGroup(groupName: string): Record<string, Asset>;
  
  /**
   * 获取资源统计信息
   */
  export function getAssetStats(): {
    totalCount: number;
    totalSize: number;
    groups: Record<string, { count: number; size: number }>;
  };
  
  /**
   * 列出所有资源键名
   */
  export function listAssetKeys(): string[];
  
  /**
   * 列出分组名称
   */
  export function listGroupNames(): string[];
  
  /**
   * 搜索资源
   * @param pattern 搜索模式（正则表达式）
   */
  export function searchAssets(pattern: string): string[];
  
  export { assets, groupedAssets };
  export default assets;
}