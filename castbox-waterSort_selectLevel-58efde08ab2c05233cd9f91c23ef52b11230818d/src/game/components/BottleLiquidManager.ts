import { Colors } from "@/constants/stats";
import { AssetKeys } from "@/constants/assets";
import { ResponsiveHelper, LayoutConfig } from "@/constants/layout";
import { LiquidStack, colorToAssetMapping } from "./BottleTypes";
import { GameObjects } from "phaser";

interface SurfaceRippleConfig {
    amplitudeRatio: number;
    damping: number;
    cycles: number;
    cycleDuration: number;
    settleDuration: number;
    horizontalRatio: number;
    angleDegrees: number;
    firstOvershoot: number;
    lastSwingRatio: number;
    ease: string;
    settleEase: string;
    initialDirection: 'up' | 'down';
}

/**
 * 瓶子液体管理器
 * 负责处理瓶子的液体创建、更新、位置管理和动画
 */
export class BottleLiquidManager {
    private scene: Phaser.Scene;
    private bottle: any; // 瓶子实例的引用
    
    // 液体系统属性
    public liquidStacks: LiquidStack[] = [];
    public waters: GameObjects.Image[] = []; // 向后兼容
    private liquidLayerSpacing: number = 0; // 液体层间距补正值（根据瓶子高度动态计算）

    // 防重入标志
    private isUpdatingTopImage: boolean = false;
    private surfaceRippleTimeline: Phaser.Tweens.Timeline | null = null;
    private surfaceRippleTarget?: Phaser.GameObjects.Image;
    private surfaceRippleCleanup?: () => void;

    constructor(scene: Phaser.Scene, bottle: any) {
        this.scene = scene;
        this.bottle = bottle;
        // 初始化时计算液体层间距
        this.updateLiquidSpacing();
    }

    /**
     * 根据瓶子高度更新液体层间距（相对于瓶子高度的比例）
     */
    private updateLiquidSpacing(): void {
        const spacingRatio = LayoutConfig.LIQUID.LAYER_SPACING_RATIO;
        this.liquidLayerSpacing = this.bottle.bottleHeight * spacingRatio;
        console.log('updateLiquidSpacing', this.liquidLayerSpacing);
    }

    /**
     * 初始化液体颜色系统
     */
    public initColors(scale: number = 1): void {
        // 清空旧的液体系统
        this.waters.forEach(water => water.destroy());
        this.waters = [];
        this.liquidStacks = [];

        this.bottle.colors.forEach((color: Colors, index: number) => {
            const isBottom = index === 0; // 第一个添加的是最底层
            const isTop = index === this.bottle.colors.length - 1; // 最后添加的是最顶层
            const liquidStack = this.createLiquidLayer(color, index, isBottom, isTop);
            this.liquidStacks.push(liquidStack);
        });
    }

    /**
     * 创建单个液体分层 - 简化版本，只使用side图片
     * @param skipInitialPosition 是否跳过顶部图片的初始位置设置（用于倒水动画）
     */
    public createLiquidLayer(color: Colors, position: number, isBottom: boolean, isTop: boolean, skipInitialPosition: boolean = false): LiquidStack {
        const x = this.bottle.bottleWidth / 2;
        const bottomOffset = this.bottle.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;

        // 计算液体层位置 - 使用间距修正处理素材凹陷
        const baseY = this.bottle.bottleHeight - bottomOffset;
        const stackBottom = baseY - (position * this.bottle.waterHeight) + (position * this.liquidLayerSpacing);
        const centerY = stackBottom - this.bottle.waterHeight / 2;

        

        // 创建侧面图像，形状由瓶子遮罩裁剪
        const assetMapping = colorToAssetMapping[color];
        const side = this.scene.add.image(x, centerY, assetMapping.side);
        side.setDisplaySize(this.bottle.bottleWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO, this.bottle.waterHeight);
        side.setDepth(0);
        this.bottle.add(side);

        // 为最顶层液体创建顶部图片
        let top: GameObjects.Image | undefined;
        if (isTop) {
            // 创建顶部图片
            const assetKey = assetMapping.top;
            top = this.scene.add.image(x, 0, assetKey); // 初始Y位置设为0

            // 根据 waterHeight 计算高度方向的缩放，保持宽高比
            const targetHeight = this.bottle.waterHeight;
            const heightScale = targetHeight / top.height;
            top.setScale(heightScale);
            top.setDepth(5); // 确保顶部图片在侧面图片之上，但在cocktail-glass瓶身之下

            // 只有在非倒水动画时才设置初始位置
            if (!skipInitialPosition) {
                const topImageSpacing = this.bottle.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
                const topY = centerY - this.bottle.waterHeight / 2 + topImageSpacing;
                top.setPosition(x, topY);
            }

            this.bottle.add(top);

            // 确保瓶子表面在 top-sprite 之上（Container 顺序问题）
            if (this.bottle.bottleSurface) {
                this.bottle.bringToTop(this.bottle.bottleSurface);
                if (this.bottle.bottleHighlight) {
                    this.bottle.bringToTop(this.bottle.bottleHighlight);
                }
            }

            if (!skipInitialPosition) {
                const topImageSpacing = this.bottle.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
                const topY = centerY - this.bottle.waterHeight / 2 + topImageSpacing;
            }
        }

        // 保持向后兼容，将侧面图像添加到waters数组
        this.waters.push(side);

        return { color, layers: { side, top }, position };
    }

