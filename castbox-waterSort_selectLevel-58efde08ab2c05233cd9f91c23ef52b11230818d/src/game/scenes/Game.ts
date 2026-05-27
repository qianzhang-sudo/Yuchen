import { GameObjects, Scene } from 'phaser';
import { Global } from '@/game/scenes/constants/state';
import Bottle from '../components/bottle';
import Stats, { Colors } from '@/constants/stats';
import { EventBus } from '../EventBus';
import download from './constants/download';
import StepLimitPopup from '../components/StepLimitPopup';
import GuideSystem from '../components/GuideSystem';
import { DynamicSizeManager, ResponsiveHelper, LayoutConfig } from '@/constants/layout';
import { AssetKeys } from '@/constants/assets';
import { initializeLiquidColorCache } from '@/game/utils/LiquidColorCache';
import {
    GameplayConfig,
    StepLimitPopupConfig,
    getGameplayConfig,
    getStepLimitPopupConfig,
    getPuzzleConfig,
} from '@/config/outputConfig';

const { bottles } = Stats;

export class Game extends Scene {
    camera: Phaser.Cameras.Scene2D.Camera;
    global: Phaser.GameObjects.Zone;
    particles: GameObjects.Graphics[] = [];
    graphics: Phaser.GameObjects.Graphics;
    directionX = 1;
    directionY = 1;
    bottles: Bottle[] = [];
    logo: Phaser.GameObjects.Image;
    name: Phaser.GameObjects.Image;
    logoTopLeft: Phaser.GameObjects.Image; // 左上角的logo
    bottleContainer: Phaser.GameObjects.Container;
    text: Phaser.GameObjects.Image;
    textContainer: Phaser.GameObjects.Container;
    firstLandscape: boolean = window.innerHeight < window.innerWidth;
    stepLimitPopup: StepLimitPopup | null = null;
    gameCompleted: boolean = false;
    completedBottleCount: number = 0; // 完成瓶子计数器
    hasShownBottleCompletePopup: boolean = false; // 标记是否已经显示过瓶子完成弹窗
    guideSystem: GuideSystem | null = null; // 引导系统
    interactionEnabled: boolean = false; // 交互状态控制

    // 优化：缓存当前选中的瓶子，避免每次遍历查找
    private pickedBottle: Bottle | null = null;

    // 优化：活动瓶子集合，只更新需要更新的瓶子
    private activeBottles: Set<Bottle> = new Set();

    // 动态尺寸管理器
    private sizeManager: DynamicSizeManager;
    private moveCount: number = 0;
    private stepLimitTriggered: boolean = false;
    private gameplayConfig: GameplayConfig = getGameplayConfig();
    private stepLimitPopupConfig: StepLimitPopupConfig = getStepLimitPopupConfig();
    constructor() {
        super('Game');
    }

    create() {
        this.moveCount = 0;
        this.stepLimitTriggered = false;
        this.gameplayConfig = getGameplayConfig();
        this.stepLimitPopupConfig = getStepLimitPopupConfig();

        // 初始化动态尺寸管理器
        this.sizeManager = new DynamicSizeManager(this);

        // 初始化液体颜色缓存，供水流和特效使用
        initializeLiquidColorCache(this);

        // 初始时禁用所有交互，等待React开屏动画完成
        this.disableInteraction();

        // 监听React发来的交互控制事件
        EventBus.on('enable-game-interaction', () => {
            console.log('【同步机制】Game场景收到enable-game-interaction事件');
            this.enableInteraction();
        });

        EventBus.on('disable-game-interaction', () => {
            console.log('【同步机制】Game场景收到disable-game-interaction事件');
            this.disableInteraction();
        });

        // 通知React层Phaser已准备好
        EventBus.emit('phaser-ready');
        console.log('【同步机制】Game场景创建完成，发送phaser-ready事件');

        this.graphics = this.add.graphics();
        this.initUI();
        this.generateBottles();
        this.onResize();
    

        // 初始化步数限制弹窗
        this.initStepLimitPopup();

        // 监听 React 弹窗关闭事件
        EventBus.on('popup-closed', () => {
            // 弹窗关闭后的处理
            if (this.guideSystem) {
                this.guideSystem.setPopupActive(false);
            }
        });

        // 监听步数弹窗关闭事件
        this.events.on('step-popup-closed', () => {
            // 恢复引导系统状态
            if (this.guideSystem) {
                this.guideSystem.setPopupActive(false);
            }
        });

        // 初始化全局调试接口
        this.initGlobalDebugInterface();
    }

