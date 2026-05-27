
import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { loadLevelConfig, LevelData } from '../config/levelConfig';

// 导入图片资源
import correctImg from '../assets/images/correct.png';
import iconFullImg from '../assets/images/icon-full.png';
import crossMathImg from '../assets/images/CrossMath.png';
import iconLogoImg from '../assets/images/icon-logo.jpg';
import installImg from '../assets/images/install.png';
import installTextImg from '../assets/images/installText.png';
import selectImg from '../assets/images/select.png';
import todoImg from '../assets/images/todo.png';
import yellowDarkImg from '../assets/images/yellow-dark.png';
import yellowFadedImg from '../assets/images/yellow-faded.png';
import completeImg from '../assets/images/完.png';
import fingerImg from '../assets/images/finger.png';
import blueCellImg from '../assets/images/蓝方.png';
import brownCellImg from '../assets/images/咖方.png';
import opPlusImg from '../assets/images/numbers/plus.png';
import opMinusImg from '../assets/images/numbers/minus.png';
import opEqualImg from '../assets/images/numbers/equal.png';
import opMultiplyImg from '../assets/images/numbers/multiply.png';

// 导入音效资源
import wrongAnswerSound from '../assets/sounds/回答错误.mp3';
import failSound from '../assets/sounds/失败.mp3';
import winSound from '../assets/sounds/完成.mp3';
import completeLevelSound from '../assets/sounds/完成题目.mp3';
import clickCellSound from '../assets/sounds/点击格子.mp3';
import selectNumberSound from '../assets/sounds/选择数字.mp3';

const NUMBER_IMAGE_MODULES = import.meta.glob('../assets/images/numbers/*.png', {
    eager: true,
    import: 'default'
}) as Record<string, string>;
const BLACK_NUMBER_IMAGE_MODULES = import.meta.glob('../assets/images/numbers/黑/*.png', {
    eager: true,
    import: 'default'
}) as Record<string, string>;

const buildNumberAssetMap = (modules: Record<string, string>): Map<number, string> => {
    const map = new Map<number, string>();
    Object.entries(modules).forEach(([filePath, fileUrl]) => {
        const matched = filePath.match(/\/(\d+)\.png$/);
        if (!matched) {
            return;
        }
        const value = Number(matched[1]);
        if (Number.isFinite(value)) {
            map.set(value, fileUrl);
        }
    });
    return map;
};

const NUMBER_IMAGE_ASSET_MAP = buildNumberAssetMap(NUMBER_IMAGE_MODULES);
const BLACK_NUMBER_IMAGE_ASSET_MAP = buildNumberAssetMap(BLACK_NUMBER_IMAGE_MODULES);

/**
 * 预加载场景
 * 负责加载游戏资源并初始化游戏
 */
export class Preloader extends Scene {
    constructor() {
        super('Preloader');
    }

    init() {
        this.cameras.main.setBackgroundColor('rgba(0, 0, 0, 0)');
    }

    /**
     * 预加载所有游戏资源
     */
    preload() {
        // 加载图片资源
        this.load.image('correct', correctImg);
        this.load.image('icon-full', iconFullImg);
        this.load.image('cross-math', crossMathImg);
        this.load.image('icon-logo', iconLogoImg);
        this.load.image('install', installImg);
        this.load.image('install-text', installTextImg);
        this.load.image('select', selectImg);
        this.load.image('todo', todoImg);
        this.load.image('yellow-dark', yellowDarkImg);
        this.load.image('yellow-faded', yellowFadedImg);
        this.load.image('complete', completeImg);
        this.load.image('finger', fingerImg);
        this.load.image('blue-cell', blueCellImg);
        this.load.image('brown-cell', brownCellImg);
        this.load.image('op-plus', opPlusImg);
        this.load.image('op-minus', opMinusImg);
        this.load.image('op-equal', opEqualImg);
        this.load.image('op-multiply', opMultiplyImg);

        // 加载音效资源
        this.load.audio('wrong-answer', wrongAnswerSound);
        this.load.audio('fail', failSound);
        this.load.audio('win', winSound);
        this.load.audio('complete-level', completeLevelSound);
        this.load.audio('click-number', selectNumberSound);
        this.load.audio('click-cell', clickCellSound);
    }


