import { AssetKeys } from '@/constants/assets';
import { Colors } from '@/constants/stats';
import Bottle from './bottle';
import { ResponsiveHelper, LayoutConfig } from '@/constants/layout';
import { EventBus } from '@/game/EventBus';

// 引导手指动画节奏设置
const GUIDE_PRESS_TIMING = {
  prePress: 120,
  press: 180,
  hold: 60,
  release: 160,
  rest: 480
} as const;

const GUIDE_PRESS_STYLE = {
  yOffset: 10,
  scaleXFactor: 0.94,
  scaleYFactor: 0.86,
  angleOffset: 5
} as const;

type GuidePhase = 'idle' | 'source' | 'target';

// 引导配置接口
interface GuideConfig {
  fingerOffset: { x: number; y: number };
  circleScale: { min: number; max: number };
  animationDuration: number;
  idleTimeout: number;
}

export class GuideSystem {
  private scene: Phaser.Scene;
  private config: GuideConfig;
  private finger: Phaser.GameObjects.Image | null = null;
  private clickCircle: Phaser.GameObjects.Image | null = null;
  private idleTimer: Phaser.Time.TimerEvent | null = null;
  private fingerTween: Phaser.Tweens.Tween | null = null;
  private circleTween: Phaser.Tweens.Tween | null = null;
  private bottleScaleExpandTween: Phaser.Tweens.Tween | null = null;  // 瓶子放大动画
  private bottleScaleShrinkTween: Phaser.Tweens.Tween | null = null;  // 瓶子缩小动画
  private scaleBottle: Bottle | null = null;  // 用于缩放的副本瓶子
  private originalBottle: Bottle | null = null;  // 原始瓶子（被隐藏）
  private fingerRestState = { y: 0, scaleX: 0.5, scaleY: 0.5, angle: 0 };
  private circleRestState = { scaleX: 1, scaleY: 1, alpha: 1 };
  private bottleOriginalScale: { scaleX: number; scaleY: number } | null = null;  // 瓶子原始缩放值
  private bottleOriginalPosition: { x: number; y: number } | null = null;  // 瓶子原始位置（用于中心缩放）
  private bottleOriginalSize: { width: number; height: number } | null = null;  // 瓶子原始尺寸（用于遮罩同步）
  private fingerLoopEvent: Phaser.Time.TimerEvent | null = null;
  private circleLoopEvent: Phaser.Time.TimerEvent | null = null;
  private fingerTimers: Phaser.Time.TimerEvent[] = [];
  private circleTimers: Phaser.Time.TimerEvent[] = [];
  private guidePhase: GuidePhase = 'idle';
  private currentGuideMove: { sourceId: string | null; targetId: string | null } = { sourceId: null, targetId: null };
  private awaitingGuideFollowUp: boolean = false;
  private followUpTimer: Phaser.Time.TimerEvent | null = null;
  private bottles: Bottle[] = [];
  private isVisible: boolean = false;
  gameStarted: boolean = false;  // 改为public以便外部访问
  private pickedBottle: Bottle | null = null;
  private currentGuideBottleId: string | null = null;
  private popupActive: boolean = false;  // 新增：跟踪弹窗是否正在显示

  constructor(scene: Phaser.Scene, bottles: Bottle[], config?: Partial<GuideConfig>) {
    this.scene = scene;
    this.bottles = bottles;
    // 使用动态配置
    const dynamicConfig = ResponsiveHelper.getGuideConfig(scene.scale.gameSize);
    this.config = { ...dynamicConfig, ...config };
    this.init();
  }

  private init(): void {
    // 创建引导手指 - 设置origin为左上角，scale为0.5
    this.finger = this.scene.add.image(0, 0, AssetKeys.UI_FINGER)
      .setOrigin(0.1, 0.2)
      .setScale(0.5)
      .setDepth(1000)
      .setVisible(false);

    // 创建点击圆圈
    this.clickCircle = this.scene.add.image(0, 0, AssetKeys.UI_CLICK_CIRCLE)
      .setOrigin(0.5, 0.5)
      .setScale(1)
      .setDepth(999)
      .setAlpha(0)
      .setVisible(false);
  }