    /**
     * 更新液体位置 - 简化版本，使用间距修正处理素材凹陷
     */
    public updateLiquidPositions(useSpacing: boolean = true, oppositeSpacing: boolean = false): void {
        // 先更新液体层间距（确保间距值是最新的，基于当前的 bottleHeight）
        this.updateLiquidSpacing();
        
        this.liquidStacks.forEach((stack) => {
            const x = this.bottle.bottleWidth / 2;
            const bottomOffset = this.bottle.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;

            // 使用液体层的position属性而不是数组索引
            const position = stack.position;
            const baseY = this.bottle.bottleHeight - bottomOffset;
            
            // 使用间距修正处理素材凹陷
            let spacingOffset = 0;
            if (useSpacing) {
                if (oppositeSpacing) {
                    // 倒水时使用相反的补正值
                    spacingOffset = position * (-this.liquidLayerSpacing);
                } else {
                    // 初始化时使用正常补正值
                    spacingOffset = position * this.liquidLayerSpacing;
                }
            }
            
            const stackBottom = baseY - (position * this.bottle.waterHeight) + spacingOffset;
            const centerY = stackBottom - this.bottle.waterHeight / 2;

            

            // 更新side层的位置
            stack.layers.side.setPosition(x, centerY);

            // 更新top层的位置（如果存在）
            // 跳过倒水动画中的液体层的顶部图片更新
            if (stack.layers.top && !(stack as any)._isPourAnimation) {
                const topImageSpacing = this.bottle.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
                const topY = centerY - this.bottle.waterHeight / 2 + topImageSpacing;
                stack.layers.top.setPosition(x, topY);
            }
        });
    }

    /**
     * 更新液体尺寸 - 更新side层和top层
     */
    public updateLiquidSizes(): void {
        // 更新液体层间距（因为瓶子尺寸可能已变化）
        this.updateLiquidSpacing();
        
        // 更新分层液体的尺寸和位置
        this.liquidStacks.forEach((stack, index) => {
            const { side, top } = stack.layers;
            
            // 更新侧面图像
            side.setDisplaySize(this.bottle.bottleWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO, this.bottle.waterHeight);
            
            // 更新顶部图像（如果存在）
            if (top) {
                // 根据 waterHeight 计算高度方向的缩放，保持宽高比
                const targetHeight = this.bottle.waterHeight;
                const heightScale = targetHeight / top.height;
                top.setScale(heightScale);
            }
        });

        // 保持向后兼容，更新waters数组 - 使用间距修正
        this.waters.forEach((w, index) => {
            w.setDisplaySize(w.displayWidth, this.bottle.waterHeight);
            const bottomOffset = this.bottle.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
            const baseY = this.bottle.bottleHeight - bottomOffset;
            const stackBottom = baseY - (index * this.bottle.waterHeight) + (index * this.liquidLayerSpacing);
            const y = stackBottom - this.bottle.waterHeight / 2 + (this.bottle.displayScale !== 1 ? 188 : 0);
            
            w.setPosition(w.x, y);
        });
    }

