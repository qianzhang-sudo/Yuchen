const scale = 0.5;
export default class ShiningPoint extends Phaser.GameObjects.Graphics {
  directionX: number = Math.random() - .5 + .5;
  directionY: number = Math.random() - .5 + .5;
  radius: number = 2;
  alphaStep = 0.02; // 随机初始方向
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene);
    scene.add.existing(this);
    this.setPosition(x * scale, y * scale);
    this.alpha = 1;
    this.setDepth(1000);
    setInterval(() => {
      this.directionX = 1 * (Math.random() > .5 ? 1 : -1); // 随机改变运动方向
      this.directionY = 1 * (Math.random() > .5 ? 1 : -1);// 随机改变运动方向
    }, 600);
  }

  update(...args: any[]): void {
    this.clear();
    const offsetX = Math.random() * 1
    const offsetY = Math.random() * 1
    if (this.alpha <= 0 || this.alpha >= 1) {
      this.alphaStep *= -1;
    }
    // 更新粒子位置和透明度
    this.x += offsetX * this.directionX;
    this.y += offsetY * this.directionY;
    this.alpha -= this.alphaStep; // 渐变消失
    this.drawGlow(3, Math.abs(this.alpha));
  }


  drawGlow(layers: number = 20, opacity: number = 0.5) {
    for (let i = 0; i < layers; i++) {
      // 计算每层的透明度和半径
      const alpha = (1 - (i / layers)) * opacity; // 从1渐变到0
      const r = this.radius + (i * Math.random() * 5 * opacity); // 增加半径
      this.fillStyle(0xffffff, alpha); // 设置颜色和透明度
      this.fillCircle(this.x, this.y, r); // 绘制圆形
    }
  }
}