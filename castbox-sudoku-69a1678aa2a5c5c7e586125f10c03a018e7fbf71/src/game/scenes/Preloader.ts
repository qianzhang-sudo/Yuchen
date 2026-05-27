import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { COMPLETION_ANIMATION_CONFIG_LEVEL2 } from '../config/completion-animation-config';
// 仅使用插件提供资源，避免与 Preloader 手动 import 重复打包
import { getAssetGroup } from 'virtual:game-assets';

/**
 * 将插件生成的 key（如 images_boards_board-3x3）映射为游戏使用的 key（如 board-3x3）
 */
function pluginKeyToGameKey(pluginKey: string): string {
  if (pluginKey.startsWith('images_boards_')) return pluginKey.replace('images_boards_', '');
  if (pluginKey.startsWith('images_numbers_')) {
    const rest = pluginKey.replace('images_numbers_', '');
    const [state, num] = rest.split('_');
    return state && num ? `number-${state}-${num}` : pluginKey;
  }
  if (pluginKey.startsWith('images_effects_fragment_')) {
    const m = pluginKey.match(/images_effects_fragment_破碎_(\d+)/);
    if (m) return 'fragment-' + parseInt(m[1], 10);
    return pluginKey;
  }
  if (pluginKey.startsWith('images_effects_')) return pluginKey.replace('images_effects_', '');
  if (pluginKey.startsWith('images_backgrounds_')) return pluginKey.replace('images_backgrounds_', '');
  if (pluginKey.startsWith('images_ui_')) return pluginKey.replace('images_ui_', '');
  return pluginKey;
}

/**
 * 预加载场景：仅通过 virtual:game-assets 插件加载资源，不重复 import
 */
export class Preloader extends Scene {
  constructor() {
    super('Preloader');
  }

  init() {
    this.cameras.main.setBackgroundColor('rgba(0, 0, 0, 0)');
  }

  preload() {
    try {
      const images = getAssetGroup('images') as Record<string, { url: string; type: string }>;
      const audio = getAssetGroup('audio') as Record<string, { url: string; type: string }>;

      if (images) {
        Object.entries(images).forEach(([pluginKey, asset]) => {
          if (asset.type === 'image' && asset.url) {
            const gameKey = pluginKeyToGameKey(pluginKey);
            this.load.image(gameKey, asset.url);
          }
        });
      }

      const fragmentFrames: string[] = [];
      for (let i = 0; i < 54; i++) {
        fragmentFrames.push('fragment-' + i);
      }
      (this as any).fragmentFrameKeys = fragmentFrames;

      if (audio) {
        Object.entries(audio).forEach(([pluginKey, asset]) => {
          if ((asset.type === 'audio' || asset.url) && asset.url) {
            this.load.audio(pluginKey, asset.url);
          }
        });
      }

      this.load.on('progress', this.onLoadProgress, this);
      this.load.on('complete', this.onLoadComplete, this);
      this.load.on('filecomplete', this.onFileComplete, this);
      this.load.on('loaderror', this.onLoadError, this);
    } catch (error) {
      console.error('[Preloader] 资源加载配置失败:', error);
    }
  }

  private onLoadProgress(_progress: number): void {}

  private onFileComplete(_key: string, _type: string, _data: unknown): void {}

  private onLoadError(file: { key: string; src?: string }): void {
    console.error(`[Preloader] 文件加载失败: ${file.key} - ${file.src}`);
  }

  private onLoadComplete(): void {
    this.validateLoadedAssets();
  }

  private validateLoadedAssets(): void {
    const requiredTextures = [
      'board-3x3', 'board-9x9',
      'cell-highlight', 'cell-light', 'cell-dark', 'cell-error', 'cell-overlay',
      'bg-landscape-new', 'bg-portrait-new', 'bg-board-9x9',
      'yellow-star', 'star', 'star-filled', 'product-info', 'interactive-button', 'finger', 'select',
      'are-you-able', 'now-finish', 'harder-than'
    ];

    for (let i = 1; i <= 9; i++) {
      for (const state of ['default', 'correct', 'error', 'selected']) {
        requiredTextures.push(`number-${state}-${i}`);
      }
    }
    for (let i = 0; i < 54; i++) {
      requiredTextures.push('fragment-' + i);
    }

    const missingTextures = requiredTextures.filter((key) => !this.textures.exists(key));
    if (missingTextures.length > 0) {
      console.warn(`[Preloader] 缺失纹理(${missingTextures.length}):`, missingTextures.slice(0, 15), '...');
    }

    const audioKeys = ['audio_click', 'audio_correct', 'audio_error', 'audio_victory', 'audio_placed_error'];
    const missingAudios = audioKeys.filter((key) => !this.cache.audio.exists(key));
    if (missingAudios.length > 0) {
      console.warn('[Preloader] 缺失音频:', missingAudios);
    }
  }

  create() {
    if (!this.anims.exists('fragment-break')) {
      const frames: Phaser.Types.Animations.AnimationFrame[] = [];
      for (let i = 0; i < 54; i++) {
        if (this.textures.exists('fragment-' + i)) {
          frames.push({ key: 'fragment-' + i });
        }
      }
      if (frames.length > 0) {
        const frameRate = COMPLETION_ANIMATION_CONFIG_LEVEL2.fragment.frameRate;
        this.anims.create({
          key: 'fragment-break',
          frames,
          frameRate,
          repeat: 0
        });
      } else {
        console.warn('[Preloader] 破碎动画帧未找到');
      }
    }

    this.scene.start('Game');
    EventBus.emit('preloading-complete');
  }
}