    /**
     * 设置液体深度（拾取状态） - 处理side和top层
     */
    public setLiquidDepthForPickup(): void {
        // 更新分层液体系统的深度
        this.liquidStacks.forEach(stack => {
            stack.layers.side.setDepth(100);
            // 设置top层的深度（如果存在）
            if (stack.layers.top) {
                stack.layers.top.setDepth(101);
            }
        });

        // 保持向后兼容
        this.waters.forEach(w => w.setDepth(100));
    }

    /**
     * 恢复液体深度（正常状态） - 处理side和top层
     */
    public restoreLiquidDepth(): void {
        // 恢复分层液体系统的正确深度
        this.liquidStacks.forEach(stack => {
            stack.layers.side.setDepth(1);
            // 恢复top层的深度（如果存在）
            if (stack.layers.top) {
                stack.layers.top.setDepth(5);
            }
        });

        // 保持向后兼容
        this.waters.forEach(w => w.setDepth(1));

        // 添加深度验证
        this.validateLiquidDepth();
    }

    /**
     * 验证液体深度，确保所有液体元素都在cocktail-glass瓶身之下
     */
    private validateLiquidDepth(): void {
        const bottleSurfaceDepth = this.bottle.bottleSurface.depth;
        let hasDepthIssue = false;

        // 检查所有液体层的深度
        this.liquidStacks.forEach((stack, index) => {
            // 检查侧面图片深度
            if (stack.layers.side.depth >= bottleSurfaceDepth) {
                stack.layers.side.setDepth(1);
                hasDepthIssue = true;
            }

            // 检查顶部图片深度
            if (stack.layers.top && stack.layers.top.depth >= bottleSurfaceDepth) {
                stack.layers.top.setDepth(5);
                hasDepthIssue = true;
            }
        });

        // 检查向后兼容的waters数组
        this.waters.forEach((water, index) => {
            if (water.depth >= bottleSurfaceDepth) {
                water.setDepth(1);
                hasDepthIssue = true;
            }
        });
    }

    /**
     * 移除顶部液体 - 简化版本
     */
    public removeTopLiquid(sameColorCount: number): Promise<void> {
        return new Promise((resolve) => {
            // liquidStacks数组是正序的（顶部在前，底部在后），需要从开头开始移除
            const startIndex = 0;
            const liquidStacksToRemove = this.liquidStacks.slice(startIndex, sameColorCount);
            this.bottle.colors.splice(0, sameColorCount);

            // 收集需要动画的目标 - 包含side层和top层
            const animationTargets: Phaser.GameObjects.Image[] = [];
            liquidStacksToRemove.forEach(stack => {
                animationTargets.push(stack.layers.side);
                if (stack.layers.top) {
                    animationTargets.push(stack.layers.top);
                }
            });

            // 同时更新waters数组以保持向后兼容
            const watersToRemove = this.waters.splice(0, sameColorCount);

            // 执行移除动画
            this.scene.tweens.add({
                targets: animationTargets,
                alpha: 0,
                duration: 300,
                onComplete: () => {
                    // 销毁移除的液体层 - 销毁side层和top层
                    liquidStacksToRemove.forEach(stack => {
                        stack.layers.side.destroy();
                        if (stack.layers.top) {
                            stack.layers.top.destroy();
                        }
                    });

                    // 现在才从数组中移除已销毁的液体层（从开头移除）
                    this.liquidStacks.splice(startIndex, sameColorCount);

                    // 更新剩余液体层的位置
                    this.updateLiquidPositions();
                    
                    // 为新的顶部液体添加top图片
                    this.updateTopLiquidImage();
                    
                    this.bottle.placeToPrevious();

                    resolve();
                }
            });
        });
    }

