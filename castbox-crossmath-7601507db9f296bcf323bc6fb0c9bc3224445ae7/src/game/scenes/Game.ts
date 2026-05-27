import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { CrossmathBoard } from '../components/CrossmathBoard';
import { NumberPool } from '../components/NumberPool';
import { InteractionManager } from '../components/InteractionManager';
import { TutorialManager } from '../components/TutorialManager';
import { GameTitle } from '../components/GameTitle';
import { getCurrentLevel } from '../config/levelConfig';
import {
    mergeOrientationConfig,
    DEFAULT_ORIENTATION_CONFIG,
    SHOW_FPS_LABEL,
    GROUP_CONTAINER_CONFIG,
    DEFAULT_GROUP_CONTAINER_CONFIG,
    mergeGroupContainerConfig,
    type GroupContainerConfig
} from '../config/crossmath-config';

type PhaserSoundKey =
    | 'wrong-answer'
    | 'fail'
    | 'win'
    | 'complete-level'
    | 'click-number'
    | 'click-cell';

type AudioEventSoundKey = PhaserSoundKey | 'fill-cell';

type PlaySoundPayload =
    | AudioEventSoundKey
    | {
        sound: AudioEventSoundKey;
        volume?: number;
    };

export class Game extends Scene {
    private currentOrientation: 'landscape' | 'portrait' = 'landscape';
    /** 前景总容器：除背景外的主要游戏元素统一挂载到这里 */
    private foregroundRootContainer: Phaser.GameObjects.Container | null = null;
    private board: CrossmathBoard | null = null;
    private numberPool: NumberPool | null = null;
    private interactionManager: InteractionManager | null = null;
    private tutorialManager: TutorialManager | null = null;
    private gameTitle: GameTitle | null = null;
    private audioEventsRegistered: boolean = false;
    /** 左上角 FPS 显示，开发与生产构建都启用 */
    private fpsLabel: Phaser.GameObjects.Text | null = null;
    /** 顶层分组容器：group1（棋盘+副标题） */
    private group1Container: Phaser.GameObjects.Container | null = null;
    /** 顶层分组容器：group2（数字池+品牌/CTA区） */
    private group2Container: Phaser.GameObjects.Container | null = null;
    /** 是否已将对象挂载到分组容器 */
    private groupedHierarchyApplied: boolean = false;
    /** 运行时分组位移配置（dev 模式可由磁盘 output-config 覆盖） */
    private runtimeGroupContainerConfig: { portrait: GroupContainerConfig; landscape: GroupContainerConfig } =
        GROUP_CONTAINER_CONFIG;

    /** 与 addEventListener 成对使用，避免场景结束后仍收到 resize */
    private resizeListenerRegistered = false;

    private readonly windowResizeBound = () => {
        this.onResize();
    };

    constructor() {
        super('Game');
    }

    private readonly handleSceneShutdown = () => {
        this.removeWindowResizeListener();
        EventBus.off('orientation-change', this.handleOrientationChange, this);
        EventBus.off('answer-checked', this.handleAnswerChecked, this);
        this.teardownAudioEvents();
        if (this.tutorialManager) {
            this.tutorialManager.destroy();
            this.tutorialManager = null;
        }
    };

    create() {
        this.events.once('shutdown', this.handleSceneShutdown);

        console.log('【游戏场景】CrossMath游戏开始');

        // 检测初始方向
        this.detectOrientation();

        // 设置初始游戏尺寸
        this.updateGameSize();

        this.createFpsLabel();

        // 创建游戏标题
        this.createGameTitle();

        // dev：先拉取磁盘上的 output-config，再建棋盘，避免静态 import 缓存导致 ORIENTATION_CONFIG 不更新
        if (import.meta.env.DEV) {
            this.bootstrapBoardFromOutputConfig();
        } else {
            this.createGameBoard(null);
            this.finishSceneSetupAfterBoard();
        }
    }

