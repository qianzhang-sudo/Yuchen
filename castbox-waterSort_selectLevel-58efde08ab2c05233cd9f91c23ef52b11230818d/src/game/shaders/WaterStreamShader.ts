import { Scene } from 'phaser';

/**
 * 优化的水流效果 - 使用Graphics实现圆弧边缘和描边
 */
export class WaterStreamEffect extends Phaser.GameObjects.Graphics {
    private baseColor: number;
    private borderColor: number;
    private streamWidth: number;
    private streamHeight: number;
    private time: number = 0;
    private bubbles: Array<{y: number, x: number, size: number, speed: number}> = [];

    constructor(scene: Scene, x: number, y: number, width: number, height: number, color: number) {
        super(scene);

        this.streamWidth = width;
        this.streamHeight = height;
        this.baseColor = color;

        // 计算描边颜色（更亮的版本）
        const r = ((color >> 16) & 0xff);
        const g = ((color >> 8) & 0xff);
        const b = (color & 0xff);
        this.borderColor = Phaser.Display.Color.GetColor(
            Math.min(255, r + 100), // +40%亮度，让描边更明显
            Math.min(255, g + 100),
            Math.min(255, b + 100)
        );

        // 设置位置
        this.setPosition(x, y);

        // 初始化气泡
        this.initBubbles();

        // 绘制初始水流
        this.drawWaterStream();

        // 添加到场景
        scene.add.existing(this);
    }

    /**
     * 初始化气泡效果
     */
    private initBubbles(): void {
        const bubbleCount = 3 + Math.floor(Math.random() * 3); // 3-5个气泡
        for (let i = 0; i < bubbleCount; i++) {
            this.bubbles.push({
                y: Math.random() * this.streamHeight,
                x: (Math.random() - 0.5) * this.streamWidth * 0.4, // 在中心附近随机分布
                size: 0.5 + Math.random() * 1, // 0.5-1.5像素
                speed: 0.5 + Math.random() * 1 // 不同的下落速度
            });
        }
    }

    /**
     * 绘制水流效果
     */
    private drawWaterStream(): void {
        this.clear();

        const width = this.streamWidth;
        const height = this.streamHeight;

        // 动态调整圆弧半径，创造脉动效果
        const basRadius = width * 0.4;
        const radiusPulse = Math.sin(this.time * 0.003) * width * 0.02; // 轻微脉动
        const radius = basRadius + radiusPulse;

        // 先绘制一个稍大的渐变层（模拟从描边到主体的渐变）
        const gradientLayers = 3; // 渐变层数
        for (let i = gradientLayers; i > 0; i--) {
            const layerOffset = i * 0.5; // 每层向外扩展0.5像素
            const alpha = 0.3 + (gradientLayers - i) * 0.2; // 渐变透明度

            // 混合颜色：从描边色渐变到基础色
            const blendRatio = i / gradientLayers;
            const blendedColor = this.blendColors(this.borderColor, this.baseColor, blendRatio);

            this.lineStyle(0);
            this.fillStyle(blendedColor, alpha);
            this.drawWaveRect(-width/2 - layerOffset, -layerOffset, width + layerOffset * 2, height + layerOffset * 2, radius);
        }

        // 绘制主体水流（带波动边缘）
        this.lineStyle(0.5, this.borderColor, 1); // 极细描边0.5像素，完全不透明
        this.fillStyle(this.baseColor, 0.7); // 主体透明度0.7
        this.drawWaveRect(-width/2, 0, width, height, radius);

        // 添加流动纹理（多条竖向流线）
        this.lineStyle(0);
        for (let i = 0; i < 3; i++) {
            const xOffset = (i - 1) * width * 0.15;
            const flowY = (this.time * 0.002 + i * 0.3) % 1;
            const flowHeight = height * 0.3;
            const flowAlpha = 0.1 * (1 - Math.abs(flowY - 0.5) * 2); // 中间最亮，两端渐隐

            this.fillStyle(0xffffff, flowAlpha);
            this.fillRect(xOffset - 1, flowY * height, 2, flowHeight);
        }

        // 绘制气泡
        this.fillStyle(0xffffff, 0.5);
        this.bubbles.forEach(bubble => {
            // 波动的x位置
            const waveX = bubble.x + Math.sin(this.time * 0.002 + bubble.y * 0.01) * 2;
            this.fillCircle(waveX, bubble.y, bubble.size);
        });

        // 添加内部高光效果（模拟立体感）- 带动态变化
        const highlightWidth = width * 0.25;
        const highlightAlpha = 0.15 + Math.sin(this.time * 0.004) * 0.05; // 闪烁效果
        this.fillStyle(0xffffff, highlightAlpha);
        this.fillRect(-highlightWidth/2, height * 0.1, highlightWidth, height * 0.5);

        // 添加折射光带效果
        const refractionY = (this.time * 0.001) % 1;
        this.fillStyle(0xffffff, 0.08);
        this.fillRect(-width/2, refractionY * height, width, 5);
    }

    /**
     * 绘制带波动边缘的圆角矩形
     */
    private drawWaveRect(x: number, y: number, width: number, height: number, radius: number): void {
        // 限制半径不超过宽度的一半
        radius = Math.min(radius, width / 2);

        this.beginPath();

        // 顶部左圆弧
        this.arc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);

        // 顶部直线
        this.lineTo(x + width - radius, y);

        // 顶部右圆弧
        this.arc(x + width - radius, y + radius, radius, Math.PI * 1.5, 0);