  /**
   * 显示引导在指定瓶子位置
   */
  showGuideAt(bottleId: string, options?: { transition?: boolean }): void {
    console.log('【调试日志】showGuideAt 被调用', { bottleId, options, gameStarted: this.gameStarted });
    const bottle = this.bottles.find(b => b.id === bottleId);
    if (!bottle) {
      console.warn(`Bottle with id ${bottleId} not found`);
      return;
    }

    // 如果已经在显示同一个瓶子的引导且不需要过渡，不重复创建
    if (!options?.transition && this.isVisible && this.currentGuideBottleId === bottleId) {
      return;
    }

    // 保存之前的瓶子ID（用于切换时重置）
    const previousBottleId = this.currentGuideBottleId;

    // 如果切换到了不同的瓶子，先重置之前瓶子的缩放状态
    if (this.isVisible && previousBottleId && previousBottleId !== bottleId) {
      this.resetBottleScale();
    }

    this.currentGuideBottleId = bottleId;
    this.awaitingGuideFollowUp = false;
    this.clearFollowUpTimer();

    // 获取瓶子的世界坐标（考虑容器的偏移）
    const worldPos = bottle.getWorldTransformMatrix();
    const bottleWorldX = worldPos.tx;
    const bottleWorldY = worldPos.ty;

    // 使用动态配置计算引导位置
    const gameSize = this.scene.scale.gameSize;
    const guideConfig = ResponsiveHelper.getGuideConfig(gameSize);

    // 计算手指位置 - 让手指中心对准瓶子中心
    // 由于手指origin是(0,0)左上角，且现在手指在瓶子左上角
    // 说明bottleWorldX/Y可能是瓶子的左上角位置
    // 需要加上瓶子尺寸的一半来到达瓶子中心
    const fingerX = bottleWorldX + bottle.bottleWidth / 2;
    const fingerY = bottleWorldY + bottle.bottleHeight / 2;

    // 圆圈也在瓶子正中心
    const circleX = bottleWorldX + bottle.bottleWidth / 2;
    const circleY = bottleWorldY + bottle.bottleHeight / 2;

    console.log('Guide position:', { bottleId, bottleWorldX, bottleWorldY, fingerX, fingerY });

    if (options?.transition && this.isVisible && this.finger && this.clickCircle) {
      this.transitionGuideTo(fingerX, fingerY, circleX, circleY);
      this.resetIdleTimer();
      return;
    }

    if (this.isVisible) {
      this.stopAnimations(false);
      if (this.finger) {
        this.finger.setScale(this.fingerRestState.scaleX, this.fingerRestState.scaleY);
        this.finger.setAngle(this.fingerRestState.angle);
      }
      if (this.clickCircle) {
        this.clickCircle.setScale(this.circleRestState.scaleX, this.circleRestState.scaleY);
        this.clickCircle.setAlpha(this.circleRestState.alpha);
      }
    }
    this.isVisible = true;

    // 显示并定位引导元素
    if (this.finger) {
      this.finger.setPosition(fingerX, fingerY).setAlpha(0).setVisible(true);
      this.fingerRestState = {
        y: fingerY,
        scaleX: this.finger.scaleX,
        scaleY: this.finger.scaleY,
        angle: this.finger.angle
      };
      // 淡入效果
      this.scene.tweens.add({
        targets: this.finger,
        alpha: 1,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          this.startFingerAnimation();
        }
      });
    }

