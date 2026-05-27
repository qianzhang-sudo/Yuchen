/**
 * 资源管理器
 * 
 * 管理"你也过不了第二关"数独游戏的所有资源
 * 包括图片、音频的加载、缓存和获取
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { Scene } from 'phaser';
import { ScreenOrientation } from '../types/GameTypes';

/**
 * 资源类型枚举
 */
export enum AssetType {
  IMAGE = 'image',
  AUDIO = 'audio'
}

/**
 * 资源配置接口
 */
interface AssetConfig {
  key: string;
  type: AssetType;
  url: string;
  frameConfig?: Phaser.Types.Loader.FileTypes.ImageFrameConfig;
}

/**
 * 资源组接口
 */
interface AssetGroup {
  name: string;
  assets: AssetConfig[];
  preload?: boolean; // 是否预加载
}

/**
 * 数字资源状态枚举
 */
export enum NumberState {
  DEFAULT = 'default',      // 默认数字
  SELECTED = 'selected',    // 待选数字
  CORRECT = 'correct',      // 正确填入
  ERROR = 'error'           // 错误填入
}

/**
 * 资源管理器类
 */
export class AssetManager {
  private static instance: AssetManager;
  private scene: Scene | null = null;
  private loadedAssets: Set<string> = new Set();
  private loadingPromises: Map<string, Promise<void>> = new Map();

  /**
   * 获取单例实例
   */
  public static getInstance(): AssetManager {
    if (!AssetManager.instance) {
      AssetManager.instance = new AssetManager();
    }
    return AssetManager.instance;
  }

  /**
   * 私有构造函数
   */
  private constructor() {}

  /**
   * 初始化资源管理器
   * @param scene Phaser场景实例
   */
  public initialize(scene: Scene): void {
    this.scene = scene;
  }