    /** 交互、事件与场景就绪 — 须在棋盘与数字池创建完成后调用 */
    private finishSceneSetupAfterBoard() {
        this.createTutorialManager();
        this.createInteractionManager();
        if (this.tutorialManager && this.interactionManager) {
            this.tutorialManager.setInteractionManager(this.interactionManager);
        }
        this.setupAudioEvents();

        EventBus.on('orientation-change', this.handleOrientationChange, this);
        EventBus.on('answer-checked', this.handleAnswerChecked, this);

        if (!this.resizeListenerRegistered) {
            window.addEventListener('resize', this.windowResizeBound);
            this.resizeListenerRegistered = true;
        }

        EventBus.emit('current-scene-ready', this);
    }

    /** dev：异步读取 output-config.json，合并布局后创建棋盘 */
    private bootstrapBoardFromOutputConfig(): void {
        void (async () => {
            let merged: ReturnType<typeof mergeOrientationConfig> | null = null;
            try {
                const r = await fetch(`/src/game/config/output-config.json?t=${Date.now()}`, { cache: 'no-store' });
                if (!r.ok) {
                    throw new Error(`HTTP ${r.status}`);
                }
                const disk = await r.json();
                merged = mergeOrientationConfig(DEFAULT_ORIENTATION_CONFIG, disk.ORIENTATION_CONFIG ?? {});
                this.runtimeGroupContainerConfig = mergeGroupContainerConfig(
                    DEFAULT_GROUP_CONTAINER_CONFIG,
                    disk.GROUP_CONTAINER_CONFIG ??
                        disk.groupContainerConfig ??
                        disk.layout?.GROUP_CONTAINER_CONFIG ??
                        disk.layout?.groupContainerConfig ??
                        {}
                );
            } catch {
                this.runtimeGroupContainerConfig = GROUP_CONTAINER_CONFIG;
                /* dev：磁盘 output-config 可选 */
            }

            this.updateGameSize();
            this.createGameBoard(merged);
            this.finishSceneSetupAfterBoard();
        })();
    }

    private resolveSoundKey(soundKey: AudioEventSoundKey): PhaserSoundKey {
        if (soundKey === 'fill-cell') {
            return 'complete-level';
        }

        return soundKey;
    }

    private playSceneSound(payload: PlaySoundPayload): void {
        const soundKey = typeof payload === 'string' ? payload : payload.sound;
        const volume = typeof payload === 'object' ? payload.volume : undefined;
        const resolvedKey = this.resolveSoundKey(soundKey);

        try {
            this.sound.play(resolvedKey, volume !== undefined ? { volume } : undefined);
        } catch (error) {
            console.error(`【游戏场景】播放音效失败: ${resolvedKey}`, error);
        }
    }

    private stopSceneSound = (soundKey: AudioEventSoundKey): void => {
        const resolvedKey = this.resolveSoundKey(soundKey);
        this.sound.stopByKey(resolvedKey);
    };

    private stopAllSceneSounds = (): void => {
        this.sound.stopAll();
    };

    private muteAllSceneSounds = (): void => {
        this.sound.mute = true;
    };

    private unmuteAllSceneSounds = (): void => {
        this.sound.mute = false;
    };

    private toggleMuteSceneSounds = (): void => {
        this.sound.mute = !this.sound.mute;
    };

    private setSceneVolume = (volume: number): void => {
        const safeVolume = Math.max(0, Math.min(1, volume));
        this.sound.volume = safeVolume;
    };

    private handlePlaySound = (payload: PlaySoundPayload): void => {
        this.playSceneSound(payload);
    };

    private handleClickNumberSound = (): void => {
        this.playSceneSound('click-number');
    };

    private handleClickCellSound = (): void => {
        this.playSceneSound('click-cell');
    };

    private handleEquationCorrectSound = (): void => {
        this.playSceneSound('fill-cell');
    };

    private handleEquationWrongSound = (): void => {
        this.playSceneSound('wrong-answer');
    };

    private handleGameCompleteSound = (): void => {
        this.playSceneSound('win');
    };

    private handleGameFailSound = (): void => {
        this.playSceneSound('fail');
    };

    private handleDragStartSound = (): void => {
        this.playSceneSound({ sound: 'click-number', volume: 0.7 });
    };

    private handleDragValidDropSound = (): void => {
        this.playSceneSound('click-cell');
    };

    private handleDragInvalidDropSound = (): void => {
        this.playSceneSound('wrong-answer');
    };

