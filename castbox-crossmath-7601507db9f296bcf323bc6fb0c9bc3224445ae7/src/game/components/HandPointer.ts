import { Scene } from 'phaser';
import { getOutputConfigValueAsync } from '../../utils/outputConfigLoader';
import { TUTORIAL_ANIM_DEFAULTS } from '../config/tutorialConfig';

export type TutorialTargetKind = 'board' | 'numberPool';

type Ori = 'portrait' | 'landscape';

type Offset2 = { x: number; y: number };

interface TargetOffsetsBranch {
    board: Offset2;
    numberPool: Offset2;
}

interface LoadedTutorialVisuals {
    pointerPortrait: number;
    pointerLandscape: number;
    fingerScale: number;
    pivot: Offset2;
    shadowOff: Offset2;
    rotRestDeg: number;
    rotPeakDeg: number;
    offsets: {
        portrait: TargetOffsetsBranch;
        landscape: TargetOffsetsBranch;
    };
}

function clampPivot(n: number): number {
    return Math.max(-0.5, Math.min(0.5, n));
}

function parseTargetOffsets(raw: unknown): LoadedTutorialVisuals['offsets'] {
    const fallback: LoadedTutorialVisuals['offsets'] = {
        portrait: {
            board: { x: 0, y: 0 },
            numberPool: { x: 48, y: 48 }
        },
        landscape: {
            board: { x: 0, y: 0 },
            numberPool: { x: 48, y: 48 }
        }
    };
    if (!raw || typeof raw !== 'object') {
        return fallback;
    }
    const o = raw as Record<string, unknown>;
    const readBranch = (b: unknown): TargetOffsetsBranch | null => {
        if (!b || typeof b !== 'object') {
            return null;
        }
        const x = b as Record<string, unknown>;
        const board = x.board as Record<string, unknown> | undefined;
        const np = x.numberPool as Record<string, unknown> | undefined;
        if (!board || !np) {
            return null;
        }
        return {
            board: { x: Number(board.x) || 0, y: Number(board.y) || 0 },
            numberPool: { x: Number(np.x) || 0, y: Number(np.y) || 0 }
        };
    };
    const p = readBranch(o.portrait);
    const l = readBranch(o.landscape);
    const flat = readBranch(raw);
    if (p && l) {
        return { portrait: p, landscape: l };
    }
    if (flat) {
        return { portrait: flat, landscape: { ...flat } };
    }
    return fallback;
}

/**
 * 引导手指：视觉参数全部来自 output-config tutorial*（见 _description）
 */
export class HandPointer {
    private scene: Scene;
    private sprite: Phaser.GameObjects.Sprite | null = null;
    private shadow: Phaser.GameObjects.Sprite | null = null;
    private pointerTween: Phaser.Tweens.Tween | null = null;
    private shadowTween: Phaser.Tweens.Tween | null = null;
    private fadeInTween: Phaser.Tweens.Tween | null = null;
    private fadeOutTween: Phaser.Tweens.Tween | null = null;
    private moveFlyTweens: Phaser.Tweens.Tween[] = [];
    private isVisible = false;
    private currentOrientation: Ori;
    private visuals: LoadedTutorialVisuals;

    constructor(scene: Scene, initialOrientation: Ori) {
        this.scene = scene;
        this.currentOrientation = initialOrientation;
        this.visuals = HandPointer.defaultVisuals();
        this.createPointer();
        void this.reloadConfigFromOutput();
    }

    private static defaultVisuals(): LoadedTutorialVisuals {
        return {
            pointerPortrait: 0.5,
            pointerLandscape: 0.3,
            fingerScale: 1,
            pivot: { x: 0, y: 0 },
            shadowOff: { x: 50, y: 5 },
            rotRestDeg: 30,
            rotPeakDeg: 45,
            offsets: parseTargetOffsets(null)
        };
    }

