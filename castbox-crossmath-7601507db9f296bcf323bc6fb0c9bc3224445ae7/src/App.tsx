import { useRef, useEffect, useState } from 'react';
import { IRefPhaserGame, PhaserGame } from './game/PhaserGame';
import './index.css';
import { EventBus } from './game/EventBus';
import Sound from './sound';
import { Start } from './viewable-handler';
import ProductPopup from './components/ProductPopup';
import PreloadScreen from './components/PreloadScreen';
import download from './game/scenes/constants/download';

// 导入背景图片
import bgLandscape from './game/assets/images/bg-横.png';
import bgPortrait from './game/assets/images/bg-竖.png';

/**
 * 主应用组件
 * 集成Phaser游戏与React UI
 */
function App() {
    // 引用Phaser游戏实例
    const phaserRef = useRef<IRefPhaserGame | null>(null);

    // 横竖屏状态
    const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
    const [windowSize, setWindowSize] = useState({
        width: window.innerWidth,
        height: window.innerHeight
    });

    // 产品弹窗状态
    const [showProductPopup, setShowProductPopup] = useState(false);

    // 预加载状态
    const [isPreloading, setIsPreloading] = useState(true);
    const [shouldFadeOut, setShouldFadeOut] = useState(false);
    const [preloadStartTime] = useState(Date.now());

    // 检测横竖屏
    const detectOrientation = () => {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const newOrientation = width > height ? 'landscape' : 'portrait';

        setWindowSize({ width, height });
        setOrientation(newOrientation);

        // 通知Phaser游戏场景方向变化
        EventBus.emit('orientation-change', newOrientation);

        console.log(`【屏幕方向】切换为${newOrientation === 'landscape' ? '横屏' : '竖屏'}`);
    };

    useEffect(() => {
        // 初始检测
        detectOrientation();

        // 监听窗口大小变化
        const handleResize = () => {
            detectOrientation();
        };

        // 监听方向变化事件（移动设备）
        const handleOrientationChange = () => {
            // 延迟执行以确保尺寸已更新
            setTimeout(detectOrientation, 100);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('orientationchange', handleOrientationChange);

        // 启动可玩广告处理程序
        Start();

        // 监听显示产品弹窗事件
        const handleShowProductPopup = (data: any) => {
            console.log(`【App】收到显示产品弹窗事件，已填写 ${data.correctCount} 个正确数字`);
            setShowProductPopup(true);
        };

        // 监听预加载完成事件
        const handlePreloadComplete = () => {
            console.log('【App】收到预加载完成事件');

            // 计算已经过去的时间
            const elapsedTime = Date.now() - preloadStartTime;
            const minDisplayTime = 1000; // 最低展示时间1秒

            // 如果未满1秒，等待剩余时间后开始淡出
            if (elapsedTime < minDisplayTime) {
                const remainingTime = minDisplayTime - elapsedTime;
                console.log(`【App】预加载动画将在 ${remainingTime}ms 后淡出`);
                setTimeout(() => {
                    setShouldFadeOut(true);
                }, remainingTime);
            } else {
                // 已经超过1秒，立即开始淡出
                console.log('【App】预加载时间已超过1秒，立即淡出');
                setShouldFadeOut(true);
            }
        };

        EventBus.on('show-product-popup', handleShowProductPopup);
        EventBus.on('preloading-complete', handlePreloadComplete);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('orientationchange', handleOrientationChange);
            EventBus.off('show-product-popup', handleShowProductPopup);
            EventBus.off('preloading-complete', handlePreloadComplete);
        };
    }, []);

    // 处理当前活动场景的回调函数
    const currentScene = (_scene: Phaser.Scene) => {
        // 场景切换时通知方向
        EventBus.emit('orientation-change', orientation);
    }

    // 动态背景样式
    const backgroundStyle = {
        backgroundImage: `url(${orientation === 'landscape' ? bgLandscape : bgPortrait})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        width: '100vw',
        height: '100vh',
        position: 'fixed' as const,
        top: 0,
        left: 0,
        zIndex: -1
    };

    // 处理产品安装点击（点击任意位置都调用下载）
    const handleProductInstall = () => {
        console.log('【App】处理产品安装点击，调用下载方法');
        download();

        // 关闭弹窗
        setShowProductPopup(false);
    };

    // 处理弹窗任意位置点击（都调用下载）
    const handlePopupClick = () => {
        console.log('【App】弹窗任意位置点击，调用下载方法');
        download();

        // 关闭弹窗
        setShowProductPopup(false);
    };

    void windowSize;

    return (
        <div id="app" style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
            {/* 背景层 - 使用React管理 */}
            <div style={backgroundStyle} />

            {/* 游戏层 - 预加载时透明度为0，淡出时淡入 */}
            <div style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                opacity: shouldFadeOut ? 1 : 0,
                transition: 'opacity 0.5s ease-in'
            }}>
                <PhaserGame ref={phaserRef} currentActiveScene={currentScene} />
            </div>

            {/* 预加载画面 - 覆盖整个界面，淡出后卸载 */}
            {isPreloading && (
                <PreloadScreen
                    shouldFadeOut={shouldFadeOut}
                    onFadeOutComplete={() => {
                        console.log('【App】预加载画面淡出完成，卸载组件');
                        setIsPreloading(false);
                    }}
                />
            )}

            {/* 音效组件 */}
            <Sound />

            {/* 产品信息弹窗 */}
            <ProductPopup
                isVisible={showProductPopup}
                onInstall={handleProductInstall}
                onClick={handlePopupClick}
            />
        </div>
    );
}

export default App;
