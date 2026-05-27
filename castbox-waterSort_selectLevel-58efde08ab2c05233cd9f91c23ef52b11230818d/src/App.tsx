import { useRef, useState, useEffect } from 'react';
import { IRefPhaserGame, PhaserGame } from './game/PhaserGame';
import { SplashScreen } from './components/SplashScreen';
import DownloadButton from './components/DownloadButton';
import GamePopup from './components/GamePopup';
import LevelSelect from './components/LevelSelect';
import { EventBus } from './game/EventBus';
import { getInitialLevelFromURL, setPersistentSelectedLevel } from './game/levelSelection';
import { getSplashScreenConfig } from './config/outputConfig';
import landScapeBg from '@/assets/images/backgrounds/landscape.png';
import portraitBg from '@/assets/images/backgrounds/portrait.png';
import './index.css';
import Sound from './sound';

function App() {
    // 背景图片状态
    const [bg, setBg] = useState(window.innerWidth > window.innerHeight ? landScapeBg : portraitBg);

    // 选关壳：无 URL ?level= 时先显示选关层，点击后再挂载并显示游戏
    const initialLevelFromURL = getInitialLevelFromURL();
    const hasInitialLevel = initialLevelFromURL !== null;
    const [levelSelectVisible, setLevelSelectVisible] = useState(!hasInitialLevel);
    const [gameVisible, setGameVisible] = useState(hasInitialLevel);
    
    // 开场动画显示状态 - 从配置中读取初始值（仅在游戏层显示后生效）
    const [showSplash, setShowSplash] = useState(() => {
        try {
            const splashConfig = getSplashScreenConfig();
            return splashConfig.enabled;
        } catch (error) {
            console.warn('获取开屏动画配置失败，使用默认值 true', error);
            return true;
        }
    });
    
    // 游戏加载状态
    const [gameLoaded, setGameLoaded] = useState(false);
    
    // Phaser游戏引用
    const phaserRef = useRef<IRefPhaserGame | null>(null);

    const handleSelectLevel = (level: number) => {
        setPersistentSelectedLevel(level);
        setLevelSelectVisible(false);
        setGameVisible(true);
    };

    // Phaser初始化完成状态
    const [phaserReady, setPhaserReady] = useState(false);

    // 等待解除交互限制的标志
    const pendingInteractionEnable = useRef(false);

    // 监听窗口大小变化，更新背景
    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth > window.innerHeight) {
                setBg(landScapeBg);
            } else {
                setBg(portraitBg);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // 监听Phaser初始化完成
    useEffect(() => {
        const handlePhaserReady = () => {
            console.log('【同步机制】Phaser初始化完成');
            setPhaserReady(true);

            // 如果有等待的交互解除请求，立即执行
            if (pendingInteractionEnable.current) {
                console.log('【同步机制】执行等待中的交互解除');
                EventBus.emit('enable-game-interaction');
                pendingInteractionEnable.current = false;
            }
        };

        EventBus.on('phaser-ready', handlePhaserReady);

        return () => {
            EventBus.off('phaser-ready', handlePhaserReady);
        };
    }, []);

    // 开屏时禁用游戏交互
    useEffect(() => {
        console.log('【调试日志】开屏交互控制 useEffect 触发', { showSplash, phaserReady });
        if (showSplash && phaserReady) {
            // 只有当Phaser准备好时才发送禁用事件
            EventBus.emit('disable-game-interaction');
            console.log('【同步机制】开屏动画显示，禁用游戏交互');
        } else if (!showSplash && phaserReady) {
            // 跳过开屏或开屏已完成，启用游戏交互
            EventBus.emit('enable-game-interaction');
            console.log('【同步机制】跳过开屏或开屏已完成，启用游戏交互');
        }
    }, [showSplash, phaserReady]);

    // 处理开场动画完成
    const handleSplashComplete = () => {
        console.log('【同步机制】开屏动画完成');
        setShowSplash(false);

        // 检查Phaser是否已准备好
        if (phaserReady) {
            // 如果Phaser已准备好，立即解除交互限制
            EventBus.emit('enable-game-interaction');
            console.log('【同步机制】Phaser已准备，立即启用游戏交互');
        } else {
            // 如果Phaser未准备好，标记等待
            pendingInteractionEnable.current = true;
            console.log('【同步机制】等待Phaser初始化完成后再启用交互');
        }
    };

    // 处理游戏加载完成
    const handleGameLoaded = () => {
        setGameLoaded(true);
    };

    // Phaser场景变化回调
    const currentScene = (scene: Phaser.Scene) => {
        // 场景变化处理
    };

    return (
        <div id="app" style={{ backgroundImage: `url('${bg}')` }}>
            {/* 选关层：无 ?level= 时先显示，点击 PLAY 后隐藏并显示游戏层 */}
            {levelSelectVisible && (
                <LevelSelect onSelectLevel={handleSelectLevel} />
            )}

            {/* 游戏画布：仅在 gameVisible 时挂载（套自 dof 竖版选关模板） */}
            {gameVisible && (
                <PhaserGame
                    ref={phaserRef}
                    currentActiveScene={currentScene}
                    onGameLoaded={handleGameLoaded}
                />
            )}

            {/* 开场动画覆盖层（仅在游戏层已显示时） */}
            {gameVisible && showSplash && (
                <SplashScreen onComplete={handleSplashComplete} />
            )}

            {/* 音效组件 */}
            <Sound />

            {/* 游戏弹窗 */}
            <GamePopup />

            {/* 下载按钮 - 游戏层显示且非开屏时 */}
            {gameVisible && !showSplash && <DownloadButton />}
        </div>
    );
}

export default App;