    public async reloadConfigFromOutput(): Promise<void> {
        try {
            const [
                idleIgnored,
                pointerScale,
                fingerScale,
                pivot,
                shadowOff,
                rot,
                offsetsRaw
            ] = await Promise.all([
                getOutputConfigValueAsync('tutorialIdleDelay', 3000),
                getOutputConfigValueAsync('tutorialPointerScale', {
                    portrait: 0.5,
                    landscape: 0.3
                }),
                getOutputConfigValueAsync('tutorialFingerScale', 1),
                getOutputConfigValueAsync('tutorialFingerPivotOffset', { x: 0, y: 0 }),
                getOutputConfigValueAsync('tutorialFingerShadowOffset', { x: 50, y: 5 }),
                getOutputConfigValueAsync('tutorialFingerRotationDeg', { rest: 30, peak: 45 }),
                getOutputConfigValueAsync('tutorialTargetOffsets', null)
            ]);
            void idleIgnored;
            this.visuals.pointerPortrait = Number(pointerScale?.portrait) || 0.5;
            this.visuals.pointerLandscape = Number(pointerScale?.landscape) || 0.3;
            this.visuals.fingerScale = Math.max(0.01, Number(fingerScale) || 1);
            this.visuals.pivot = {
                x: clampPivot(Number(pivot?.x) || 0),
                y: clampPivot(Number(pivot?.y) || 0)
            };
            this.visuals.shadowOff = {
                x: Number(shadowOff?.x) ?? 50,
                y: Number(shadowOff?.y) ?? 5
            };
            const r0 = Number(rot?.rest);
            const r1 = Number(rot?.peak);
            this.visuals.rotRestDeg = Number.isFinite(r0) ? r0 : 30;
            this.visuals.rotPeakDeg = Number.isFinite(r1) ? r1 : 45;
            this.visuals.offsets = parseTargetOffsets(offsetsRaw);
            this.applyOriginAndScales();
            if (this.isVisible) {
                this.stopMoveFly();
                this.stopPointerAnimation();
                this.startPointerAnimation();
            }
        } catch {
            /* 保持 defaultVisuals */
        }
    }

    private getBaseScale(): number {
        const p = this.currentOrientation === 'portrait' ? this.visuals.pointerPortrait : this.visuals.pointerLandscape;
        return p * this.visuals.fingerScale;
    }

    private applyOriginAndScales(): void {
        if (!this.sprite || !this.shadow) {
            return;
        }
        const ox = 0.5 + this.visuals.pivot.x;
        const oy = 0.5 + this.visuals.pivot.y;
        this.sprite.setOrigin(ox, oy);
        this.shadow.setOrigin(ox, oy);
        const s = this.getBaseScale();
        this.sprite.setScale(s);
        this.shadow.setScale(s);
    }

    private createPointer(): void {
        this.shadow = this.scene.add.sprite(0, 0, 'finger');
        this.shadow.setTint(0x000000);
        this.shadow.setAlpha(0.3);
        this.shadow.setDepth(199999);
        this.shadow.setVisible(false);

        this.sprite = this.scene.add.sprite(0, 0, 'finger');
        this.sprite.setAlpha(1);
        this.sprite.setDepth(200000);
        this.sprite.setVisible(false);

        this.applyOriginAndScales();
    }

    private getOffsetFor(kind: TutorialTargetKind): Offset2 {
        const branch = this.visuals.offsets[this.currentOrientation];
        return kind === 'board' ? { ...branch.board } : { ...branch.numberPool };
    }

    /**
     * 显示或更新位置（已显示时重定位并重开摆动）
     * @param options.flyFromCurrent 已显示时 true：平滑飞到新目标（如棋盘→数字池）；false：立刻跳变
     */
    public show(
        x: number,
        y: number,
        targetKind: TutorialTargetKind = 'board',
        options?: { flyFromCurrent?: boolean }
    ): void {
        if (!this.sprite || !this.shadow) {
            return;
        }

        const off = this.getOffsetFor(targetKind);
        const finalX = x + off.x;
        const finalY = y + off.y;
        const sx = finalX + this.visuals.shadowOff.x;
        const sy = finalY + this.visuals.shadowOff.y;

        if (this.isVisible) {
            this.stopFadeAnimations();
            this.sprite.setAlpha(1);
            this.shadow.setAlpha(0.3);
            this.stopPointerAnimation();
            this.stopMoveFly();

            if (options?.flyFromCurrent) {
                const d = TUTORIAL_ANIM_DEFAULTS.flyToTargetMs;
                const ease = 'Sine.easeInOut';
                let done = 0;
                const finish = (): void => {
                    if (++done < 2) {
                        return;
                    }
                    this.moveFlyTweens = [];
                    this.startPointerAnimation();
                };
                this.moveFlyTweens = [
                    this.scene.tweens.add({
                        targets: this.sprite,
                        x: finalX,
                        y: finalY,
                        duration: d,
                        ease,
                        onComplete: finish
                    }),
                    this.scene.tweens.add({
                        targets: this.shadow,
                        x: sx,
                        y: sy,
                        duration: d,
                        ease,
                        onComplete: finish
                    })
                ];
                return;
            }

            this.sprite.setPosition(finalX, finalY);
            this.shadow.setPosition(sx, sy);
            this.startPointerAnimation();
            return;
        }

        this.stopFadeAnimations();
        this.stopMoveFly();
        this.sprite.setPosition(finalX, finalY);
        this.shadow.setPosition(sx, sy);
        this.sprite.setAlpha(0);
        this.shadow.setAlpha(0);
        this.sprite.setVisible(true);
        this.shadow.setVisible(true);
        this.isVisible = true;

        const alphaSprite = 1;
        const alphaShadow = 0.3;

        this.fadeInTween = this.scene.tweens.add({
            targets: [this.sprite, this.shadow],
            alpha: {
                from: 0,
                to: (target: Phaser.GameObjects.Sprite) => (target === this.sprite ? alphaSprite : alphaShadow)
            },
            duration: TUTORIAL_ANIM_DEFAULTS.fadeInMs,
            ease: 'Sine.easeOut',
            onComplete: () => {
                this.startPointerAnimation();
            }
        });
    }

