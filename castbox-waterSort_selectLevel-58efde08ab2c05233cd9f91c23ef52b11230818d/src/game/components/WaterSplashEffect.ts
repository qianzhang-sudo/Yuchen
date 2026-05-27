import { Scene } from 'phaser';
import { Colors } from '@/constants/stats';
import { getLiquidColor } from '@/game/utils/LiquidColorCache';

// 粒子配置接口
export interface WaterSplashConfig {
  particleCount: number;      // 粒子数量
  lifespan: number;           // 生命周期（毫秒）
  speedMin: number;           // 最小速度
  speedMax: number;           // 最大速度
  angleMin: number;           // 最小发射角度（度）
  angleMax: number;           // 最大发射角度（度）
  sizeMin: number;            // 最小粒子大小
  sizeMax: number;            // 最大粒子大小
  gravity: number;            // 重力加速度
  fadeOutRatio: number;       // 淡出时间比例
  boundaryPadding: number;    // 瓶子边界内边距
}

// 单个粒子的数据结构
interface Particle {
  x: number;
  y: number;
  vx: number;                // X方向速度
  vy: number;                // Y方向速度
  size: number;
  alpha: number;
  life: number;               // 剩余生命值
  maxLife: number;           // 最大生命值
  color: number;             // 颜色值
}

// 默认配置
const DEFAULT_CONFIG: WaterSplashConfig = {
  particleCount: 10,
  lifespan: 400,
  speedMin: 30,
  speedMax: 100,
  angleMin: -45,
  angleMax: 45,
  sizeMin: 2,
  sizeMax: 5,
  gravity: 250,
  fadeOutRatio: 0.3,
  boundaryPadding: 10
};

export class WaterSplashEffect {
  private scene: Scene;
  private particles: Particle[] = [];
  private graphics: Phaser.GameObjects.Graphics;
  private config: WaterSplashConfig;
  private updateCallback?: (delta: number) => void;
  private container?: Phaser.GameObjects.Container;
  public active: boolean = false; // 添加active属性