    /**
     * 添加液体到瓶子底部 - 简化版本
     */
    public addLiquidToBottom(color: Colors, sameColorCount: number): void {
        // 添加新的液体层到底部
        for (let i = 0; i < sameColorCount; i++) {
            const position = this.liquidStacks.length + i;
            
            // 判断是否为底层：当前瓶子为空且这是最后一层
            const isBottom = this.liquidStacks.length === 0 && i === sameColorCount - 1;
            // 判断是否为顶层：这是新添加的最后一层（因为数组是正序的，最后添加的会在数组末尾，即顶部）
            const isTop = i === sameColorCount - 1;

            const liquidStack = this.createLiquidLayer(color, position, isBottom, isTop);
            this.liquidStacks.unshift(liquidStack);
            this.bottle.colors.unshift(color);
        }

        // 重新计算所有液体层的位置索引
        this.liquidStacks.forEach((stack, index) => {
            stack.position = index;
        });

        // 更新液体位置以确保正确的层级
        this.updateLiquidPositions();
    }

    /**
     * 同步液体层缩放 - 简化版本
     */
    public syncLiquidScale(targetWidth: number, targetHeight: number): void {
        // 同步液体层
        this.liquidStacks.forEach((stack, index) => {
            const liquidWidth = targetWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO;
            
            // 只更新侧面图像
            stack.layers.side.setDisplaySize(liquidWidth, this.bottle.waterHeight);
        });

        // 同步向后兼容的waters数组
        this.waters.forEach((water, index) => {
            water.setDisplaySize(targetWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO, this.bottle.waterHeight);
        });
    }

    /**
     * 验证液体层缩放 - 简化版本
     */
    public validateLiquidScale(baseWidth: number): boolean {
        const tolerance = 5;
        const expectedLiquidWidth = baseWidth * LayoutConfig.LIQUID.SIDE_WIDTH_RATIO;
        
        for (let i = 0; i < this.liquidStacks.length; i++) {
            const stack = this.liquidStacks[i];
            if (Math.abs(stack.layers.side.displayWidth - expectedLiquidWidth) > tolerance) {
                return false;
            }
        }
        return true;
    }

    /**
     * 获取液体系统诊断信息 - 简化版本
     */
    public getLiquidDiagnostics(): any {
        return {
            totalLiquidStacks: this.liquidStacks.length,
            sideImagesCount: this.liquidStacks.filter(stack => stack.layers.side).length,
            visibleSideImages: this.liquidStacks.filter(stack => stack.layers.side?.visible).length,
            sideImageDetails: this.liquidStacks.map((stack, index) => ({
                index,
                color: stack.color,
                hasSide: !!stack.layers.side,
                sideVisible: stack.layers.side?.visible,
                sideTexture: stack.layers.side?.texture?.key
            }))
        };
    }

    /**
     * 修复液体层显示 - 简化版本
     */
    public fixLiquidImages(): void {
        

        this.liquidStacks.forEach((stack, index) => {
            const { side } = stack.layers;
            if (side) {
                // 确保侧面图片可见
                side.setVisible(true);
                side.setAlpha(1);
                
                // 确保正确的深度
                side.setDepth(1);
                
                
            }
        });
    }

    /**
     * 测试液体层间距补正值
     */
    public testLiquidLayerSpacing(testSpacing: number): void {
        
        
        // 记录原始位置
        const originalPositions = this.liquidStacks.map((stack, index) => ({
            index,
            color: stack.color,
            originalY: stack.layers.side.y
        }));

        

        // 记录原始间距值
        const originalSpacing = this.liquidLayerSpacing;
        
        // 应用测试间距值
        this.liquidLayerSpacing = testSpacing;
        this.updateLiquidPositions();

        // 记录新位置
        const newPositions = this.liquidStacks.map((stack, index) => ({
            index,
            color: stack.color,
            newY: stack.layers.side.y,
            yDiff: stack.layers.side.y - originalPositions[index].originalY
        }));

        

        // 检查是否有位置变化
        const hasPositionChange = newPositions.some(pos => Math.abs(pos.yDiff) > 0.1);
        
        if (hasPositionChange) {
            
        } else {
            
            
            
            
        }

        // 恢复原始间距值
        this.liquidLayerSpacing = originalSpacing;
        this.updateLiquidPositions();
    }

    // Getter/Setter for backward compatibility
    public get liquidLayerSpacingValue(): number {
        return this.liquidLayerSpacing;
    }

