/**
 * 标题组件
 * 从UIComponents.ts拆分出来
 */

import { Scene, GameObjects } from 'phaser';
import { LayoutManager, LayoutElement } from '../managers/LayoutManager';
import { ScreenOrientation } from '../types/GameTypes';
import { getElementConfig } from '../config/ui-layout-config';
import { BaseUIElement, TitleType } from './UIBase';
import { UIElementConfig } from '../config/layout-types';

/**
 * 标题组件
 */
export class TitleElement extends BaseUIElement {
  private titleImage?: GameObjects.Image;
  private titleText?: GameObjects.Text;
  private currentTitleType: TitleType;

  constructor(scene: Scene, titleType: TitleType, config: UIElementConfig) {
    super(scene, config);
    
    // 验证 titleType 参数
    if (!titleType) {
      this.currentTitleType = TitleType.LEVEL1;
    } else if (!Object.values(TitleType).includes(titleType)) {
      this.currentTitleType = TitleType.LEVEL1;
    } else {
      this.currentTitleType = titleType;
    }
  }

  protected setupElement(): void {
    this.updatePosition();
    
    // 检查是否使用文字显示（LEVEL1使用文字，其他使用图片）
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      // 确保先清理已存在的元素
      if (this.titleImage) {
        this.titleImage.destroy();
        this.titleImage = undefined;
      }
      if (this.titleText) {
        this.titleText.destroy();
        this.titleText = undefined;
      }
      
      // LEVEL1 且有 textStyle 配置时，强制使用文字
      if (this.currentTitleType === TitleType.LEVEL1 && config?.textStyle) {
        console.log('[TitleElement] 使用文字显示 LEVEL1 标题:', config.textStyle);
        // 使用文字显示
        this.createTitleText(config);
      } else {
        console.log('[TitleElement] 使用图片显示标题:', this.currentTitleType);
        // 使用图片显示
        this.createTitleImage();
      }
      
      if (config) {
        // 应用scale属性
        if (config.scale !== undefined) {
          if (typeof config.scale === 'number') {
            this.setScale(config.scale);
          } else {
            this.setScale(config.scale.x, config.scale.y);
          }
        }
        
        // 应用其他配置属性
        if (config.alpha !== undefined) {
          this.setAlpha(config.alpha);
        }
        if (config.rotation !== undefined) {
          this.setRotation(config.rotation);
        }
        if (config.visible !== undefined) {
          this.setVisible(config.visible);
        }
        if (config.depth !== undefined) {
          this.setDepth(config.depth);
        }
      }
    } else {
      // 如果没有配置，默认使用图片
      this.createTitleImage();
    }
  }

  protected updatePosition(): void {
    // 首先尝试使用新配置系统
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config?.position) {
        this.setPosition(config.position.x, config.position.y);
        return;
      }
    }

    // 兼容性：使用原有的布局元素映射
    let layoutElement: LayoutElement;
    
    switch (this.currentTitleType) {
      case TitleType.LEVEL1:
        layoutElement = LayoutElement.TITLE_LEVEL1;
        break;
      case TitleType.TRANSITION:
        layoutElement = LayoutElement.TITLE_TRANSITION;
        break;
      case TitleType.LEVEL2:
        layoutElement = LayoutElement.TITLE_LEVEL2;
        break;
      default:
        layoutElement = LayoutElement.TITLE_LEVEL1;
        break;
    }
    
    try {
      const position = this.layoutManager.getElementPosition(layoutElement);
      this.setPosition(position.x, position.y);
    } catch (error) {
      this.setPosition(100, 100);
    }
  }

  /**
   * 重写获取元素配置名称
   */
  protected getElementConfigName(): string | null {
    switch (this.currentTitleType) {
      case TitleType.LEVEL1:
        return 'title';
      case TitleType.TRANSITION:
        return 'titleTransition';
      case TitleType.LEVEL2:
        return 'titleLevel2';
      default:
        return 'title';
    }
  }

  private createTitleText(config: UIElementConfig): void {
    try {
      if (!config.textStyle) {
        return;
      }
      
      const textStyle = config.textStyle;
      const textContent = textStyle.text || 'FILL THE NUMBERS';
      
      const style: Phaser.Types.GameObjects.Text.TextStyle = {
        fontSize: textStyle.fontSize || '72px',
        fontFamily: textStyle.fontFamily || 'Arial Black',
        color: textStyle.color || '#000000',
        fontStyle: textStyle.fontStyle || 'bold',
        fontWeight: textStyle.fontWeight || 'bold',
        align: textStyle.align || 'left'
      };
      
      this.titleText = this.scene.add.text(0, 0, textContent, style);
      this.titleText.setOrigin(0, 0);
      this.add(this.titleText);
    } catch (error) {
      console.error('[TitleElement] 创建文字标题失败:', error);
      // 创建后备文字
      this.titleText = this.scene.add.text(0, 0, 'FILL THE NUMBERS', {
        fontSize: '72px',
        fontFamily: 'Arial Black',
        color: '#000000',
        fontStyle: 'bold'
      });
      this.titleText.setOrigin(0, 0);
      this.add(this.titleText);
    }
  }

  private createTitleImage(): void {
    try {
      if (!this.currentTitleType) {
        return;
      }
      
      const imageKey = this.assetManager.getTitleKey(this.currentTitleType);
      this.titleImage = this.scene.add.image(0, 0, imageKey);
      this.titleImage.setOrigin(0, 0);
      this.add(this.titleImage);
    } catch (error) {
      // 创建一个占位符文本作为后备方案
      const placeholderText = this.scene.add.text(0, 0, `Title: ${this.currentTitleType}`, {
        fontSize: '32px',
        color: '#000000'
      });
      placeholderText.setOrigin(0, 0);
      this.add(placeholderText);
    }
  }

  public changeTitleType(newType: TitleType, animate: boolean = false): void {
    if (newType === this.currentTitleType) return;
    
    this.currentTitleType = newType;
    
    if (animate) {
      this.playTitleChangeAnimation();
    } else {
      this.updateTitleImage();
      this.updatePosition();
    }
  }

  private updateTitleImage(): void {
    const configName = this.getElementConfigName();
    if (configName) {
      const isLandscape = this.layoutManager.getOrientation() === ScreenOrientation.LANDSCAPE;
      const config = getElementConfig(configName, isLandscape);
      
      if (config?.textStyle && this.currentTitleType === TitleType.LEVEL1) {
        // 更新文字
        if (this.titleText) {
          const textStyle = config.textStyle;
          const textContent = textStyle.text || 'FILL THE NUMBERS';
          
          const style: Phaser.Types.GameObjects.Text.TextStyle = {
            fontSize: textStyle.fontSize || '72px',
            fontFamily: textStyle.fontFamily || 'Arial Black',
            color: textStyle.color || '#000000',
            fontStyle: textStyle.fontStyle || 'bold',
            fontWeight: textStyle.fontWeight || 'bold',
            align: textStyle.align || 'left'
          };
          
          this.titleText.setText(textContent);
          this.titleText.setStyle(style);
        } else {
          // 如果文字不存在，创建它
          this.createTitleText(config);
          // 移除旧的图片
          if (this.titleImage) {
            this.titleImage.destroy();
            this.titleImage = undefined;
          }
        }
      } else {
        // 更新图片
        if (this.titleImage) {
          const newImageKey = this.assetManager.getTitleKey(this.currentTitleType);
          this.titleImage.setTexture(newImageKey);
        } else {
          // 如果图片不存在，创建它
          this.createTitleImage();
          // 移除旧的文字
          if (this.titleText) {
            this.titleText.destroy();
            this.titleText = undefined;
          }
        }
      }
    } else {
      // 如果没有配置，使用图片
      if (this.titleImage) {
        const newImageKey = this.assetManager.getTitleKey(this.currentTitleType);
        this.titleImage.setTexture(newImageKey);
      }
    }
  }

  private playTitleChangeAnimation(): void {
    if (this.isAnimating) return;
    
    this.isAnimating = true;
    
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 200,
      ease: 'Power1.easeIn',
      onComplete: () => {
        this.updateTitleImage();
        this.updatePosition();
        
        this.scene.tweens.add({
          targets: this,
          alpha: 1,
          duration: 200,
          ease: 'Power1.easeOut',
          onComplete: () => {
            this.isAnimating = false;
            this.emitEvent('animationComplete', { type: 'titleChange' });
          }
        });
      }
    });
  }
}