        // 右侧波动线（代替直线）
        const segments = 10;
        for (let i = 0; i <= segments; i++) {
            const segY = y + radius + (height - radius * 2) * (i / segments);
            const waveX = x + width + Math.sin(segY * 0.05 + this.time * 0.003) * 1; // 1像素波动
            if (i === 0) {
                this.lineTo(waveX, segY);
            } else {
                this.lineTo(waveX, segY);
            }
        }

        // 底部右圆弧
        this.arc(x + width - radius, y + height - radius, radius, 0, Math.PI * 0.5);

        // 底部直线
        this.lineTo(x + radius, y + height);

        // 底部左圆弧
        this.arc(x + radius, y + height - radius, radius, Math.PI * 0.5, Math.PI);

        // 左侧波动线
        for (let i = segments; i >= 0; i--) {
            const segY = y + radius + (height - radius * 2) * (i / segments);
            const waveX = x + Math.sin(segY * 0.05 + this.time * 0.003 + Math.PI) * 1; // 反相位波动
            this.lineTo(waveX, segY);
        }

        this.closePath();
        this.fillPath();
        this.strokePath(); // 绘制描边
    }

    /**
     * 混合两种颜色
     */
    private blendColors(color1: number, color2: number, ratio: number): number {
        const r1 = (color1 >> 16) & 0xff;
        const g1 = (color1 >> 8) & 0xff;
        const b1 = color1 & 0xff;

        const r2 = (color2 >> 16) & 0xff;
        const g2 = (color2 >> 8) & 0xff;
        const b2 = color2 & 0xff;

        const r = Math.round(r1 * ratio + r2 * (1 - ratio));
        const g = Math.round(g1 * ratio + g2 * (1 - ratio));
        const b = Math.round(b1 * ratio + b2 * (1 - ratio));

        return Phaser.Display.Color.GetColor(r, g, b);
    }

    /**
     * 绘制圆角矩形（顶部和底部圆弧）
     */
    private drawRoundedRect(x: number, y: number, width: number, height: number, radius: number): void {
        // 限制半径不超过宽度的一半
        radius = Math.min(radius, width / 2);

        this.beginPath();

        // 顶部左圆弧
        this.arc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);

        // 顶部直线
        this.lineTo(x + width - radius, y);

        // 顶部右圆弧
        this.arc(x + width - radius, y + radius, radius, Math.PI * 1.5, 0);

        // 右侧直线
        this.lineTo(x + width, y + height - radius);

        // 底部右圆弧
        this.arc(x + width - radius, y + height - radius, radius, 0, Math.PI * 0.5);

        // 底部直线
        this.lineTo(x + radius, y + height);

        // 底部左圆弧
        this.arc(x + radius, y + height - radius, radius, Math.PI * 0.5, Math.PI);

        // 左侧直线
        this.lineTo(x, y + radius);

        this.closePath();
        this.fillPath();
        this.strokePath(); // 绘制描边
    }

    /**
     * 更新流动效果
     */
    public updateFlow(time: number): void {
        this.time = time;

        // 更新气泡位置
        this.bubbles.forEach(bubble => {
            bubble.y += bubble.speed;
            // 如果气泡到达底部，重置到顶部
            if (bubble.y > this.streamHeight) {
                bubble.y = 0;
                bubble.x = (Math.random() - 0.5) * this.streamWidth * 0.4;
            }
        });

        // 重新绘制水流（包含所有动态效果）
        this.drawWaterStream();

        // 轻微的摆动
        const wobble = Math.sin(time * 0.002) * 0.5;
        this.setRotation(wobble * Math.PI / 180);
    }
}

/**
 * 水流Shader包装类 - 提供统一接口
 */
export class WaterStreamShader {
    public graphics: WaterStreamEffect;

    constructor(scene: Scene, x: number, y: number, width: number, height: number, color: number) {
        this.graphics = new WaterStreamEffect(scene, x, y, width, height, color);
    }

    // 提供兼容的接口
    setPosition(x: number, y: number): this {
        this.graphics.setPosition(x, y);
        return this;
    }

    setDepth(depth: number): this {
        this.graphics.setDepth(depth);
        return this;
    }

    setAlpha(alpha: number): this {
        this.graphics.setAlpha(alpha);
        return this;
    }

    setOrigin(x: number, y: number): this {
        // Graphics对象没有origin，忽略
        return this;
    }

    destroy(): void {
        this.graphics.destroy();
    }

    get scaleX(): number {
        return this.graphics.scaleX;
    }

    set scaleX(value: number) {
        this.graphics.scaleX = value;
    }

    get active(): boolean {
        return this.graphics.active;
    }

    updateTime(time: number): void {
        this.graphics.updateFlow(time);
    }
}

/**
 * 水流管理器 - 用于创建和管理优化的水流效果
 */
export class WaterStreamManager {
    private scene: Scene;
    private activeStreams: WaterStreamShader[] = [];

    constructor(scene: Scene) {
        this.scene = scene;
    }

    /**
     * 创建优化的水流
     */
    createWaterStream(
        x: number,
        y: number,
        width: number,
        height: number,
        color: number
    ): WaterStreamShader {
        const stream = new WaterStreamShader(this.scene, x, y, width, height, color);
        this.activeStreams.push(stream);
        return stream;
    }

    /**
     * 更新所有活动的水流
     */
    update(time: number): void {
        this.activeStreams.forEach(stream => {
            if (stream && stream.active) {
                stream.updateTime(time);
            }
        });
    }

    /**
     * 清理已销毁的水流
     */
    cleanup(): void {
        this.activeStreams = this.activeStreams.filter(stream => stream && stream.active);
    }

    /**
     * 销毁所有水流
     */
    destroy(): void {
        this.activeStreams.forEach(stream => {
            if (stream && stream.active) {
                stream.destroy();
            }
        });
        this.activeStreams = [];
    }
}