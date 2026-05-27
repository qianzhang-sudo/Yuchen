import { EventBus } from '../EventBus';
import { Scene } from 'phaser';

/**
 * 音效触发器枚举
 */
export enum SoundTrigger {
  /** 点击操作 */
  CLICK = 'click',
  /** 正确操作 */
  CORRECT = 'correct',
  /** 错误操作 */
  ERROR = 'error',
  /** 胜利完成 */
  VICTORY = 'victory',
  /** 关卡完成 */
  LEVEL_COMPLETE = 'level_complete',
  /** 按钮点击 */
  BUTTON_CLICK = 'button_click',
  /** 数字选择 */
  NUMBER_SELECT = 'number_select',
  /** 提示音 */
  HINT = 'hint',
  /** 警告音 */
  WARNING = 'warning'
}

/**
 * 音效播放选项
 */
export interface SoundPlayOptions {
  /** 音量覆盖 (0-1) */
  volume?: number;
  /** 延迟时间（毫秒） */
  delay?: number;
  /** 是否允许重叠播放 */
  allowOverlap?: boolean;
}

/**
 * 音效统计信息
 */
export interface AudioStats {
  /** 总播放次数 */
  totalPlayed: number;
  /** 当前活跃音效数量 */
  activeSounds: number;
  /** 各音效播放次数 */
  soundCounts: { [key: string]: number };
  /** 是否静音 */
  isMuted: boolean;
}

/**
 * 音效系统管理器
 * 
 * 使用 Phaser 音频系统播放音效：
 * - 通过 Phaser sound.play() 播放音效
 * - 支持音量控制和静音
 * - 统计和状态管理
 */
export class AudioSystem {
  // Phaser Scene 引用
  private scene: Scene | null = null;
  
  // 状态管理
  private isInitialized: boolean = false;
  private isMuted: boolean = false;
  private currentVolume: number = 1.0;
  
  // 统计信息
  private stats: AudioStats = {
    totalPlayed: 0,
    activeSounds: 0,
    soundCounts: {},
    isMuted: false
  };
  
  // 事件监听器
  private eventListeners: Map<string, Function> = new Map();
  
  // 完成特效播放状态跟踪
  private isCompletionEffectPlaying: boolean = false;
  
  // 音效键名映射（从 SoundTrigger 到 Phaser 音频键名）
  // 优先使用 enhancedAutoAssetsPlugin 格式（下划线），如果不存在则回退到手动加载格式（连字符）
  private soundKeyMap: Map<SoundTrigger, string[]> = new Map([
    [SoundTrigger.CLICK, ['audio_click', 'audio-click']],
    [SoundTrigger.BUTTON_CLICK, ['audio_click', 'audio-click']],
    [SoundTrigger.NUMBER_SELECT, ['audio_click', 'audio-click']],
    [SoundTrigger.CORRECT, ['audio_correct', 'audio-correct']],
    [SoundTrigger.ERROR, ['audio_error', 'audio-error']],
    [SoundTrigger.VICTORY, ['audio_victory', 'audio-victory']],
    [SoundTrigger.LEVEL_COMPLETE, ['audio_victory', 'audio-victory']],
  ]);

  constructor(scene?: Scene) {
    this.scene = scene || null;
    this.initialize();
  }
  
  /**
   * 设置 Phaser Scene 实例
   */
  public setScene(scene: Scene): void {
    this.scene = scene;
    if (!this.isInitialized) {
      this.initialize();
    }
  }