  /**
   * 获取所有资源组配置
   */
  private getAssetGroups(): AssetGroup[] {
    return [
      // 数字资源组 - 默认
      {
        name: 'numbers-default',
        preload: true,
        assets: [
          { key: 'number-default-1', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/1.png' },
          { key: 'number-default-2', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/2.png' },
          { key: 'number-default-3', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/3.png' },
          { key: 'number-default-4', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/4.png' },
          { key: 'number-default-5', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/5.png' },
          { key: 'number-default-6', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/6.png' },
          { key: 'number-default-7', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/7.png' },
          { key: 'number-default-8', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/8.png' },
          { key: 'number-default-9', type: AssetType.IMAGE, url: '/src/assets/images/numbers/default/9.png' }
        ]
      },

      // 数字资源组 - 待选
      {
        name: 'numbers-selected',
        preload: true,
        assets: [
          { key: 'number-selected-1', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/1.png' },
          { key: 'number-selected-2', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/2.png' },
          { key: 'number-selected-3', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/3.png' },
          { key: 'number-selected-4', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/4.png' },
          { key: 'number-selected-5', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/5.png' },
          { key: 'number-selected-6', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/6.png' },
          { key: 'number-selected-7', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/7.png' },
          { key: 'number-selected-8', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/8.png' },
          { key: 'number-selected-9', type: AssetType.IMAGE, url: '/src/assets/images/numbers/selected/9.png' }
        ]
      },

      // 数字资源组 - 正确
      {
        name: 'numbers-correct',
        preload: true,
        assets: [
          { key: 'number-correct-1', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/1.png' },
          { key: 'number-correct-2', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/2.png' },
          { key: 'number-correct-3', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/3.png' },
          { key: 'number-correct-4', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/4.png' },
          { key: 'number-correct-5', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/5.png' },
          { key: 'number-correct-6', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/6.png' },
          { key: 'number-correct-7', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/7.png' },
          { key: 'number-correct-8', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/8.png' },
          { key: 'number-correct-9', type: AssetType.IMAGE, url: '/src/assets/images/numbers/correct/9.png' }
        ]
      },

      // 数字资源组 - 错误
      {
        name: 'numbers-error',
        preload: true,
        assets: [
          { key: 'number-error-1', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/1.png' },
          { key: 'number-error-2', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/2.png' },
          { key: 'number-error-3', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/3.png' },
          { key: 'number-error-4', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/4.png' },
          { key: 'number-error-5', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/5.png' },
          { key: 'number-error-6', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/6.png' },
          { key: 'number-error-7', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/7.png' },
          { key: 'number-error-8', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/8.png' },
          { key: 'number-error-9', type: AssetType.IMAGE, url: '/src/assets/images/numbers/error/9.png' }
        ]
      },

      // 效果资源组
      {
        name: 'effects',
        preload: true,
        assets: [
          {
            key: 'cell-highlight',
            type: AssetType.IMAGE,
            url: '/src/assets/images/effects/cell-highlight.png'
          },
          {
            key: 'cell-light',
            type: AssetType.IMAGE,
            url: '/src/assets/images/effects/cell-light.png'
          },
          {
            key: 'cell-dark',
            type: AssetType.IMAGE,
            url: '/src/assets/images/effects/cell-dark.png'
          },
          {
            key: 'cell-error',
            type: AssetType.IMAGE,
            url: '/src/assets/images/effects/cell-error.png'
          },
          {
            key: 'cell-overlay',
            type: AssetType.IMAGE,
            url: '/src/assets/images/effects/cell-overlay.png'
          }
        ]
      },

      // 背景资源组
      {
        name: 'backgrounds',
        preload: true,
        assets: [
          {
            key: 'bg-landscape',
            type: AssetType.IMAGE,
            url: '/src/assets/images/backgrounds/bg-landscape.png'
          },
          {
            key: 'bg-portrait',
            type: AssetType.IMAGE,
            url: '/src/assets/images/backgrounds/bg-portrait.png'
          },
          {
            key: 'bg-landscape-new',
            type: AssetType.IMAGE,
            url: '/src/assets/images/backgrounds/bg-landscape-new.png'
          },
          {
            key: 'bg-portrait-new',
            type: AssetType.IMAGE,
            url: '/src/assets/images/backgrounds/bg-portrait-new.png'
          }
        ]
      },

      // UI资源组
      {
        name: 'ui-elements',
        preload: true,
        assets: [
          {
            key: 'are-you-able',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/are-you-able.png'
          },
          {
            key: 'now-finish',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/now-finish.png'
          },
          {
            key: 'harder-than',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/harder-than.png'
          },
          {
            key: 'yellow-star',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/yellow-star.png'
          },
          {
            key: 'star',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/star.png'
          },
          {
            key: 'star-filled',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/star-filled.png'
          },
          {
            key: 'product-info',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/product-info.png'
          },
          {
            key: 'interactive-button',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/interactive-button.png'
          },
          {
            key: 'finger',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/finger.png'
          },
          {
            key: 'select',
            type: AssetType.IMAGE,
            url: '/src/assets/images/ui/select.png'
          }
        ]
      },

      // 音频资源组
      {
        name: 'audio',
        preload: true,
        assets: [
          {
            key: 'audio-click',
            type: AssetType.AUDIO,
            url: '/src/assets/audio/click.mp3'
          },
          {
            key: 'audio-correct',
            type: AssetType.AUDIO,
            url: '/src/assets/audio/correct.mp3'
          },
          {
            key: 'audio-error',
            type: AssetType.AUDIO,
            url: '/src/assets/audio/error.mp3'
          },
          {
            key: 'audio-victory',
            type: AssetType.AUDIO,
            url: '/src/assets/audio/victory.mp3'
          }
        ]
      }
    ];
  }

  /**
   * 预加载所有必需资源
   */
  public async preloadEssentialAssets(): Promise<void> {
    if (!this.scene) {
      throw new Error('AssetManager未初始化，请先调用initialize()');
    }

    
    const assetGroups = this.getAssetGroups();
    const essentialGroups = assetGroups.filter(group => group.preload);
    
    

    let loadedGroupCount = 0;
    let totalAssetCount = 0;
    
    for (const group of essentialGroups) {
      try {
        totalAssetCount += group.assets.length;
        await this.loadAssetGroup(group);
        loadedGroupCount++;
        
      } catch (error) {
        console.error(`[AssetManager] 资源组 "${group.name}" 加载失败:`, error);
        // 继续加载其他组，而不是完全失败
      }
    }
    
    
  }

  /**
   * 加载资源组
   * @param group 资源组
   */
  public async loadAssetGroup(group: AssetGroup): Promise<void> {
    if (!this.scene) {
      throw new Error('AssetManager未初始化');
    }

    const loadPromises: Promise<void>[] = [];

    for (const asset of group.assets) {
      if (!this.loadedAssets.has(asset.key)) {
        const loadPromise = this.loadSingleAsset(asset);
        this.loadingPromises.set(asset.key, loadPromise);
        loadPromises.push(loadPromise);
      }
    }

    await Promise.all(loadPromises);
    
  }

  /**
   * 加载单个资源
   * @param asset 资源配置
   */
  private async loadSingleAsset(asset: AssetConfig): Promise<void> {
    if (!this.scene) {
      throw new Error('AssetManager未初始化');
    }

    return new Promise((resolve, reject) => {
      const loader = this.scene!.load;
      
      

      // 设置加载完成回调
      const onLoadComplete = () => {
        this.loadedAssets.add(asset.key);
        this.loadingPromises.delete(asset.key);
        loader.off('filecomplete', onFileComplete);
        loader.off('loaderror', onLoadError);
        
        resolve();
      };

      // 设置文件完成回调
      const onFileComplete = (key: string) => {
        if (key === asset.key) {
          onLoadComplete();
        }
      };

      // 设置加载错误回调
      const onLoadError = (file: any) => {
        if (file.key === asset.key) {
          loader.off('filecomplete', onFileComplete);
          loader.off('loaderror', onLoadError);
          console.error(`[AssetManager] 资源加载失败: ${asset.key} -> ${asset.url}`, file);
          reject(new Error(`资源加载失败: ${asset.key} - ${file.message || '未知错误'}`));
        }
      };

      loader.on('filecomplete', onFileComplete);
      loader.on('loaderror', onLoadError);

      // 开始加载
      try {
        switch (asset.type) {
          case AssetType.IMAGE:
            loader.image(asset.key, asset.url);
            break;
          case AssetType.AUDIO:
            loader.audio(asset.key, asset.url);
            break;
          default:
            console.error(`[AssetManager] 不支持的资源类型: ${asset.type}`);
            reject(new Error(`不支持的资源类型: ${asset.type}`));
            return;
        }

        // 如果loader已经在运行中，直接start
        if (!loader.isLoading()) {
          
          loader.start();
        }
      } catch (error) {
        console.error(`[AssetManager] 资源加载配置失败: ${asset.key}`, error);
        reject(error);
      }
    });
  }

  /**
   * 检查资源是否已加载
   * @param key 资源键名
   */
  public isAssetLoaded(key: string): boolean {
    return this.loadedAssets.has(key);
  }

  /**
   * 获取数字资源键名
   * @param number 数字 (1-9)
   * @param state 数字状态
   */
  public getNumberKey(number: number, state: NumberState): string {
    if (number < 1 || number > 9) {
      throw new Error('数字必须在1-9之间');
    }
    
    // 兼容auto-assets-plugin生成的key格式
    // 优先使用AssetManager格式，如果不存在则尝试auto-assets格式
    const assetManagerKey = `number-${state}-${number}`;
    const autoAssetsKey = `images_numbers_${state}_${number}`;
    
    
    
    // 检查场景中是否有对应的纹理
    if (this.scene && this.scene.textures.exists(assetManagerKey)) {
      return assetManagerKey;
    } else if (this.scene && this.scene.textures.exists(autoAssetsKey)) {
      
      return autoAssetsKey;
    } else {
      console.warn(`[AssetManager] 资源纹理不存在，使用默认key: ${assetManagerKey}`);
      return assetManagerKey;
    }
  }

  /**
   * 获取标题资源键名
   * @param titleType 标题类型
   */
  public getTitleKey(titleType: 'level1' | 'transition' | 'level2'): string {
    
    
    // 参数验证
    if (!titleType) {
      console.error('[AssetManager] titleType 参数为空，使用默认值 level1');
      titleType = 'level1';
    }
    
    let assetManagerKey: string;
    let autoAssetsKey: string;
    
    switch (titleType) {
      case 'level1':
        assetManagerKey = 'are-you-able';
        autoAssetsKey = 'images_ui_are-you-able';
        break;
      case 'transition':
        assetManagerKey = 'now-finish';
        autoAssetsKey = 'images_ui_now-finish';
        break;
      case 'level2':
        assetManagerKey = 'harder-than';
        autoAssetsKey = 'images_ui_harder-than';
        break;
      default:
        console.error(`[AssetManager] 未知的标题类型: ${titleType}，使用默认值 level1`);
        assetManagerKey = 'are-you-able';
        autoAssetsKey = 'images_ui_are-you-able';
    }
    
    
    
    // 检查场景中是否有对应的纹理
    if (this.scene && this.scene.textures.exists(assetManagerKey)) {
      return assetManagerKey;
    } else if (this.scene && this.scene.textures.exists(autoAssetsKey)) {
      
      return autoAssetsKey;
    } else {
      console.warn(`[AssetManager] 标题资源纹理不存在，使用默认key: ${assetManagerKey}`);
      return assetManagerKey;
    }
  }

  /**
   * 获取高亮效果资源键名
   * @param highlightType 高亮类型
   */
  public getHighlightKey(highlightType: 'selected' | 'related' | 'same' | 'error'): string {
    let assetManagerKey: string;
    let autoAssetsKey: string;
    
    switch (highlightType) {
      case 'selected':
        assetManagerKey = 'cell-highlight';
        autoAssetsKey = 'images_effects_cell-highlight';
        break;
      case 'related':
        assetManagerKey = 'cell-light';
        autoAssetsKey = 'images_effects_cell-light';
        break;
      case 'same':
        assetManagerKey = 'cell-dark';
        autoAssetsKey = 'images_effects_cell-dark';
        break;
      case 'error':
        assetManagerKey = 'cell-error';
        autoAssetsKey = 'images_effects_cell-error';
        break;
      default:
        throw new Error(`未知的高亮类型: ${highlightType}`);
    }
    
    
    
    // 检查场景中是否有对应的纹理
    if (this.scene && this.scene.textures.exists(assetManagerKey)) {
      return assetManagerKey;
    } else if (this.scene && this.scene.textures.exists(autoAssetsKey)) {
      
      return autoAssetsKey;
    } else {
      console.warn(`[AssetManager] 高亮资源纹理不存在，使用默认key: ${assetManagerKey}`);
      return assetManagerKey;
    }
  }

  /**
   * 获取音频资源键名
   * @param audioType 音频类型
   */
  public getAudioKey(audioType: 'click' | 'correct' | 'error' | 'victory'): string {
    const assetManagerKey = `audio-${audioType}`;
    const autoAssetsKey = `audio_${audioType}`;
    
    
    
    // 检查场景中是否有对应的音频
    if (this.scene && this.scene.cache.audio.exists(assetManagerKey)) {
      return assetManagerKey;
    } else if (this.scene && this.scene.cache.audio.exists(autoAssetsKey)) {
      
      return autoAssetsKey;
    } else {
      console.warn(`[AssetManager] 音频资源不存在，使用默认key: ${assetManagerKey}`);
      return assetManagerKey;
    }
  }

  /**
   * 获取UI元素资源键名
   * @param uiType UI类型
   */
  public getUIKey(uiType: 'star' | 'star-mask' | 'yellow-star' | 'star-filled' | 'product' | 'button' | 'finger' | 'select'): string {
    let assetManagerKey: string;
    let autoAssetsKey: string;
    
    switch (uiType) {
      case 'star':
      case 'yellow-star':
        assetManagerKey = 'yellow-star';
        autoAssetsKey = 'images_ui_yellow-star';
        break;
      case 'star-mask':
        assetManagerKey = 'star';
        autoAssetsKey = 'images_ui_star';
        break;
      case 'star-filled':
        assetManagerKey = 'star-filled';
        autoAssetsKey = 'images_ui_star-filled';
        break;
      case 'product':
        assetManagerKey = 'product-info';
        autoAssetsKey = 'images_ui_product-info';
        break;
      case 'button':
        assetManagerKey = 'interactive-button';
        autoAssetsKey = 'images_ui_interactive-button';
        break;
      case 'finger':
        assetManagerKey = 'finger';
        autoAssetsKey = 'images_ui_finger';
        break;
      case 'select':
        assetManagerKey = 'select';
        autoAssetsKey = 'images_ui_select';
        break;
      default:
        throw new Error(`未知的UI类型: ${uiType}`);
    }
    
    
    
    // 检查场景中是否有对应的纹理
    if (this.scene && this.scene.textures.exists(assetManagerKey)) {
      return assetManagerKey;
    } else if (this.scene && this.scene.textures.exists(autoAssetsKey)) {
      
      return autoAssetsKey;
    } else {
      console.warn(`[AssetManager] UI资源纹理不存在，使用默认key: ${assetManagerKey}`);
      return assetManagerKey;
    }
  }

  /**
   * 清理资源管理器
   */
  public cleanup(): void {
    this.loadedAssets.clear();
    this.loadingPromises.clear();
    this.scene = null;
  }

  /**
   * 获取已加载资源的数量
   */
  public getLoadedAssetCount(): number {
    return this.loadedAssets.size;
  }

  /**
   * 获取正在加载的资源数量
   */
  public getLoadingAssetCount(): number {
    return this.loadingPromises.size;
  }

  /**
   * 等待所有正在加载的资源完成
   */
  public async waitForLoadingComplete(): Promise<void> {
    const loadingPromises = Array.from(this.loadingPromises.values());
    await Promise.all(loadingPromises);
  }
}

/**
 * 导出单例实例
 */
export const assetManager = AssetManager.getInstance();