    generateBar() {

    }

    initUI() {
        const padding = this.sizeManager.getPadding();
        
        this.bottleContainer = this.add.container(padding, padding);
        this.text = this.add.image(0, 0, AssetKeys.TEXT_TITLE_ALT).setOrigin(0, 0);
        this.textContainer = this.add.container(0, 0, [this.text]);
        
        // 隐藏旧的name和logo（保留但不显示）
        this.name = this.add.image(0, 0, 'name').setOrigin(0, 0).setVisible(false);
        this.logo = this.add.image(0, 0, 'logo').setOrigin(0, 0).setVisible(false);

        // 创建左上角的logo
        this.logoTopLeft = this.add.image(0, 0, 'logo')
            .setOrigin(0, 0)
            .setDepth(100); // 确保显示在最上层

        this.logoTopLeft.setInteractive();
        this.logoTopLeft.on('pointerup', () => {
            download();
        });

        // 初始化UI布局
        this.updateUILayout();
    }

    /**
     * 统一的UI布局更新函数
     * 始终使用竖屏模式，移除横竖屏切换逻辑
     */
    updateUILayout() {
        const gameSize = this.sizeManager.gameSize;
        const padding = this.sizeManager.getPadding();
        const { width: bottleWidth, height: bottleHeight } = this.sizeManager.getBottleSize();
        const bottlePositions = this.sizeManager.getBottlePositions();
        
        // 始终使用竖屏尺寸
        this.scale.setGameSize(LayoutConfig.DESIGN_WIDTH, LayoutConfig.DESIGN_HEIGHT);

        // 更新瓶子容器位置
        this.bottleContainer.setPosition(padding, padding);

        // 更新文字容器位置和缩放 - 竖屏模式
        const containerWidth = (this.textContainer.list[0] as Phaser.GameObjects.Rectangle).displayWidth;
        const centerX = (gameSize.width - containerWidth) / 2;
        const textY = ResponsiveHelper.scaleValue(LayoutConfig.UI.TITLE_TEXT.Y_PORTRAIT, gameSize);
        this.textContainer.setPosition(centerX, textY);
        this.textContainer.setScale(LayoutConfig.UI.TITLE_TEXT.SCALE_PORTRAIT);

        // 确保旧的name和logo隐藏
        this.logo.setVisible(false);
        this.name.setVisible(false);
        
        // 更新瓶子位置和缩放
        this.bottles.forEach((bottle, index) => {
            const position = bottlePositions[index];
            bottle.updatePosition(position.x, position.y);
            bottle.setScale(bottleWidth, bottleHeight);
            bottle.updateBounds();
        });

        // 更新左上角logo的位置和缩放 - 竖屏模式
        const topLeftLogoScale = LayoutConfig.UI.LOGO_TOP_LEFT.SCALE_PORTRAIT;
        const logoX = ResponsiveHelper.scaleValue(LayoutConfig.UI.LOGO_TOP_LEFT.X, gameSize);
        const logoY = ResponsiveHelper.scaleValue(LayoutConfig.UI.LOGO_TOP_LEFT.Y, gameSize);

        if (this.logoTopLeft) {
            this.logoTopLeft.setPosition(logoX, logoY);
            this.logoTopLeft.setScale(topLeftLogoScale);
        }

        // 更新弹框系统的布局 - 始终使用竖屏模式
        if (this.popupSystem) {
            this.popupSystem.updateLayout(false);
        }

        // 更新步数限制弹窗的布局 - 始终使用竖屏模式
        if (this.stepLimitPopup) {
            this.stepLimitPopup.updateLayout(false);
        }

        // 更新引导系统的布局
        if (this.guideSystem) {
            this.guideSystem.updateLayout();
        }
    }

    checkGameComplete() {
        // 检查是否所有有液体的瓶子都已完成
        const bottlesWithLiquid = this.bottles.filter(bottle => bottle.colors.length > 0);
        const completedBottles = bottlesWithLiquid.filter(bottle => bottle.finished);

        // 更新完成瓶子计数
        const newCompletedCount = completedBottles.length;
        if (newCompletedCount > this.completedBottleCount) {
            this.completedBottleCount = newCompletedCount;
            console.log(`【瓶子完成】已完成 ${this.completedBottleCount} 个瓶子`);

            // 检查是否达到15个瓶子完成的阈值
            if (this.completedBottleCount >= 15 && !this.hasShownBottleCompletePopup) {
                this.hasShownBottleCompletePopup = true;
                this.showBottleCompletePopup();
                return; // 显示弹窗后不继续检查全部完成
            }
        }

        if (bottlesWithLiquid.length > 0 && completedBottles.length === bottlesWithLiquid.length) {
            this.onGameComplete();
        }
    }

