// React组件与Phaser游戏交互示例
// 这个文件展示如何在React中控制Phaser游戏的交互状态

import React, { useEffect, useState } from 'react';
import { EventBus } from './EventBus';

// 开屏动画组件示例
export const SplashScreen: React.FC = () => {
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        // 组件挂载时，确保游戏交互被禁用
        EventBus.emit('disable-game-interaction');

        // 模拟开屏动画结束（例如3秒后）
        const timer = setTimeout(() => {
            setIsVisible(false);
            // 开屏动画结束后，启用游戏交互
            EventBus.emit('enable-game-interaction');
        }, 3000);

        return () => {
            clearTimeout(timer);
        };
    }, []);

    if (!isVisible) return null;

    return (
        <div
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.9)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                zIndex: 9999,
                // 确保点击不会穿透
                pointerEvents: 'auto',
            }}
            // 阻止所有点击事件传播
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
        >
            <div style={{ color: 'white', fontSize: '24px' }}>
                游戏加载中...
            </div>
        </div>
    );
};

// 使用示例
export const App: React.FC = () => {
    const [gameReady, setGameReady] = useState(false);

    useEffect(() => {
        // 监听游戏准备就绪事件
        const handleGameReady = () => {
            setGameReady(true);
        };

        EventBus.on('game-ready', handleGameReady);

        return () => {
            EventBus.off('game-ready', handleGameReady);
        };
    }, []);

    return (
        <div>
            {/* Phaser游戏容器 */}
            <div id="game-container" />

            {/* 开屏动画覆盖层 */}
            <SplashScreen />

            {/* 其他React UI元素 */}
            <div style={{
                position: 'absolute',
                top: 10,
                right: 10,
                zIndex: 1000
            }}>
                {gameReady && <button onClick={() => {
                    // 可以随时控制游戏交互
                    EventBus.emit('disable-game-interaction');
                    setTimeout(() => {
                        EventBus.emit('enable-game-interaction');
                    }, 2000);
                }}>
                    暂停游戏交互2秒
                </button>}
            </div>
        </div>
    );
};

/*
使用说明：

1. 在React组件中使用EventBus来控制Phaser游戏的交互：
   - EventBus.emit('disable-game-interaction') - 禁用游戏交互
   - EventBus.emit('enable-game-interaction') - 启用游戏交互

2. 确保开屏覆盖层的CSS设置正确：
   - position: fixed 或 absolute
   - z-index 设置足够高（如9999）
   - pointerEvents: 'auto' 确保可以接收点击
   - 阻止所有相关事件的传播

3. 游戏初始化时默认是禁用交互的，需要手动调用启用

4. 可以在任何需要的时候控制游戏交互状态，例如：
   - 显示模态框时禁用游戏
   - 播放过场动画时禁用游戏
   - 显示教程时禁用游戏
*/