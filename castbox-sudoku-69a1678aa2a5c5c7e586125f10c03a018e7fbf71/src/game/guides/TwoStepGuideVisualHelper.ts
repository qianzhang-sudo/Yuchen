/**
 * 两步式引导视觉辅助工具
 * 
 * 负责引导的视觉元素显示和隐藏
 */

import { Step1GuideData, Step2GuideData } from './TwoStepGuideTypes';

export class TwoStepGuideVisualHelper {
  /**
   * 显示步骤1的视觉元素
   */
  static showStep1VisualElements(visualRenderer: any, step1Data: Step1GuideData | null, showBubble: boolean): void {
    if (!step1Data || !visualRenderer) return;
    
    const { bubblePosition, fingerPosition, targetPosition } = step1Data;
    
    // 显示气泡（仅第一次）
    if (showBubble) {
      visualRenderer.showBubble?.(bubblePosition);
    }
    
    // 显示手指
    visualRenderer.showFinger?.(fingerPosition, targetPosition);
  }
  
  /**
   * 显示步骤2的视觉元素
   */
  static showStep2VisualElements(visualRenderer: any, step2Data: Step2GuideData | null, targetNumber: number, skippedStep1: boolean): void {
    if (!step2Data || !visualRenderer) return;
    
    const { fingerPosition, targetPosition } = step2Data;
    
    // 设置数字选择目标
    visualRenderer.setNumberSelectionTarget?.(targetNumber);
    
    // 显示手指（根据是否跳过步骤1决定动画方式）
    if (skippedStep1) {
      visualRenderer.showFinger?.(fingerPosition, targetPosition);
    } else {
      visualRenderer.moveFinger?.(fingerPosition, targetPosition);
    }
  }
  
  /**
   * 隐藏所有视觉元素
   */
  static hideAllVisuals(visualRenderer: any, immediate: boolean = false): void {
    if (!visualRenderer) return;
    
    if (immediate) {
      visualRenderer.hideBubbleImmediate?.();
      visualRenderer.hideFingerImmediate?.();
    } else {
      visualRenderer.hideBubble?.();
      visualRenderer.hideFinger?.();
    }
  }
  
  /**
   * 更新步骤1的位置
   */
  static updateStep1Position(
    visualRenderer: any,
    step1Data: Step1GuideData | null,
    positionCalculator: any,
    targetCell: any,
    showBubble: boolean
  ): void {
    if (!step1Data?.targetCell) return;
    
    const positions = positionCalculator.getGuidePositions(
      targetCell.row,
      targetCell.col,
      'cell'
    );
    
    if (!positions) return;
    
    // 更新数据
    step1Data.bubblePosition = positions.bubblePosition;
    step1Data.fingerPosition = positions.fingerPosition;
    step1Data.targetPosition = positions.targetPosition;
    
    // 更新视觉元素位置
    if (showBubble && visualRenderer.updateBubblePosition) {
      visualRenderer.updateBubblePosition(positions.bubblePosition);
    }
    
    if (visualRenderer.updateFingerPosition) {
      visualRenderer.updateFingerPosition(positions.fingerPosition, positions.targetPosition);
    }
  }
  
/**
   * 更新步骤2的位置
   */
  static updateStep2Position(
    visualRenderer: any,
    step2Data: Step2GuideData | null,
    positionCalculator: any,
    targetNumber: number
  ): void {
    if (step2Data?.targetNumber === null || step2Data?.targetNumber === undefined) return;
    
    const positions = positionCalculator.getGuidePositions(
      0,
      0,
      'number',
      targetNumber
    );
    
    if (!positions) return;
    
    // 更新数据
    step2Data.fingerPosition = positions.fingerPosition;
    step2Data.targetPosition = positions.targetPosition;
    
    // 更新视觉元素位置
    if (visualRenderer.updateFingerPosition) {
      visualRenderer.updateFingerPosition(positions.fingerPosition, positions.targetPosition);
    }
  }
}
