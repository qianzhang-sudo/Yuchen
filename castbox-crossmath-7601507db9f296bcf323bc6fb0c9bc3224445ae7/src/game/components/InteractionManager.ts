import { Scene, GameObjects } from 'phaser';
import { CrossmathBoard } from './CrossmathBoard';
import { NumberPool } from './NumberPool';
import {
    PORTRAIT_STYLE_CONFIG,
    LANDSCAPE_STYLE_CONFIG,
    StyleConfig,
    GAME_PROGRESS_CONFIG,
    NUMBER_FLIGHT_ANIM_CONFIG
} from '../config/crossmath-config';
import {
    applyUniformFitToImage,
    getNumberImageMaxBox,
    getNumberImageTextureScale,
    getNumberTextureKey,
    hasTexture
} from '../utils/numberTextures';
import selectImg from '../../assets/images/select.png';
import { EventBus } from '../EventBus';
import type { TutorialManager } from './TutorialManager';

/**
 * 交互管理器
 * 负责管理网格和数字池之间的交互逻辑
 */
export class InteractionManager {
    private scene: Scene;
    private board: CrossmathBoard;
    private numberPool: NumberPool;
    private tutorialManager?: TutorialManager;

    // 当前选中的空格
    private selectedCell: { row: number; col: number; background: GameObjects.Image } | null = null;
    // 当前选中的数字块
    private selectedNumberBlock: { number: number; block: any } | null = null;
    // 选中指示器图片
    private selectIndicator: GameObjects.Image | null = null;
    // 选中指示器的基础缩放值
    private selectIndicatorBaseScale: number = 1;

    // 光晕效果配置
    private glowConfig = {
        color: 0x3d8b30,      // 绿色光晕
        outerStrength: 8,     // 外发光强度/宽度（可调整，数值越大光晕越宽）
        innerStrength: 0,     // 内发光强度（0表示只有外发光）
        blur: 200,            // 光晕模糊半径（可调整）
        quality: 0.5,         // 光晕质量（0-1，越高越精细）
        knockout: false       // 是否镂空中心
    };

    // 动画状态标记
    private isAnimating: boolean = false;

    // 当前方向和样式配置
    private currentOrientation: 'portrait' | 'landscape' = 'portrait';
    private styleConfig: StyleConfig = PORTRAIT_STYLE_CONFIG;

    // 游戏进度追踪
    private correctAnswerCount: number = 0;  // 正确填写的数字计数
    private hasShownProductPopup: boolean = false;  // 是否已经显示过产品弹窗
    private hasPlayedGameCompleteSound: boolean = false;  // 是否已播放完成音效

    constructor(scene: Scene, board: CrossmathBoard, numberPool: NumberPool, tutorialManager?: TutorialManager) {
        this.scene = scene;
        this.board = board;
        this.numberPool = numberPool;
        this.tutorialManager = tutorialManager;

        // 检测初始方向
        const { width, height } = this.scene.scale.gameSize;
        this.currentOrientation = width > height ? 'landscape' : 'portrait';
        this.styleConfig = this.currentOrientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;

        // 加载选中指示器图片
        if (!this.scene.textures.exists('select')) {
            this.scene.load.image('select', selectImg);
            this.scene.load.once('complete', () => {
                this.createSelectIndicator();
            });
            this.scene.load.start();
        } else {
            this.createSelectIndicator();
        }

        this.setupInteraction();
    }

    /**
     * 创建选中指示器
     */
    private createSelectIndicator(): void {
        this.selectIndicator = this.scene.add.image(0, 0, 'select');

        // 获取图片原始尺寸
        const originalWidth = this.selectIndicator.width;
        const originalHeight = this.selectIndicator.height;

        // 计算需要的缩放比例
        const targetSize = this.styleConfig.selectIndicator.size;
        this.selectIndicatorBaseScale = targetSize / Math.max(originalWidth, originalHeight);

        // 设置基础缩放
        this.selectIndicator.setScale(this.selectIndicatorBaseScale);
        this.selectIndicator.setVisible(false);
        this.selectIndicator.setDepth(998); // 在格子背景之上，但在飞行数字之下

        // 添加绿色光晕效果 - 已禁用
        // this.applyGlowEffect();

    }

    private updateShadowLocalPosition(shadow: GameObjects.Image, offset: number): void {
        shadow.setPosition(offset, offset);
    }

    private updateShadowWorldPosition(
        shadow: GameObjects.Image,
        anchorX: number,
        anchorY: number,
        offset: number
    ): void {
        shadow.setPosition(anchorX + offset, anchorY + offset);
    }

