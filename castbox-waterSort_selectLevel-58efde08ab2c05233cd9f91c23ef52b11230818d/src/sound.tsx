import React, { useEffect, useRef } from "react";
import completeA from '@/assets/sounds/complete-a.mp3';
import completeB from '@/assets/sounds/complete-b.mp3';
import completeC from '@/assets/sounds/complete-c.mp3';
import pourWater from '@/assets/sounds/pour-water.mp3';
import pourSoda from '@/assets/sounds/pour-soda.mp3';
import glass from '@/assets/sounds/glass.mp3';
import bgm from '@/assets/sounds/bgm.mp3';
import { EventBus } from "./game/EventBus";

const Sound: React.FC = () => {
    const bgmRef = useRef<HTMLAudioElement | null>(null);
    const hasUserInteracted = useRef(false);
    const isPlaying = useRef(false);
    const shouldPlayWhenFocused = useRef(false);
    const isFocused = useRef(true);

    useEffect(() => {
        const completeSoundA = new Audio(completeA);
        const completeSoundB = new Audio(completeB);
        const completeSoundC = new Audio(completeC);
        const pourWaterSound = new Audio(pourWater);
        const pourSodaSound = new Audio(pourSoda);
        const glassSound = new Audio(glass);

        // 播放音效的辅助函数，检查焦点状态
        const playSoundEffect = (sound: HTMLAudioElement) => {
            if (isFocused.current) {
                sound.play().catch(err => {
                    console.log('音效播放失败:', err);
                });
            }
        };

        // 初始化BGM
        bgmRef.current = new Audio(bgm);
        bgmRef.current.loop = true;
        bgmRef.current.volume = 0.3; // 设置较低的音量避免盖过音效

        // 在用户首次交互后播放BGM
        const startBGM = () => {
            if (!hasUserInteracted.current && bgmRef.current) {
                hasUserInteracted.current = true;
                isPlaying.current = true;
                shouldPlayWhenFocused.current = true;
                bgmRef.current.play().catch(err => {
                    console.log('BGM播放失败:', err);
                    isPlaying.current = false;
                });
            } else if (hasUserInteracted.current && bgmRef.current && !isPlaying.current && shouldPlayWhenFocused.current) {
                // 如果已经交互过，且应该播放但没在播放，则恢复播放
                isPlaying.current = true;
                bgmRef.current.play().catch(err => {
                    console.log('BGM恢复播放失败:', err);
                    isPlaying.current = false;
                });
            }
        };

        // 暂停BGM
        const pauseBGM = () => {
            if (bgmRef.current && isPlaying.current) {
                bgmRef.current.pause();
                isPlaying.current = false;
            }
        };

        // 处理页面可见性变化
        const handleVisibilityChange = () => {
            if (document.hidden) {
                // 页面失去焦点，暂停音频
                console.log('页面失去焦点，暂停音频');
                isFocused.current = false;
                pauseBGM();
            } else {
                // 页面获得焦点，恢复音频
                console.log('页面获得焦点，恢复音频');
                isFocused.current = true;
                if (hasUserInteracted.current && shouldPlayWhenFocused.current) {
                    startBGM();
                }
            }
        };

        // 处理窗口焦点变化
        const handleWindowBlur = () => {
            console.log('窗口失去焦点，暂停音频');
            isFocused.current = false;
            pauseBGM();
        };

        const handleWindowFocus = () => {
            console.log('窗口获得焦点，恢复音频');
            isFocused.current = true;
            if (hasUserInteracted.current && shouldPlayWhenFocused.current) {
                startBGM();
            }
        };

        // 监听页面可见性变化
        document.addEventListener('visibilitychange', handleVisibilityChange);

        // 监听窗口焦点变化
        window.addEventListener('blur', handleWindowBlur);
        window.addEventListener('focus', handleWindowFocus);

        // 监听移动设备的页面隐藏/显示事件
        window.addEventListener('pagehide', pauseBGM);
        window.addEventListener('pageshow', () => {
            if (hasUserInteracted.current && shouldPlayWhenFocused.current) {
                startBGM();
            }
        });
        
        // 随机播放完成音效
        EventBus.on('complete', () => {
            startBGM(); // 确保BGM在用户交互后开始
            const completeSounds = [completeSoundA, completeSoundB, completeSoundC];
            const randomSound = completeSounds[Math.floor(Math.random() * completeSounds.length)];
            playSoundEffect(randomSound);
        });

        // 倾倒液体音效
        EventBus.on('pour-water', () => {
            startBGM(); // 确保BGM在用户交互后开始
            playSoundEffect(pourWaterSound);
        });

        EventBus.on('pour-soda', () => {
            startBGM(); // 确保BGM在用户交互后开始
            playSoundEffect(pourSodaSound);
        });

        // 通用倾倒音效（向后兼容）
        EventBus.on('pour', () => {
            startBGM(); // 确保BGM在用户交互后开始
            playSoundEffect(pourWaterSound);
        });

        // 瓶子点击/玻璃音效
        EventBus.on('bottle-clicked', () => {
            startBGM(); // 确保BGM在用户交互后开始
            playSoundEffect(glassSound);
        });

        // 瓶子点击（也会触发首次用户交互）
        EventBus.on('glass', () => {
            startBGM(); // 确保BGM在用户交互后开始
            playSoundEffect(glassSound);
        });

        // 播放指定的音效
        EventBus.on('play-sound', (soundName: string) => {
            startBGM(); // 确保BGM在用户交互后开始
            if (soundName === 'sound-glass') {
                playSoundEffect(glassSound);
            } else if (soundName === 'sound-complete-a') {
                playSoundEffect(completeSoundA);
            }
        });

        // 监听页面点击事件，确保BGM在任何用户交互后开始
        const handleUserInteraction = () => {
            startBGM();
            // 移除监听器，因为只需要首次交互
            document.removeEventListener('click', handleUserInteraction);
            document.removeEventListener('touchstart', handleUserInteraction);
        };

        document.addEventListener('click', handleUserInteraction);
        document.addEventListener('touchstart', handleUserInteraction);

        // 清理函数
        return () => {
            if (bgmRef.current) {
                bgmRef.current.pause();
                bgmRef.current = null;
            }

            // 移除所有事件监听器
            document.removeEventListener('click', handleUserInteraction);
            document.removeEventListener('touchstart', handleUserInteraction);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('blur', handleWindowBlur);
            window.removeEventListener('focus', handleWindowFocus);
            window.removeEventListener('pagehide', pauseBGM);

            // 清理EventBus监听器
            EventBus.removeAllListeners();
        };
    }, []);

    return <></>
}

export default Sound;