    public set liquidLayerSpacingValue(value: number) {
        this.liquidLayerSpacing = value;
    }

    /**
     * 调试方法：调整液体层间距
     * @param newSpacing 新的间距值
     */
    public adjustLiquidSpacing(newSpacing: number): void {
        
        this.liquidLayerSpacing = newSpacing;
        this.updateLiquidPositions();
        
    }

    /**
     * 调试方法：获取当前间距值
     */
    public getLiquidSpacing(): number {
        return this.liquidLayerSpacing;
    }

    /**
     * 调试方法：调整顶部图片间距
     * @param newSpacing 新的顶部图片间距值（像素值，将转换为比例）
     */
    public adjustTopImageSpacing(newSpacing: number): void {

        // 注意：现在需要修改配置文件中的值才能永久改变
        this.updateLiquidPositions();

    }

    /**
     * 获取液体顶部位置（考虑液体层间距）
     * @returns 液体顶部的Y坐标（相对于瓶子容器）
     */
    public getLiquidTopY(): number {
        if (this.liquidStacks.length === 0) {
            return 0;
        }

        // 获取最顶层液体
        const topStack = this.liquidStacks[this.liquidStacks.length - 1];
        
        // 如果最顶层液体有side层，使用其实际位置计算
        if (topStack.layers.side) {
            // centerY 是液体层的中心位置
            const centerY = topStack.layers.side.y;
            // 液体顶部 = 中心位置 - 液体层高度的一半
            const liquidTopY = centerY - this.bottle.waterHeight / 2;
            return liquidTopY;
        }
        
        // 如果没有side层，使用计算方式（向后兼容）
        const bottomOffset = this.bottle.bottleHeight * LayoutConfig.BOTTLE.BOTTOM_OFFSET_RATIO;
        const baseY = this.bottle.bottleHeight - bottomOffset;
        const position = topStack.position;
        const spacingOffset = position * this.liquidLayerSpacing;
        const stackBottom = baseY - (position * this.bottle.waterHeight) + spacingOffset;
        const centerY = stackBottom - this.bottle.waterHeight / 2;
        const liquidTopY = centerY - this.bottle.waterHeight / 2;
        
        return liquidTopY;
    }

    /**
     * 调试方法：获取当前顶部图片间距值
     */
    public getTopImageSpacing(): number {
        // 返回实际的像素值
        return this.bottle.bottleHeight * LayoutConfig.LIQUID.TOP_IMAGE_SPACING_RATIO;
    }

    /**
     * 调试方法：打印所有顶部液体的详细信息
     */
    public debugTopLiquids(): void {
        this.liquidStacks.forEach((stack, index) => {
            const hasTop = !!stack.layers.top;
            const topVisible = stack.layers.top?.visible ?? false;
            const topAlpha = stack.layers.top?.alpha ?? 0;
            const topX = stack.layers.top?.x ?? 0;
            const topY = stack.layers.top?.y ?? 0;
            const worldX = stack.layers.top ? (stack.layers.top.x + this.bottle.x) : 0;
            const worldY = stack.layers.top ? (stack.layers.top.y + this.bottle.y) : 0;
        });
    }

    private clearSurfaceRipple(resetTransform: boolean = true): void {
        if (this.surfaceRippleTimeline) {
            this.surfaceRippleTimeline.stop();
            this.surfaceRippleTimeline = null;
        }

        if (this.surfaceRippleTarget) {
            if (this.surfaceRippleCleanup) {
                this.surfaceRippleTarget.off('destroy', this.surfaceRippleCleanup);
                this.surfaceRippleCleanup = undefined;
            }

            if (resetTransform && this.surfaceRippleTarget.scene) {
                const baseXData = this.surfaceRippleTarget.getData('surfaceRippleBaseX');
                const baseYData = this.surfaceRippleTarget.getData('surfaceRippleBaseY');
                const baseAngleData = this.surfaceRippleTarget.getData('surfaceRippleBaseAngle');

                const baseX = typeof baseXData === 'number' ? baseXData : this.surfaceRippleTarget.x;
                const baseY = typeof baseYData === 'number' ? baseYData : this.surfaceRippleTarget.y;
                const baseAngle = typeof baseAngleData === 'number' ? baseAngleData : this.surfaceRippleTarget.angle;

                this.surfaceRippleTarget.setPosition(baseX, baseY);
                this.surfaceRippleTarget.setAngle(baseAngle);
            }
        }

        this.surfaceRippleTarget = undefined;
    }

