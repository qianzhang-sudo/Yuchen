/**
 * Game场景公共API方法
 * 从Game.ts拆分出来，负责对外提供的公共接口
 */

import { SoundTrigger } from '../audio/AudioSystem';
import { NumberSprite } from '../components/NumberSprite';
import { TwoStepGuideController } from '../guides/TwoStepGuideController';
import { AudioSystem } from '../audio/AudioSystem';

/**
 * Game场景公共API辅助类
 */
export class GamePublicAPI {
  /**
   * 手动触发引导
   */
  static triggerGuide(
    twoStepGuideController: TwoStepGuideController | undefined,
    type: string
  ): void {
    if (twoStepGuideController) {
      twoStepGuideController.startGuide();
    }
  }

  /**
   * 手动播放音效
   */
  static playSound(
    audioSystem: AudioSystem | undefined,
    trigger: SoundTrigger
  ): void {
    if (audioSystem) {
      audioSystem.playSound(trigger);
    }
  }

  /**
   * 切换音效静音
   */
  static toggleAudio(audioSystem: AudioSystem | undefined): void {
    if (audioSystem) {
      audioSystem.toggleMute();
    }
  }

  /**
   * 获取指定数字的精灵对象
   */
  static getNumberSprite(
    numberSpritesMap: Map<number, NumberSprite>,
    number: number
  ): NumberSprite | undefined {
    return numberSpritesMap.get(number);
  }

  /**
   * 获取指定数字的世界坐标中心点
   */
  static getNumberWorldPosition(
    numberSpritesMap: Map<number, NumberSprite>,
    number: number
  ): { x: number; y: number } | null {
    const sprite = numberSpritesMap.get(number);
    if (!sprite) {
      return null;
    }
    
    // 使用 getWorldTransformMatrix 获取世界坐标
    const matrix = sprite.getWorldTransformMatrix();
    
    // 如果 origin 不是 (0.5, 0.5)，需要调整到中心点
    const originX = sprite.originX;
    const originY = sprite.originY;
    const width = sprite.displayWidth;
    const height = sprite.displayHeight;
    
    const centerX = matrix.tx + (0.5 - originX) * width;
    const centerY = matrix.ty + (0.5 - originY) * height;
    
    return { x: centerX, y: centerY };
  }
}