    private fadeOutSelectIndicator(onComplete?: () => void): void {
        if (!this.selectIndicator) {
            onComplete?.();
            return;
        }

        this.scene.tweens.killTweensOf(this.selectIndicator);

        if (!this.selectIndicator.visible || this.selectIndicator.alpha <= 0) {
            this.selectIndicator.setVisible(false);
            this.selectIndicator.setAlpha(0);
            onComplete?.();
            return;
        }

        this.scene.tweens.add({
            targets: this.selectIndicator,
            alpha: 0,
            duration: 200,
            ease: 'Power2.Out',
            onComplete: () => {
                if (!this.selectIndicator) {
                    onComplete?.();
                    return;
                }

                this.selectIndicator.setVisible(false);
                this.selectIndicator.setScale(this.selectIndicatorBaseScale);
                onComplete?.();
            }
        });
    }

    private fadeOutSelectIndicatorGhost(): void {
        if (!this.selectIndicator || !this.selectIndicator.visible || this.selectIndicator.alpha <= 0) {
            return;
        }

        const ghost = this.scene.add.image(
            this.selectIndicator.x,
            this.selectIndicator.y,
            this.selectIndicator.texture.key
        );
        ghost.setDepth(this.selectIndicator.depth);
        ghost.setScale(this.selectIndicator.scaleX, this.selectIndicator.scaleY);
        ghost.setAlpha(this.selectIndicator.alpha);

        this.scene.tweens.add({
            targets: ghost,
            alpha: 0,
            duration: 200,
            ease: 'Power2.Out',
            onComplete: () => {
                ghost.destroy();
            }
        });
    }

    private showSelectIndicator(background: GameObjects.Image): void {
        if (!this.selectIndicator) {
            return;
        }

        this.scene.tweens.killTweensOf(this.selectIndicator);

        const bounds = background.getBounds();
        this.selectIndicator.setPosition(bounds.centerX, bounds.centerY);
        this.selectIndicator.setVisible(true);
        this.selectIndicator.setAlpha(0);
        this.selectIndicator.setScale(this.selectIndicatorBaseScale);

        this.scene.tweens.add({
            targets: this.selectIndicator,
            alpha: 1,
            duration: 300,
            ease: 'Power2.Out'
        });

        this.scene.tweens.add({
            targets: this.selectIndicator,
            scaleX: this.selectIndicatorBaseScale * 1.15,
            scaleY: this.selectIndicatorBaseScale * 1.15,
            duration: 100,
            ease: 'Power2.Out',
            onComplete: () => {
                if (!this.selectIndicator) {
                    return;
                }

                this.scene.tweens.add({
                    targets: this.selectIndicator,
                    scaleX: this.selectIndicatorBaseScale,
                    scaleY: this.selectIndicatorBaseScale,
                    duration: 200,
                    ease: 'Back.Out',
                    easeParams: [4]
                });
            }
        });
    }

    /**
     * 应用光晕效果
     */
    private applyGlowEffect(): void {
        if (!this.selectIndicator) return;

        // 使用 Phaser 的发光管线效果
        const fx = this.selectIndicator.preFX;
        if (fx) {
            // 清除之前的效果
            fx.clear();

            // 添加外发光效果
            fx.addGlow(
                this.glowConfig.color,          // 光晕颜色
                this.glowConfig.outerStrength,  // 外发光距离/宽度
                this.glowConfig.innerStrength,  // 内发光距离
                this.glowConfig.knockout,       // 是否镂空
                this.glowConfig.quality,        // 质量
                this.glowConfig.blur            // 模糊强度
            );
        } else {
            // 如果 preFX 不可用，尝试使用 postFX
            const postFx = this.selectIndicator.postFX;
            if (postFx) {
                postFx.addGlow(
                    this.glowConfig.color,
                    this.glowConfig.outerStrength,
                    this.glowConfig.innerStrength,
                    this.glowConfig.knockout,
                    this.glowConfig.quality,
                    this.glowConfig.blur
                );
            }
        }
    }

    /**
     * 更新光晕效果（用于调试）
     * @param outerStrength 外发光宽度（可选）
     * @param blur 模糊半径（可选）
     */
    public updateGlowEffect(outerStrength?: number, blur?: number): void {
        if (outerStrength !== undefined) {
            this.glowConfig.outerStrength = outerStrength;
        }
        if (blur !== undefined) {
            this.glowConfig.blur = blur;
        }
        this.applyGlowEffect();
    }

    /**
     * 快速调试光晕宽度
     */
    public setGlowWidth(width: number): void {
        this.updateGlowEffect(width);
    }

    /**
     * 快速调试光晕模糊
     */
    public setGlowBlur(blur: number): void {
        this.updateGlowEffect(undefined, blur);
    }

