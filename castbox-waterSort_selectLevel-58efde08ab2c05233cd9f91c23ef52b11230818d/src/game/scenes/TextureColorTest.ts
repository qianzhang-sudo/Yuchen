import Phaser from 'phaser';
import { AssetKeys } from '@/constants/assets';

type SampleResult = {
    color: Phaser.Display.Color;
    centerX: number;
    centerY: number;
};

export class TextureColorTest extends Phaser.Scene {
    constructor() {
        super('TextureColorTest');
    }

    create() {
        this.cameras.main.setBackgroundColor('#1f1f1f');

        const { width, height } = this.scale;
        const textureKey = AssetKeys.LIQUID_RED_SIDE;

        const image = this.add.image(width * 0.35, height * 0.5, textureKey);
        image.setOrigin(0.5);

        const sample = this.sampleTextureColor(textureKey);

        if (!sample) {
            this.add
                .text(width * 0.5, height * 0.5, `无法从纹理 ${textureKey} 读取颜色`, {
                    color: '#ff5555',
                    fontSize: '32px',
                })
                .setOrigin(0.5);
            return;
        }

        const { color } = sample;
        const swatchSize = Math.max(image.displayWidth, image.displayHeight);
        const colorRect = this.add.rectangle(width * 0.7, height * 0.5, swatchSize, swatchSize, color.color);
        colorRect.setStrokeStyle(4, 0xffffff, 0.2);
        colorRect.setOrigin(0.5);

        const hex =
            Phaser.Display.Color.ComponentToHex(color.red) +
            Phaser.Display.Color.ComponentToHex(color.green) +
            Phaser.Display.Color.ComponentToHex(color.blue);

        const infoLines = [
            `取样纹理: ${textureKey}`,
            `取样位置: (${sample.centerX}, ${sample.centerY})`,
            `RGB: (${color.red}, ${color.green}, ${color.blue})`,
            `Hex: #${hex}`,
        ];

        this.add
            .text(width * 0.7, height * 0.5 + swatchSize * 0.6, infoLines.join('\n'), {
                color: '#ffffff',
                fontSize: '24px',
                align: 'center',
            })
            .setOrigin(0.5, 0);
    }

    private sampleTextureColor(textureKey: string): SampleResult | null {
        const texture = this.textures.get(textureKey);

        if (!texture) {
            return null;
        }

        const source = texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement | null;

        if (!source) {
            return null;
        }

        const centerX = Math.floor(source.width / 2);
        const centerY = Math.floor(source.height / 2);
        const sampledColor = this.textures.getPixel(centerX, centerY, textureKey);

        if (!sampledColor) {
            return null;
        }

        return {
            color: sampledColor,
            centerX,
            centerY,
        };
    }
}