    /**
     * 启动水面摇晃动画
     * 独立运行，不影响吸管动画
     */
    public startWaterWaveAnimation(): void {
        
        // 获取顶部液体层
        const topStack = this.getTopLiquidStack();
        if (!topStack || !topStack.layers.top) {
            return;
        }

        const topImage = topStack.layers.top;

        this.clearSurfaceRipple();
        this.scene.tweens.killTweensOf(topImage);

        const originalY = topImage.y;
        const originalX = topImage.x;
        const originalAngle = topImage.angle;

        topImage.setData('surfaceRippleBaseX', originalX);
        topImage.setData('surfaceRippleBaseY', originalY);
        topImage.setData('surfaceRippleBaseAngle', originalAngle);

        // 水面上下浮动动画（模拟波浪效果）
        this.scene.tweens.add({
            targets: [topImage],
            y: originalY - 2, // 轻微上下浮动2像素
            duration: 600,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1 // 无限循环
        });

        // 水面左右摇晃动画（模拟液体晃动）
        this.scene.tweens.add({
            targets: [topImage],
            x: originalX + 1, // 轻微左右摇晃1像素
            duration: 800,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1 // 无限循环
        });

        // 水面轻微缩放动画（模拟液体表面张力变化）
        this.scene.tweens.add({
            targets: [topImage],
            scaleX: topImage.scaleX * 1.02, // 轻微缩放
            scaleY: topImage.scaleY * 1.02,
            duration: 1000,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1 // 无限循环
        });
    }