    onGameComplete() {
        if (this.gameCompleted) return;
        
        try {
            this.gameCompleted = true;
            
            // 立即禁用引导系统，防止在弹窗显示后继续出现引导手指
            if (this.guideSystem) {
                this.guideSystem.hideGuide();
                this.guideSystem.setGameStarted(false);
            }
            
            // 延迟显示弹框，让完成动画播放完
            this.time.delayedCall(1000, () => {
                // 设置弹窗状态为活跃，防止引导系统启动
                if (this.guideSystem) {
                    this.guideSystem.setPopupActive(true);
                }

                // 使用 React 弹窗
                EventBus.emit('show-popup', () => {
                    // 弹窗关闭时，恢复引导系统状态
                    if (this.guideSystem) {
                        this.guideSystem.setPopupActive(false);
                    }
                    // 调用现有的下载逻辑
                    download();
                });
            });
        } catch (error) {
            // 降级处理：直接调用下载
            download();
        }
    }


    initStepLimitPopup() {
        if (!this.stepLimitPopupConfig.enabled) {
            this.stepLimitPopup = null;
            return;
        }
        try {
            // 初始化步数限制弹窗
            this.stepLimitPopup = new StepLimitPopup(this);
        } catch (error) {
            this.stepLimitPopup = null;
        }
    }