    /**
     * 加载网络字体
     */
    loadFont(name: string, url: string) {
        var newFont = new FontFace(name, `url(${url})`);
        newFont.load().then(function (loaded) {
            document.fonts.add(loaded);
        }).catch(function (error) {
            console.error('Error loading font:', error);
            return error;
        });
    }

    private getTextureSource(key: string): HTMLImageElement | HTMLCanvasElement | null {
        if (!this.textures.exists(key)) {
            return null;
        }

        const source = this.textures.get(key).getSourceImage();
        if (source instanceof HTMLImageElement || source instanceof HTMLCanvasElement) {
            return source;
        }

        return null;
    }

    private registerCanvasTexture(key: string, canvas: HTMLCanvasElement): void {
        if (!this.textures.exists(key)) {
            this.textures.addCanvas(key, canvas);
        }
    }

    private createCropTexture(targetKey: string, sourceKey: string, cropStartRatio: number): boolean {
        if (this.textures.exists(targetKey)) {
            return true;
        }

        const source = this.getTextureSource(sourceKey);
        if (!source) {
            return false;
        }

        const sx = Math.floor(source.width * cropStartRatio);
        const sw = Math.max(1, source.width - sx);
        const canvas = document.createElement('canvas');
        canvas.width = sw;
        canvas.height = source.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return false;
        }