    /**
     * 播放短暂的液面余晃动画
     * 用于瓶子移动后的液面惯性效果
     */
    public playSurfaceRipple(customConfig?: Partial<SurfaceRippleConfig>): void {
        
        const topStack = this.getTopLiquidStack();
        if (!topStack || !topStack.layers.top) {
            return;
        }

        const topImage = topStack.layers.top;
        const baseCfg = LayoutConfig.LIQUID.SURFACE_WAVE;
        const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

        const config: SurfaceRippleConfig = {
            amplitudeRatio: customConfig?.amplitudeRatio ?? baseCfg.AMPLITUDE_RATIO,
            damping: clamp(customConfig?.damping ?? baseCfg.DAMPING, 0.1, 0.95),
            cycles: Math.max(1, Math.round(customConfig?.cycles ?? baseCfg.CYCLE_COUNT)),
            cycleDuration: Math.max(80, customConfig?.cycleDuration ?? baseCfg.CYCLE_DURATION),
            settleDuration: Math.max(80, customConfig?.settleDuration ?? baseCfg.SETTLE_DURATION),
            horizontalRatio: customConfig?.horizontalRatio ?? baseCfg.HORIZONTAL_RATIO,
            angleDegrees: customConfig?.angleDegrees ?? baseCfg.ANGLE_DEGREES,
            firstOvershoot: customConfig?.firstOvershoot ?? baseCfg.FIRST_OVERSHOOT,
            lastSwingRatio: clamp(customConfig?.lastSwingRatio ?? baseCfg.LAST_SWING_RATIO, 0, 1),
            ease: customConfig?.ease ?? baseCfg.EASE,
            settleEase: customConfig?.settleEase ?? baseCfg.SETTLE_EASE,
            initialDirection: customConfig?.initialDirection ?? 'up'
        };

        const baseAmplitude = this.bottle.bottleHeight * config.amplitudeRatio;
        if (baseAmplitude <= 0) {
            return;
        }

        this.clearSurfaceRipple();

        this.surfaceRippleTarget = topImage;
        this.scene.tweens.killTweensOf(topImage);

        const baseXData = topImage.getData('surfaceRippleBaseX');
        const baseYData = topImage.getData('surfaceRippleBaseY');
        const baseAngleData = topImage.getData('surfaceRippleBaseAngle');

        const baseX = typeof baseXData === 'number' ? baseXData : topImage.x;
        const baseY = typeof baseYData === 'number' ? baseYData : topImage.y;
        const baseAngle = typeof baseAngleData === 'number' ? baseAngleData : topImage.angle;

        topImage.setData('surfaceRippleBaseX', baseX);
        topImage.setData('surfaceRippleBaseY', baseY);
        topImage.setData('surfaceRippleBaseAngle', baseAngle);

        topImage.setPosition(baseX, baseY);
        topImage.setAngle(baseAngle);

        const halfDuration = Math.max(40, Math.floor(config.cycleDuration / 2));
        let direction = config.initialDirection === 'down' ? 1 : -1;
        const angleBase = config.angleDegrees;

        const handleComplete = () => {
            if (topImage.scene) {
                topImage.setPosition(baseX, baseY);
                topImage.setAngle(baseAngle);
            }
            if (this.surfaceRippleCleanup) {
                topImage.off('destroy', this.surfaceRippleCleanup);
                this.surfaceRippleCleanup = undefined;
            }
            this.surfaceRippleTimeline = null;
            this.surfaceRippleTarget = undefined;
        };

        const tweenManager = this.scene.tweens as any;
        const factoryMethod = typeof tweenManager.createTimeline === 'function'
            ? 'createTimeline'
            : (typeof tweenManager.timeline === 'function' ? 'timeline' : null);

        if (!factoryMethod) {
            console.warn('Surface ripple animation skipped: tween timeline API unavailable.');
            this.surfaceRippleTarget = undefined;
            handleComplete();
            return;
        }

        const timeline = tweenManager[factoryMethod].call(tweenManager, {
            onComplete: handleComplete
        }) as Phaser.Tweens.Timeline;
        this.surfaceRippleTimeline = timeline;

        for (let i = 0; i < config.cycles; i++) {
            const dampingFactor = Math.pow(config.damping, i);
            const amplitude = baseAmplitude * dampingFactor;
            const horizontal = amplitude * config.horizontalRatio;
            const angleAmplitude = angleBase * dampingFactor;

            const firstMultiplier = i === 0 ? config.firstOvershoot : 1;

            timeline.add({
                targets: topImage,
                duration: halfDuration,
                ease: config.ease,
                x: baseX + direction * horizontal * firstMultiplier,
                y: baseY + direction * amplitude * firstMultiplier,
                angle: baseAngle + direction * angleAmplitude * firstMultiplier
            });

            direction *= -1;

            const secondMultiplier = (i === config.cycles - 1) ? config.lastSwingRatio : 1;

            timeline.add({
                targets: topImage,
                duration: halfDuration,
                ease: config.ease,
                x: baseX + direction * horizontal * secondMultiplier,
                y: baseY + direction * amplitude * secondMultiplier,
                angle: baseAngle + direction * angleAmplitude * secondMultiplier
            });

            direction *= -1;
        }

        timeline.add({
            targets: topImage,
            duration: config.settleDuration,
            ease: config.settleEase,
            x: baseX,
            y: baseY,
            angle: baseAngle
        });

        const destroyHandler = () => {
            timeline.stop();
            this.surfaceRippleTimeline = null;
            this.surfaceRippleTarget = undefined;
            this.surfaceRippleCleanup = undefined;
        };

        this.surfaceRippleCleanup = destroyHandler;
        topImage.once('destroy', destroyHandler);

        this.surfaceRippleTimeline = timeline;
        timeline.play();
    }