    generateBottles() {
        const { width: bottleWidth, height: bottleHeight } = this.sizeManager.getBottleSize();
        
        // 从配置读取行列数
        const puzzleConfig = getPuzzleConfig();
        const rows = puzzleConfig.rows ?? LayoutConfig.BOTTLE.ROWS;
        const cols = puzzleConfig.cols ?? LayoutConfig.BOTTLE.COLUMNS;
        
        // 确保 bottles 数组有足够的行和列
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < cols; column++) {
                // 安全访问 bottles 数组，如果不存在则使用空数组
                const state = (bottles[row] && bottles[row][column]) ? bottles[row][column] : [];
                this.bottles.push(new Bottle(this, 0, 0, bottleWidth, bottleHeight, state, `${row}-${column}`));
            }
        }
        EventBus.on('bottle-clicked', (bottle: Bottle) => {
            // 检查交互状态
            if (!this.interactionEnabled) return;
            if (bottle.finished) return;

            // 优化：使用缓存的pickedBottle，避免遍历
            const picked = this.pickedBottle;
            const isPouring = picked && picked.id !== bottle.id &&
                             (picked.colors[0] === bottle.colors[0] || bottle.colors.length === 0) &&
                             bottle.colors.length < bottle.maxColors;

            // 只在选中瓶子时播放音效，倒水时不播放
            if (!isPouring) {
                try {
                    const clickSound = this.sound.add(AssetKeys.SOUND_GLASS, {
                        volume: 0.5
                    });
                    clickSound.play();
                    // 播放完成后销毁音频对象，释放资源
                    clickSound.once('complete', () => {
                        clickSound.destroy();
                    });
                } catch (error) {
                    // 播放音效失败，静默处理
                }
            }

            // 通知引导系统玩家进行了操作
            if (this.guideSystem) {
                this.guideSystem.onPlayerAction();
            }

            // 判断是否可以倾倒（picked已在上面定义）
            if (!picked && bottle.colors.length === 0) return;
            if (isPouring) {
                picked.pour(bottle);
                // 清理缓存的选中瓶子
                this.pickedBottle = null;
                // 通知引导系统清除选中状态
                if (this.guideSystem) {
                    this.guideSystem.setPickedBottle(null);
                }
            } else {
                // 优化：使用缓存避免遍历所有瓶子
                // 处理之前选中的瓶子
                if (this.pickedBottle && this.pickedBottle.id !== bottle.id) {
                    this.pickedBottle.dropDown();
                    this.pickedBottle.picked = false;
                }

                // 处理当前点击的瓶子
                if (bottle.picked) {
                    // 点击已选中的瓶子，取消选中
                    bottle.dropDown();
                    bottle.picked = false;
                    this.pickedBottle = null;

                    // 通知引导系统清除选中状态
                    if (this.guideSystem) {
                        this.guideSystem.setPickedBottle(null);
                    }
                } else {
                    // 选中新瓶子
                    bottle.pickUp();
                    bottle.picked = true;
                    this.pickedBottle = bottle;

                    // 通知引导系统设置选中状态
                    if (this.guideSystem) {
                        this.guideSystem.setPickedBottle(bottle);
                    }
                }
            }
        });

        // 监听倾倒事件，检查游戏是否完成
        EventBus.on('pour', () => {
            this.incrementMoveCount();
            // 延迟检查，确保倾倒动画完成
            this.time.delayedCall(500, () => {
                this.checkGameComplete();
            });
        });

        // 创建引导系统
        this.guideSystem = new GuideSystem(this, this.bottles);

        // 延迟启动引导系统，等待瓶子动画完成
        this.time.delayedCall(1000, () => {
            // 只有在交互启用时才启动引导系统
            if (this.guideSystem && this.interactionEnabled) {
                this.guideSystem.start();
            }

            // 通知React游戏已准备就绪
            EventBus.emit('game-ready');
        });
    }

    private incrementMoveCount(): void {
        if (this.stepLimitTriggered) {
            return;
        }

        const limit = this.gameplayConfig.stepLimit ?? 0;
        if (limit <= 0) {
            return;
        }

        this.moveCount += 1;

        if (this.moveCount >= limit) {
            this.handleStepLimitReached();
        }
    }

    private handleStepLimitReached(): void {
        if (this.stepLimitTriggered) {
            return;
        }

        this.stepLimitTriggered = true;
        EventBus.emit('step-limit-reached', this.moveCount);

        this.disableInteraction();

        if (this.guideSystem) {
            this.guideSystem.hideGuide();
            this.guideSystem.setPopupActive(true);
        }

        if (this.stepLimitPopupConfig.enabled && this.stepLimitPopup) {
            this.stepLimitPopup.show();
        }

        const shouldDownload =
            this.gameplayConfig.downloadOnLimit ||
            !this.stepLimitPopupConfig.enabled ||
            !this.stepLimitPopup;

        if (shouldDownload) {
            download();
        }
    }

    onResize() {
        // 使用统一的UI布局更新函数，确保横竖屏切换和页面初始化逻辑一致
        this.updateUILayout();
    }

    changeScene() {
        Global.orientation = 1;
        // this.scene.start('Game-Land');
        // this.scene.stop();
    }

    update(time: number, delta: number): void {
        // 优化：只更新活动的瓶子
        this.activeBottles.forEach(bottle => {
            bottle.update(time, delta);

            // 如果瓶子不再需要更新，从活动集合中移除
            if (!bottle.needsUpdate) {
                this.activeBottles.delete(bottle);
            }
        });
    }

    /**
     * 注册活动瓶子
     * 当瓶子开始动画或需要更新时调用
     */
    registerActiveBottle(bottle: Bottle): void {
        this.activeBottles.add(bottle);
        bottle.needsUpdate = true;
    }

    /**
     * 取消注册活动瓶子
     * 当瓶子不再需要更新时调用
     */
    unregisterActiveBottle(bottle: Bottle): void {
        this.activeBottles.delete(bottle);
        bottle.needsUpdate = false;
    }

    /**
     * 初始化全局调试接口
     * 将遮罩调试方法暴露到 window 对象，方便用户从控制台调用
     */
    initGlobalDebugInterface() {
        try {
            // 创建全局调试对象
            const gameDebug = {
                // 测试遮罩效果
                testMaskEffect: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return null;
                    }

                    if (bottleIndex !== undefined) {
                        // 测试指定瓶子
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return null;
                        }
                        
                        return this.bottles[bottleIndex].testMaskEffect();
                    } else {
                        // 测试所有瓶子
                        
                        const results = this.bottles.map((bottle, index) => {
                            
                            return bottle.testMaskEffect();
                        });
                        return results;
                    }
                },

                // 强制使用几何遮罩
                forceGeometryMask: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return false;
                    }

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return false;
                        }
                        
                        return this.bottles[bottleIndex].forceGeometryMask();
                    } else {
                        
                        const results = this.bottles.map((bottle, index) => {
                            
                            return bottle.forceGeometryMask();
                        });
                        return results.every(result => result);
                    }
                },

                // 修复位图遮罩
                fixBitmapMask: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return false;
                    }

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return false;
                        }
                        
                        return this.bottles[bottleIndex].fixBitmapMask();
                    } else {
                        
                        const results = this.bottles.map((bottle, index) => {
                            
                            return bottle.fixBitmapMask();
                        });
                        return results.some(result => result);
                    }
                },

                // 禁用遮罩
                disableMask: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return;
                    }

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return;
                        }
                        
                        this.bottles[bottleIndex].disableMask();
                    } else {
                        
                        this.bottles.forEach((bottle, index) => {
                            
                            bottle.disableMask();
                        });
                    }
                },

                // 获取修复建议
                getMaskFixSuggestions: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return [];
                    }

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return [];
                        }
                        
                        return this.bottles[bottleIndex].getMaskFixSuggestions();
                    } else {
                        
                        const allSuggestions = this.bottles.map((bottle, index) => {
                            
                            return bottle.getMaskFixSuggestions();
                        });
                        return allSuggestions;
                    }
                },

                // 获取瓶子信息
                getBottleInfo: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return null;
                    }

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return null;
                        }
                        const bottle = this.bottles[bottleIndex];
                        return {
                            index: bottleIndex,
                            id: bottle.id,
                            position: { x: bottle.x, y: bottle.y },
                            size: { width: bottle.bottleWidth, height: bottle.bottleHeight },
                            colors: bottle.colors,
                            finished: bottle.finished
                        };
                    } else {
                        return this.bottles.map((bottle, index) => ({
                            index,
                            id: bottle.id,
                            position: { x: bottle.x, y: bottle.y },
                            size: { width: bottle.bottleWidth, height: bottle.bottleHeight },
                            colors: bottle.colors,
                            finished: bottle.finished
                        }));
                    }
                },

                // 遮罩缩放实验
                experimentMaskScale: (scaleX?: number, scaleY?: number, bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return false;
                    }

                    // 设置默认值
                    const finalScaleX = scaleX !== undefined ? scaleX : 1.0;
                    const finalScaleY = scaleY !== undefined ? scaleY : 1.0;

                    if (bottleIndex !== undefined) {
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return false;
                        }
                        
                        return this.bottles[bottleIndex].experimentMaskScale(finalScaleX, finalScaleY);
                    } else {
                        
                        const results = this.bottles.map((bottle, index) => {
                            
                            return bottle.experimentMaskScale(finalScaleX, finalScaleY);
                        });
                        return results.every(result => result);
                    }
                },

                // 缩放同步诊断
                diagnoseScaleSync: (bottleIndex?: number): any => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return null;
                    }

                    if (bottleIndex !== undefined) {
                        // 诊断指定瓶子
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return null;
                        }
                        
                        const bottle = this.bottles[bottleIndex];
                        
                        // 获取瓶子各组件的详细信息
                        const diagnosis = {
                            bottleIndex,
                            bottleId: bottle.id,
                            position: { x: bottle.x, y: bottle.y },
                            bottleSize: { width: bottle.bottleWidth, height: bottle.bottleHeight },
                            bottleScale: { x: bottle.scaleX, y: bottle.scaleY },
                            liquidStacks: bottle.liquidStacks ? bottle.liquidStacks.map((stack, idx) => ({
                                index: idx,
                                color: stack.color,
                                position: stack.position,
                                layers: {
                                    side: {
                                        position: { x: stack.layers.side.x, y: stack.layers.side.y },
                                        scale: { x: stack.layers.side.scaleX, y: stack.layers.side.scaleY }
                                    },
                                    // bottom层已移除，只保留side和top层
                                    top: stack.layers.top ? {
                                        position: { x: stack.layers.top.x, y: stack.layers.top.y },
                                        scale: { x: stack.layers.top.scaleX, y: stack.layers.top.scaleY }
                                    } : null
                                }
                            })) : [],
                            maskImage: bottle.maskImage ? {
                                position: { x: bottle.maskImage.x, y: bottle.maskImage.y },
                                scale: { x: bottle.maskImage.scaleX, y: bottle.maskImage.scaleY },
                                size: { width: bottle.maskImage.width, height: bottle.maskImage.height }
                            } : null,
                            issues: [] as string[]
                        };

                        // 检查缩放一致性
                        if (bottle.liquidStacks && bottle.liquidStacks.length > 0) {
                            const bottleScaleX = bottle.scaleX;
                            const bottleScaleY = bottle.scaleY;
                            
                            bottle.liquidStacks.forEach((stack, idx) => {
                                const sideScaleX = stack.layers.side.scaleX;
                                const sideScaleY = stack.layers.side.scaleY;
                                
                                if (Math.abs(bottleScaleX - sideScaleX) > 0.01) {
                                    diagnosis.issues.push(`液体层${idx}侧面水平缩放不一致: 瓶子=${bottleScaleX.toFixed(3)}, 液体=${sideScaleX.toFixed(3)}`);
                                }
                                if (Math.abs(bottleScaleY - sideScaleY) > 0.01) {
                                    diagnosis.issues.push(`液体层${idx}侧面垂直缩放不一致: 瓶子=${bottleScaleY.toFixed(3)}, 液体=${sideScaleY.toFixed(3)}`);
                                }
                            });
                        }
                        
                        if (bottle.maskImage) {
                            const bottleScaleX = bottle.scaleX;
                            const bottleScaleY = bottle.scaleY;
                            const maskScaleX = bottle.maskImage.scaleX;
                            const maskScaleY = bottle.maskImage.scaleY;
                            
                            if (Math.abs(bottleScaleX - maskScaleX) > 0.01) {
                                diagnosis.issues.push(`遮罩水平缩放不一致: 瓶子=${bottleScaleX.toFixed(3)}, 遮罩=${maskScaleX.toFixed(3)}`);
                            }
                            if (Math.abs(bottleScaleY - maskScaleY) > 0.01) {
                                diagnosis.issues.push(`遮罩垂直缩放不一致: 瓶子=${bottleScaleY.toFixed(3)}, 遮罩=${maskScaleY.toFixed(3)}`);
                            }
                        }

                        
                        if (diagnosis.issues.length === 0) {
                            
                        } else {
                            
                        }
                        
                        return diagnosis;
                    } else {
                        // 诊断所有瓶子
                        
                        const results: any[] = this.bottles.map((bottle, index) => {
                            
                            return gameDebug.diagnoseScaleSync(index);
                        });
                        
                        const totalIssues = results.reduce((sum: number, result: any) => sum + (result?.issues?.length || 0), 0);
                        
                        
                        return results;
                    }
                },

                // 自动修复缩放同步
                fixScaleSync: (bottleIndex?: number) => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return false;
                    }

                    if (bottleIndex !== undefined) {
                        // 修复指定瓶子
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return false;
                        }
                        
                        const bottle = this.bottles[bottleIndex];
                        
                        try {
                            // 以瓶子的缩放为基准，统一所有组件的缩放
                            const baseScaleX = bottle.scaleX;
                            const baseScaleY = bottle.scaleY;
                            
                            // 同步液体层的缩放
                            if (bottle.liquidStacks && bottle.liquidStacks.length > 0) {
                                bottle.liquidStacks.forEach((stack, idx) => {
                                    stack.layers.side.setScale(baseScaleX, baseScaleY);
                                    // bottom层已移除，只处理side和top层
                                    if (stack.layers.top) {
                                        // 顶部图片使用统一的scale，保持原始宽高比
                                        const scale = (bottle.bottleWidth * 0.8) / stack.layers.top.width;
                                        stack.layers.top.setScale(scale);
                                        
                                    }
                                });
                                
                            }
                            
                            // 同步遮罩的缩放
                            if (bottle.maskImage) {
                                bottle.maskImage.setScale(baseScaleX, baseScaleY);
                                
                            }
                            
                            // 重新计算并应用正确的尺寸和位置
                            bottle.updateBounds();
                            
                            
                            return true;
                        } catch (error) {
                            return false;
                        }
                    } else {
                        // 修复所有瓶子
                        
                        let successCount = 0;
                        
                        this.bottles.forEach((bottle, index) => {
                            
                            if (gameDebug.fixScaleSync(index)) {
                                successCount++;
                            }
                        });
                        
                        
                        return successCount === this.bottles.length;
                    }
                },

                // 调试缩放计算过程
                debugScaleValues: (bottleIndex?: number): any => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return null;
                    }

                    if (bottleIndex !== undefined) {
                        // 调试指定瓶子
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return null;
                        }
                        
                        const bottle = this.bottles[bottleIndex];
                        
                        // 获取设计尺寸和当前游戏尺寸
                        const gameSize = this.sizeManager.gameSize;
                        const { width: bottleWidth, height: bottleHeight } = this.sizeManager.getBottleSize();
                        
                        const debugInfo = {
                            bottleIndex,
                            designSize: {
                                width: this.sizeManager.isLandscape ? LayoutConfig.DESIGN_WIDTH_LANDSCAPE : LayoutConfig.DESIGN_WIDTH,
                                height: this.sizeManager.isLandscape ? LayoutConfig.DESIGN_HEIGHT_LANDSCAPE : LayoutConfig.DESIGN_HEIGHT
                            },
                            currentGameSize: gameSize,
                            calculatedBottleSize: { width: bottleWidth, height: bottleHeight },
                            actualBottleSize: { width: bottle.bottleWidth, height: bottle.bottleHeight },
                            scaleFactors: {
                                x: gameSize.width / (this.sizeManager.isLandscape ? LayoutConfig.DESIGN_WIDTH_LANDSCAPE : LayoutConfig.DESIGN_WIDTH),
                                y: gameSize.height / (this.sizeManager.isLandscape ? LayoutConfig.DESIGN_HEIGHT_LANDSCAPE : LayoutConfig.DESIGN_HEIGHT)
                            },
                            appliedScale: { x: bottle.scaleX, y: bottle.scaleY },
                            components: {
                                bottle: {
                                    position: { x: bottle.x, y: bottle.y },
                                    scale: { x: bottle.scaleX, y: bottle.scaleY }
                                },
                                liquidStacks: bottle.liquidStacks ? bottle.liquidStacks.map((stack, idx) => ({
                                    index: idx,
                                    color: stack.color,
                                    layers: {
                                        side: {
                                            position: { x: stack.layers.side.x, y: stack.layers.side.y },
                                            scale: { x: stack.layers.side.scaleX, y: stack.layers.side.scaleY }
                                        }
                                    }
                                })) : [],
                                maskImage: bottle.maskImage ? {
                                    position: { x: bottle.maskImage.x, y: bottle.maskImage.y },
                                    scale: { x: bottle.maskImage.scaleX, y: bottle.maskImage.scaleY }
                                } : null
                            }
                        };
                        return debugInfo;
                    } else {
                        // 调试所有瓶子
                        
                        const results: any[] = this.bottles.map((bottle, index) => {
                            
                            return gameDebug.debugScaleValues(index);
                        });
                        return results;
                    }
                },

                // 验证缩放一致性
                validateScaleConsistency: (bottleIndex?: number): any => {
                    if (!this.bottles || this.bottles.length === 0) {
                        return null;
                    }

                    if (bottleIndex !== undefined) {
                        // 验证指定瓶子
                        if (bottleIndex < 0 || bottleIndex >= this.bottles.length) {
                            return null;
                        }
                        
                        const bottle = this.bottles[bottleIndex];
                        
                        const validation = {
                            bottleIndex,
                            isConsistent: true,
                            issues: [] as string[],
                            scales: {
                                bottle: { x: bottle.scaleX, y: bottle.scaleY },
                                liquidStacks: bottle.liquidStacks ? bottle.liquidStacks.map((stack, idx) => ({
                                    index: idx,
                                    side: { x: stack.layers.side.scaleX, y: stack.layers.side.scaleY }
                                })) : [],
                                maskImage: bottle.maskImage ?
                                    { x: bottle.maskImage.scaleX, y: bottle.maskImage.scaleY } : null
                            }
                        };
                        
                        const tolerance = 0.01; // 允许的误差范围
                        
                        // 检查液体层缩放一致性
                        if (bottle.liquidStacks && bottle.liquidStacks.length > 0) {
                            bottle.liquidStacks.forEach((stack, idx) => {
                                if (Math.abs(bottle.scaleX - stack.layers.side.scaleX) > tolerance) {
                                    validation.isConsistent = false;
                                    validation.issues.push(`液体层${idx}侧面X轴缩放不一致: 瓶子=${bottle.scaleX.toFixed(3)}, 液体=${stack.layers.side.scaleX.toFixed(3)}`);
                                }
                                if (Math.abs(bottle.scaleY - stack.layers.side.scaleY) > tolerance) {
                                    validation.isConsistent = false;
                                    validation.issues.push(`液体层${idx}侧面Y轴缩放不一致: 瓶子=${bottle.scaleY.toFixed(3)}, 液体=${stack.layers.side.scaleY.toFixed(3)}`);
                                }
                            });
                        }
                        
                        // 检查遮罩缩放一致性
                        if (bottle.maskImage) {
                            if (Math.abs(bottle.scaleX - bottle.maskImage.scaleX) > tolerance) {
                                validation.isConsistent = false;
                                validation.issues.push(`遮罩X轴缩放不一致: 瓶子=${bottle.scaleX.toFixed(3)}, 遮罩=${bottle.maskImage.scaleX.toFixed(3)}`);
                            }
                            if (Math.abs(bottle.scaleY - bottle.maskImage.scaleY) > tolerance) {
                                validation.isConsistent = false;
                                validation.issues.push(`遮罩Y轴缩放不一致: 瓶子=${bottle.scaleY.toFixed(3)}, 遮罩=${bottle.maskImage.scaleY.toFixed(3)}`);
                            }
                        }
                        
                        if (validation.isConsistent) {
                            
                        } else {
                            
                        }
                        
                        return validation;
                    } else {
                        // 验证所有瓶子
                        
                        const results: any[] = this.bottles.map((bottle, index) => {
                            
                            return gameDebug.validateScaleConsistency(index);
                        });
                        
                        const consistentCount = results.filter((result: any) => result?.isConsistent).length;
                        const totalIssues = results.reduce((sum: number, result: any) => sum + (result?.issues?.length || 0), 0);
                        
                        
                        
                        
                        
                        if (consistentCount === results.length) {
                            
                        } else {
                            
                        }
                        
                        return results;
                    }
                },

                // 显示帮助信息
                help: () => {
                    // 帮助信息已移除，生产环境不需要调试接口
                }
            };

            // 将调试对象暴露到全局
            window.gameDebug = gameDebug;

            
            
            

        } catch (error) {
            // 初始化全局调试接口失败，静默处理
        }
    }

    shutdown() {
        try {
            // 清理全局调试接口
            if (window.gameDebug) {
                delete window.gameDebug;
                
            }


            // 清理步数限制弹窗
            if (this.stepLimitPopup) {
                this.stepLimitPopup.destroy();
                this.stepLimitPopup = null;
            }

            // 移除事件监听器
            
            // 清理引导系统
            if (this.guideSystem) {
                this.guideSystem.destroy();
                this.guideSystem = null;
            }

            // 清理EventBus事件
            EventBus.removeAllListeners('bottle-clicked');
            EventBus.removeAllListeners('pour');
            EventBus.removeAllListeners('step-limit-reached');

            // 清理瓶子
            this.bottles.forEach(bottle => {
                if (bottle && typeof bottle.destroy === 'function') {
                    bottle.destroy();
                }
            });
            this.bottles = [];

        } catch (error) {
            // 清理过程中出错，静默处理
        }
    }

    /**
     * 启用游戏交互
     */
    enableInteraction(): void {
        this.interactionEnabled = true;

        // 启用所有瓶子的交互
        this.bottles.forEach(bottle => {
            if (bottle.bottleShape) {
                bottle.bottleShape.setInteractive();
            }
        });

        // 启用场景输入
        this.input.enabled = true;

        // 如果引导系统存在但还没启动，现在启动它
        if (this.guideSystem && !this.guideSystem.gameStarted) {
            this.guideSystem.start();
        }

    }

    /**
     * 禁用游戏交互
     */
    disableInteraction(): void {
        this.interactionEnabled = false;

        // 禁用所有瓶子的交互
        this.bottles.forEach(bottle => {
            if (bottle.bottleShape) {
                bottle.bottleShape.disableInteractive();
            }
        });

        // 禁用场景输入
        this.input.enabled = false;

        // 隐藏引导系统
        if (this.guideSystem) {
            this.guideSystem.hideGuide();
        }

    }

    /**
     * 显示瓶子完成弹窗（完成15个瓶子时）
     */
    private showBottleCompletePopup() {
        console.log('【瓶子完成】触发15个瓶子完成弹窗');

        // 禁用引导系统，防止在弹窗显示后继续出现引导手指
        if (this.guideSystem) {
            this.guideSystem.hideGuide();
            this.guideSystem.setGameStarted(false);
            // 设置弹窗状态为活跃，防止引导系统启动
            this.guideSystem.setPopupActive(true);
        }

        // 使用与步数限制弹窗相同的逻辑
        if (this.stepLimitPopup) {
            this.stepLimitPopup.show();
        } else {
            // 降级处理：直接调用下载
            download();
        }
    }

    /**
     * 重置瓶子完成计数器（可选功能）
     */
    public resetBottleCompleteCount() {
        this.completedBottleCount = 0;
        this.hasShownBottleCompletePopup = false;
    }
}
