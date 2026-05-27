import { Scene, GameObjects } from 'phaser';
import { PORTRAIT_UI_CONFIG, LANDSCAPE_UI_CONFIG, UIConfig, MULTI_LANGUAGE_CONFIG } from '../config/crossmath-config';
import download from '../scenes/constants/download';
import { getCurrentLanguage, t } from '../../utils/i18n';

/**
 * 游戏标题组件
 * 显示产品 logo、CrossMath.png、共享副标题字符串（subtitle.brain）、installText.png 装饰图、安装按钮（install.png）
 */
export class GameTitle {
    private scene: Scene;
    private logo: GameObjects.Image;
    private logoMask: GameObjects.Graphics | null = null;
    private titleText: GameObjects.Text;
    private brainLabelText: GameObjects.Text;
    /** installText.png，与 CTA 的 install 贴图独立 */
    private installTextImage: GameObjects.Image;
    /** 覆盖 installText.png 的白色底板 */
    private installTextLabelBg: GameObjects.Rectangle;
    /** 右上角 installText 对应的多语言文本层 */
    private installTextLabel: GameObjects.Text;
    /** CrossMath.png，与 icon-full 独立 */
    private crossMathImage: GameObjects.Image;
    private installButton: GameObjects.Container;
    private installBg: GameObjects.Image;
    private installText: GameObjects.Text;
    private installBreathTween: Phaser.Tweens.Tween | null = null;
    private installBaseScale: number = 1;
    private readonly installTextYOffset: number = -5;
    private currentOrientation: 'portrait' | 'landscape';
    private uiConfig: UIConfig;

    private resolveLocalizedText(value: unknown, fallback: string): string {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            return fallback;
        }

        const map = value as Record<string, string>;

        const language = getCurrentLanguage();
        const baseLanguage = language.split(/[-_]/)[0];

