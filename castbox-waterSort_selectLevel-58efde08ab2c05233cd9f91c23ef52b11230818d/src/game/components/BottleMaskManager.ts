import { GameObjects } from "phaser";
import { AssetKeys } from "@/constants/assets";

/**
 * 瓶子遮罩管理器
 * 负责处理瓶子的遮罩创建、更新和管理
 */
export class BottleMaskManager {
    private scene: Phaser.Scene;
    private bottle: any; // 瓶子实例的引用
    
    // 遮罩相关属性
    public bottleMask: Phaser.Display.Masks.BitmapMask | null = null;
    public maskImage: Phaser.GameObjects.Image | null = null;
    public maskShape: Phaser.GameObjects.Graphics | null = null;

    constructor(scene: Phaser.Scene, bottle: any) {
        this.scene = scene;
        this.bottle = bottle;
    }

    /**
     * 智能遮罩初始化方法
     * 自动检测遮罩格式并应用最佳修复方案
     */
    public initSmartMask(x: number, y: number): void {
        
        
        // 检查遮罩资源是否存在
        if (!this.scene.textures.exists(AssetKeys.BOTTLE_MASK)) {
            console.warn('⚠️ 遮罩资源不存在，使用几何遮罩');
            this.createGeometryMask();
            return;
        }

        // 创建遮罩图像 - 遮罩尺寸与瓶子完全一致（1:1比例）
        this.maskImage = new GameObjects.Sprite(this.scene, x, y, AssetKeys.BOTTLE_MASK)
            .setDisplaySize(this.bottle.bottleWidth, this.bottle.bottleHeight);
        
        // 检测遮罩格式并应用修复
        this.detectAndFixMaskFormat();
    }

    /**
     * 检测遮罩格式并自动修复
     * 根据Debug模式分析，遮罩可能是"白色透明背景的杯子轮廓"格式
     */
    private detectAndFixMaskFormat(): void {
        
        
        try {
            // 获取遮罩纹理信息
            const texture = this.scene.textures.get(AssetKeys.BOTTLE_MASK);
            if (!texture || !texture.source[0]) {
                throw new Error('无法获取遮罩纹理');
            }

            const source = texture.source[0];

            // 方案1：尝试标准位图遮罩
            if (this.tryStandardBitmapMask()) {
                
                return;
            }

            // 方案2：检测并修复轮廓格式遮罩
            if (this.tryInvertedMask()) {
                
                return;
            }

            // 方案3：使用几何遮罩作为降级方案
            
            this.createGeometryMask();

        } catch (error) {
            console.error('❌ 遮罩格式检测失败:', error);
            
            this.createGeometryMask();
        }
    }

    /**
     * 尝试创建标准位图遮罩
     */
    private tryStandardBitmapMask(): boolean {
        try {
            
            
            if (this.bottleMask) {
                this.bottleMask.destroy();
            }
            
            if (this.maskImage) {
                this.bottleMask = this.maskImage.createBitmapMask();
                this.bottle.setMask(this.bottleMask);
            }
            
            // 延迟验证遮罩效果
            this.scene.time.delayedCall(100, () => {
                if (!this.validateMaskEffectiveness()) {
                    
                    this.tryInvertedMask() || this.createGeometryMask();
                }
            });
            
            return true;
        } catch (error) {
            console.warn('❌ 标准位图遮罩创建失败:', error);
            return false;
        }
    }

    /**
     * 尝试创建反转遮罩（针对轮廓格式）
     */
    private tryInvertedMask(): boolean {
        try {
            
            
            const originalTexture = this.scene.textures.get(AssetKeys.BOTTLE_MASK);
            if (!originalTexture || !originalTexture.source[0]) {
                
                return false;
            }

            // 创建反转纹理的唯一键名
            const invertedKey = `inverted-bottle-mask-${this.bottle.id}`;
            
            // 如果已存在反转纹理，直接使用
            if (this.scene.textures.exists(invertedKey)) {
                
                if (this.maskImage) {
                    this.maskImage.setTexture(invertedKey);
                    this.bottleMask = this.maskImage.createBitmapMask();
                    this.bottle.setMask(this.bottleMask);
                }
                return true;
            }

            // 创建反转纹理
            if (!this.createInvertedTexture(originalTexture, invertedKey)) {
                
                return false;
            }

            // 使用反转纹理创建遮罩
            if (this.maskImage) {
                this.maskImage.setTexture(invertedKey);
                this.bottleMask = this.maskImage.createBitmapMask();
                this.bottle.setMask(this.bottleMask);
            }

            return true;
        } catch (error) {
            console.warn('❌ 反转遮罩创建失败:', error);
            return false;
        }
    }

    /**
     * 创建反转纹理
     */
    private createInvertedTexture(originalTexture: Phaser.Textures.Texture, invertedKey: string): boolean {
        try {
            const source = originalTexture.source[0];
            console.log('📊 分析原始遮罩纹理:', {
                width: source.width,
                height: source.height,
                key: originalTexture.key
            });

            // 创建反转纹理
            const canvas = this.scene.textures.createCanvas(invertedKey, source.width, source.height);
            
            if (!canvas || !canvas.canvas) {
                
                return false;
            }

            const context = canvas.canvas.getContext('2d');
            if (!context) {
                
                return false;
            }

            // 绘制原始图像
            const img = source.image;
            if (!(img instanceof HTMLImageElement || img instanceof HTMLCanvasElement)) {
                
                return false;
            }

            context.drawImage(img, 0, 0);
            
            // 获取图像数据并反转
            const imageData = context.getImageData(0, 0, canvas.canvas.width, canvas.canvas.height);
            const data = imageData.data;
            
            // 简单反转：透明变不透明，不透明变透明
            for (let i = 3; i < data.length; i += 4) {
                data[i] = 255 - data[i];
            }
            
            context.putImageData(imageData, 0, 0);
            canvas.refresh();
            
            
            return true;
            
        } catch (error) {
            console.warn('❌ 反转纹理创建失败:', error);
            return false;
        }
    }