    /**
     * 设置交互
     */
    private setupInteraction(): void {
        // 为棋盘的每个空格设置点击事件
        this.board.setEmptyCellClickHandler((row, col, bg) => {
            this.handleEmptyCellClick(row, col, bg);
        });

        // 为数字池的每个数字块设置点击事件
        this.numberPool.setNumberBlockClickHandler((number, block) => {
            this.handleNumberBlockClick(number, block);
        });

        // 兜底处理未命中可交互对象的点击，保持当前选中状态并播放无效点击提示音
        this.scene.input.on('pointerdown', this.handleScenePointerDown, this);
    }

    private handleScenePointerDown(_pointer: any, currentlyOver: any[] = []): void {
        if (!this.selectedCell || this.isAnimating) {
            return;
        }

        if (currentlyOver.length > 0) {
            return;
        }

        EventBus.emit('play-sound', 'fail');
    }

    /**
     * 处理空格点击
     * 规则：点击网格选择数字，如果已经有选中网格，则更新到点击的网格，确保只有一个网格被选中
     */
    private handleEmptyCellClick(row: number, col: number, bg: GameObjects.Image): void {

        // 播放点击格子音效
        EventBus.emit('click-cell');

        // 须先处理「再次点击同一格取消选中」
        if (this.selectedCell && this.selectedCell.row === row && this.selectedCell.col === col) {
            this.selectedCell = null;

            // 淡出选中指示器
            this.fadeOutSelectIndicator();

            this.tutorialManager?.onDeselect();

            return;
        }

        const hasPreviousSelectedCell = !!this.selectedCell;

        // 更新选中的格子（图片背景不通过颜色表示选中状态）
        this.selectedCell = { row, col, background: bg };

        // 显示选中指示器；切换到其他空格时旧高亮淡出与新高亮动画同时开始
        if (hasPreviousSelectedCell) {
            this.fadeOutSelectIndicatorGhost();
        }

        this.showSelectIndicator(bg);

        this.tutorialManager?.onCellSelected(row, col);

        // 不需要对背景图片进行缩放动画，选中效果由selectIndicator显示
    }

    /**
     * 处理数字块点击
     * 规则：须先选中面板空格；再点数字则填入该格。未选空格时点数字无任何反馈（与设计文档一致）。
     */
    private handleNumberBlockClick(number: number, block: any): void {
        if (!this.selectedCell) {
            return;
        }

        this.tutorialManager?.onNumberBlockClicked();

        // 播放点击数字音效
        EventBus.emit('click-number');

        // 仅记录当前用于填入的数字，不再显示数字池选中态，也不支持重复点击取消
        this.selectedNumberBlock = { number, block };

        this.fillNumberToCell();
    }

    /**
     * 获取当前选中的空格
     */
    public getSelectedCell(): { row: number; col: number } | null {
        if (this.selectedCell) {
            return { row: this.selectedCell.row, col: this.selectedCell.col };
        }
        return null;
    }

    /**
     * 获取当前选中的数字
     */
    public getSelectedNumber(): number | null {
        return this.selectedNumberBlock?.number || null;
    }

