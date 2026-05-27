/**
 * SudokuBoard 错误动画处理
 * 从 SudokuBoard.ts 拆分出来
 */

import { Scene } from 'phaser';
import { NumberSprite } from './NumberSprite';
import { NumberState } from '../managers/AssetManager';
import {
  CellErrorAnimationOptions,
  CellErrorAnimationHandle,
  DEFAULT_CELL_ERROR_ANIMATION_CONFIG,
  CELL_VALUE_MIN,
  CELL_VALUE_MAX,
  TweenLike,
  CellView,
  BoardMetrics
} from './SudokuBoardTypes';

export class SudokuBoardErrorAnimation {
  /**
   * 播放单元格错误动画
   */
  static playCellErrorAnimation(
    scene: Scene,
    row: number,
    col: number,
    cellView: CellView,
    metrics: BoardMetrics,
    depth: number,
    attemptedValue: number | undefined,
    options: Partial<CellErrorAnimationOptions> = {},
    cancelAnimation: (row: number, col: number) => void,
    stopTweenCollection: (collection: TweenLike[]) => void,
    cancelTimers: (timers: Phaser.Time.TimerEvent[]) => void,
    resetCellVisualAfterError: (row: number, col: number, tempSprite?: NumberSprite | null) => void,
    fitNumberSpriteToCell: (view: CellView, spriteOverride?: NumberSprite) => void,
    cellErrorAnimations: Map<string, CellErrorAnimationHandle>,
    getCellAnimationKey: (row: number, col: number) => string
  ): Promise<void> {
    const config: CellErrorAnimationOptions = {
      ...DEFAULT_CELL_ERROR_ANIMATION_CONFIG,
      ...options
    };

    const animationKey = getCellAnimationKey(row, col);
    const attemptedNumberValid =
      attemptedValue !== undefined &&
      attemptedValue >= CELL_VALUE_MIN &&
      attemptedValue <= CELL_VALUE_MAX;

    cancelAnimation(row, col);

    return new Promise(resolve => {
      const tweens: TweenLike[] = [];
      const timers: Phaser.Time.TimerEvent[] = [];
      let finished = false;

      let sprite = cellView.numberSprite ?? null;
      let tempSprite: NumberSprite | null = null;

      if (!sprite && attemptedNumberValid) {
        tempSprite = new NumberSprite(
          scene,
          metrics.cellSize.width / 2,
          metrics.cellSize.height / 2,
          {
            number: attemptedValue!,
            initialState: NumberState.DEFAULT,
            interactive: false,
            depth: depth + 6
          }
        );
        tempSprite.setAlpha(0);
        cellView.container.add(tempSprite);
        fitNumberSpriteToCell(cellView, tempSprite);
        sprite = tempSprite;
      }

      if (!sprite) {
        resolve();
        return;
      }

      const originalDepth = sprite.depth ?? 0;
      const originalX = sprite.x;
      const originalY = sprite.y;
      const baseScaleX = sprite.scaleX || 1;
      const baseScaleY = sprite.scaleY || 1;
      const targetScaleX = baseScaleX * config.scaleMultiplier;
      const targetScaleY = baseScaleY * config.scaleMultiplier;
      const amplitude = metrics.cellSize.width * config.shakeOffsetRatio;
      const rotationAmplitude = Phaser.Math.DEG_TO_RAD * config.shakeRotationDeg;
      const background = cellView.background;
      const originalBackgroundColor = background.fillColor;
      const originalBackgroundAlpha = background.fillAlpha;
      const targetBackgroundColor = 0xff6276;
      const startColor = Phaser.Display.Color.IntegerToColor(originalBackgroundColor);
      const endColor = Phaser.Display.Color.IntegerToColor(targetBackgroundColor);
      const highlightAlpha = Phaser.Math.Clamp(config.backgroundHighlightAlpha, 0, 1);

      const stopAll = (): void => {
        stopTweenCollection(tweens);
        cancelTimers(timers);
      };

      const restoreVisual = (): void => {
        if (sprite && !(sprite as any).destroyed) {
          sprite.setDepth(originalDepth);
          sprite.setRotation(0);
        }
        resetCellVisualAfterError(row, col, tempSprite);
      };

      const handle: CellErrorAnimationHandle = {
        tweens,
        timers,
        resolve,
        tempSprite,
        restore: () => {
          finished = true;
          stopAll();
          restoreVisual();
        }
      };

      cellErrorAnimations.set(animationKey, handle);

      sprite.setNumberStateSimple(NumberState.ERROR);
      sprite.setAlpha(1);
      sprite.setPosition(originalX, originalY);
      sprite.setScale(baseScaleX, baseScaleY);
      sprite.setRotation(0);
      sprite.setDepth(depth + 50);

      const cleanup = (): void => {
        if (finished) {
          return;
        }
        finished = true;
        stopAll();

        const restoreTimer = scene.time.delayedCall(
          Math.max(60, Math.min(140, config.fadeOutDuration * 0.3)),
          () => {
            restoreVisual();
            cellErrorAnimations.delete(animationKey);
            resolve();
          }
        );
        timers.push(restoreTimer);
      };

      const startScaleDown = (): void => {
        if (finished) {
          return;
        }
        const tween = scene.tweens.add({
          targets: sprite,
          scaleX: baseScaleX,
          scaleY: baseScaleY,
          duration: config.scaleDownDuration,
          ease: config.scaleDownEase,
          onComplete: () => {
            if (finished) {
              return;
            }
            const fadeTween = scene.tweens.add({
              targets: sprite,
              alpha: 0,
              duration: config.fadeOutDuration,
              ease: config.fadeOutEase,
              onComplete: cleanup
            });
            tweens.push(fadeTween);
          }
        });
        tweens.push(tween);
      };

      const startScaleUp = (): void => {
        if (finished) {
          return;
        }
        const tween = scene.tweens.add({
          targets: sprite,
          scaleX: targetScaleX,
          scaleY: targetScaleY,
          duration: config.scaleUpDuration,
          ease: config.scaleUpEase,
          onComplete: startScaleDown
        });
        tweens.push(tween);
      };

      const startSequenceTimer = scene.time.delayedCall(
        config.colorTransitionDuration,
        startScaleUp
      );
      timers.push(startSequenceTimer);

      const shakeTween = scene.tweens.addCounter({
        from: 0,
        to: Math.PI * 2 * config.shakeCycles,
        duration: Math.max(1, config.shakeStepDuration * config.shakeCycles * 2),
        ease: 'Linear',
        paused: true,
        onUpdate: tween => {
          const value = tween.getValue();
          const offset = Math.sin(value);
          sprite.x = originalX + offset * amplitude;
          sprite.rotation = offset * rotationAmplitude;
        },
        onComplete: () => {
          sprite.setPosition(originalX, originalY);
          sprite.setRotation(0);
        }
      });
      tweens.push(shakeTween);

      const shakeStartTimer = scene.time.delayedCall(config.colorTransitionDuration, () => {
        if (!finished) {
          shakeTween.play(true);
        }
      });
      timers.push(shakeStartTimer);

      const tintInTween = scene.tweens.addCounter({
        from: 0,
        to: 100,
        duration: config.backgroundTintInDuration,
        ease: 'Sine.easeOut',
        onUpdate: tween => {
          const value = tween.getValue();
          const colorValue = Phaser.Display.Color.Interpolate.ColorWithColor(startColor, endColor, 100, value);
          const color = Phaser.Display.Color.GetColor(colorValue.r, colorValue.g, colorValue.b);
          const alpha = Phaser.Math.Linear(originalBackgroundAlpha, highlightAlpha, value / 100);
          background.setFillStyle(color, alpha);
        }
      });
      tweens.push(tintInTween);

      const tintOutDelay =
        config.colorTransitionDuration + config.scaleUpDuration + config.scaleDownDuration;
      const tintOutTimer = scene.time.delayedCall(tintOutDelay, () => {
        if (finished) {
          return;
        }
        const tintOutTween = scene.tweens.addCounter({
          from: 100,
          to: 0,
          duration: config.backgroundTintOutDuration,
          ease: 'Sine.easeIn',
          onUpdate: tween => {
            const value = tween.getValue();
            const colorValue = Phaser.Display.Color.Interpolate.ColorWithColor(startColor, endColor, 100, value);
            const color = Phaser.Display.Color.GetColor(colorValue.r, colorValue.g, colorValue.b);
            const alpha = Phaser.Math.Linear(originalBackgroundAlpha, highlightAlpha, value / 100);
            background.setFillStyle(color, alpha);
          }
        });
        tweens.push(tintOutTween);
      });
      timers.push(tintOutTimer);
    });
  }

  /**
   * 停止Tween集合
   */
  static stopTweenCollection(collection: TweenLike[]): void {
    for (const tween of collection) {
      SudokuBoardErrorAnimation.stopTweenLike(tween);
    }
    collection.length = 0;
  }

  /**
   * 取消定时器集合
   */
  static cancelTimers(timers: Phaser.Time.TimerEvent[]): void {
    for (const timer of timers) {
      if (timer) {
        timer.remove(false);
      }
    }
    timers.length = 0;
  }

  /**
   * 停止单个Tween
   */
  static stopTweenLike(tween?: TweenLike | null): void {
    if (!tween) {
      return;
    }

    if (typeof (tween as any).stop === 'function') {
      (tween as any).stop();
    }
    if (typeof (tween as any).remove === 'function') {
      (tween as any).remove();
    } else if (typeof (tween as any).destroy === 'function') {
      (tween as any).destroy();
    }
  }
}