    private setupAudioEvents(): void {
        if (this.audioEventsRegistered) {
            return;
        }

        EventBus.on('play-sound', this.handlePlaySound);
        EventBus.on('stop-sound', this.stopSceneSound);
        EventBus.on('stop-all-sounds', this.stopAllSceneSounds);
        EventBus.on('mute-all', this.muteAllSceneSounds);
        EventBus.on('unmute-all', this.unmuteAllSceneSounds);
        EventBus.on('toggle-mute', this.toggleMuteSceneSounds);
        EventBus.on('set-volume', this.setSceneVolume);

        EventBus.on('click-number', this.handleClickNumberSound);
        EventBus.on('click-cell', this.handleClickCellSound);
        EventBus.on('equation-correct', this.handleEquationCorrectSound);
        EventBus.on('equation-wrong', this.handleEquationWrongSound);
        EventBus.on('game-complete', this.handleGameCompleteSound);
        EventBus.on('game-fail', this.handleGameFailSound);

        EventBus.on('drag-start', this.handleDragStartSound);
        EventBus.on('drag-valid-drop', this.handleDragValidDropSound);
        EventBus.on('drag-invalid-drop', this.handleDragInvalidDropSound);

        EventBus.on('pauseAd', this.stopAllSceneSounds);

        this.audioEventsRegistered = true;
    }

    private teardownAudioEvents(): void {
        if (!this.audioEventsRegistered) {
            return;
        }

        EventBus.off('play-sound', this.handlePlaySound);
        EventBus.off('stop-sound', this.stopSceneSound);
        EventBus.off('stop-all-sounds', this.stopAllSceneSounds);
        EventBus.off('mute-all', this.muteAllSceneSounds);
        EventBus.off('unmute-all', this.unmuteAllSceneSounds);
        EventBus.off('toggle-mute', this.toggleMuteSceneSounds);
        EventBus.off('set-volume', this.setSceneVolume);

        EventBus.off('click-number', this.handleClickNumberSound);
        EventBus.off('click-cell', this.handleClickCellSound);
        EventBus.off('equation-correct', this.handleEquationCorrectSound);
        EventBus.off('equation-wrong', this.handleEquationWrongSound);
        EventBus.off('game-complete', this.handleGameCompleteSound);
        EventBus.off('game-fail', this.handleGameFailSound);

        EventBus.off('drag-start', this.handleDragStartSound);
        EventBus.off('drag-valid-drop', this.handleDragValidDropSound);
        EventBus.off('drag-invalid-drop', this.handleDragInvalidDropSound);

        EventBus.off('pauseAd', this.stopAllSceneSounds);

        this.audioEventsRegistered = false;
    }

    /**
     * 处理答题事件
     */
    private handleAnswerChecked = (data: { isCorrect: boolean }) => {
        if (this.gameTitle) {
            this.gameTitle.updateBrainAge(data.isCorrect);
        }
    }

    /**
     * 处理方向变化
     */
    private handleOrientationChange = (orientation: 'landscape' | 'portrait') => {
        if (this.currentOrientation === orientation) {
            return;
        }

        this.currentOrientation = orientation;
        console.log(`【游戏场景】方向变化为：${orientation}`);

        // 更新游戏尺寸
        this.updateGameSize();

        // 更新游戏标题的方向
        if (this.gameTitle) {
            this.gameTitle.updateOrientation(orientation);
        }

        // 更新棋盘和数字池的方向和尺寸
        if (this.board) {
            this.board.updateOrientation(orientation);
        }
        if (this.numberPool) {
            this.numberPool.updateOrientation(orientation);
        }
        // 更新交互管理器的方向
        if (this.interactionManager) {
            this.interactionManager.handleOrientationChange(orientation);
        }
        if (this.tutorialManager) {
            this.tutorialManager.handleOrientationChange(orientation);
        }

        // 更新布局
        this.updateLayout();
    }

    private removeWindowResizeListener(): void {
        if (this.resizeListenerRegistered) {
            window.removeEventListener('resize', this.windowResizeBound);
            this.resizeListenerRegistered = false;
        }
    }

    /**
     * 根据方向更新游戏尺寸
     */
    private updateGameSize() {
        // 使用固定尺寸
        const width = this.currentOrientation === 'landscape' ? 1920 : 1080;
        const height = this.currentOrientation === 'landscape' ? 1080 : 1920;

        // 设置游戏画布尺寸为固定值
        this.scale.resize(width, height);

        // 更新相机视口
        this.cameras.main.setViewport(0, 0, width, height);

        console.log(`【游戏场景】设置固定尺寸: ${width}x${height}`);
    }