        ctx.drawImage(source, sx, 0, sw, source.height, 0, 0, sw, source.height);
        this.registerCanvasTexture(targetKey, canvas);
        return true;
    }

    private createRotatedTexture(targetKey: string, sourceKey: string): boolean {
        if (this.textures.exists(targetKey)) {
            return true;
        }

        const source = this.getTextureSource(sourceKey);
        if (!source) {
            return false;
        }

        const canvas = document.createElement('canvas');
        canvas.width = source.width;
        canvas.height = source.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return false;
        }

        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(Math.PI);
        ctx.drawImage(source, -source.width / 2, -source.height / 2);
        this.registerCanvasTexture(targetKey, canvas);
        return true;
    }

    private createCompositeNumberTexture(value: number): boolean {
        const targetKey = `num-${value}`;
        if (this.textures.exists(targetKey)) {
            return true;
        }

        const digits = String(value).split('');
        const sources = digits
            .map(digit => this.getTextureSource(`num-${digit}`))
            .filter((source): source is HTMLImageElement | HTMLCanvasElement => !!source);

        if (sources.length !== digits.length) {
            return false;
        }

        const targetHeight = Math.max(...sources.map(source => source.height));
        const gap = Math.max(4, Math.round(targetHeight * 0.05));
        const widths = sources.map(source => Math.max(1, Math.round(source.width * (targetHeight / source.height))));
        const totalWidth = widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);

        const canvas = document.createElement('canvas');
        canvas.width = totalWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return false;
        }

        let drawX = 0;
        sources.forEach((source, index) => {
            const drawWidth = widths[index];
            ctx.drawImage(source, 0, 0, source.width, source.height, drawX, 0, drawWidth, targetHeight);
            drawX += drawWidth + gap;
        });

        this.registerCanvasTexture(targetKey, canvas);
        return true;
    }

    private createDivideTexture(): boolean {
        if (this.textures.exists('op-divide')) {
            return true;
        }

        const minusSource = this.getTextureSource('op-minus');
        if (!minusSource) {
            return false;
        }

        const canvas = document.createElement('canvas');
        canvas.width = minusSource.width;
        canvas.height = Math.round(minusSource.height * 2.2);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return false;
        }

        const barY = (canvas.height - minusSource.height) / 2;
        const dotRadius = Math.max(2, Math.round(minusSource.height * 0.12));
        const dotX = canvas.width / 2;
        const topDotY = Math.max(dotRadius + 2, barY * 0.45);
        const bottomDotY = Math.min(canvas.height - dotRadius - 2, barY + minusSource.height + barY * 0.55);

        ctx.drawImage(minusSource, 0, barY);
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(dotX, topDotY, dotRadius, 0, Math.PI * 2);
        ctx.arc(dotX, bottomDotY, dotRadius, 0, Math.PI * 2);
        ctx.fill();

        this.registerCanvasTexture('op-divide', canvas);
        return true;
    }

    private collectRequiredNumbers(levelData: LevelData): number[] {
        const values = new Set<number>();
        const collectFromGrid = (grid?: LevelData['grid']) => {
            grid?.forEach(row => {
                row.forEach(cell => {
                    if (cell === '' || cell === '0' || cell === 0) {
                        return;
                    }
                    const numericValue = Number(cell);
                    if (Number.isFinite(numericValue)) {
                        values.add(numericValue);
                    }
                });
            });
        };

        collectFromGrid(levelData.grid);
        collectFromGrid(levelData.solution);
        levelData.availableNumbers.forEach(value => values.add(value));

        return [...values].sort((a, b) => a - b);
    }

    private collectBoardNumbers(levelData: LevelData): number[] {
        const values = new Set<number>();
        levelData.grid.forEach(row => {
            row.forEach(cell => {
                if (cell === '' || cell === '0' || cell === 0) {
                    return;
                }
                const numericValue = Number(cell);
                if (Number.isFinite(numericValue)) {
                    values.add(numericValue);
                }
            });
        });
        return [...values].sort((a, b) => a - b);
    }

    private collectRequiredDigitNumbers(values: number[]): number[] {
        const digits = new Set<number>();
        values.forEach(value => {
            const safeValue = Math.abs(Math.trunc(value));
            String(safeValue).split('').forEach(char => {
                const digit = Number(char);
                if (Number.isFinite(digit)) {
                    digits.add(digit);
                }
            });
        });
        return [...digits];
    }

    private loadTexturesAndWait(): Promise<void> {
        return new Promise(resolve => {
            this.load.once('complete', () => resolve());
            this.load.start();
        });
    }

    private async loadNumberTexturesForLevel(levelData: LevelData): Promise<void> {
        const requiredNumbers = this.collectRequiredNumbers(levelData);
        const numbersToLoad = new Set<number>(requiredNumbers);
        this.collectRequiredDigitNumbers(requiredNumbers).forEach(digit => numbersToLoad.add(digit));

        // 保留派生逻辑依赖：7<-17, 8<-38, 9<-6。
        if (numbersToLoad.has(7)) numbersToLoad.add(17);
        if (numbersToLoad.has(8)) numbersToLoad.add(38);
        if (numbersToLoad.has(9)) numbersToLoad.add(6);

        let queued = 0;
        numbersToLoad.forEach(value => {
            const key = `num-${value}`;
            if (this.textures.exists(key)) {
                return;
            }
            const asset = NUMBER_IMAGE_ASSET_MAP.get(value);
            if (!asset) {
                return;
            }
            this.load.image(key, asset);
            queued += 1;
        });

        this.collectBoardNumbers(levelData).forEach(value => {
            const key = `board-num-${value}`;
            if (this.textures.exists(key)) {
                return;
            }
            const asset = BLACK_NUMBER_IMAGE_ASSET_MAP.get(value);
            if (!asset) {
                return;
            }
            this.load.image(key, asset);
            queued += 1;
        });

        if (queued > 0) {
            await this.loadTexturesAndWait();
        }
    }

    private ensureDerivedPuzzleTextures(levelData: LevelData): void {
        this.createCropTexture('num-7', 'num-17', 0.42);
        this.createCropTexture('num-8', 'num-38', 0.42);
        this.createRotatedTexture('num-9', 'num-6');
        this.createDivideTexture();

        this.collectRequiredNumbers(levelData).forEach(value => {
            this.createCompositeNumberTexture(value);
        });
    }

    /**
     * 资源加载完成后创建游戏场景
     */
    async create() {
        // #region agent log
        fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H5',location:'Preloader.ts:create',message:'preloader-create-enter',data:{scene:'Preloader'},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        try {
            const levelData = await loadLevelConfig();
            await this.loadNumberTexturesForLevel(levelData);
            this.ensureDerivedPuzzleTextures(levelData);
            // #region agent log
            fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H5',location:'Preloader.ts:create',message:'preloader-create-success',data:{levelId:levelData.id,gridRows:levelData.grid.length,gridCols:levelData.grid[0]?.length ?? 0},timestamp:Date.now()})}).catch(()=>{});
            // #endregion
            this.scene.start('Game');
            EventBus.emit('preloading-complete');
        } catch (error) {
            // #region agent log
            fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H5',location:'Preloader.ts:create',message:'preloader-create-failed',data:{error:error instanceof Error?error.message:String(error)},timestamp:Date.now()})}).catch(()=>{});
            // #endregion
            throw error;
        }
    }
}
