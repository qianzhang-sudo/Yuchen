import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { HandPointer } from './HandPointer';
import { TutorialState, TUTORIAL_ANIM_DEFAULTS } from '../config/tutorialConfig';
import { CrossmathBoard } from './CrossmathBoard';
import { NumberPool } from './NumberPool';
import type { GameGrid, HintEmptyCellOrders } from '../config/levelConfig';
import { getOutputConfigValueAsync } from '../../utils/outputConfigLoader';
import { pickCellForNoneSelected } from '../utils/hintEmptyCellOrderPicker';

const INTRO_COMPLETE_EVENT = 'number-pool-intro-complete';

export interface TutorialInteractionRef {
    getIsAnimating(): boolean;
}

/**
 * 引导：选格遵循 hintEmptyCellOrders；手势/间隔来自 output-config。
 * 当前交互为「先选格再点数字」，仅使用 NONE_SELECTED 与 CELL_SELECTED。
 * 点中当前棋盘提示格 → 手指立刻飞向该格答案数字；点中其它待填格 → 先等 tutorialIdleDelay 再在数字块上出现。
 * 若先取消选中再选回同一提示格 → 也先等 tutorialIdleDelay 再在数字块上出现。
 */
export class TutorialManager {
    private scene: Scene;
    private board: CrossmathBoard;
    private numberPool: NumberPool;
    private handPointer: HandPointer;
    private levelSolution: GameGrid | undefined;
    private hintOrders: HintEmptyCellOrders;
    private currentState: TutorialState = TutorialState.NONE_SELECTED;
    private isEnabled = false;
    private selectedCell: { row: number; col: number } | null = null;
    private hideTimer?: Phaser.Time.TimerEvent;
    private isFirstHint = true;
    private idleTimer?: Phaser.Time.TimerEvent;
    private visibilityCheckTimer?: Phaser.Time.TimerEvent;
    private lastVisibleTime = 0;
    private interactionManager?: TutorialInteractionRef;
    private tutorialCount = 0;
    private tutorialIdleDelay = 3000;
    private tutorialMaxCount = -1;
    private introListener?: () => void;
    /** NONE_SELECTED 下最近一次「指空格」的格子；用于判断选格是否与手指目标一致 */
    private lastBoardHintCell: { row: number; col: number } | null = null;
    /** onDeselect 之后：下一次若仍点中 lastBoardHintCell，数字提示须延时而非立刻飞 */
    private deferNumberHintOnNextHintedCellSelect = false;

    constructor(
        scene: Scene,
        board: CrossmathBoard,
        numberPool: NumberPool,
        levelSolution: GameGrid | undefined,
        hintOrders: HintEmptyCellOrders | undefined,
        initialOrientation: 'portrait' | 'landscape'
    ) {
        this.scene = scene;
        this.board = board;
        this.numberPool = numberPool;
        this.levelSolution = levelSolution;

        if (!hintOrders || hintOrders.length === 0) {
            console.warn('【引导】未配置 hintEmptyCellOrders，引导已关闭');
            this.hintOrders = [];
            this.handPointer = new HandPointer(scene, initialOrientation);
            return;
        }

        this.hintOrders = hintOrders;
        this.isEnabled = true;
        this.handPointer = new HandPointer(scene, initialOrientation);

        void this.loadConfig();

        this.introListener = () => {
            this.scene.time.delayedCall(100, () => this.startTutorial());
        };
        EventBus.once(INTRO_COMPLETE_EVENT, this.introListener, this);

        this.startVisibilityMonitoring();
    }

    private async loadConfig(): Promise<void> {
        try {
            this.tutorialIdleDelay = await getOutputConfigValueAsync<number>('tutorialIdleDelay', 3000);
            this.tutorialMaxCount = await getOutputConfigValueAsync<number>('tutorialMaxCount', -1);
        } catch {
            /* 使用字段初始值 */
        }
    }

    private startVisibilityMonitoring(): void {
        if (!this.isEnabled) {
            return;
        }
        this.lastVisibleTime = Date.now();
        this.visibilityCheckTimer = this.scene.time.addEvent({
            delay: 1000,
            callback: () => {
                if (!this.isEnabled || this.currentState === TutorialState.COMPLETED) {
                    return;
                }
                const now = Date.now();
                if (this.handPointer.isActuallyVisible()) {
                    this.lastVisibleTime = now;
                    return;
                }
                if (now - this.lastVisibleTime > 3000) {
                    if (this.interactionManager?.getIsAnimating() || this.idleTimer) {
                        return;
                    }
                    this.lastVisibleTime = now;
                    try {
                        this.doShowHint();
                    } catch (e) {
                        this.failTutorial(e);
                    }
                }
            },
            loop: true
        });
    }

    private startTutorial(): void {
        if (!this.isEnabled) {
            return;
        }
        this.updateState(TutorialState.NONE_SELECTED);
        this.showHintForCurrentState();
    }

    private updateState(newState: TutorialState): void {
        if (this.currentState === TutorialState.COMPLETED) {
            return;
        }
        this.currentState = newState;
    }