    /**
     * 检测初始方向
     */
    private detectOrientation() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        this.currentOrientation = width > height ? 'landscape' : 'portrait';
        console.log(`【游戏场景】检测到初始方向: ${this.currentOrientation}`);
    }

    private createFpsLabel(): void {
        if (!SHOW_FPS_LABEL) {
            return;
        }

        this.fpsLabel = this.add
            .text(20, 20, 'FPS: --', {
                fontFamily: 'monospace',
                fontSize: '32px',
                color: '#7cfc00',
                stroke: '#000000',
                strokeThickness: 5
            })
            .setScrollFactor(0)
            .setDepth(200000);
    }
    update(): void {
        if (this.fpsLabel) {
            this.fpsLabel.setText(`FPS: ${Math.round(this.game.loop.actualFps)}`);
        }
    }

    /**
     * 创建游戏标题
     */
    private createGameTitle() {
        this.gameTitle = new GameTitle(this, this.currentOrientation);
    }

    /**
     * 创建游戏棋盘
     */
    private createGameBoard(orientationFromDisk: ReturnType<typeof mergeOrientationConfig> | null) {
        // 获取当前关卡配置（已在 Preloader 中加载）
        const currentLevel = getCurrentLevel();

        // 创建棋盘V2，传入当前方向与 dev 磁盘合并布局（若有）
        this.board = new CrossmathBoard(this, currentLevel, this.currentOrientation, orientationFromDisk);
        this.board.updatePosition(this.currentOrientation);

        // 创建数字池，传入当前方向与同一套布局
        this.numberPool = new NumberPool(this, currentLevel.availableNumbers, this.currentOrientation, orientationFromDisk);
        this.numberPool.updatePosition(this.currentOrientation);
        this.setupGroupedContainersIfNeeded();
        this.applyGroupContainerOffsets();
    }

    /**
     * 创建交互管理器
     */
    private createTutorialManager() {
        if (!this.board || !this.numberPool) {
            return;
        }
        const level = getCurrentLevel();
        this.tutorialManager = new TutorialManager(
            this,
            this.board,
            this.numberPool,
            level.solution,
            level.hintEmptyCellOrders,
            this.currentOrientation
        );
    }

    private createInteractionManager() {
        if (this.board && this.numberPool) {
            this.interactionManager = new InteractionManager(this, this.board, this.numberPool, this.tutorialManager ?? undefined);
        }
    }

    /**
     * 更新布局（根据横竖屏调整UI布局）
     */
    private updateLayout() {
        // 更新棋盘和数字池的位置
        if (this.board) {
            this.board.updatePosition(this.currentOrientation);
        }
        if (this.numberPool) {
            this.numberPool.updatePosition(this.currentOrientation);
        }
        this.applyGroupContainerOffsets();
    }

    private setupGroupedContainersIfNeeded(): void {
        if (this.groupedHierarchyApplied || !this.board || !this.numberPool || !this.gameTitle) {
            return;
        }

        this.foregroundRootContainer = this.add.container(0, 0);
        this.group1Container = this.add.container(0, 0);
        this.group2Container = this.add.container(0, 0);
        this.group1Container.setDepth(0);
        this.group2Container.setDepth(1);
        this.foregroundRootContainer.setDepth(0);
        this.foregroundRootContainer.add(this.group1Container);
        this.foregroundRootContainer.add(this.group2Container);

        // group1：CrossmathBoard + brainLabelText
        this.group1Container.add(this.board.getContainer());
        this.group1Container.add(this.gameTitle.getBrainLabelText());

        // group2：NumberPool + installText 装饰图 + 白底 + 角标文字 + ctaButton + crossMathImage + logo
        // 注：安装按钮文字 installText 仍作为 ctaButton（installButton）的子对象保留，避免破坏现有按钮缩放/呼吸动画。
        this.group2Container.add(this.numberPool.getContainer());
        this.group2Container.add(this.gameTitle.getInstallTextImage());
        this.group2Container.add(this.gameTitle.getInstallTextLabelBg());
        this.group2Container.add(this.gameTitle.getInstallTextLabel());
        this.group2Container.add(this.gameTitle.getCtaButton());
        this.group2Container.add(this.gameTitle.getCrossMathImage());
        this.group2Container.add(this.gameTitle.getLogo());

        this.groupedHierarchyApplied = true;
        this.updateForegroundRootTransform();
    }

    private getCurrentGroupConfig(): GroupContainerConfig {
        return this.currentOrientation === 'portrait'
            ? this.runtimeGroupContainerConfig.portrait
            : this.runtimeGroupContainerConfig.landscape;
    }

    /** 前景根容器锚在逻辑画布中心（与 crossmath-v1 一致：不按窗口比例额外缩放） */
    private updateForegroundRootTransform(): void {
        if (!this.foregroundRootContainer) {
            return;
        }

        const width = this.scale.gameSize.width;
        const height = this.scale.gameSize.height;
        this.foregroundRootContainer.setPosition(width / 2, height / 2);
        this.foregroundRootContainer.setScale(1);
    }

    private applyGroupContainerOffsets(): void {
        if (!this.groupedHierarchyApplied || !this.group1Container || !this.group2Container || !this.foregroundRootContainer) {
            return;
        }

        const width = this.scale.gameSize.width;
        const height = this.scale.gameSize.height;
        const cfg = this.getCurrentGroupConfig();

        // 配置值范围 -1~1，映射为相对屏幕中心的偏移：-1 到最左/最上，0 居中，1 到最右/最下
        const toOffsetX = (value: number) => Math.max(-1, Math.min(1, value)) * (width / 2);
        const toOffsetY = (value: number) => Math.max(-1, Math.min(1, value)) * (height / 2);
        const baseX = -width / 2;
        const baseY = -height / 2;

        // 子元素仍使用顶层画布绝对坐标，因此分组容器需先平移到左上角基准，再叠加 group 偏移
        this.group1Container.setPosition(baseX + toOffsetX(cfg.group1.x), baseY + toOffsetY(cfg.group1.y));
        this.group2Container.setPosition(baseX + toOffsetX(cfg.group2.x), baseY + toOffsetY(cfg.group2.y));
        this.updateForegroundRootTransform();
    }


    /**
     * 窗口大小变化时调用
     */
    onResize() {
        // 检测当前方向
        const width = window.innerWidth;
        const height = window.innerHeight;
        const newOrientation = width > height ? 'landscape' : 'portrait';

        // 如果方向发生变化，更新所有组件
        if (this.currentOrientation !== newOrientation) {
            console.log(`【游戏场景】窗口resize时检测到方向变化: ${this.currentOrientation} -> ${newOrientation}`);
            this.currentOrientation = newOrientation;

            // 更新游戏标题的方向（包含logo、文案和下载按钮的切换）
            if (this.gameTitle) {
                this.gameTitle.updateOrientation(newOrientation);
            }

            // 更新棋盘和数字池的方向和尺寸
            if (this.board) {
                this.board.updateOrientation(newOrientation);
            }
            if (this.numberPool) {
                this.numberPool.updateOrientation(newOrientation);
            }

            // 更新交互管理器的方向
            if (this.interactionManager) {
                this.interactionManager.handleOrientationChange(newOrientation);
            }
            if (this.tutorialManager) {
                this.tutorialManager.handleOrientationChange(newOrientation);
            }
        }

        // 更新游戏尺寸和布局
        this.updateGameSize();
        this.updateLayout();
    }

    /**
     * 场景销毁时清理
     */
    destroy() {
        this.removeWindowResizeListener();
        this.teardownAudioEvents();
        EventBus.off('orientation-change', this.handleOrientationChange, this);
        EventBus.off('answer-checked', this.handleAnswerChecked, this);
        if (this.fpsLabel) {
            this.fpsLabel.destroy();
            this.fpsLabel = null;
        }
        this.foregroundRootContainer = null;
        if (this.gameTitle) {
            this.gameTitle.destroy();
        }
        if (this.interactionManager) {
            this.interactionManager.destroy();
        }
        if (this.tutorialManager) {
            this.tutorialManager.destroy();
            this.tutorialManager = null;
        }
    }
}