        return map[language] ?? map[baseLanguage] ?? map.en ?? fallback;
    }

    private getBrainSubtitleText(): string {
        return this.resolveLocalizedText(
            MULTI_LANGUAGE_CONFIG.textA,
            this.uiConfig.subtitle.brain.text || t('subtitle')
        );
    }

    private getInstallButtonText(): string {
        return this.resolveLocalizedText(MULTI_LANGUAGE_CONFIG.textB, t('install'));
    }

    private getInstallCornerText(): string {
        return this.resolveLocalizedText(MULTI_LANGUAGE_CONFIG.textC, 'Install');
    }

    private onInstallClick(_source: 'button' | 'installTextImage'): void {
        download();
    }

    private getCanvasSize(): { width: number; height: number } {
        return this.currentOrientation === 'portrait'
            ? { width: 1080, height: 1920 }
            : { width: 1920, height: 1080 };
    }

    private resolvePositionValue(value: number, axisSize: number): number {
        if (value >= 0 && value <= 1) {
            return value * axisSize;
        }
        return value;
    }

    private resolvePosition(position: { x: number; y: number }): { x: number; y: number } {
        const canvas = this.getCanvasSize();
        return {
            x: this.resolvePositionValue(position.x, canvas.width),
            y: this.resolvePositionValue(position.y, canvas.height)
        };
    }

    private getInstallTextLabelPosition(): { x: number; y: number } {
        const imagePos = this.resolvePosition(this.uiConfig.installTextImage.position);
        const labelOffset = this.uiConfig.installTextLabel.offset;
        return {
            x: imagePos.x + labelOffset.x,
            y: imagePos.y + labelOffset.y
        };
    }

    private syncInstallTextLabelOverlay(installCornerText: string): void {
        const installTextImgCfg = this.uiConfig.installTextImage;
        const installTextLabelCfg = this.uiConfig.installTextLabel;
        const labelVisible =
            installTextImgCfg.scale !== 0 &&
            installTextLabelCfg.scale !== 0 &&
            installCornerText.length > 0;

        const imagePos = this.resolvePosition(installTextImgCfg.position);
        const labelPos = this.getInstallTextLabelPosition();
        const bgWidth = installTextLabelCfg.width > 0 ? installTextLabelCfg.width : this.installTextImage.displayWidth;
        const bgHeight = installTextLabelCfg.height > 0 ? installTextLabelCfg.height : this.installTextImage.displayHeight;

        this.installTextLabelBg.setPosition(imagePos.x, imagePos.y);
        this.installTextLabelBg.setSize(bgWidth, bgHeight);
        this.installTextLabelBg.setVisible(labelVisible);

        this.installTextLabel.setPosition(labelPos.x, labelPos.y);
        this.installTextLabel.setText(installCornerText);
        this.installTextLabel.setStyle({
            fontSize: installTextLabelCfg.fontSize,
            color: installTextLabelCfg.fontColor,
            fontFamily: installTextLabelCfg.fontFamily,
            fontStyle: 'bold'
        });
        this.installTextLabel.setScale(installTextLabelCfg.scale);
        this.installTextLabel.setVisible(labelVisible);
    }

    constructor(scene: Scene, initialOrientation?: 'portrait' | 'landscape') {
        this.scene = scene;

        if (initialOrientation) {
            this.currentOrientation = initialOrientation;
        } else {
            const width = window.innerWidth;
            const height = window.innerHeight;
            this.currentOrientation = width > height ? 'landscape' : 'portrait';
        }

        this.uiConfig = this.currentOrientation === 'portrait' ? PORTRAIT_UI_CONFIG : LANDSCAPE_UI_CONFIG;

        this.createTitle();
        this.updatePosition();
    }

    private createTitle(): void {
        const titleConfig = this.uiConfig.title;
        const subtitleConfig = this.uiConfig.subtitle;
        const installConfig = this.uiConfig.installButton;

        const titlePos = this.resolvePosition(titleConfig.position);
        this.logo = this.scene.add.image(titlePos.x, titlePos.y, 'icon-full');
        this.logo.setOrigin(0.5, 0.5);
        this.logo.setScale(titleConfig.scale);

        const crossMathCfg = this.uiConfig.crossMathImage;
        const crossMathPos = this.resolvePosition(crossMathCfg.position);
        const crossMathScale = crossMathCfg.scale;
        this.crossMathImage = this.scene.add.image(crossMathPos.x, crossMathPos.y, 'cross-math');
        this.crossMathImage.setOrigin(0.5, 0.5);
        this.crossMathImage.setScale(crossMathScale);
        this.crossMathImage.setVisible(crossMathScale !== 0);

        this.titleText = this.scene.add.text(0, 0, '', { fontSize: '1px' });
        this.titleText.setVisible(false);

        const brainPos = this.resolvePosition(subtitleConfig.brain.position);
        const bScale = subtitleConfig.brain.scale;
        this.brainLabelText = this.scene.add.text(brainPos.x, brainPos.y, this.getBrainSubtitleText(), {
            fontSize: subtitleConfig.brain.fontSize,
            color: subtitleConfig.brain.fontColor,
            fontFamily: subtitleConfig.brain.fontFamily,
            fontStyle: 'bold'
        });
        this.brainLabelText.setOrigin(0.5, 0.5);
        this.brainLabelText.setScale(bScale);
        this.brainLabelText.setVisible(bScale !== 0);

        const installTextImgCfg = this.uiConfig.installTextImage;
        const itPos = this.resolvePosition(installTextImgCfg.position);
        const itScale = installTextImgCfg.scale;
        this.installTextImage = this.scene.add.image(itPos.x, itPos.y, 'install-text');
        this.installTextImage.setOrigin(0.5, 0.5);
        this.installTextImage.setScale(itScale);
        this.installTextImage.setVisible(itScale !== 0);
        this.installTextImage.setInteractive();
        this.installTextImage.on('pointerdown', () => this.onInstallClick('installTextImage'));

        this.installTextLabelBg = this.scene.add.rectangle(itPos.x, itPos.y, this.installTextImage.displayWidth, this.installTextImage.displayHeight, 0xffffff, 1);
        this.installTextLabelBg.setOrigin(0.5, 0.5);
        this.installTextLabelBg.setDepth(1);

        const installTextLabelCfg = this.uiConfig.installTextLabel;
        const installTextLabelPos = this.getInstallTextLabelPosition();
        const installCornerText = this.getInstallCornerText();
        this.installTextLabel = this.scene.add.text(installTextLabelPos.x, installTextLabelPos.y, installCornerText, {
            fontSize: installTextLabelCfg.fontSize,
            color: installTextLabelCfg.fontColor,
            fontFamily: installTextLabelCfg.fontFamily,
            fontStyle: 'bold',
            align: 'center'
        });
        this.installTextLabel.setOrigin(0.5, 0.5);
        this.installTextLabel.setScale(installTextLabelCfg.scale);
        this.installTextLabel.setDepth(2);
        this.syncInstallTextLabelOverlay(installCornerText);

        const installPos = this.resolvePosition(installConfig.position);
        this.installButton = this.scene.add.container(installPos.x, installPos.y);

        this.installBg = this.scene.add.image(0, 0, 'install');
        this.installBg.setDisplaySize(installConfig.width, installConfig.height);
        this.installBg.setOrigin(0.5, 0.5);
        this.installBg.setInteractive();

        this.installText = this.scene.add.text(
            0,
            this.installTextYOffset,
            this.getInstallButtonText(),
            {
                fontSize: installConfig.fontSize,
                color: installConfig.fontColor,
                fontFamily: installConfig.fontFamily,
                fontStyle: 'bold'
            }
        );
        this.installText.setOrigin(0.5, 0.5);
        this.installText.setDepth(1);

        this.installButton.add(this.installBg);
        this.installButton.add(this.installText);

        this.installBaseScale = 1;
        this.startInstallBreathing();

        this.installBg.on('pointerdown', () => this.onInstallClick('button'));

        this.installBg.on('pointerover', () => {
            this.installBreathTween?.pause();
            this.installButton.setScale(this.installBaseScale * 1.1);
        });
        this.installBg.on('pointerout', () => {
            this.installButton.setScale(this.installBaseScale);
            this.installBreathTween?.restart();
        });

    }

    private startInstallBreathing(): void {
        const minScale = this.installBaseScale * 0.95;
        const maxScale = this.installBaseScale * 1.1;

        this.installBreathTween?.stop();
        this.installBreathTween?.remove();
        this.installBreathTween = null;

        this.installButton.setScale(minScale);
        this.installBreathTween = this.scene.tweens.add({
            targets: this.installButton,
            scaleX: { from: minScale, to: maxScale },
            scaleY: { from: minScale, to: maxScale },
            duration: 900,
            ease: 'Sine.InOut',
            yoyo: true,
            repeat: -1
        });
    }

    private createRoundedMask(): void {
        return;
    }

    private updatePosition(): void {
        const config = this.uiConfig.title;
        const titlePos = this.resolvePosition(config.position);

        const logoX = titlePos.x;
        const logoY = titlePos.y;
        const textX = logoX;

        this.logo.setPosition(logoX, logoY);
        this.logo.setScale(config.scale);

        this.titleText.setPosition(textX, logoY);

        if (this.logoMask) {
            this.logoMask.setPosition(logoX, logoY);
        }

    }

    public updateOrientation(orientation: 'portrait' | 'landscape'): void {
        if (this.currentOrientation === orientation) {
            return;
        }


        this.currentOrientation = orientation;
        this.uiConfig = orientation === 'portrait' ? PORTRAIT_UI_CONFIG : LANDSCAPE_UI_CONFIG;

        const titleConfig = this.uiConfig.title;
        const subtitleConfig = this.uiConfig.subtitle;
        const installConfig = this.uiConfig.installButton;

        this.createRoundedMask();

        this.titleText.setStyle({
            fontSize: titleConfig.fontSize,
            color: titleConfig.fontColor,
            fontFamily: titleConfig.fontFamily,
            fontStyle: 'bold'
        });

        const brainPos = this.resolvePosition(subtitleConfig.brain.position);
        const bScale = subtitleConfig.brain.scale;
        this.brainLabelText.setPosition(brainPos.x, brainPos.y);
        this.brainLabelText.setText(this.getBrainSubtitleText());
        this.brainLabelText.setStyle({
            fontSize: subtitleConfig.brain.fontSize,
            color: subtitleConfig.brain.fontColor,
            fontFamily: subtitleConfig.brain.fontFamily,
            fontStyle: 'bold'
        });
        this.brainLabelText.setScale(bScale);
        this.brainLabelText.setVisible(bScale !== 0);

        const installTextImgCfg = this.uiConfig.installTextImage;
        const itPos = this.resolvePosition(installTextImgCfg.position);
        const itScale = installTextImgCfg.scale;
        this.installTextImage.setPosition(itPos.x, itPos.y);
        this.installTextImage.setScale(itScale);
        this.installTextImage.setVisible(itScale !== 0);

        const installCornerText = this.getInstallCornerText();
        this.syncInstallTextLabelOverlay(installCornerText);

        const crossMathCfgO = this.uiConfig.crossMathImage;
        const cmPos = this.resolvePosition(crossMathCfgO.position);
        const cmScale = crossMathCfgO.scale;
        this.crossMathImage.setPosition(cmPos.x, cmPos.y);
        this.crossMathImage.setScale(cmScale);
        this.crossMathImage.setVisible(cmScale !== 0);

        const installPos = this.resolvePosition(installConfig.position);
        this.installButton.setPosition(installPos.x, installPos.y);
        this.installBg.setDisplaySize(installConfig.width, installConfig.height);
        this.installText.setPosition(0, this.installTextYOffset);
        this.installText.setText(this.getInstallButtonText());
        this.installText.setStyle({
            fontSize: installConfig.fontSize,
            color: installConfig.fontColor,
            fontFamily: installConfig.fontFamily,
            fontStyle: 'bold'
        });

        this.installBaseScale = installConfig.scale;
        this.installButton.setScale(this.installBaseScale);
        this.startInstallBreathing();

        this.updatePosition();
    }

    public getLogo(): GameObjects.Image {
        return this.logo;
    }

    public getTitleText(): GameObjects.Text {
        return this.titleText;
    }

    public getBrainLabelText(): GameObjects.Text {
        return this.brainLabelText;
    }

    public getInstallText(): GameObjects.Text {
        return this.installText;
    }

    public getInstallTextLabel(): GameObjects.Text {
        return this.installTextLabel;
    }

    public getInstallTextImage(): GameObjects.Image {
        return this.installTextImage;
    }

    public getInstallTextLabelBg(): GameObjects.Rectangle {
        return this.installTextLabelBg;
    }

    public getCtaButton(): GameObjects.Container {
        return this.installButton;
    }

    public getCrossMathImage(): GameObjects.Image {
        return this.crossMathImage;
    }

    public updateTexts(): void {
        const installCornerText = this.getInstallCornerText();
        this.installText.setText(this.getInstallButtonText());
        this.brainLabelText.setText(this.getBrainSubtitleText());
        this.syncInstallTextLabelOverlay(installCornerText);
    }

    /** 兼容 Scene 答题回调；副标题年龄 UI 已移除，此处不做事 */
    public updateBrainAge(_isCorrect: boolean): void {}

    public getCurrentAge(): number {
        return 0;
    }

    public destroy(): void {
        if (this.logoMask) {
            this.logoMask.destroy();
            this.logoMask = null;
        }

        this.logo.destroy();
        this.crossMathImage.destroy();
        this.titleText.destroy();
        this.brainLabelText.destroy();
        this.installTextImage.destroy();
        this.installTextLabelBg.destroy();
        this.installTextLabel.destroy();
        this.installBreathTween?.stop();
        this.installBreathTween?.remove();
        this.installBreathTween = null;
        this.installButton.destroy();
    }
}
