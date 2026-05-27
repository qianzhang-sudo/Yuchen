/**
 * 产品信息组件
 * 从UIComponents.ts拆分出来
 */

import { Scene } from 'phaser';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { ScreenOrientation } from '../types/GameTypes';
import { getElementConfig } from '../config/ui-layout-config';
import { BaseUIElement, UIElementConfig } from './UIBase';

/**
 * 产品信息组件
 */
export class ProductInfoElement extends BaseUIElement {
  private productImage: Phaser.GameObjects.Image;

  constructor(scene: Scene, config: UIElementConfig) {
    super(scene, config);
  }

  protected setupElement(): void {
    this.updatePosition();
    this.createProductImage();
  }

  protected updatePosition(): void {
    // 使用新配置系统
    const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
    const config = getElementConfig('productInfo', isLandscape);
    
    if (config?.position) {
      this.setPosition(config.position.x, config.position.y);
    } else {
      // 兼容性：使用原有方法
      const position = this.layoutManager.getElementPosition(LayoutElement.PRODUCT_INFO);
      this.setPosition(position.x, position.y);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    return 'productInfo';
  }

  private createProductImage(): void {
    const productKey = this.assetManager.getUIKey('product');
    this.productImage = this.scene.add.image(0, 0, productKey);
    this.productImage.setOrigin(0, 0);
    this.add(this.productImage);
  }
}
