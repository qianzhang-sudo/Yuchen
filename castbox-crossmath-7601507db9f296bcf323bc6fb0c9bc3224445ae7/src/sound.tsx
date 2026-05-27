import React, { useEffect, useRef } from "react";
import { EventBus } from "./game/EventBus";

// 导入所有音效资源
import wrongAnswerSound from './game/assets/sounds/回答错误.mp3';
import failSound from './game/assets/sounds/失败.mp3';
import completePuzzleSound from './game/assets/sounds/完成.mp3';  // 全部谜题完成
import correctCellSound from './game/assets/sounds/完成题目.mp3';  // 正确填入格子
import clickCellSound from './game/assets/sounds/点击格子.mp3';
import selectNumberSound from './game/assets/sounds/选择数字.mp3';

// 音效类型定义
type SoundType =
    | 'wrong-answer'
    | 'fail'
    | 'win'
    | 'fill-cell'  // 正确填入单个格子
    | 'click-number'
    | 'click-cell'
    | 'select-number';

interface PlaySoundData {
    sound: SoundType;
    volume?: number;
}

const Sound: React.FC = () => {
    // 音效实例引用
    const soundEffectsRef = useRef<{[key in SoundType]?: HTMLAudioElement}>({});
    const isMutedRef = useRef<boolean>(false);
    const globalVolumeRef = useRef<number>(1.0);
    const isInitializedRef = useRef<boolean>(false);
    const isFirstInteractionRef = useRef<boolean>(true);

    useEffect(() => {

        // 初始化所有音效
        const initSounds = () => {
            if (isInitializedRef.current) return;

            const sounds: Record<SoundType, string> = {
                'wrong-answer': wrongAnswerSound,
                'fail': failSound,
                'win': completePuzzleSound,  // 全部谜题完成 (完成.mp3)
                'fill-cell': correctCellSound,  // 正确填入格子 (完成题目.mp3)
                'click-number': selectNumberSound,  // 选择数字方块 (选择数字.mp3)
                'click-cell': clickCellSound,
                'select-number': correctCellSound,  // 数字飞跃移动中 (完成题目.mp3)
            };

            // 创建音效实例
            Object.entries(sounds).forEach(([key, src]) => {
                const audio = new Audio(src);
                audio.preload = 'auto';
                audio.volume = globalVolumeRef.current;
                soundEffectsRef.current[key as SoundType] = audio;
            });

            isInitializedRef.current = true;
        };

        // 播放音效
        const playSound = (data: PlaySoundData | SoundType) => {
            const soundKey = typeof data === 'string' ? data : data.sound;
            const volume = typeof data === 'object' ? data.volume : undefined;


            // 如果音效系统未初始化，先初始化
            if (!isInitializedRef.current) {
                initSounds();
            }

            if (isMutedRef.current) {
                return;
            }

            const audio = soundEffectsRef.current[soundKey];

            if (audio) {
                // 实际播放音效的函数
                const doPlaySound = () => {

                    // 重置播放位置
                    audio.currentTime = 0;

                    // 设置音量
                    if (volume !== undefined) {
                        audio.volume = Math.max(0, Math.min(1, volume));
                    } else {
                        audio.volume = globalVolumeRef.current;
                    }


                    // 播放音效
                    const playPromise = audio.play();
                    if (playPromise !== undefined) {
                        playPromise.then(() => {
                        }).catch(error => {
                            console.error(`【音效系统】播放失败 ${soundKey}:`, error);
                        });
                    }
                };

                // 检查是否是首次交互，如果是则延迟100ms播放
                if (isFirstInteractionRef.current) {
                    isFirstInteractionRef.current = false; // 标记不再是首次交互
                    setTimeout(doPlaySound, 100);
                } else {
                    doPlaySound();
                }
            } else {
            }
        };

        // 停止音效
        const stopSound = (soundKey: SoundType) => {
            const audio = soundEffectsRef.current[soundKey];
            if (audio) {
                audio.pause();
                audio.currentTime = 0;
            }
        };

        // 停止所有音效
        const stopAllSounds = () => {
            Object.values(soundEffectsRef.current).forEach(audio => {
                if (audio) {
                    audio.pause();
                    audio.currentTime = 0;
                }
            });
        };

        // 设置静音
        const muteAll = () => {
            isMutedRef.current = true;
            stopAllSounds();
        };

        // 取消静音
        const unmuteAll = () => {
            isMutedRef.current = false;
        };

        // 设置全局音量
        const setVolume = (volume: number) => {
            globalVolumeRef.current = Math.max(0, Math.min(1, volume));

            // 更新所有音效的音量
            Object.values(soundEffectsRef.current).forEach(audio => {
                if (audio) {
                    audio.volume = globalVolumeRef.current;
                }
            });

        };

        // 切换静音状态
        const toggleMute = () => {
            if (isMutedRef.current) {
                unmuteAll();
            } else {
                muteAll();
            }
        };

        // 首次用户交互时初始化音效
        const handleFirstInteraction = () => {
            initSounds();

            // 尝试播放一个无声音效来解锁音频上下文
            try {
                const testAudio = new Audio();
                testAudio.volume = 0;
                testAudio.play().then(() => {
                }).catch(() => {
                });
            } catch (error) {
            }

        };

        // 监听首次交互
        document.addEventListener('touchstart', handleFirstInteraction, { once: true });
        document.addEventListener('click', handleFirstInteraction, { once: true });

        // =====================================================
        // 游戏音效事件监听
        // =====================================================

        // 通用音效播放事件
        EventBus.on('play-sound', playSound);
        EventBus.on('stop-sound', stopSound);
        EventBus.on('stop-all-sounds', stopAllSounds);
        EventBus.on('mute-all', muteAll);
        EventBus.on('unmute-all', unmuteAll);
        EventBus.on('toggle-mute', toggleMute);
        EventBus.on('set-volume', setVolume);

        // 游戏特定事件映射到音效
        EventBus.on('click-number', () => playSound('click-number'));  // 点击数字池方块 -> 选择数字.mp3
        EventBus.on('click-cell', () => playSound('click-cell'));  // 点击空格网格
        EventBus.on('select-number', () => playSound('select-number'));  // 数字开始飞行 -> 完成题目.mp3
        EventBus.on('equation-correct', () => playSound('fill-cell'));  // 正确填入格子 -> 完成题目.mp3
        EventBus.on('equation-wrong', () => playSound('wrong-answer'));
        EventBus.on('game-complete', () => playSound('win'));  // 全部谜题完成 -> 完成.mp3
        EventBus.on('game-fail', () => playSound('fail'));

        // 拖拽相关音效
        EventBus.on('drag-start', () => playSound({ sound: 'click-number', volume: 0.7 }));
        EventBus.on('drag-valid-drop', () => playSound('click-cell'));
        EventBus.on('drag-invalid-drop', () => playSound('wrong-answer'));

        // 广告可见性管理
        EventBus.on('showAd', () => {
            // 如果需要，可以在广告显示时调整音量或播放特定音效
        });

        EventBus.on('pauseAd', () => {
            stopAllSounds();
        });

        // 清理函数
        return () => {

            // 移除事件监听
            document.removeEventListener('touchstart', handleFirstInteraction);
            document.removeEventListener('click', handleFirstInteraction);

            // 移除EventBus监听
            EventBus.removeListener('play-sound');
            EventBus.removeListener('stop-sound');
            EventBus.removeListener('stop-all-sounds');
            EventBus.removeListener('mute-all');
            EventBus.removeListener('unmute-all');
            EventBus.removeListener('toggle-mute');
            EventBus.removeListener('set-volume');
            EventBus.removeListener('number-pickup');
            EventBus.removeListener('number-place');
            EventBus.removeListener('number-select');
            EventBus.removeListener('equation-correct');
            EventBus.removeListener('equation-wrong');
            EventBus.removeListener('game-complete');
            EventBus.removeListener('game-fail');
            EventBus.removeListener('drag-start');
            EventBus.removeListener('drag-valid-drop');
            EventBus.removeListener('drag-invalid-drop');
            EventBus.removeListener('showAd');
            EventBus.removeListener('pauseAd');

            // 停止并释放所有音频资源
            Object.values(soundEffectsRef.current).forEach(audio => {
                if (audio) {
                    audio.pause();
                    audio.src = '';
                }
            });
            soundEffectsRef.current = {};
        };
    }, []);

    // 不渲染任何UI
    return null;
};

// 导出音效管理工具函数
export const SoundManager = {
    // 播放音效
    play: (sound: SoundType, volume?: number) => {
        EventBus.emit('play-sound', { sound, volume });
    },

    // 停止音效
    stop: (sound: SoundType) => {
        EventBus.emit('stop-sound', sound);
    },

    // 停止所有音效
    stopAll: () => {
        EventBus.emit('stop-all-sounds');
    },

    // 静音
    mute: () => {
        EventBus.emit('mute-all');
    },

    // 取消静音
    unmute: () => {
        EventBus.emit('unmute-all');
    },

    // 切换静音
    toggleMute: () => {
        EventBus.emit('toggle-mute');
    },

    // 设置音量 (0-1)
    setVolume: (volume: number) => {
        EventBus.emit('set-volume', volume);
    }
};

export default Sound;