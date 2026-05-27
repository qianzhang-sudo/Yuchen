import Phaser from 'phaser';
import { Colors } from '@/constants/stats';
import { getLiquidColor } from '@/game/utils/LiquidColorCache';

/**
 * 瓶子完成时的效果管理器
 * 提供气泡和波浪动画，确保液体层之间不会出现缝隙
 */
export class CompletionEffects {
    private scene: Phaser.Scene;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;
    }

    /**
     * 创建气泡纹理
     */
    private createBubbleTexture(color: Colors): string {
        const textureName = `completion_bubble_${color}`;

        // 如果纹理已存在，直接返回
        if (this.scene.textures.exists(textureName)) {
            return textureName;
        }

        // 创建气泡图形
        const graphics = this.scene.add.graphics();
        const size = 24;

        // 获取颜色值
        const colorValue = getLiquidColor(color);

        // 绘制主气泡（半透明）
        graphics.fillStyle(colorValue, 0.5);
        graphics.fillCircle(size / 2, size / 2, size / 2);

        // 添加高光效果
        graphics.fillStyle(0xffffff, 0.6);
        graphics.fillCircle(size / 2 - size / 6, size / 2 - size / 6, size / 5);

        // 添加边缘
        graphics.lineStyle(1, 0xffffff, 0.3);
        graphics.strokeCircle(size / 2, size / 2, size / 2);

        // 生成纹理
        graphics.generateTexture(textureName, size, size);
        graphics.destroy();

        return textureName;
    }

    /**
     * 创建瓶子完成时的效果
     * @param bottle 瓶子对象
     * @param color 液体颜色
     */
    createCompletionAnimation(bottle: any): void {
        if (!bottle || !bottle.liquidStacks || bottle.liquidStacks.length === 0) {
            return;
        }

        // 获取顶层液体的颜色
        const topStack = bottle.liquidStacks[bottle.liquidStacks.length - 1];
        const color = topStack.color;

        // 1. 创建气泡效果和波浪效果（同时触发）
        this.createBubbleEffect(bottle, color);
        this.createWaveEffect(bottle);

        // 2. 光晕效果已移除
    }

    /**
     * 创建气泡上升效果
     */
    private createBubbleEffect(bottle: any, color: Colors): void {
        const bubbleTexture = this.createBubbleTexture(color);

        // 计算液体顶部位置（使用液体管理器的方法，考虑液体层间距）
        const liquidTopYRelative = bottle.liquidManager ? bottle.liquidManager.getLiquidTopY() : 0;
        const liquidTopY = bottle.y + liquidTopYRelative;

        // 立即创建第一批气泡，然后延迟创建后续批次
        for (let i = 0; i < 3; i++) {
            this.scene.time.delayedCall(i * 200 + 1300, () => {  // 在现有基础上延迟300ms
                // 创建粒子发射器
                const particles = this.scene.add.particles(
                    bottle.x + bottle.bottleWidth / 2,
                    liquidTopY,
                    bubbleTexture,
                    {
                        x: { min: -bottle.bottleWidth * 0.2 * 0.9, max: bottle.bottleWidth * 0.2 * 0.9 },  // 宽度范围减少到原来的90%
                        y: 0,
                        scale: { start: 0.3, end: 0.05, ease: 'Power2' },
                        alpha: { start: 0.8, end: 0, ease: 'Power2' },
                        angle: { min: -10, max: 10 },
                        lifespan: { min: 1200, max: 2000 },
                        frequency: 60,
                        quantity: 3,
                        // 整体上升，左右随机轻微小幅晃动
                        velocityY: { min: -50, max: -30 }, // 向上速度（负值表示向上）
                        velocityX: { min: -4, max: 4 }, // 左右随机轻微小幅晃动，范围 -4 到 +4
                        emitZone: {
                            type: 'random',
                            source: new Phaser.Geom.Rectangle(
                                -bottle.bottleWidth * 0.24 * 0.9,  // 宽度范围减少到原来的90%
                                0,
                                bottle.bottleWidth * 0.48 * 0.9,  // 宽度范围减少到原来的90%
                                5
                            )
                        }
                    }
                );

                // 设置深度，确保在瓶子前面
                particles.setDepth(bottle.depth + 10);

                // 1.5秒后停止发射
                this.scene.time.delayedCall(1500, () => {
                    particles.stop();
                });

                // 3.5秒后销毁粒子系统
                this.scene.time.delayedCall(3500, () => {
                    particles.destroy();
                });
            });
        }
    }

    /**
     * 创建波浪效果 - 通过整体移动液体层实现
     */
    private createWaveEffect(bottle: any): void {
        if (!bottle.liquidStacks || bottle.liquidStacks.length === 0) {
            return;
        }

        // 保存所有液体层的原始位置（但不包括顶部图片，避免影响它）
        const originalPositions = bottle.liquidStacks.map((stack: any) => ({
            side: { x: stack.layers.side.x, y: stack.layers.side.y }
        }));

        // 立即开始波浪效果（与气泡同步）
        // // 第一阶段：所有液体层一起轻微上下浮动
        // bottle.liquidStacks.forEach((stack: any, index: number) => {
        //     // 创建上下浮动效果
        //     this.scene.tweens.add({
        //         targets: stack.layers.side,
        //         y: originalPositions[index].side.y - 4,
        //         duration: 300,
        //         yoyo: true,
        //         repeat: 4,
        //         ease: 'Sine.easeInOut',
        //         // 不更新顶部图片，让它保持不变
        //     });
        // });

        // 第二阶段：创建涟漪效果 - 从顶部到底部的波动（稍微延迟开始）
        for (let i = bottle.liquidStacks.length - 1; i >= 0; i--) {
            const stack = bottle.liquidStacks[i];
            const delay = (bottle.liquidStacks.length - 1 - i) * 50; // 减少延迟，让波浪更快传播

            // 左右微微摆动
            this.scene.tweens.add({
                targets: stack.layers.side,
                x: originalPositions[i].side.x,
                duration: 300,
                yoyo: true,
                repeat: 3,
                ease: 'Sine.easeInOut',
                delay: delay,
                // 不更新顶部图片位置
                onComplete: () => {
                    // 恢复液体层原始位置（不包括顶部图片）
                    stack.layers.side.x = originalPositions[i].side.x;
                }
            });

            // 轻微的缩放动画，模拟液体晃动
            // this.scene.tweens.add({
            //     targets: stack.layers.side,
            //     scaleX: { from: 1.0, to: 1.02 },
            //     scaleY: { from: 1.0, to: 0.98 },
            //     duration: 250,
            //     yoyo: true,
            //     repeat: 4,
            //     ease: 'Sine.easeInOut',
            //     delay: delay
            // });
        }

        // 确保动画结束后所有液体层回到原始位置
        this.scene.time.delayedCall(3000, () => {
            bottle.liquidStacks.forEach((stack: any, index: number) => {
                stack.layers.side.setPosition(
                    originalPositions[index].side.x,
                    originalPositions[index].side.y
                );
                // stack.layers.side.setScale(1, 1);
                // 不修改顶部图片，让它保持原样
            });
        });
    }

    /**
     * 创建瓶子晃动效果
     */
    private createBottleShakeEffect(bottle: any): void {
        const originalX = bottle.x;
        const originalY = bottle.y;
        const originalAngle = bottle.angle || 0;

        // 轻微的晃动动画
        this.scene.tweens.add({
            targets: bottle,
            x: { from: originalX - 2, to: originalX + 2 },
            y: { from: originalY, to: originalY - 3 },
            angle: { from: originalAngle - 1, to: originalAngle + 1 },
            duration: 120,
            yoyo: true,
            repeat: 6,
            ease: 'Sine.easeInOut',
            onComplete: () => {
                // 确保回到原始位置
                bottle.setPosition(originalX, originalY);
                bottle.setAngle(originalAngle);
            }
        });
    }

    /**
     * 创建光晕效果
     */
    private createGlowEffect(bottle: any): void {
        // 创建光晕图形
        const glow = this.scene.add.graphics();

        // 设置光晕位置为瓶子中心
        glow.setPosition(
            bottle.x + bottle.bottleWidth / 2,
            bottle.y + bottle.bottleHeight / 2
        );

        // 绘制渐变光晕
        const radius = Math.max(bottle.bottleWidth, bottle.bottleHeight) * 0.8;
        const colors = [0xffffff, 0xffff88, 0xffffcc];
        const alphas = [0.6, 0.3, 0.1];

        for (let i = 0; i < 3; i++) {
            glow.fillStyle(colors[i], alphas[i]);
            glow.fillCircle(0, 0, radius * (1 - i * 0.3));
        }

        // 设置混合模式和深度
        glow.setBlendMode(Phaser.BlendModes.ADD);
        glow.setDepth(bottle.depth - 1);

        // 光晕展开和消失动画
        glow.setScale(0);
        glow.setAlpha(0);

        this.scene.tweens.add({
            targets: glow,
            scaleX: { from: 0, to: 1.5 },
            scaleY: { from: 0, to: 1.5 },
            alpha: { from: 0.8, to: 0 },
            duration: 1500,
            ease: 'Power2.easeOut',
            onComplete: () => {
                glow.destroy();
            }
        });
    }
}
