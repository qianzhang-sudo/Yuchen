import { useRef, useEffect, useState } from 'react';
import { IRefPhaserGame, PhaserGame } from './game/PhaserGame';
import './index.css';
import bgPortrait from '@/assets/bg-v.png';
import bgLandscape from '@/assets/bg-h.png';
import Sound from './sound';
import { Start } from './viewable-handler';
import { EditorUI } from './components/EditorUI';
import { IntroVideo, IntroVideoHandle, MERMAID_LEVEL_ID } from './components/IntroVideo';
import LevelSelect from './components/LevelSelect';
import { getOutputConfigValueAsync } from './utils/outputConfigLoader';
import { getInitialLevelFromURL, setPersistentSelectedLevel, isLevelSelectionReady } from './game/levelSelection';
import { EventBus } from './game/EventBus';

/**
 * 主应用组件
 * 集成Phaser游戏与React UI
 */
function App() {
    // 引用Phaser游戏实例
    const phaserRef = useRef<IRefPhaserGame | null>(null);
    const introVideoRef = useRef<IntroVideoHandle | null>(null);
    const [isEditorMode, setIsEditorMode] = useState(false);
    /** 是否播放开场视频（从 output-config.playIntroVideo 读取，默认 false 直到配置加载） */
    const [playIntroVideo, setPlayIntroVideo] = useState(false);
    /** 无 URL 关卡时显示选关页；有 URL 关卡或用户已选关则隐藏 */
    const hasInitialLevel = getInitialLevelFromURL() !== null;
    const [levelSelectVisible, setLevelSelectVisible] = useState(!hasInitialLevel);
    /** 选关预览截图更新版本，变化时 LevelPreview 重新拉取 */
    const [screenshotVersion, setScreenshotVersion] = useState(0);

    useEffect(() => {
        // 检查 URL 参数 editor=1
        const urlParams = new URLSearchParams(window.location.search);
        const isEditor = urlParams.get('editor') === '1';
        setIsEditorMode(isEditor);
        // 从 output-config 读取是否播放开场视频
        getOutputConfigValueAsync<boolean>('playIntroVideo', false).then(setPlayIntroVideo);
        // 启动可玩广告处理程序
        Start();
    }, []);

    useEffect(() => {
        const handler = () => {
            if (isLevelSelectionReady()) {
                setLevelSelectVisible(false);
                EventBus.emit('game-visible');
            }
        };
        EventBus.on('current-scene-ready', handler);
        return () => { EventBus.off('current-scene-ready', handler); };
    }, []);

    // Simulator「随机更新3关」：仅截图模式，收到消息后立即回复（不生成新关卡）
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handler = (e: MessageEvent) => {
            if (e.data?.type === 'simulator-random-3-levels') {
                window.parent.postMessage({ type: 'simulator-random-3-levels-done' }, '*');
            }
        };
        window.addEventListener('message', handler);
        return () => window.removeEventListener('message', handler);
    }, []);

    // Simulator 截图完成后通知，刷新选关预览
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const handler = (e: MessageEvent) => {
            if (e.data?.type === 'level-screenshots-updated') setScreenshotVersion((v) => v + 1);
        };
        window.addEventListener('message', handler);
        return () => window.removeEventListener('message', handler);
    }, []);

    const handleSelectLevel = (levelId: number) => {
        setPersistentSelectedLevel(levelId);
        if (playIntroVideo && levelId === MERMAID_LEVEL_ID) {
            introVideoRef.current?.playVideo();
        } else {
            setLevelSelectVisible(false);
        }
    };

    const handleIntroVideoEnded = () => {
        setLevelSelectVisible(false);
        EventBus.emit('game-visible');
    };

    // 处理当前活动场景的回调函数
    // 可用于在场景切换时执行特定逻辑
    const currentScene = (_scene: Phaser.Scene) => {
        // 场景切换时的处理示例
        // console.log('当前活动场景:', scene.scene.key);
    }
    const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
    const bgImage = isLandscape ? bgLandscape : bgPortrait;
    const isScreenshotMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('screenshot') === '1';

    return (
        <div id="app" className={levelSelectVisible ? 'level-select-visible' : ''} style={isScreenshotMode ? { backgroundColor: '#000' } : { backgroundImage: `url(${bgImage})` }}>
            {levelSelectVisible && playIntroVideo && !isEditorMode && (
                <IntroVideo
                    ref={introVideoRef}
                    skip={false}
                    playOnDemand
                    onEnded={handleIntroVideoEnded}
                />
            )}
            <PhaserGame ref={phaserRef} currentActiveScene={currentScene} />
            {levelSelectVisible && <LevelSelect onSelectLevel={handleSelectLevel} screenshotVersion={screenshotVersion} />}
            {isEditorMode && <EditorUI />}
            <Sound />
        </div>
    );
}

export default App;
