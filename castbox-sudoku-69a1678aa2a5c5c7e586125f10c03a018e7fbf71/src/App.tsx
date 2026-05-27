import { useRef, useEffect, useState } from 'react';
import { IRefPhaserGame, PhaserGame } from './game/PhaserGame';
import './index.css';
import { EventBus } from './game/EventBus';
import { Start } from './viewable-handler';
import { getAssetUrl } from 'virtual:game-assets';

/**
 * 主应用组件
 * 集成Phaser游戏与React UI
 */
function App() {
    // 引用Phaser游戏实例
    const phaserRef = useRef<IRefPhaserGame | null>(null);
    
    // 横竖屏状态
    const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');

    // 横竖屏检测Hook
    useEffect(() => {
        let debounceTimer: number | null = null;
        let lastEventType: string = '';
        
        const handleOrientationChange = (event?: Event) => {
            // 记录事件类型
            if (event) {
                lastEventType = event.type;
            }
            
            // 清除之前的防抖定时器
            if (debounceTimer) {
                clearTimeout(debounceTimer);
            }
            
            // 🔧 修复：对于 orientationchange 事件，延迟较短；对于 resize 事件，使用稍长的防抖
            const isOrientationChange = lastEventType === 'orientationchange';
            const delay = isOrientationChange ? 100 : 150; // orientationchange 延迟100ms，resize 延迟150ms
            
            debounceTimer = window.setTimeout(() => {
                const isLandscape = window.innerWidth > window.innerHeight;
                const newOrientation = isLandscape ? 'landscape' : 'portrait';
                
                setOrientation(prevOrientation => {
                    // 只在方向真正改变时才通知
                    if (prevOrientation !== newOrientation) {
                        // 通知Phaser游戏方向变化
                        if (typeof EventBus !== 'undefined' && EventBus.emit) {
                            EventBus.emit('react-orientation-change', {
                                orientation: isLandscape ? 'LANDSCAPE' : 'PORTRAIT',
                                windowSize: { width: window.innerWidth, height: window.innerHeight }
                            });
                        }
                    }
                    return newOrientation;
                });
            }, delay);
        };
        
        // 初始检测
        handleOrientationChange();
        
        // 监听事件
        window.addEventListener('resize', handleOrientationChange);
        window.addEventListener('orientationchange', handleOrientationChange);
        
        return () => {
            if (debounceTimer) {
                clearTimeout(debounceTimer);
            }
            window.removeEventListener('resize', handleOrientationChange);
            window.removeEventListener('orientationchange', handleOrientationChange);
        };
    }, []);

    // 动态设置背景图片（使用插件资源，避免重复打包）
    useEffect(() => {
        const bgImage = orientation === 'landscape'
            ? getAssetUrl('images_backgrounds_bg-landscape')
            : getAssetUrl('images_backgrounds_bg-portrait');
        const app = document.getElementById('app');
        if (app) {
            app.style.backgroundImage = `url(${bgImage})`;
            app.style.backgroundSize = 'cover';
            app.style.backgroundPosition = 'center';
            app.style.backgroundRepeat = 'no-repeat';
            app.style.backgroundAttachment = 'fixed';
        }
        
        
    }, [orientation]);

    useEffect(() => {
        // 处理游戏结束事件的示例
        // EventBus.once('game-over', () => {
        //     // 游戏结束时的处理逻辑
        //
        // });
        
        // 启动可玩广告处理程序
        try {
            Start();
        } catch (error) {
            console.error('Error starting playable ad:', error);
        }
    }, []);

    // 处理当前活动场景的回调函数
    // 可用于在场景切换时执行特定逻辑
    const currentScene = (scene: Phaser.Scene) => {
        // 场景切换时的处理示例
        // 
    }

    return (
        <div id="app">
            <PhaserGame ref={phaserRef} currentActiveScene={currentScene} />
        </div>
    );
}

export default App;
