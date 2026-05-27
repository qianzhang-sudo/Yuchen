/**
 * 音效辅助工具
 * 提供在Phaser场景中便捷调用音效的方法
 */

import { EventBus } from '../EventBus';

// 音效类型（与sound.tsx保持一致）
export type SoundType =
    | 'wrong-answer'
    | 'fail'
    | 'win'
    | 'complete-level'
    | 'click-number'
    | 'click-cell'
    | 'select-number';

/**
 * 音效辅助类
 * 用于在Phaser场景中方便地触发音效
 */
export class SoundHelper {
    /**
     * 播放音效
     */
    static play(sound: SoundType, volume?: number) {
        EventBus.emit('play-sound', { sound, volume });
    }

    /**
     * 停止特定音效
     */
    static stop(sound: SoundType) {
        EventBus.emit('stop-sound', sound);
    }

    /**
     * 停止所有音效
     */
    static stopAll() {
        EventBus.emit('stop-all-sounds');
    }

    /**
     * 静音所有音效
     */
    static mute() {
        EventBus.emit('mute-all');
    }

    /**
     * 取消静音
     */
    static unmute() {
        EventBus.emit('unmute-all');
    }

    /**
     * 切换静音状态
     */
    static toggleMute() {
        EventBus.emit('toggle-mute');
    }

    /**
     * 设置全局音量
     * @param volume 音量值 (0-1)
     */
    static setVolume(volume: number) {
        EventBus.emit('set-volume', volume);
    }

    // =====================================================
    // 游戏特定音效快捷方法
    // =====================================================

    /**
     * 拾取数字音效
     */
    static playPickupNumber() {
        EventBus.emit('number-pickup');
    }

    /**
     * 放置数字音效
     */
    static playPlaceNumber() {
        EventBus.emit('number-place');
    }

    /**
     * 选择数字音效
     */
    static playSelectNumber() {
        EventBus.emit('number-select');
    }

    /**
     * 等式正确音效
     */
    static playCorrect() {
        EventBus.emit('equation-correct');
    }

    /**
     * 等式错误音效
     */
    static playWrong() {
        EventBus.emit('equation-wrong');
    }

    /**
     * 游戏完成音效
     */
    static playGameComplete() {
        EventBus.emit('game-complete');
    }

    /**
     * 游戏失败音效
     */
    static playGameFail() {
        EventBus.emit('game-fail');
    }

    // =====================================================
    // 拖拽相关音效
    // =====================================================

    /**
     * 开始拖拽音效
     */
    static playDragStart() {
        EventBus.emit('drag-start');
    }

    /**
     * 有效放置音效
     */
    static playValidDrop() {
        EventBus.emit('drag-valid-drop');
    }

    /**
     * 无效放置音效
     */
    static playInvalidDrop() {
        EventBus.emit('drag-invalid-drop');
    }
}

// 导出单例实例供直接使用
export const GameSound = SoundHelper;