    /**
     * 停止水面摇晃动画
     * 独立运行，不影响吸管动画
     */
    public stopWaterWaveAnimation(): void {
        
        // 获取顶部液体层
        const topStack = this.getTopLiquidStack();
        if (!topStack || !topStack.layers.top) {
            return;
        }

        const topImage = topStack.layers.top;

        this.clearSurfaceRipple();
        
        // 停止所有摇晃动画
        console.log('🌊 [液体调试] 停止所有水面摇晃动画');
        this.scene.tweens.killTweensOf(topImage);

        const baseXData = topImage.getData('surfaceRippleBaseX');
        const baseYData = topImage.getData('surfaceRippleBaseY');
        const baseAngleData = topImage.getData('surfaceRippleBaseAngle');

        const targetX = typeof baseXData === 'number' ? baseXData : this.bottle.bottleWidth / 2;
        const targetY = typeof baseYData === 'number' ? baseYData : topImage.y;
        const targetAngle = typeof baseAngleData === 'number' ? baseAngleData : 0;
        
        // 恢复到原始状态
        console.log('🌊 [液体调试] 开始恢复水面到原始状态');
        this.scene.tweens.add({
            targets: [topImage],
            x: targetX,
            y: targetY,
            angle: targetAngle,
            scaleX: topImage.scaleX,
            scaleY: topImage.scaleY,
            duration: 300,
            ease: 'Power2.easeOut',
            onComplete: () => {
                console.log('🌊 [液体调试] 水面摇晃动画停止完成');
            }
        });
    }

    /**
     * 获取视觉上的顶部液体层
     * @returns 视觉顶部的液体层，如果没有则返回null
     */
    private getTopLiquidStack(): LiquidStack | null {
        // liquidStacks数组按照视觉顺序排列：索引0是底部，最后一个是顶部
        if (this.liquidStacks.length === 0) {
            return null;
        }
        return this.liquidStacks[this.liquidStacks.length - 1];
    }
    
    /**
     * 更新顶部液体的top图片
     * 确保只有真正的顶部液体有top图片
     */
    public updateTopLiquidImage(forceUpdate: boolean = true): void {
        // 防重入检查
        if (this.isUpdatingTopImage) {
            console.log(`【top图片管理】updateTopLiquidImage 正在执行中，跳过此次调用`);
            return;
        }

        // 设置防重入标志
        this.isUpdatingTopImage = true;
        console.log(`【top图片管理】开始更新top图片，强制更新: ${forceUpdate}`);

        try {
            if (forceUpdate) {
                // 强制更新时，先清理bottle管理的top图片
                this.bottle.clearTopImage();
            }

            // 清理所有liquidStack中的top引用
            this.liquidStacks.forEach(stack => {
                if (stack.layers.top) {
                    console.log(`【top图片管理】清理liquidStack的top引用: ${stack.color}`);
                    // 如果是强制更新且图片还存在，销毁它
                    if (forceUpdate && stack.layers.top !== this.bottle.getCurrentTopImage()) {
                        stack.layers.top.destroy();
                    }
                    stack.layers.top = undefined;
                }
            });

            // 为视觉顶部液体添加top图片
            const topStack = this.getTopLiquidStack();
            if (topStack) {
                // 使用bottle的方法创建top图片
                (this.bottle as any).createTopImageForStack(topStack, forceUpdate);
                console.log(`【top图片管理】为顶层液体创建了新的top图片: ${topStack.color}`);
            }

            // 添加深度验证，确保新创建的顶部图片深度正确
            this.validateLiquidDepth();
        } finally {
            // 清除防重入标志
            this.isUpdatingTopImage = false;
            console.log(`【top图片管理】top图片更新完成`);
        }
    }

    /**
     * 检查同色液体倒出情况
     * @param pourColor 倒入的液体颜色
     * @returns 是否检测到同色液体倒出
     */
    public checkSameColorPour(pourColor: Colors): boolean {
        if (this.liquidStacks.length === 0) {
            return false;
        }
        
        const topStack = this.getTopLiquidStack();
        const isSameColor = topStack ? topStack.color === pourColor : false;
        
        console.log(`🔍 [液体管理器] 同色液体检查: 倒入颜色=${pourColor}, 顶部颜色=${topStack?.color || '空'}, 是否同色=${isSameColor}`);
        
        return isSameColor;
    }

    /**
     * 强制清理所有top图片
     * 用于同色液体倒出时的特殊情况处理
     */
    public forceCleanupTopImages(): void {
        console.log(`🧹 [液体管理器] 强制清理所有top图片`);
        this.liquidStacks.forEach((stack, index) => {
            if (stack.layers.top) {
                console.log(`🗑️ [液体管理器] 强制移除top图片: 层${index}, 颜色=${stack.color}`);
                stack.layers.top.destroy();
                stack.layers.top = undefined;
            }
        });
    }
}