    /**
     * 将数字填入格子
     */
    private fillNumberToCell(): void {
        if (!this.selectedCell || !this.selectedNumberBlock) return;

        const { row, col, background } = this.selectedCell;
        const { number, block } = this.selectedNumberBlock;


        // 检查答案是否正确
        const isCorrect = this.board.checkAnswer(row, col, number);

        if (isCorrect) {
            // 获取数字块的世界坐标位置
            // 使用 getBounds() 获取更准确的世界坐标
            const startBounds = block.background.getBounds();
            const startX = startBounds.centerX;
            const startY = startBounds.centerY;

            // 获取目标格子的世界坐标
            const targetBounds = background.getBounds();
            const targetX = targetBounds.centerX;
            const targetY = targetBounds.centerY;



            // 创建阴影（在右下方偏移半个格子）
            // 使用图片本身来创建阴影，这样阴影会跟随图片的实际形状（包括透明部分）
            const shadowOffset = this.styleConfig.cell.size / 2;
           

            // 使用非选中状态的颜色（浅绿色）
            const normalBgColor = this.styleConfig.colors.numberBlock;

            // 创建飞行动画的背景图片，使用咖方.png
          

            // 使用非选中状态的文字颜色（数字池的绿色）
            const textColor = this.styleConfig.fonts.numberPoolColor;

            const textureKey = getNumberTextureKey(number);
            
            // 保留飞行对象的基础
            // 隐藏原始数字块
            block.sprite.setVisible(false);

            // 标记数字块为已使用（立即标记，防止重复点击）
            block.setUsed(true);
            block.setSelected(false);

            // 标记动画开始
            this.isAnimating = true;

            const flight = this.scene.add.container(startX, startY);
            flight.setDepth(1001);
            
            const shadow = this.scene.add.image(0, 0, 'brown-cell');
            shadow.setDisplaySize(this.styleConfig.cell.size, this.styleConfig.cell.size);
            shadow.setOrigin(0.5);
            shadow.setTint(0x000000);
            shadow.setAlpha(0.3);
            
            const flyingBg = this.scene.add.image(0, 0, 'brown-cell');
            flyingBg.setDisplaySize(this.styleConfig.cell.size, this.styleConfig.cell.size);
            flyingBg.setOrigin(0.5);
            
            const flyingValue =
                hasTexture(this.scene, textureKey)
                    ? this.scene.add.image(0, 0, textureKey)
                    : this.scene.add.text(0, 0, number.toString(), {
                        fontSize: this.styleConfig.fonts.numberSize,
                        color: textColor,
                        fontFamily: this.styleConfig.fonts.fontFamily,
                        fontStyle: this.styleConfig.fonts.fontStyle
                    });
            
            flyingValue.setOrigin(0.5);
            
            if (flyingValue instanceof GameObjects.Image) {
                const { maxW, maxH } = getNumberImageMaxBox(this.styleConfig.cell.size, this.styleConfig.cell.size);
                applyUniformFitToImage(
                    flyingValue,
                    maxW,
                    maxH,
                    getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey)
                );
            }
            
            flight.add([shadow, flyingBg, flyingValue]);

            const totalDuration = NUMBER_FLIGHT_ANIM_CONFIG.correctFlightMs;
            const shadowOffsetState = { value: 0 };
            const syncLocalShadow = () => this.updateShadowLocalPosition(shadow, shadowOffsetState.value);

            // 位置单独平滑移动，缩放单独按“两段式”执行，便于阅读和调参。
            this.scene.tweens.add({
                targets: flight,
                x: targetX,
                y: targetY,
                duration: totalDuration,
                ease: 'Sine.easeInOut'
            });

            this.scene.tweens.add({
                targets: flight,
                scaleX: 1.5,
                scaleY: 1.5,
                duration: totalDuration / 2,
                ease: 'Cubic.Out',
                onComplete: () => {
                    this.scene.tweens.add({
                        targets: flight,
                        scaleX: 1,
                        scaleY: 1,
                        duration: totalDuration / 2,
                        ease:'Cubic.In',
                        onComplete: () => {
                            EventBus.emit('equation-correct');
                            EventBus.emit('answer-checked', { isCorrect: true });
                           
                                    flight.setPosition(targetX, targetY);
                                    flight.setScale(1);
                                    shadowOffsetState.value = 0;
                                    syncLocalShadow();
                                    flight.destroy();
                                    this.board.fillCell(row, col, number, normalBgColor, textColor as string);
                                    this.playEquationCompleteAnimation(row, col);
                                    this.isAnimating = false;
                                    this.tutorialManager?.onCorrectAction();
                                    this.checkGameComplete();
                                
                            
                        }
                    });
                }
            });

            this.scene.tweens.add({
                targets: shadowOffsetState,
                value: shadowOffset * 0.5,
                duration: totalDuration / 2,
                ease: 'Cubic.Out',
                onUpdate: syncLocalShadow,
                onComplete: () => {
                    this.scene.tweens.add({
                        targets: shadowOffsetState,
                        value: 0,
                        duration: totalDuration / 2,
                        ease: 'Cubic.In',
                        onUpdate: syncLocalShadow
                    });
                }
            });
            

            // 清除选中状态
            this.selectedCell = null;
            this.selectedNumberBlock = null;

            // 隐藏选中指示器
            if (this.selectIndicator) {
                this.scene.tweens.killTweensOf(this.selectIndicator);
                this.selectIndicator.setVisible(false);
            }
        } else {
            // 错误：播放完整的飞行动画，然后返回

            // 获取数字块的世界坐标位置
            const startBounds = block.background.getBounds();
            const startX = startBounds.centerX;
            const startY = startBounds.centerY;

            // 获取目标格子的世界坐标
            const targetBounds = background.getBounds();
            const targetX = targetBounds.centerX;
            const targetY = targetBounds.centerY;

            // 创建阴影（在右下方偏移半个格子）
            // 使用图片本身来创建阴影，这样阴影会跟随图片的实际形状（包括透明部分）
            const shadowOffset = this.styleConfig.cell.size / 2;
            const shadow = this.scene.add.image(
                startX,
                startY,
                'brown-cell'
            );
            shadow.setDisplaySize(this.styleConfig.cell.size, this.styleConfig.cell.size);
            shadow.setOrigin(0.5);
            shadow.setTint(0x000000); // 黑色阴影
            shadow.setAlpha(0.3); // 30%透明度
            shadow.setDepth(1000); // 阴影在最底层

            // 创建飞行动画的背景图片，使用咖方.png
            const flyingBg = this.scene.add.image(
                startX,
                startY,
                'brown-cell'
            );
            flyingBg.setDisplaySize(this.styleConfig.cell.size, this.styleConfig.cell.size);
            flyingBg.setOrigin(0.5);
            flyingBg.setDepth(1001);

            // 使用非选中状态的文字颜色（数字池的绿色）
            const textColor = this.styleConfig.fonts.numberPoolColor;

            const textureKey = getNumberTextureKey(number);
            const flyingValue: GameObjects.Image | GameObjects.Text =
                hasTexture(this.scene, textureKey)
                    ? this.scene.add.image(startX, startY, textureKey)
                    : this.scene.add.text(
                        startX,
                        startY,
                        number.toString(),
                        {
                            fontSize: this.styleConfig.fonts.numberSize,
                            color: textColor,
                            fontFamily: this.styleConfig.fonts.fontFamily,
                            fontStyle: this.styleConfig.fonts.fontStyle
                        }
                    );

            if (flyingValue instanceof GameObjects.Image) {
                const { maxW, maxH } = getNumberImageMaxBox(this.styleConfig.cell.size, this.styleConfig.cell.size);
                applyUniformFitToImage(
                    flyingValue,
                    maxW,
                    maxH,
                    getNumberImageTextureScale(this.styleConfig.numberImageScales, textureKey)
                );
            } else {
                flyingValue.setOrigin(0.5);
            }
            flyingValue.setOrigin(0.5);
            flyingValue.setDepth(1002);

            // 隐藏原始数字块
            block.sprite.setVisible(false);
            block.setSelected(false);

            // 标记动画开始
            this.isAnimating = true;

            // 计算抛物线参数
            const distance = Math.abs(targetX - startX) + Math.abs(targetY - startY);
            const peakHeight = Math.min(150, distance * 0.3);
            const shadowOffsetState = { value: 0 };
            const syncWorldShadow = (x: number, y: number) =>
                this.updateShadowWorldPosition(shadow, x, y, shadowOffsetState.value);

            EventBus.emit('equation-wrong');
            const flightCfg = NUMBER_FLIGHT_ANIM_CONFIG;
            const wrongApproachMs = flightCfg.wrongApproachMs;
            const wrongImpactMs = flightCfg.wrongImpactMs;
            const wrongReturnMs = flightCfg.wrongReturnMs;
            const wrongRedFlashDelayMs = flightCfg.wrongRedFlashDelayMs;
            const wrongRedFlashRepeat = flightCfg.wrongRedFlashRepeat;
            const wrongShakeDurationMs = flightCfg.wrongShakeDurationMs;
            const wrongShakeInitialAmplitudeDeg = flightCfg.wrongShakeInitialAmplitudeDeg;
            const wrongShakeDamping = flightCfg.wrongShakeDamping;
            const wrongShakeBaseFrequencyHz = flightCfg.wrongShakeBaseFrequencyHz;
            const wrongShakeMaxFrequencyHz = flightCfg.wrongShakeMaxFrequencyHz;
            const wrongShadowBumpMs = flightCfg.wrongShadowBumpMs;
            const wrongShadowAlignMs = flightCfg.wrongShadowAlignMs;
            const wrongCompleteDelayMs = flightCfg.wrongCompleteDelayMs;
            // 第一阶段：飞向目标
            this.scene.tweens.add({
                targets: { progress: 0 },
                progress: 1,
                duration: wrongApproachMs,
                ease: 'Power2.InOut',
                onUpdate: (tween: Phaser.Tweens.Tween) => {
                    const progressValue = tween.getValue();
                    if (typeof progressValue !== 'number') return;

                    const currentX = startX + (targetX - startX) * progressValue;
                    const linearY = startY + (targetY - startY) * progressValue;
                    const parabolicHeight = 4 * peakHeight * progressValue * (1 - progressValue);
                    const currentY = linearY - parabolicHeight;

                    flyingBg.setPosition(currentX, currentY);
                    flyingValue.setPosition(currentX, currentY);

                    const scale = 1.0 + 0.8 * Math.sin(progressValue * Math.PI);
                    flyingBg.setScale(scale);
                    flyingValue.setScale(scale);
                    shadow.setScale(scale);

                    syncWorldShadow(currentX, currentY);
                },
                onComplete: () => {
                    // 到达目标后，先播放"跳起来"的放大效果
                    this.scene.tweens.add({
                        targets: [flyingBg, flyingValue, shadow],
                        scaleX: 1.3,
                        scaleY: 1.3,
                        duration: wrongImpactMs,
                        ease: 'Back.Out',
                        onUpdate: () => {
                            syncWorldShadow(targetX, targetY);
                        },
                        onComplete: () => {
                            // 放大完成后，开始错误效果

                            // 发射答题事件（答错）
                            EventBus.emit('answer-checked', { isCorrect: false });

                            // 图片背景不支持颜色操作，错误反馈仅保留文字闪烁与摇晃
                            const originalTextColor = textColor;

                            // 同步闪烁效果
                            let flashCount = 0;

                            this.scene.time.addEvent({
                        delay: wrongRedFlashDelayMs,
                        callback: () => {
                            if (flashCount % 2 === 0) {
                                // 闪烁为红色
                                // 飞入数字文字变红色
                                if (flyingValue instanceof GameObjects.Text) {
                                    flyingValue.setColor('#ff0000');
                                } else {
                                    flyingValue.setTint(0xff0000);
                                }
                            } else {
                                // 恢复为黑色
                                if (flyingValue instanceof GameObjects.Text) {
                                    flyingValue.setColor(originalTextColor);
                                } else {
                                    flyingValue.clearTint();
                                }
                            }
                            flashCount++;

                            // 闪烁结束后开始飞回（repeat+1 次回调后 flashCount 为 repeat+1）
                            if (flashCount > wrongRedFlashRepeat) {
                                if (flyingValue instanceof GameObjects.Text) {
                                    flyingValue.setColor(originalTextColor);
                                } else {
                                    flyingValue.clearTint();
                                }

                                // 重置旋转角度
                                flyingBg.setAngle(0);
                                flyingValue.setAngle(0);
                                shadow.setAngle(0);

                                // 停止所有正在进行的摇晃动画
                                this.scene.tweens.killTweensOf([flyingBg, flyingValue, shadow]);

                                // 立即开始飞回原位（保持1.3倍放大状态）
                                this.scene.tweens.add({
                                targets: { progress: 0 },
                                progress: 1,
                                duration: wrongReturnMs,
                                ease: 'Power2.InOut',
                                onUpdate: (tween: Phaser.Tweens.Tween) => {
                                    const progressValue = tween.getValue();
                                    if (typeof progressValue !== 'number') return;

                                    // 反向飞行（从目标飞回起点）
                                    const currentX = targetX + (startX - targetX) * progressValue;
                                    const linearY = targetY + (startY - targetY) * progressValue;
                                    const parabolicHeight = 4 * peakHeight * progressValue * (1 - progressValue);
                                    const currentY = linearY - parabolicHeight;

                                    flyingBg.setPosition(currentX, currentY);
                                    flyingValue.setPosition(currentX, currentY);

                                    // 缩放效果：从1.3放大到1.8（与飞入时相同），然后缩小到1.0
                                    const scale = 1.0 + 0.8 * Math.sin(progressValue * Math.PI);
                                    flyingBg.setScale(scale);
                                    flyingValue.setScale(scale);
                                    shadow.setScale(scale);

                                    syncWorldShadow(currentX, currentY);
                                },
                                onComplete: () => {
                                    // 销毁飞行对象和阴影
                                    flyingBg.destroy();
                                    flyingValue.destroy();
                                    shadow.destroy();

                                    // 显示原始数字块
                                    block.sprite.setVisible(true);

                                    // 恢复格子颜色
                                    // 图片背景不支持setFillStyle，跳过颜色恢复
                                }
                            });

                                this.scene.tweens.add({
                                    targets: shadowOffsetState,
                                    value: shadowOffset,
                                    duration: wrongShadowBumpMs,
                                    ease: 'Sine.Out',
                                    onUpdate: () => syncWorldShadow(flyingBg.x, flyingBg.y),
                                    onComplete: () => {
                                        this.scene.tweens.add({
                                            targets: shadowOffsetState,
                                            value: 0,
                                            duration: wrongShadowBumpMs,
                                            ease: 'Sine.In',
                                            onUpdate: () => syncWorldShadow(flyingBg.x, flyingBg.y)
                                        });
                                    }
                                });
                            }
                        },
                        repeat: wrongRedFlashRepeat,
                        callbackScope: this
                    });

                    this.scene.tweens.add({
                        targets: shadowOffsetState,
                        value: shadowOffset * ((1.3 - 1.0) / 0.8),
                        duration: wrongShadowAlignMs,
                        ease: 'Back.Out',
                        onUpdate: () => syncWorldShadow(targetX, targetY)
                    });

                    this.scene.time.addEvent({
                        delay: wrongCompleteDelayMs,
                        callback: () => {
                            // 标记动画结束
                            this.isAnimating = false;
                        }
                    });

                    // 2. 数字渐进式摇晃 - 使用单个tween的onUpdate实现阻尼振动
                    // 摇晃时保持当前独立 offset tween 的结果
                    syncWorldShadow(targetX, targetY);

                    this.scene.tweens.add({
                        targets: { value: 0 },
                        value: 1,
                        duration: wrongShakeDurationMs,
                        onUpdate: (tween: Phaser.Tweens.Tween) => {
                            const progress = tween.getValue();
                            if (typeof progress !== 'number') return;


                            // 阻尼振动公式：A(t) = A0 * e^(-bt) * sin(wt)
                            // A0 = 初始幅度, b = 阻尼系数, w = 角频率
                            const initialAmplitude = wrongShakeInitialAmplitudeDeg;
                            const dampingFactor = wrongShakeDamping;
                            const baseFrequency = wrongShakeBaseFrequencyHz;

                            // 幅度随时间指数衰减
                            const amplitude = initialAmplitude * Math.exp(-dampingFactor * progress);

                            // 频率随时间增加，但限制最大频率
                            const maxFrequency = wrongShakeMaxFrequencyHz;
                            const frequency = Math.min(baseFrequency * (1 + progress * 2), maxFrequency);

                            // 计算当前角度
                            const angle = amplitude * Math.sin(frequency * progress * Math.PI * 2);

                            // 应用角度
                            flyingBg.setAngle(angle);
                            flyingValue.setAngle(angle);
                            shadow.setAngle(angle);  // 阴影也跟随摇晃
                            
                            // 摇晃阶段继续读取独立 offset tween 的值
                            syncWorldShadow(targetX, targetY);
                        },
                        onComplete: () => {
                            // 确保角度归零
                            flyingBg.setAngle(0);
                            flyingValue.setAngle(0);
                            shadow.setAngle(0);
                        }
                            });
                        }
                    });
                }
            });

            // 清除数字块和格子的选中状态，发光效果淡出
            const wrongRow = row;
            const wrongCol = col;
            this.selectedNumberBlock = null;
            this.selectedCell = null;
            this.fadeOutSelectIndicator();
            this.tutorialManager?.onAfterWrongAnswer(wrongRow, wrongCol);
        }
    }

    /**
     * 检查游戏是否完成
     */
    private checkGameComplete(): void {
        // 检查所有空格是否都已填入数字
        const isComplete = this.board.checkAllCellsFilled();

        if (isComplete) {

            if (!this.hasPlayedGameCompleteSound) {
                this.hasPlayedGameCompleteSound = true;
                EventBus.emit('game-complete');
            }

            const total = this.board.getFillableCellCount();
            if (
                GAME_PROGRESS_CONFIG.enableProductPopup &&
                !this.hasShownProductPopup &&
                total > 0
            ) {
                this.hasShownProductPopup = true;
                EventBus.emit('show-product-popup', {
                    correctCount: total,
                    reason: 'level-complete'
                });
            }
        }
    }

    /**
     * 重置交互状态
     */
    public reset(): void {
        // 恢复选中格子的颜色
        // 图片背景不需要修改颜色

        this.selectedCell = null;
        this.selectedNumberBlock = null;

        // 隐藏选中指示器
        if (this.selectIndicator) {
            this.selectIndicator.setVisible(false);
        }

        // 重置数字池
        this.numberPool.reset();

        // 重置游戏进度
        this.correctAnswerCount = 0;
        this.hasShownProductPopup = false;
        this.hasPlayedGameCompleteSound = false;

    }

    /**
     * 播放算式完成动画
     * @param centerRow 中心格子的行
     * @param centerCol 中心格子的列
     */
    private playEquationCompleteAnimation(centerRow: number, centerCol: number): void {

        // 先检查算式是否完成
        const equationComplete = this.board.checkEquationComplete(centerRow, centerCol);
        const completedEquations: Array<'horizontal' | 'vertical'> = [];

        if (equationComplete.horizontal) {
            completedEquations.push('horizontal');
        }
        if (equationComplete.vertical) {
            completedEquations.push('vertical');
        }

        // 如果没有完成的算式，不播放动画
        if (completedEquations.length === 0) {
            return;
        }

        // 获取算式中的所有格子
        const equationCells = this.board.getEquationCells(centerRow, centerCol);

        // 收集所有需要动画的格子
        const allCells: Array<{
            cell: GameObjects.Container;
            distance: number;
        }> = [];

        // 处理横向算式
        if (completedEquations.includes('horizontal')) {
            equationCells.horizontal.forEach(cellInfo => {
                allCells.push({
                    cell: cellInfo.cell,
                    distance: cellInfo.distance
                });
            });
        }

        // 处理纵向算式（避免重复中心点）
        if (completedEquations.includes('vertical')) {
            equationCells.vertical.forEach(cellInfo => {
                // 跳过中心点如果已经在横向中添加
                if (cellInfo.distance === 0 && completedEquations.includes('horizontal')) {
                    return;
                }
                allCells.push({
                    cell: cellInfo.cell,
                    distance: cellInfo.distance
                });
            });
        }

        // 按距离排序，从中心向外
        allCells.sort((a, b) => a.distance - b.distance);

        // 第一阶段：整格容器依次上跳回弹（含运算符、贴图数字、文字数字）
        const jumpDelay = 80;
        const jumpDuration = 300;

        allCells.forEach((cellInfo, index) => {
            const delay = index * jumpDelay;
            this.scene.time.delayedCall(delay, () => {
                this.createCellJumpEffect(cellInfo.cell, jumpDuration);
            });
        });

        // 第二阶段：标记完成算式（为后续绿色态等留钩子；当前 board 侧多为 no-op）
        const totalJumpTime =
            (allCells.length > 0 ? (allCells.length - 1) * jumpDelay : 0) + jumpDuration;

        this.scene.time.delayedCall(totalJumpTime + 50, () => {
            this.board.markEquationComplete(centerRow, centerCol);
        });

    }

    /**
     * 格子容器整体上跳再落回（与算式完成段内所有格一致，不依赖 Text/Image）
     */
    private createCellJumpEffect(container: GameObjects.Container, duration: number): void {
        if (!container || !container.active) {
            return;
        }

        this.scene.tweens.killTweensOf(container);

        const originalY = container.y;
        const originalScaleX = container.scaleX;
        const originalScaleY = container.scaleY;
        const offsetY = 15;

        this.scene.tweens.add({
            targets: container,
            y: originalY - offsetY,
            scaleX: originalScaleX * 1.08,
            scaleY: originalScaleY * 1.08,
            duration: duration / 2,
            ease: 'Power2.Out',
            yoyo: true,
            onComplete: () => {
                container.y = originalY;
                container.setScale(originalScaleX, originalScaleY);
            }
        });
    }

    /**
     * 获取动画状态
     */
    public getIsAnimating(): boolean {
        return this.isAnimating;
    }

    /**
     * 处理屏幕方向改变
     */
    public handleOrientationChange(orientation: 'portrait' | 'landscape'): void {

        // 更新方向和样式配置
        this.currentOrientation = orientation;
        this.styleConfig = orientation === 'portrait' ? PORTRAIT_STYLE_CONFIG : LANDSCAPE_STYLE_CONFIG;

        // 如果选中指示器存在，重新计算缩放和位置
        if (this.selectIndicator) {
            const originalWidth = this.selectIndicator.width;
            const originalHeight = this.selectIndicator.height;
            const targetSize = this.styleConfig.selectIndicator.size;
            this.selectIndicatorBaseScale = targetSize / Math.max(originalWidth, originalHeight);

            // 如果当前显示着且有选中的格子，重新定位（不播放动画）
            if (this.selectIndicator.visible && this.selectedCell) {
                // 停止之前的所有动画
                this.scene.tweens.killTweensOf(this.selectIndicator);

                // 从棋盘获取新的格子背景对象（因为横竖屏切换时格子会被重建）
                const newBackground = this.board.getCellBackground(this.selectedCell.row, this.selectedCell.col);
                if (newBackground) {
                    // 更新保存的背景引用
                    this.selectedCell.background = newBackground;

                    // 重新获取选中格子的新位置
                    const bounds = newBackground.getBounds();
                    this.selectIndicator.setPosition(bounds.centerX, bounds.centerY);

                    // 直接设置到正常状态，不播放动画
                    this.selectIndicator.setAlpha(1);
                    this.selectIndicator.setScale(this.selectIndicatorBaseScale);

                }
            } else if (this.selectIndicator.visible) {
                // 如果指示器可见但没有选中的格子，只更新缩放
                this.selectIndicator.setScale(this.selectIndicatorBaseScale);
            }

        }
    }

    /**
     * 获取正确答案计数
     */
    public getCorrectAnswerCount(): number {
        return this.correctAnswerCount;
    }

    /**
     * 销毁
     */
    public destroy(): void {
        this.reset();
    }
}