    public hide(): void {
        if (!this.sprite || !this.shadow || !this.isVisible) {
            return;
        }
        this.stopFadeAnimations();
        this.stopMoveFly();
        this.stopPointerAnimation();
        this.fadeOutTween = this.scene.tweens.add({
            targets: [this.sprite, this.shadow],
            alpha: 0,
            duration: TUTORIAL_ANIM_DEFAULTS.fadeOutMs,
            ease: 'Sine.easeIn',
            onComplete: () => {
                this.sprite?.setVisible(false);
                this.shadow?.setVisible(false);
                this.isVisible = false;
            }
        });
    }

    private rotationRangeRad(): { from: number; to: number } {
        const r = Math.min(this.visuals.rotRestDeg, this.visuals.rotPeakDeg);
        const p = Math.max(this.visuals.rotRestDeg, this.visuals.rotPeakDeg);
        // 设计稿逆时针为正：Phaser 中顺时针为正，取负角
        return {
            from: Phaser.Math.DegToRad(-r),
            to: Phaser.Math.DegToRad(-p)
        };
    }

    private startPointerAnimation(): void {
        if (!this.sprite || !this.shadow || this.pointerTween) {
            return;
        }
        const base = this.getBaseScale();
        const { from, to } = this.rotationRangeRad();
        this.sprite.setRotation(from);
        this.shadow.setRotation(from);
        this.sprite.setScale(base);
        this.shadow.setScale(base);

        const swingUp = base * 1.2;

        this.pointerTween = this.scene.tweens.add({
            targets: this.sprite,
            rotation: to,
            scale: swingUp,
            duration: TUTORIAL_ANIM_DEFAULTS.swingHalfDurationMs,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });

        this.shadowTween = this.scene.tweens.add({
            targets: this.shadow,
            rotation: to,
            scale: swingUp,
            duration: TUTORIAL_ANIM_DEFAULTS.swingHalfDurationMs,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });
    }

    private stopPointerAnimation(): void {
        if (this.pointerTween) {
            this.pointerTween.stop();
            this.pointerTween = null;
        }
        if (this.shadowTween) {
            this.shadowTween.stop();
            this.shadowTween = null;
        }
        const base = this.getBaseScale();
        if (this.sprite) {
            this.sprite.setRotation(0);
            this.sprite.setScale(base);
        }
        if (this.shadow) {
            this.shadow.setRotation(0);
            this.shadow.setScale(base);
        }
    }

    private stopFadeAnimations(): void {
        if (this.fadeInTween) {
            this.fadeInTween.stop();
            this.fadeInTween = null;
        }
        if (this.fadeOutTween) {
            this.fadeOutTween.stop();
            this.fadeOutTween = null;
        }
    }

    private stopMoveFly(): void {
        for (const t of this.moveFlyTweens) {
            t.stop();
        }
        this.moveFlyTweens = [];
    }

    public updatePosition(x: number, y: number, targetKind: TutorialTargetKind = 'board'): void {
        if (!this.sprite || !this.shadow || !this.isVisible) {
            return;
        }
        const off = this.getOffsetFor(targetKind);
        const finalX = x + off.x;
        const finalY = y + off.y;
        this.sprite.setPosition(finalX, finalY);
        this.shadow.setPosition(finalX + this.visuals.shadowOff.x, finalY + this.visuals.shadowOff.y);
    }

    public updateOrientation(orientation: Ori): void {
        this.currentOrientation = orientation;
        this.applyOriginAndScales();
        void this.reloadConfigFromOutput();
    }

    public getIsVisible(): boolean {
        return this.isVisible;
    }

    public isActuallyVisible(): boolean {
        if (!this.sprite || !this.isVisible) {
            return false;
        }
        return this.sprite.alpha > 0.1 && this.sprite.visible;
    }

    public destroy(): void {
        this.stopPointerAnimation();
        this.stopFadeAnimations();
        this.stopMoveFly();
        this.sprite?.destroy();
        this.shadow?.destroy();
        this.sprite = null;
        this.shadow = null;
    }
}