  // 瓶子边界限制
  private bottleBounds?: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };

  constructor(scene: Scene, config?: Partial<WaterSplashConfig>, container?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.container = container;

    // 创建Graphics对象用于绘制所有粒子
    this.graphics = scene.add.graphics();

    if (container) {
      // 如果有容器，将graphics添加为容器的子元素
      container.add(this.graphics);
      // 相对于容器的深度
      this.graphics.setDepth(31);
    } else {
      // 独立的深度设置
      this.graphics.setDepth(31);
    }
  }

  /**
   * 设置瓶子边界
   */
  setBottleBounds(x: number, y: number, width: number, height: number) {
    const padding = this.config.boundaryPadding;
    this.bottleBounds = {
      left: x + padding,
      right: x + width - padding,
      top: y + padding,
      bottom: y + height - padding
    };
  }

  /**
   * 创建水花效果
   * @param x 水花中心X坐标（世界坐标）
   * @param y 水花中心Y坐标（世界坐标）
   * @param color 液体颜色
   * @param bottleX 瓶子X坐标
   * @param bottleY 瓶子Y坐标
   * @param bottleWidth 瓶子宽度
   * @param bottleHeight 瓶子高度
   */
  create(
    x: number,
    y: number,
    color: Colors,
    bottleX: number,
    bottleY: number,
    bottleWidth: number,
    bottleHeight: number
  ) {
    // 如果graphics是容器的子元素，需要转换坐标
    let particleX = x;
    let particleY = y;

    if (this.container) {
      // 转换为相对于容器的坐标
      particleX = x - this.container.x;
      particleY = y - this.container.y;

      // 边界也需要转换为相对坐标
      this.setBottleBounds(0, 0, bottleWidth, bottleHeight);
    } else {
      // 设置世界坐标的瓶子边界
      this.setBottleBounds(bottleX, bottleY, bottleWidth, bottleHeight);
    }

    // 获取颜色值
    const colorValue = getLiquidColor(color);

    // 生成粒子
    for (let i = 0; i < this.config.particleCount; i++) {
      // 随机角度（向上偏向）
      const angle = Phaser.Math.Between(this.config.angleMin, this.config.angleMax) * Math.PI / 180;

      // 随机速度
      const speed = Phaser.Math.Between(this.config.speedMin, this.config.speedMax);

      // 随机大小
      const size = Phaser.Math.FloatBetween(this.config.sizeMin, this.config.sizeMax);

      // 添加一些水平扩散
      const spread = Phaser.Math.Between(-20, 20);

      this.particles.push({
        x: particleX + spread,
        y: particleY,
        vx: Math.sin(angle) * speed,
        vy: -Math.abs(Math.cos(angle) * speed), // 确保初始向上
        size: size,
        alpha: 1,
        life: this.config.lifespan,
        maxLife: this.config.lifespan,
        color: colorValue
      });
    }

    // 设置active状态
    this.active = true;

    console.log(`【水花功能】创建水花效果 - 粒子数: ${this.particles.length}, 颜色: ${color}, 位置: (${particleX.toFixed(1)}, ${particleY.toFixed(1)})`);
  }

  /**
   * 更新粒子状态
   * @param delta 时间增量（毫秒）
   */
  update(delta: number) {
    // 清空画布
    this.graphics.clear();

    // 如果没有粒子，设置状态并返回
    if (this.particles.length === 0) {
      this.active = false;
      return;
    }

    console.log(`【水花功能】更新水花 - 剩余粒子: ${this.particles.length}, delta: ${delta}`);

    // 更新每个粒子
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const particle = this.particles[i];

      // 更新物理
      const deltaSeconds = delta / 1000;

      // 应用重力
      particle.vy += this.config.gravity * deltaSeconds;

      // 更新位置
      const nextX = particle.x + particle.vx * deltaSeconds;
      const nextY = particle.y + particle.vy * deltaSeconds;

      // 边界检测和反弹
      if (this.bottleBounds) {
        // 水平边界
        if (nextX - particle.size < this.bottleBounds.left) {
          particle.x = this.bottleBounds.left + particle.size;
          particle.vx = Math.abs(particle.vx) * 0.5; // 反弹并减速
        } else if (nextX + particle.size > this.bottleBounds.right) {
          particle.x = this.bottleBounds.right - particle.size;
          particle.vx = -Math.abs(particle.vx) * 0.5; // 反弹并减速
        } else {
          particle.x = nextX;
        }

        // 垂直边界
        if (nextY - particle.size < this.bottleBounds.top) {
          particle.y = this.bottleBounds.top + particle.size;
          particle.vy = Math.abs(particle.vy) * 0.3; // 顶部反弹
        } else if (nextY + particle.size > this.bottleBounds.bottom) {
          particle.y = this.bottleBounds.bottom - particle.size;
          particle.vy = -Math.abs(particle.vy) * 0.3; // 底部反弹
          particle.vx *= 0.8; // 底部摩擦力
        } else {
          particle.y = nextY;
        }
      } else {
        particle.x = nextX;
        particle.y = nextY;
      }

      // 更新生命值
      particle.life -= delta;

      // 强制清理超时粒子（添加安全检查）
      if (particle.life <= 0 || particle.alpha <= 0.01) {
        this.particles.splice(i, 1);
        continue;
      }

      // 更新透明度（淡出效果）
      if (particle.life < particle.maxLife * this.config.fadeOutRatio) {
        particle.alpha = particle.life / (particle.maxLife * this.config.fadeOutRatio);
      }

      // 粒子大小随生命值减小
      const sizeScale = 0.5 + (particle.life / particle.maxLife) * 0.5;
      const currentSize = particle.size * sizeScale;

      // 只绘制可见的粒子
      if (particle.alpha > 0.01 && currentSize > 0.1) {
        this.graphics.fillStyle(particle.color, particle.alpha);
        this.graphics.fillCircle(particle.x, particle.y, currentSize);
      }
    }

    // 如果没有粒子了，确保清理graphics并设置状态
    if (this.particles.length === 0) {
      this.graphics.clear();
      this.active = false;
    }
  }

  /**
   * 清理所有粒子
   */
  clear() {
    this.particles = [];
    this.graphics.clear();
    this.active = false;
  }

  /**
   * 销毁效果
   */
  destroy() {
    this.clear();
    this.graphics.destroy();
  }

  /**
   * 获取当前活跃粒子数量
   */
  getParticleCount(): number {
    return this.particles.length;
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<WaterSplashConfig>) {
    this.config = { ...this.config, ...config };
  }

  /**
   * 设置Graphics对象的深度
   */
  setDepth(depth: number) {
    this.graphics.setDepth(depth);
  }
}