  /**
   * 初始化音效系统
   */
  private initialize(): void {
    try {
      // 设置事件监听
      this.setupEventListeners();
      
      this.isInitialized = true;
      this.updateStats();
    } catch (error) {
      console.error('音效系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 移除通过 EventBus 播放音效的监听
    // 音效现在直接在填写成功的逻辑里播放（ClickInteractionManager、DragHandler）
    // 只保留完成特效状态跟踪（如果需要的话）
    
    // 监听完成特效开始和结束事件（用于跟踪状态）
    EventBus.on('completion-effect-start', () => {
      this.isCompletionEffectPlaying = true;
    });
    
    EventBus.on('completion-effect-end', () => {
      this.isCompletionEffectPlaying = false;
    });
  }

  /**
   * 播放音效
   */
  public playSound(trigger: SoundTrigger, options: SoundPlayOptions = {}): boolean {
    if (!this.isInitialized || this.isMuted) {
      return false;
    }
    
    // 获取对应的音效键名
    const soundKey = this.getSoundKeyForTrigger(trigger);
    if (!soundKey) {
      console.warn(`未找到音效映射: ${trigger}`);
      return false;
    }
    
    return this.playSoundByKey(soundKey, options);
  }

  /**
   * 通过键名播放音效
   */
  public playSoundByKey(key: string, options: SoundPlayOptions = {}): boolean {
    if (!this.isInitialized || this.isMuted) {
      return false;
    }
    
    if (!this.scene) {
      console.warn('[AudioSystem] Phaser Scene 未设置，无法播放音效');
      return false;
    }
    
    try {
      const playSound = () => {
        // 检查音频是否已加载
        if (!this.scene!.cache.audio.exists(key)) {
          console.warn(`[AudioSystem] 音频资源未找到: ${key}`);
          return false;
        }
        
        // 计算音量
        const volume = options.volume !== undefined 
          ? options.volume * this.currentVolume 
          : this.currentVolume;
        
        // 使用 Phaser 播放音效
        const soundConfig: Phaser.Types.Sound.SoundConfig = {
          volume: Math.max(0, Math.min(1, volume)),
          loop: false
        };
        
        // 如果允许重叠播放，每次都创建新的声音实例
        if (options.allowOverlap) {
          this.scene!.sound.add(key, soundConfig).play();
        } else {
          // 否则使用场景的 sound.play()，它会自动管理实例
          this.scene!.sound.play(key, soundConfig);
        }
        
        // 更新统计
        this.updateSoundStats(key);
        
        return true;
      };
      
      // 处理延迟播放
      if (options.delay && options.delay > 0) {
        setTimeout(() => {
          playSound();
        }, options.delay);
        return true;
      } else {
        return playSound();
      }
    } catch (error) {
      console.error(`[AudioSystem] 播放音效失败: ${key}`, error);
      return false;
    }
  }

  /**
   * 获取触发器对应的音效键名（支持回退）
   */
  private getSoundKeyForTrigger(trigger: SoundTrigger): string | null {
    const keys = this.soundKeyMap.get(trigger);
    if (!keys || !this.scene) {
      return null;
    }
    
    // 优先使用 enhancedAutoAssetsPlugin 格式，如果不存在则使用手动加载格式
    for (const key of keys) {
      if (this.scene.cache.audio.exists(key)) {
        return key;
      }
    }
    
    // 如果都不存在，返回第一个作为默认值（可能会失败，但至少会尝试）
    return keys[0] || null;
  }

  /**
   * 更新音效统计
   */
  private updateSoundStats(key: string): void {
    this.stats.totalPlayed++;
    this.stats.soundCounts[key] = (this.stats.soundCounts[key] || 0) + 1;
    this.updateStats();
  }

  /**
   * 停止所有音效
   */
  public stopAllSounds(): void {
    if (this.scene && this.scene.sound) {
      this.scene.sound.stopAll();
      this.stats.activeSounds = 0;
      this.updateStats();
    }
  }

  /**
   * 设置音量
   */
  public setVolume(volume: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    this.updateStats();
    
    
  }

  /**
   * 获取当前音量
   */
  public getVolume(): number {
    return this.currentVolume;
  }

  /**
   * 切换静音状态
   */
  public toggleMute(): void {
    this.isMuted = !this.isMuted;
    this.updateStats();
    
    
  }

  /**
   * 设置静音状态
   */
  public setMute(muted: boolean): void {
    this.isMuted = muted;
    this.updateStats();
    
    
  }

  /**
   * 获取静音状态
   */
  public isMutedState(): boolean {
    return this.isMuted;
  }

  /**
   * 更新统计信息
   */
  private updateStats(): void {
    this.stats.isMuted = this.isMuted;
  }

  /**
   * 获取统计信息
   */
  public getStats(): AudioStats {
    return { ...this.stats };
  }

  /**
   * 获取系统状态
   */
  public getSystemStatus(): {
    isInitialized: boolean;
    isMuted: boolean;
    volume: number;
    stats: AudioStats;
  } {
    return {
      isInitialized: this.isInitialized,
      isMuted: this.isMuted,
      volume: this.currentVolume,
      stats: { ...this.stats }
    };
  }

  /**
   * 销毁音效系统
   */
  public destroy(): void {
    
    
    // 移除事件监听器
    this.eventListeners.forEach((handler, event) => {
      EventBus.removeListener(event, handler);
    });
    this.eventListeners.clear();
    
    this.isInitialized = false;
    
    
  }
}

/**
 * 创建音效系统实例
 */
export function createAudioSystem(): AudioSystem {
  return new AudioSystem();
}

/**
 * 音效管理器单例（可选使用）
 */
export class AudioManager {
  private static instance: AudioSystem | null = null;
  
  public static getInstance(): AudioSystem {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioSystem();
    }
    return AudioManager.instance;
  }
  
  public static destroyInstance(): void {
    if (AudioManager.instance) {
      AudioManager.instance.destroy();
      AudioManager.instance = null;
    }
  }
}