    private showHintForCurrentState(): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED) {
            return;
        }

        if (this.tutorialMaxCount !== -1 && this.tutorialCount >= this.tutorialMaxCount) {
            this.isEnabled = false;
            this.handPointer.hide();
            return;
        }

        if (this.hideTimer) {
            this.hideTimer.destroy();
            this.hideTimer = undefined;
        }
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }

        if (this.isFirstHint) {
            this.tutorialCount++;
            this.isFirstHint = false;
            try {
                this.doShowHint();
            } catch (e) {
                this.failTutorial(e);
            }
        } else {
            this.idleTimer = this.scene.time.delayedCall(this.tutorialIdleDelay, () => {
                this.tutorialCount++;
                if (this.handPointer.getIsVisible()) {
                    this.handPointer.hide();
                    this.scene.time.delayedCall(TUTORIAL_ANIM_DEFAULTS.fadeOutMs + 50, () => {
                        try {
                            this.doShowHint();
                        } catch (e) {
                            this.failTutorial(e);
                        }
                    });
                } else {
                    try {
                        this.doShowHint();
                    } catch (e) {
                        this.failTutorial(e);
                    }
                }
            });
        }
    }

    private failTutorial(err: unknown): void {
        console.error('【引导】停止引导:', err);
        this.isEnabled = false;
        this.handPointer.hide();
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        if (this.visibilityCheckTimer) {
            this.visibilityCheckTimer.destroy();
            this.visibilityCheckTimer = undefined;
        }
    }

    private doShowHint(): void {
        switch (this.currentState) {
            case TutorialState.NONE_SELECTED:
                this.showCellHint();
                break;
            case TutorialState.CELL_SELECTED:
                this.showNumberHint(undefined);
                break;
            case TutorialState.NUMBER_SELECTED:
                this.showCellHintForNumberIfNeeded();
                break;
            default:
                break;
        }
    }

    private showCellHint(): void {
        this.deferNumberHintOnNextHintedCellSelect = false;
        const cell = pickCellForNoneSelected(this.board, this.hintOrders, Math.random);
        this.lastBoardHintCell = { row: cell.row, col: cell.col };
        const pos = this.getCellWorldPosition(cell.row, cell.col);
        this.handPointer.show(pos.x, pos.y, 'board');
        this.lastVisibleTime = Date.now();
    }

    private showCellHintForNumberIfNeeded(): void {
        if (this.selectedCell === null || this.levelSolution === undefined) {
            return;
        }
        // 预留：若未来支持先选数字再选格，可在此调用 pickCellForNumberSelected
        this.showCellHint();
    }

    /**
     * @param flyFromCurrentOverride 若传入则强制是否从当前位置飞向数字块；不传则按手指是否可见决定
     */
    private showNumberHint(flyFromCurrentOverride?: boolean): void {
        if (!this.selectedCell || !this.levelSolution) {
            return;
        }
        const { row, col } = this.selectedCell;
        const correct = this.getCorrectNumberForCell(row, col);
        if (correct === null) {
            throw new Error(`【引导】无法从 solution 读取格子 [${row},${col}] 的答案`);
        }
        const fly =
            flyFromCurrentOverride !== undefined
                ? flyFromCurrentOverride
                : this.handPointer.getIsVisible();
        const block = this.numberPool.findBlockByNumber(correct);
        if (!block) {
            const avail = this.numberPool.getAvailableNumbers();
            if (avail.length === 0) {
                throw new Error('【引导】数字池无可用数字可提示');
            }
            const fallback = avail[0];
            const fb = this.numberPool.findBlockByNumber(fallback);
            if (!fb) {
                throw new Error('【引导】无法定位数字池方块');
            }
            const b = fb.background.getBounds();
            this.handPointer.show(b.centerX, b.centerY, 'numberPool', {
                flyFromCurrent: fly
            });
            this.lastVisibleTime = Date.now();
            return;
        }
        const bounds = block.background.getBounds();
        this.handPointer.show(bounds.centerX, bounds.centerY, 'numberPool', {
            flyFromCurrent: fly
        });
        this.lastVisibleTime = Date.now();
    }

    private getCorrectNumberForCell(row: number, col: number): number | null {
        if (!this.levelSolution?.[row]?.[col]) {
            return null;
        }
        const value = this.levelSolution[row][col];
        if (typeof value === 'number' && value > 0) {
            return value;
        }
        if (typeof value === 'string' && !Number.isNaN(Number(value)) && Number(value) > 0) {
            return Number(value);
        }
        return null;
    }

    private getCellWorldPosition(row: number, col: number): { x: number; y: number } {
        const bg = this.board.getCellBackground(row, col);
        if (bg) {
            const b = bg.getBounds();
            return { x: b.centerX, y: b.centerY };
        }
        const boardPosition = this.board.getPosition();
        const cellSize = this.board.getCellSize();
        const borderWidth = 2;
        const actualCellSize = cellSize - borderWidth;
        const x = boardPosition.x + col * actualCellSize + borderWidth + actualCellSize / 2;
        const y = boardPosition.y + row * actualCellSize + borderWidth + actualCellSize / 2;
        return { x, y };
    }

    /**
     * 已选格后点击数字池：立刻淡出手指，不等待填入飞行动画结束。
     */
    public onNumberBlockClicked(): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED) {
            return;
        }
        if (this.hideTimer) {
            this.hideTimer.destroy();
            this.hideTimer = undefined;
        }
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        this.handPointer.hide();
        this.lastVisibleTime = Date.now();
    }

    public onCellSelected(row: number, col: number): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED || this.interactionManager?.getIsAnimating()) {
            return;
        }
        this.selectedCell = { row, col };
        if (this.hideTimer) {
            this.hideTimer.destroy();
            this.hideTimer = undefined;
        }
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        this.lastVisibleTime = Date.now();
        this.updateState(TutorialState.CELL_SELECTED);

        const clickedMatchesBoardHint =
            this.lastBoardHintCell !== null &&
            this.lastBoardHintCell.row === row &&
            this.lastBoardHintCell.col === col;

        if (clickedMatchesBoardHint) {
            if (this.deferNumberHintOnNextHintedCellSelect) {
                this.deferNumberHintOnNextHintedCellSelect = false;
                this.handPointer.hide();
                this.idleTimer = this.scene.time.delayedCall(this.tutorialIdleDelay, () => {
                    this.idleTimer = undefined;
                    try {
                        this.showNumberHint(false);
                    } catch (e) {
                        this.failTutorial(e);
                    }
                });
            } else {
                try {
                    this.showNumberHint();
                } catch (e) {
                    this.failTutorial(e);
                }
            }
            return;
        }

        this.deferNumberHintOnNextHintedCellSelect = false;
        this.handPointer.hide();
        this.idleTimer = this.scene.time.delayedCall(this.tutorialIdleDelay, () => {
            this.idleTimer = undefined;
            try {
                this.showNumberHint(false);
            } catch (e) {
                this.failTutorial(e);
            }
        });
    }

    public onDeselect(): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED || this.interactionManager?.getIsAnimating()) {
            return;
        }
        this.selectedCell = null;
        this.handPointer.hide();
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        this.lastVisibleTime = Date.now();
        this.deferNumberHintOnNextHintedCellSelect = true;
        this.updateState(TutorialState.NONE_SELECTED);
        this.showHintForCurrentState();
    }

    public onCorrectAction(): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED || this.interactionManager?.getIsAnimating()) {
            return;
        }
        this.handPointer.hide();
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        this.selectedCell = null;
        this.lastVisibleTime = Date.now();
        this.updateState(TutorialState.NONE_SELECTED);
        this.showHintForCurrentState();
    }

    /**
     * 答错后格子选中已被清除，回到「先指空格」；并短暂提示正确答案数字（若可取得）
     */
    public onAfterWrongAnswer(row: number, col: number): void {
        if (!this.isEnabled || this.currentState === TutorialState.COMPLETED) {
            return;
        }
        this.selectedCell = null;
        this.updateState(TutorialState.NONE_SELECTED);
        this.handPointer.hide();
        if (this.idleTimer) {
            this.idleTimer.destroy();
            this.idleTimer = undefined;
        }
        this.lastVisibleTime = Date.now();

        if (this.board.isCellFilled(row, col)) {
            this.showHintForCurrentState();
            return;
        }
        const correct = this.getCorrectNumberForCell(row, col);
        if (correct === null) {
            this.showHintForCurrentState();
            return;
        }
        const block = this.numberPool.findBlockByNumber(correct);
        if (!block) {
            this.showHintForCurrentState();
            return;
        }
        try {
            const bounds = block.background.getBounds();
            this.handPointer.show(bounds.centerX, bounds.centerY, 'numberPool');
        } catch {
            /* ignore */
        }
        this.scene.time.delayedCall(Math.max(this.tutorialIdleDelay, 1500), () => {
            if (!this.isEnabled) {
                return;
            }
            this.handPointer.hide();
            this.showHintForCurrentState();
        });
    }

    public setInteractionManager(im: TutorialInteractionRef): void {
        this.interactionManager = im;
    }

    public handleOrientationChange(orientation: 'portrait' | 'landscape'): void {
        if (this.handPointer.getIsVisible()) {
            this.handPointer.hide();
        }
        this.handPointer.updateOrientation(orientation);
        if (this.isEnabled && this.currentState !== TutorialState.COMPLETED) {
            this.scene.time.delayedCall(TUTORIAL_ANIM_DEFAULTS.fadeOutMs + 50, () => {
                try {
                    this.doShowHint();
                } catch (e) {
                    this.failTutorial(e);
                }
            });
        }
    }

    public destroy(): void {
        if (this.introListener) {
            EventBus.off(INTRO_COMPLETE_EVENT, this.introListener, this);
        }
        if (this.hideTimer) {
            this.hideTimer.destroy();
        }
        if (this.idleTimer) {
            this.idleTimer.destroy();
        }
        if (this.visibilityCheckTimer) {
            this.visibilityCheckTimer.destroy();
        }
        this.handPointer.destroy();
    }
}