    if (this.clickCircle) {
      this.clickCircle.setPosition(circleX, circleY).setAlpha(0).setVisible(true);
      this.circleRestState = {
        scaleX: this.clickCircle.scaleX,
        scaleY: this.clickCircle.scaleY,
        alpha: 1
      };
      // 淡入效果
      this.scene.tweens.add({
        targets: this.clickCircle,
        alpha: 1,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          // 淡入完成后开始脉冲动画
          this.startCircleAnimation();
        }
      });
    }

    // 引导手指出现时不播放音效，避免与瓶子点击音效混淆

    // 重置空闲计时器
    this.resetIdleTimer();
  }

  private transitionGuideTo(fingerX: number, fingerY: number, circleX: number, circleY: number): void {
    if (!this.finger || !this.clickCircle) return;

    // 注意：此时 currentGuideBottleId 已经是新瓶子了，所以不需要在这里重置
    // 重置操作已经在 showGuideAt 中完成
    this.stopAnimations(false);

    // 复位到静止姿态后移动，避免动作中断
    this.finger.setY(this.fingerRestState.y);
    this.finger.setScale(this.fingerRestState.scaleX, this.fingerRestState.scaleY);
    this.finger.setAngle(this.fingerRestState.angle);
    this.clickCircle.setScale(this.circleRestState.scaleX, this.circleRestState.scaleY);
    this.clickCircle.setAlpha(this.circleRestState.alpha);

    const duration = 250;
    let pending = 2;
    const restartAnimations = () => {
      pending--;
      if (pending > 0) return;
      if (!this.finger || !this.clickCircle) return;
      this.startFingerAnimation();
      this.startCircleAnimation();
    };

    this.scene.tweens.add({
      targets: this.finger,
      x: fingerX,
      y: fingerY,
      duration,
      ease: 'Quad.easeInOut',
      onComplete: restartAnimations
    });

    this.scene.tweens.add({
      targets: this.clickCircle,
      x: circleX,
      y: circleY,
      duration,
      ease: 'Quad.easeInOut',
      onComplete: restartAnimations
    });
  }

  /**
   * 隐藏引导
   */
  hideGuide(resetState: boolean = true, clearTimer: boolean = true): void {
    if (!this.isVisible) return;

    this.isVisible = false;

    // 停止当前动画（包括瓶子缩放动画，会自动重置瓶子缩放）
    this.stopAnimations();

    this.currentGuideBottleId = null;

    // 淡出并隐藏引导元素
    if (this.finger && this.finger.visible) {
      this.scene.tweens.add({
        targets: this.finger,
        alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => {
          if (this.finger) {
            this.finger.setVisible(false);
          }
        }
      });
    }

    if (this.clickCircle && this.clickCircle.visible) {
      this.scene.tweens.add({
        targets: this.clickCircle,
        alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => {
          if (this.clickCircle) {
            this.clickCircle.setVisible(false);
          }
        }
      });
    }

    if (clearTimer) {
      // 清除空闲计时器
      this.clearIdleTimer();
    }

    if (resetState) {
      this.guidePhase = 'idle';
      this.currentGuideMove = { sourceId: null, targetId: null };
      this.awaitingGuideFollowUp = false;
      this.clearFollowUpTimer();
    }
  }

  /**
   * 玩家操作时调用，隐藏引导并重置计时器
   */
  onPlayerAction(): void {
    // 用户操作时，立即停止并重置引导缩放动画，避免与选中动画冲突
    if (this.currentGuideBottleId) {
      this.resetBottleScale();
    }

    this.gameStarted = true;
    this.resetIdleTimer();

    if (this.guidePhase === 'idle') {
      this.hideGuide();
      return;
    }

    // 玩家正在操作引导中的步骤，等待后续确认
    this.awaitingGuideFollowUp = true;
    this.clearFollowUpTimer();
    this.followUpTimer = this.scene.time.delayedCall(200, () => {
      if (!this.awaitingGuideFollowUp) return;
      this.abortGuide();
    });
  }

  /**
   * 设置当前选中的瓶子
   */
  setPickedBottle(bottle: Bottle | null): void {
    // 用户操作时，立即停止并重置引导缩放动画，避免与选中动画冲突
    if (this.currentGuideBottleId) {
      this.resetBottleScale();
    }

    this.pickedBottle = bottle;

    if (this.awaitingGuideFollowUp) {
      this.awaitingGuideFollowUp = false;
      this.clearFollowUpTimer();
    }

    if (bottle) {
      if (this.guidePhase === 'source' && this.currentGuideMove.sourceId === bottle.id) {
        const targetBottle = this.getBottleById(this.currentGuideMove.targetId);
        if (targetBottle) {
          this.showTargetGuide(targetBottle, true);
          return;
        }
      }

      // 选中了非引导瓶或无法继续，终止引导
      this.abortGuide();
      return;
    }

    // bottle === null
    if (this.guidePhase !== 'idle') {
      this.abortGuide();
    }
  }

  /**
   * 找到下一个有效的移动操作
   */
  findNextValidMove(): string | null {
    // 规则2: 如果有选中的瓶子，找到它可以倾倒的目标瓶子
    if (this.pickedBottle && !this.pickedBottle.finished && this.pickedBottle.colors.length > 0) {
      const targetBottle = this.findBestTargetForBottle(this.pickedBottle);
      if (targetBottle) {
        return targetBottle.id;
      }
      // 如果选中的瓶子没有可倾倒的目标，执行规则1
      this.pickedBottle = null;
    }

    // 规则1: 没有选中瓶子时，找一个可以倾倒的瓶子
    const sourceBottle = this.findBestSourceBottle();
    if (sourceBottle) {
      return sourceBottle.id;
    }

    return null;
  }

  /**
   * 获取下一次引导推荐的源瓶和目标瓶
   */
  private findNextGuideMove(): { source: Bottle; target: Bottle } | null {
    const sourceBottle = this.findBestSourceBottle();
    if (!sourceBottle) return null;

    const targetBottle = this.findBestTargetForBottle(sourceBottle);
    if (!targetBottle) return null;

    return { source: sourceBottle, target: targetBottle };
  }

  private showSourceGuide(sourceBottle: Bottle, targetBottle: Bottle): void {
    this.currentGuideMove = { sourceId: sourceBottle.id, targetId: targetBottle.id };
    this.guidePhase = 'source';
    this.showGuideAt(sourceBottle.id);
  }

  private showTargetGuide(targetBottle: Bottle, useTransition: boolean = false): void {
    this.guidePhase = 'target';
    this.showGuideAt(targetBottle.id, { transition: useTransition });
  }

  private getBottleById(id: string | null): Bottle | null {
    if (!id) return null;
    return this.bottles.find(bottle => bottle.id === id) ?? null;
  }

  /**
   * 检查瓶子是否已经是纯色（所有液体都是同一种颜色）
   */
  private isBottlePureColor(bottle: Bottle): boolean {
    if (bottle.colors.length === 0) {
      return true; // 空瓶也算纯色
    }
    if (bottle.colors.length === 1) {
      return true; // 只有一个颜色，肯定是纯色
    }
    // 检查所有颜色是否相同
    const firstColor = bottle.colors[0];
    return bottle.colors.every(color => color === firstColor);
  }

  /**
   * 检查操作是否会完成目标瓶子（装满同色）
   */
  private willCompleteTarget(source: Bottle, target: Bottle): boolean {
    const topColor = source.colors[0];
    const targetColorCount = target.colors.filter(c => c === topColor).length;
    
    // 计算源瓶子顶部连续相同颜色的数量
    let sourceTopCount = 0;
    for (const color of source.colors) {
      if (color === topColor) {
        sourceTopCount++;
      } else {
        break;
      }
    }
    
    // 计算倾倒后目标瓶子的颜色数量
    const afterPourTargetCount = targetColorCount + sourceTopCount;
    
    return afterPourTargetCount === target.maxColors;
  }

  /**
   * 找到最佳的源瓶子（可以倾倒的瓶子）
   */
  private findBestSourceBottle(): Bottle | null {
    let bestBottle: Bottle | null = null;
    let bestPriority = -1;

    for (const sourceBottle of this.bottles) {
      // 跳过空瓶子或已完成的瓶子
      if (sourceBottle.colors.length === 0 || sourceBottle.finished) {
        continue;
      }

      // 找到这个瓶子的最佳目标
      const targetBottle = this.findBestTargetForBottle(sourceBottle);
      if (!targetBottle) continue;

      // 排除规则：如果源瓶子已经是纯色，除非这个操作会完成目标瓶子，否则跳过
      if (this.isBottlePureColor(sourceBottle)) {
        // 如果不会完成目标瓶子，跳过这个源瓶子
        if (!this.willCompleteTarget(sourceBottle, targetBottle)) {
          continue;
        }
      }

      // 计算优先级
      const priority = this.calculateMovePriority(sourceBottle, targetBottle);
      if (priority > bestPriority) {
        bestPriority = priority;
        bestBottle = sourceBottle;
      }
    }

    return bestBottle;
  }

  /**
   * 为指定的源瓶子找到最佳目标瓶子
   */
  private findBestTargetForBottle(sourceBottle: Bottle): Bottle | null {
    let bestTarget: Bottle | null = null;
    let bestPriority = -1;

    for (const targetBottle of this.bottles) {
      if (targetBottle.id === sourceBottle.id) continue;

      // 检查是否可以倾倒
      if (!this.canPour(sourceBottle, targetBottle)) continue;

      // 计算优先级
      const priority = this.calculateMovePriority(sourceBottle, targetBottle);
      if (priority > bestPriority) {
        bestPriority = priority;
        bestTarget = targetBottle;
      }
    }

    return bestTarget;
  }

  /**
   * 计算移动的优先级
   * 优先级顺序：
   * 1. 能使瓶子完成的操作（瓶子装满同色）- 10000
   * 2. 能使瓶子倒入后倒入的瓶子均为同色液体（不需要装满）- 5000
   * 3. 能顶部同色的多个液体一次性倒出到别的杯子里的操作 - 2000 + 顶部同色数量
   * 4. 其他合法操作 - 100
   */
  private calculateMovePriority(source: Bottle, target: Bottle): number {
    // 获取源瓶子顶部颜色
    const topColor = source.colors[0];

    // 计算源瓶子顶部连续相同颜色的数量
    let sourceTopCount = 0;
    for (const color of source.colors) {
      if (color === topColor) {
        sourceTopCount++;
      } else {
        break;
      }
    }

    // 计算目标瓶子中相同颜色的数量
    const targetColorCount = target.colors.filter(c => c === topColor).length;
    
    // 计算倾倒后目标瓶子的颜色数量
    const afterPourTargetCount = targetColorCount + sourceTopCount;
    
    // 计算倾倒后源瓶子剩余的颜色
    const afterPourSourceCount = source.colors.length - sourceTopCount;
    
    // 检查倾倒后源瓶子是否变成纯色（所有剩余颜色相同）
    let sourceAfterPourIsPure = false;
    if (afterPourSourceCount > 0) {
      const remainingColors = source.colors.slice(sourceTopCount);
      sourceAfterPourIsPure = remainingColors.every(c => c === remainingColors[0]);
    } else {
      // 倾倒后源瓶子为空，也算作"纯色"（空瓶）
      sourceAfterPourIsPure = true;
    }

    // 优先级1: 能使瓶子完成的操作（瓶子装满同色）
    if (afterPourTargetCount === target.maxColors) {
      return 10000;
    }

    // 优先级2: 能使瓶子倒入后倒入的瓶子均为同色液体（不需要装满）
    // 即：倾倒后源瓶子变成纯色（所有剩余颜色相同或为空）
    if (sourceAfterPourIsPure) {
      // 源瓶子倾倒后变成纯色或空，优先级第二
      return 5000;
    }

    // 优先级3: 能顶部同色的多个液体一次性倒出到别的杯子里的操作
    // 即：源瓶子顶部有多个同色液体（sourceTopCount > 1）
    if (sourceTopCount > 1) {
      // 基础优先级2000，加上顶部同色数量作为额外加分
      return 2000 + sourceTopCount;
    }

    // 优先级4: 其他合法操作
    return 100;
  }

  /**
   * 检查是否可以从源瓶子倾倒到目标瓶子
   */
  private canPour(source: Bottle, target: Bottle): boolean {
    // 目标瓶子已满
    if (target.colors.length >= target.maxColors) {
      return false;
    }

    // 源瓶子为空
    if (source.colors.length === 0) {
      return false;
    }

    // 目标瓶子为空，可以倾倒
    if (target.colors.length === 0) {
      return true;
    }

    // 检查顶部颜色是否匹配
    const sourceTopColor = source.colors[0];
    const targetTopColor = target.colors[0];
    
    return sourceTopColor === targetTopColor;
  }

  private beginGuideSequence(): void {
    if (this.popupActive) return;
    if (this.guidePhase !== 'idle') return;

    if (this.pickedBottle && !this.pickedBottle.finished && this.pickedBottle.colors.length > 0) {
      const targetBottle = this.findBestTargetForBottle(this.pickedBottle);
      if (targetBottle) {
        this.currentGuideMove = { sourceId: this.pickedBottle.id, targetId: targetBottle.id };
        this.showTargetGuide(targetBottle);
        return;
      }
    }

    const nextMove = this.findNextGuideMove();
    if (!nextMove) return;

    this.showSourceGuide(nextMove.source, nextMove.target);
  }

  private abortGuide(): void {
    // 终止引导时，立即停止并重置引导缩放动画
    if (this.currentGuideBottleId) {
      this.resetBottleScale();
    }
    this.hideGuide();
    this.resetIdleTimer();
  }

  private clearFollowUpTimer(): void {
    if (this.followUpTimer) {
      this.followUpTimer.remove(false);
      this.followUpTimer = null;
    }
  }

  /**
   * 重置空闲计时器
   */
  resetIdleTimer(): void {
    this.clearIdleTimer();

    // 如果弹窗正在显示，不设置计时器
    if (this.popupActive) {
      console.log('弹窗正在显示，跳过空闲计时器设置');
      return;
    }

    // 始终设置计时器，根据配置显示引导
    this.idleTimer = this.scene.time.delayedCall(this.config.idleTimeout, () => {
      // 再次检查弹窗状态，防止在计时器触发时弹窗已显示
      if (this.popupActive) {
        console.log('计时器触发时弹窗正在显示，跳过引导显示');
        return;
      }
      
      this.beginGuideSequence();
    });
  }

  /**
   * 清除空闲计时器
   */
  private clearIdleTimer(): void {
    if (this.idleTimer) {
      this.idleTimer.destroy();
      this.idleTimer = null;
    }
  }

  /**
   * 开始手指点击动画
   */
  private startFingerAnimation(): void {
    if (!this.finger) return;

    if (this.fingerTween) {
      this.scene.tweens.remove(this.fingerTween);
      this.fingerTween = null;
    }
    this.clearFingerTimers();
    if (this.fingerLoopEvent) {
      this.fingerLoopEvent.remove(false);
      this.fingerLoopEvent = null;
    }

    // 记录初始静止状态，确保停止动画后可以恢复
    this.fingerRestState = {
      y: this.finger.y,
      scaleX: this.finger.scaleX,
      scaleY: this.finger.scaleY,
      angle: this.finger.angle
    };

    const initialY = this.fingerRestState.y;
    const initialScaleX = this.fingerRestState.scaleX;
    const initialScaleY = this.fingerRestState.scaleY;
    const initialAngle = this.fingerRestState.angle;

    const { prePress, press, hold, release, rest } = GUIDE_PRESS_TIMING;
    const cycleDuration = prePress + press + hold + release + rest;

    const pressTargetY = initialY + GUIDE_PRESS_STYLE.yOffset;
    const pressTargetScaleX = initialScaleX * GUIDE_PRESS_STYLE.scaleXFactor;
    const pressTargetScaleY = initialScaleY * GUIDE_PRESS_STYLE.scaleYFactor;
    const pressTargetAngle = initialAngle + GUIDE_PRESS_STYLE.angleOffset;

    const playPressCycle = () => {
      if (!this.finger) return;

      // 确保每次循环开始时为静止状态
      this.finger.setY(initialY);
      this.finger.setScale(initialScaleX, initialScaleY);
      this.finger.setAngle(initialAngle);

      this.scheduleFingerCallback(prePress, () => {
        if (!this.finger) return;

        this.fingerTween = this.scene.tweens.add({
          targets: this.finger,
          duration: press,
          ease: 'Sine.easeInOut',
          y: pressTargetY,
          scaleX: pressTargetScaleX,
          scaleY: pressTargetScaleY,
          angle: pressTargetAngle,
          onStart: () => {
            this.triggerCirclePulse(press, hold, release, rest);
          },
          onComplete: () => {
            this.scheduleFingerCallback(hold, () => {
              if (!this.finger) return;

              this.fingerTween = this.scene.tweens.add({
                targets: this.finger,
                duration: release,
                ease: 'Sine.easeOut',
                y: initialY,
                scaleX: initialScaleX,
                scaleY: initialScaleY,
                angle: initialAngle,
                onComplete: () => {
                  this.fingerTween = null;
                }
              });
            });
          }
        });
      });
    };

    playPressCycle();
    this.fingerLoopEvent = this.scene.time.addEvent({
      delay: cycleDuration,
      loop: true,
      callback: playPressCycle
    });
  }

  /**
   * 开始圆圈脉冲动画 - 与手指动画同步，反向运动
   */
  private startCircleAnimation(): void {
    if (!this.clickCircle) return;

    if (this.circleTween) {
      this.scene.tweens.remove(this.circleTween);
      this.circleTween = null;
    }
    this.clearCircleTimers();
    if (this.circleLoopEvent) {
      this.circleLoopEvent.remove(false);
      this.circleLoopEvent = null;
    }

    this.circleRestState = {
      scaleX: this.clickCircle.scaleX,
      scaleY: this.clickCircle.scaleY,
      alpha: this.clickCircle.alpha
    };

    this.clickCircle.setScale(this.circleRestState.scaleX, this.circleRestState.scaleY);
    this.clickCircle.setAlpha(this.circleRestState.alpha);
  }

  /**
   * 触发一次点击波纹动画，使其与手指按下保持同步
   */
  private triggerCirclePulse(press: number, hold: number, release: number, rest: number): void {
    if (!this.clickCircle) return;

    if (this.circleTween) {
      this.scene.tweens.remove(this.circleTween);
      this.circleTween = null;
    }
    this.clearCircleTimers();

    const baseScaleX = 1;
    const baseScaleY = 1;
    const baseAlpha = this.circleRestState.alpha;
    const expandDuration = press + hold + release;

    this.clickCircle.setScale(baseScaleX, baseScaleY);
    this.clickCircle.setAlpha(baseAlpha);

    // 获取当前引导的瓶子并触发缩放动画
    const currentBottle = this.getBottleById(this.currentGuideBottleId);
    if (currentBottle) {
      this.triggerBottleScaleAnimation(currentBottle, expandDuration);
    }

    this.circleTween = this.scene.tweens.add({
      targets: this.clickCircle,
      duration: expandDuration + 500,
      ease: 'Sine.easeOut',
      scaleX: baseScaleX * 3,
      scaleY: baseScaleY * 3,
      alpha: { from: baseAlpha, to: 0 },
      onComplete: () => {
        if (!this.clickCircle) return;

        this.circleTween = null;
        this.clickCircle.setScale(baseScaleX, baseScaleY);
        this.clickCircle.setAlpha(0);
      }
    });
  }

  /**
   * 创建用于缩放的瓶子副本
   */
  private createScaleBottle(originalBottle: Bottle): Bottle {
    // 创建新的瓶子实例，使用相同的参数
    const scaleBottle = new Bottle(
      this.scene,
      originalBottle.x,
      originalBottle.y,
      originalBottle.bottleWidth,
      originalBottle.bottleHeight,
      [...originalBottle.colors], // 复制颜色数组
      `${originalBottle.id}-scale` // 使用不同的ID
    );

    // 设置相同的缩放值
    scaleBottle.scaleX = originalBottle.scaleX;
    scaleBottle.scaleY = originalBottle.scaleY;

    // 设置深度，确保在引导元素下方但在其他瓶子上方
    scaleBottle.setDepth(998);

    // 为复制瓶子添加点击事件处理
    // 点击后隐藏复制瓶子，显示原始瓶子并选中
    if (scaleBottle.bottleShape) {
      // 移除原有的点击事件，添加自定义处理
      scaleBottle.bottleShape.removeAllListeners('pointerup');
      scaleBottle.bottleShape.on('pointerup', () => {
        this.handleScaleBottleClick();
      });
    }

    // 保存原始瓶子的液体间距值，用于缩放时重新计算
    const originalSpacing = originalBottle.liquidManager.getLiquidSpacing();
    
    // 初始化液体位置
    scaleBottle.liquidManager.updateLiquidPositions();
    
    // 保存原始间距值，确保缩放时使用相同的间距比例
    scaleBottle.liquidManager.liquidLayerSpacingValue = originalSpacing;

    return scaleBottle;
  }

  /**
   * 处理复制瓶子的点击事件
   */
  private handleScaleBottleClick(): void {
    // 停止缩放动画
    if (this.bottleScaleExpandTween) {
      this.scene.tweens.remove(this.bottleScaleExpandTween);
      this.bottleScaleExpandTween = null;
    }
    if (this.bottleScaleShrinkTween) {
      this.scene.tweens.remove(this.bottleScaleShrinkTween);
      this.bottleScaleShrinkTween = null;
    }

    // 清理复制瓶子
    if (this.scaleBottle) {
      this.scaleBottle.destroy();
      this.scaleBottle = null;
    }

    // 显示原始瓶子
    if (this.originalBottle) {
      this.originalBottle.setVisible(true);
      // 触发原始瓶子的点击事件，让它被选中
      EventBus.emit('bottle-clicked', this.originalBottle);
      this.originalBottle = null;
    }

    // 清除记录
    this.bottleOriginalScale = null;
    this.bottleOriginalPosition = null;
    this.bottleOriginalSize = null;
  }

  /**
   * 清理缩放瓶子
   */
  private cleanupScaleBottle(): void {
    if (this.scaleBottle) {
      this.scaleBottle.destroy();
      this.scaleBottle = null;
    }
    if (this.originalBottle) {
      // 显示原始瓶子
      this.originalBottle.setVisible(true);
      this.originalBottle = null;
    }
  }

  /**
   * 触发瓶子缩放动画，与光晕效果同步
   */
  private triggerBottleScaleAnimation(bottle: Bottle, expandDuration: number): void {
    // 检查瓶子是否有效
    if (!bottle || !bottle.scene) {
      console.warn('【引导缩放】瓶子无效或已销毁，跳过缩放动画');
      return;
    }

    // 检查遮罩管理器是否存在
    if (!bottle.maskManager) {
      console.warn('【引导缩放】瓶子遮罩管理器不存在，跳过缩放动画');
      return;
    }

    // 停止之前的缩放动画并清理之前的副本
    if (this.bottleScaleExpandTween) {
      this.scene.tweens.remove(this.bottleScaleExpandTween);
      this.bottleScaleExpandTween = null;
    }
    if (this.bottleScaleShrinkTween) {
      this.scene.tweens.remove(this.bottleScaleShrinkTween);
      this.bottleScaleShrinkTween = null;
    }
    this.cleanupScaleBottle();

    // 隐藏原始瓶子
    bottle.setVisible(false);
    this.originalBottle = bottle;

    // 创建用于缩放的副本瓶子
    const scaleBottle = this.createScaleBottle(bottle);
    this.scaleBottle = scaleBottle;

    // 记录当前状态作为原始值
    const currentScaleX = (scaleBottle.scaleX && !isNaN(scaleBottle.scaleX)) ? scaleBottle.scaleX : 1;
    const currentScaleY = (scaleBottle.scaleY && !isNaN(scaleBottle.scaleY)) ? scaleBottle.scaleY : 1;
    
    this.bottleOriginalScale = {
      scaleX: currentScaleX,
      scaleY: currentScaleY
    };
    this.bottleOriginalPosition = {
      x: scaleBottle.x,
      y: scaleBottle.y
    };
    this.bottleOriginalSize = {
      width: scaleBottle.bottleWidth,
      height: scaleBottle.bottleHeight
    };

    // 验证尺寸有效性
    if (!this.bottleOriginalSize.width || !this.bottleOriginalSize.height || 
        isNaN(this.bottleOriginalSize.width) || isNaN(this.bottleOriginalSize.height)) {
      console.warn('【引导缩放】瓶子尺寸无效，跳过缩放动画', {
        width: this.bottleOriginalSize.width,
        height: this.bottleOriginalSize.height
      });
      this.cleanupScaleBottle();
      return;
    }

    const originalScaleX = this.bottleOriginalScale.scaleX;
    const originalScaleY = this.bottleOriginalScale.scaleY;
    const targetScaleX = originalScaleX * 1.1;
    const targetScaleY = originalScaleY * 1.1;
    // 创建放大动画，使用 onUpdate 实现中心缩放和遮罩同步
    // 使用新的 setBottleContainerScale 方法，确保液体重合正确
    this.bottleScaleExpandTween = this.scene.tweens.add({
      targets: scaleBottle,
      scaleX: targetScaleX,
      scaleY: targetScaleY,
      duration: expandDuration,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        // 检查瓶子是否仍然有效
        if (!scaleBottle || !scaleBottle.scene || !scaleBottle.maskManager) {
          return;
        }
        
        // 使用新的方法设置 Container 缩放，这会正确更新所有元素和液体位置
        scaleBottle.setBottleContainerScale(scaleBottle.scaleX, scaleBottle.scaleY);
        
        // 使用新的方法设置 Container 缩放，这会正确更新所有元素和液体位置
        scaleBottle.setBottleContainerScale(scaleBottle.scaleX, scaleBottle.scaleY);
        
        // 获取容器的实际显示尺寸（考虑缩放）
        const displayWidth = this.bottleOriginalSize!.width * scaleBottle.scaleX;
        const displayHeight = this.bottleOriginalSize!.height * scaleBottle.scaleY;
        // 计算尺寸变化量
        const widthDelta = displayWidth - (this.bottleOriginalSize!.width * originalScaleX);
        const heightDelta = displayHeight - (this.bottleOriginalSize!.height * originalScaleY);
        // 调整位置以保持中心不变（Container 默认 origin 是 (0, 0)，所以需要反向偏移）
        scaleBottle.setPosition(
          this.bottleOriginalPosition!.x - widthDelta / 2,
          this.bottleOriginalPosition!.y - heightDelta / 2
        );
      },
      onComplete: () => {
        this.bottleScaleExpandTween = null;
        // 放大完成后，开始缩小动画
        if (scaleBottle.scene) {
          this.bottleScaleShrinkTween = this.scene.tweens.add({
            targets: scaleBottle,
            scaleX: originalScaleX,
            scaleY: originalScaleY,
            duration: 500,
            ease: 'Sine.easeOut',
            onUpdate: () => {
              // 检查瓶子是否仍然有效
              if (!scaleBottle || !scaleBottle.scene || !scaleBottle.maskManager) {
                return;
              }
              
              // 使用新的方法设置 Container 缩放，这会正确更新所有元素和液体位置
              scaleBottle.setBottleContainerScale(scaleBottle.scaleX, scaleBottle.scaleY);
              
              // 获取容器的实际显示尺寸（考虑缩放）
              const displayWidth = this.bottleOriginalSize!.width * scaleBottle.scaleX;
              const displayHeight = this.bottleOriginalSize!.height * scaleBottle.scaleY;
              // 计算尺寸变化量
              const widthDelta = displayWidth - (this.bottleOriginalSize!.width * originalScaleX);
              const heightDelta = displayHeight - (this.bottleOriginalSize!.height * originalScaleY);
              // 调整位置以保持中心不变（Container 默认 origin 是 (0, 0)，所以需要反向偏移）
              scaleBottle.setPosition(
                this.bottleOriginalPosition!.x - widthDelta / 2,
                this.bottleOriginalPosition!.y - heightDelta / 2
              );
            },
            onComplete: () => {
              this.bottleScaleShrinkTween = null;
              // 动画完成后，清理副本瓶子并显示原始瓶子
              this.cleanupScaleBottle();
              // 清除记录
              this.bottleOriginalScale = null;
              this.bottleOriginalPosition = null;
              this.bottleOriginalSize = null;
            }
          });
        }
      }
    });
  }

  /**
   * 重置指定瓶子的缩放状态
   * 清理缩放瓶子副本，显示原始瓶子
   */
  private resetBottleScale(): void {
    // 立即停止缩放动画
    if (this.bottleScaleExpandTween) {
      this.scene.tweens.remove(this.bottleScaleExpandTween);
      this.bottleScaleExpandTween = null;
    }
    if (this.bottleScaleShrinkTween) {
      this.scene.tweens.remove(this.bottleScaleShrinkTween);
      this.bottleScaleShrinkTween = null;
    }

    // 清理缩放瓶子副本，显示原始瓶子
    this.cleanupScaleBottle();

    // 清除记录
    this.bottleOriginalScale = null;
    this.bottleOriginalPosition = null;
    this.bottleOriginalSize = null;
  }

  /**
   * 停止所有动画
   */
  private stopAnimations(resetVisual: boolean = true): void {
    if (this.fingerTween) {
      this.scene.tweens.remove(this.fingerTween);
      this.fingerTween = null;
    }
    if (this.circleTween) {
      this.scene.tweens.remove(this.circleTween);
      this.circleTween = null;
    }
    if (this.bottleScaleExpandTween) {
      this.scene.tweens.remove(this.bottleScaleExpandTween);
      this.bottleScaleExpandTween = null;
    }
    if (this.bottleScaleShrinkTween) {
      this.scene.tweens.remove(this.bottleScaleShrinkTween);
      this.bottleScaleShrinkTween = null;
    }
    if (this.fingerLoopEvent) {
      this.fingerLoopEvent.remove(false);
      this.fingerLoopEvent = null;
    }
    if (this.circleLoopEvent) {
      this.circleLoopEvent.remove(false);
      this.circleLoopEvent = null;
    }
    this.clearFingerTimers();
    this.clearCircleTimers();

    if (!resetVisual) {
      return;
    }

    // 重置元素状态
    if (this.finger) {
      this.finger.setY(this.fingerRestState.y);
      this.finger.setScale(this.fingerRestState.scaleX, this.fingerRestState.scaleY);
      this.finger.setAngle(this.fingerRestState.angle);
    }
    if (this.clickCircle) {
      this.clickCircle.setScale(this.circleRestState.scaleX, this.circleRestState.scaleY);
      this.clickCircle.setAlpha(this.circleRestState.alpha);
    }

    // 重置瓶子缩放状态（如果有当前引导的瓶子）
    if (this.currentGuideBottleId) {
      this.resetBottleScale();
    }
  }

  /**
   * 播放引导音效
   */
  private playGuideSound(): void {
    try {
      this.scene.sound.play(AssetKeys.SOUND_GLASS, { volume: 0.5 });
    } catch (error) {
      console.warn('Failed to play guide sound:', error);
    }
  }

  /**
   * 更新布局（响应式支持）
   */
  updateLayout(): void {
    if (!this.isVisible) return;

    // 更新配置以适应新的屏幕尺寸
    const gameSize = this.scene.scale.gameSize;
    const dynamicConfig = ResponsiveHelper.getGuideConfig(gameSize);
    this.config = { ...dynamicConfig };

    // 如果当前有显示的引导，重新计算位置
    // 由于引导是基于瓶子位置的，瓶子位置更新后引导也会相应更新
  }

  /**
   * 开始引导系统 - 初始化完成后立即展示引导
   */
  start(): void {
    console.log('【调试日志】引导系统 start() 方法被调用', {
      popupActive: this.popupActive,
      gameStarted: this.gameStarted
    });
    
    // 如果弹窗正在显示，不启动引导系统
    if (this.popupActive) {
      console.log('弹窗正在显示，跳过引导系统启动');
      return;
    }

    this.gameStarted = true;
    console.log('【调试日志】设置 gameStarted = true');

    // 立即显示第一个引导
    console.log('【调试日志】调用 beginGuideSequence()');
    this.beginGuideSequence();

    // 设置后续的5秒间隔计时器
    this.resetIdleTimer();
  }

  /**
   * 销毁引导系统
   */
  destroy(): void {
    this.hideGuide();
    this.clearFollowUpTimer();
    
    if (this.finger) {
      this.finger.destroy();
      this.finger = null;
    }
    if (this.clickCircle) {
      this.clickCircle.destroy();
      this.clickCircle = null;
    }
  }

  /**
   * 获取当前是否显示引导
   */
  get visible(): boolean {
    return this.isVisible;
  }

  /**
   * 设置游戏开始状态
   */
  setGameStarted(started: boolean): void {
    this.gameStarted = started;
    if (started) {
      this.resetIdleTimer();
    } else {
      this.clearIdleTimer();
    }
  }

  /**
     * 设置弹窗状态
     * @param active 弹窗是否正在显示
     */
  setPopupActive(active: boolean): void {
    this.popupActive = active;
    if (active) {
      // 弹窗显示时，隐藏引导并清除计时器
      this.hideGuide();
      this.clearIdleTimer();
    } else {
      // 弹窗关闭时，如果游戏已开始，重新启动计时器
      if (this.gameStarted) {
        this.resetIdleTimer();
      }
    }
  }

  private scheduleFingerCallback(delay: number, callback: () => void): Phaser.Time.TimerEvent {
    const timer = this.scene.time.delayedCall(delay, () => {
      this.removeTimerFromList(this.fingerTimers, timer);
      callback();
    });
    this.fingerTimers.push(timer);
    return timer;
  }

  private clearFingerTimers(): void {
    this.fingerTimers.forEach(timer => timer.remove(false));
    this.fingerTimers = [];
  }

  private clearCircleTimers(): void {
    this.circleTimers.forEach(timer => timer.remove(false));
    this.circleTimers = [];
  }

  private removeTimerFromList(list: Phaser.Time.TimerEvent[], timer: Phaser.Time.TimerEvent): void {
    const index = list.indexOf(timer);
    if (index >= 0) {
      list.splice(index, 1);
    }
  }
}

export default GuideSystem;