    /**
     * 创建几何遮罩作为降级方案
     */
    public createGeometryMask(): void {
        
        
        // 清除现有遮罩
        this.clearMask();
        
        // 创建几何遮罩图形
        this.maskShape = this.scene.add.graphics();
        this.maskShape.fillStyle(0xffffff);
        
        // 更精确的瓶子形状参数
        const centerX = this.bottle.bottleWidth / 2;
        const centerY = this.bottle.bottleHeight / 2;
        const bottleNeckWidth = this.bottle.bottleWidth * 0.25;  // 瓶颈更窄
        const bottleShoulderWidth = this.bottle.bottleWidth * 0.85; // 瓶肩
        const bottleBodyWidth = this.bottle.bottleWidth * 0.75;   // 瓶身
        const neckHeight = this.bottle.bottleHeight * 0.15;       // 瓶颈高度
        const shoulderHeight = this.bottle.bottleHeight * 0.25;   // 瓶肩高度
        
        this.maskShape.beginPath();
        
        // 瓶口（顶部）
        const topY = centerY - this.bottle.bottleHeight / 2;
        this.maskShape.moveTo(centerX - bottleNeckWidth / 2, topY);
        this.maskShape.lineTo(centerX + bottleNeckWidth / 2, topY);
        
        // 瓶颈右侧
        this.maskShape.lineTo(centerX + bottleNeckWidth / 2, topY + neckHeight);
        
        // 瓶肩右侧（使用直线近似曲线）
        this.maskShape.lineTo(centerX + bottleShoulderWidth / 2, topY + shoulderHeight);
        
        // 瓶身右侧
        this.maskShape.lineTo(centerX + bottleBodyWidth / 2, centerY + this.bottle.bottleHeight / 2);
        
        // 瓶底
        this.maskShape.lineTo(centerX - bottleBodyWidth / 2, centerY + this.bottle.bottleHeight / 2);
        
        // 瓶身左侧
        this.maskShape.lineTo(centerX - bottleShoulderWidth / 2, topY + shoulderHeight);
        
        // 瓶肩左侧
        this.maskShape.lineTo(centerX - bottleNeckWidth / 2, topY + neckHeight);
        
        // 闭合路径
        this.maskShape.closePath();
        this.maskShape.fillPath();
        
        // 设置遮罩位置
        this.maskShape.setPosition(this.bottle.x, this.bottle.y);
        
        // 创建几何遮罩
        const geometryMask = this.maskShape.createGeometryMask();
        this.bottle.setMask(geometryMask);
        
        
    }

    /**
     * 更新遮罩位置
     */
    public updateMaskPosition(x: number, y: number): void {
        const shapeX = this.bottle.bottleWidth / 2, shapeY = this.bottle.bottleHeight / 2;
        
        if (this.maskImage) {
            this.maskImage.setPosition(x + shapeX, y + shapeY);
        }
        
        if (this.maskShape) {
            this.maskShape.setPosition(x, y);
        }
    }

    /**
     * 更新遮罩缩放
     */
    public updateMaskScale(bottleWidth: number, bottleHeight: number, scale: number): void {
        try {
            if (this.maskImage) {
                this.maskImage.setDisplaySize(bottleWidth, bottleHeight);
                
                // 重新创建位图遮罩
                if (this.bottleMask) {
                    this.bottleMask.destroy();
                }
                this.bottleMask = this.maskImage.createBitmapMask();
                this.bottle.setMask(this.bottleMask);
            } else if (this.maskShape) {
                // 重新创建几何遮罩以匹配新尺寸
                this.maskShape.destroy();
                this.createGeometryMask();
            }
        } catch (error) {
            console.error('❌ 遮罩缩放更新失败:', error);
        }
    }

    /**
     * 清除遮罩
     */
    public clearMask(): void {
        if (this.bottleMask) {
            this.bottleMask.destroy();
            this.bottleMask = null;
        }
        
        if (this.maskImage) {
            this.maskImage.destroy();
            this.maskImage = null;
        }
        
        if (this.maskShape) {
            this.maskShape.destroy();
            this.maskShape = null;
        }
        
        this.bottle.clearMask();
    }

    /**
     * 验证遮罩效果
     */
    private validateMaskEffectiveness(): boolean {
        // 简单的遮罩效果验证
        if (!this.bottle.mask) {
            
            return false;
        }
        
        
        return true;
    }

    /**
     * 重新创建遮罩
     */
    public recreateMask(): void {
        
        try {
            // 保存当前位置
            const x = this.bottle.x + this.bottle.bottleWidth / 2;
            const y = this.bottle.y + this.bottle.bottleHeight / 2;
            
            // 清除现有遮罩
            this.clearMask();
            
            // 重新初始化遮罩
            this.initSmartMask(x, y);
        } catch (error) {
            console.error('❌ 遮罩重新创建失败:', error);
            this.clearMask();
        }
    }

    /**
     * 销毁遮罩管理器
     */
    public destroy(): void {
        this.clearMask();
    }
}