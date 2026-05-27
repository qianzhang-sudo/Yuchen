import { Scene } from 'phaser';
import { AssetKeys, AssetPaths, AssetGroups } from '@/constants/assets';

export interface LoadingProgress {
    total: number;
    loaded: number;
    progress: number;
    currentFile?: string;
    stage?: string;
}

export interface LoadingOptions {
    enableProgressTracking?: boolean;
    enableErrorHandling?: boolean;
    enableStageLoading?: boolean;
    onProgress?: (progress: LoadingProgress) => void;
    onStageComplete?: (stage: string) => void;
    onError?: (error: Error, file: string) => void;
}

export class AssetLoader {
    private scene: Scene;
    private options: LoadingOptions;
    private loadingStages: { [key: string]: readonly string[] } = {};
    private currentStage = '';
    private totalFiles = 0;
    private loadedFiles = 0;
    private failedFiles: string[] = [];

    constructor(scene: Scene, options: LoadingOptions = {}) {
        this.scene = scene;
        this.options = {
            enableProgressTracking: true,
            enableErrorHandling: true,
            enableStageLoading: true,
            ...options
        };

        this.setupLoadingStages();
        this.setupEventListeners();
    }

    private setupLoadingStages() {
        this.loadingStages = {
            'essential': ['unicon', 'logo', AssetKeys.TEXT_TITLE_ALT, 'name'] as const,
            'backgrounds': AssetGroups.BACKGROUNDS,
            'splash': AssetGroups.SPLASH,
            'bottles': AssetGroups.BOTTLES,
            'liquids': AssetGroups.LIQUIDS,
            'ui': AssetGroups.UI,
            'text': AssetGroups.TEXT,
            'sounds': AssetGroups.SOUNDS
        };
    }

    private setupEventListeners() {
        if (this.options.enableProgressTracking) {
            this.scene.load.on('progress', this.onProgress, this);
            this.scene.load.on('fileprogress', this.onFileProgress, this);
        }

        if (this.options.enableErrorHandling) {
            this.scene.load.on('loaderror', this.onLoadError, this);
        }

        this.scene.load.on('complete', this.onLoadComplete, this);
    }

    private onProgress(progress: number) {
        const progressData: LoadingProgress = {
            total: this.totalFiles,
            loaded: this.loadedFiles,
            progress: progress,
            stage: this.currentStage
        };

        if (this.options.onProgress) {
            this.options.onProgress(progressData);
        }
    }

    private onFileProgress(file: Phaser.Loader.File) {
        this.loadedFiles++;
        
        const progressData: LoadingProgress = {
            total: this.totalFiles,
            loaded: this.loadedFiles,
            progress: this.loadedFiles / this.totalFiles,
            currentFile: file.key,
            stage: this.currentStage
        };

        if (this.options.onProgress) {
            this.options.onProgress(progressData);
        }
    }

    private onLoadError(file: Phaser.Loader.File) {
        this.failedFiles.push(file.key);
        console.error(`Failed to load asset: ${file.key}`, file);

        if (this.options.onError) {
            this.options.onError(new Error(`Failed to load ${file.key}`), file.key);
        }
    }

    private onLoadComplete() {
        if (this.options.onStageComplete) {
            this.options.onStageComplete(this.currentStage);
        }
    }

    public async loadStage(stageName: string): Promise<void> {
        return new Promise((resolve, reject) => {
            this.currentStage = stageName;
            const stageFiles = [...this.loadingStages[stageName]];
            
            if (!stageFiles) {
                reject(new Error(`Unknown loading stage: ${stageName}`));
                return;
            }

            this.totalFiles = stageFiles.length;
            this.loadedFiles = 0;

            // 设置完成监听器
            const onComplete = () => {
                this.scene.load.off('complete', onComplete);
                resolve();
            };

            this.scene.load.on('complete', onComplete);

            // 开始加载该阶段的文件
            this.loadStageFiles(stageFiles);
            this.scene.load.start();
        });
    }

    private loadStageFiles(files: readonly string[]) {
        // 这里需要根据文件类型和键值来加载对应的资源
        // 由于资源已经在Preloader中定义，这里主要是提供分阶段加载的框架
    }

    public async loadAllStages(): Promise<void> {
        const stages = Object.keys(this.loadingStages);
        
        for (const stage of stages) {
            try {
                await this.loadStage(stage);
            } catch (error) {
                console.error(`Failed to load stage ${stage}:`, error);
                if (this.options.enableErrorHandling) {
                    // 继续加载下一个阶段，而不是完全失败
                    continue;
                } else {
                    throw error;
                }
            }
        }
    }

    public getFailedFiles(): string[] {
        return [...this.failedFiles];
    }

    public retryFailedFiles(): void {
        if (this.failedFiles.length === 0) {
            return;
        }

        
        // 重新尝试加载失败的文件
        const retryFiles = [...this.failedFiles];
        this.failedFiles = [];
        
        this.loadStageFiles(retryFiles);
        this.scene.load.start();
    }

    public validateAssets(): boolean {
        const requiredAssets = [
            ...AssetGroups.BACKGROUNDS,
            ...AssetGroups.BOTTLES,
            ...AssetGroups.LIQUIDS,
            ...AssetGroups.UI
        ];

        const missingAssets = requiredAssets.filter(key => {
            return !this.scene.textures.exists(key);
        });

        if (missingAssets.length > 0) {
            console.error('Missing required assets:', missingAssets);
            return false;
        }

        return true;
    }

    public getLoadingStats() {
        return {
            totalFiles: this.totalFiles,
            loadedFiles: this.loadedFiles,
            failedFiles: this.failedFiles.length,
            currentStage: this.currentStage,
            progress: this.totalFiles > 0 ? this.loadedFiles / this.totalFiles : 0
        };
    }

    public destroy() {
        this.scene.load.off('progress', this.onProgress, this);
        this.scene.load.off('fileprogress', this.onFileProgress, this);
        this.scene.load.off('loaderror', this.onLoadError, this);
        this.scene.load.off('complete', this.onLoadComplete, this);
    }
}

// 资源验证工具
export class AssetValidator {
    static validateImageAsset(scene: Scene, key: string): boolean {
        return scene.textures.exists(key);
    }

    static validateAudioAsset(scene: Scene, key: string): boolean {
        return scene.cache.audio.exists(key);
    }

    static validateAllAssets(scene: Scene): { valid: boolean; missing: string[] } {
        const missing: string[] = [];
        
        // 检查图片资源
        const imageAssets = [
            ...AssetGroups.BACKGROUNDS,
            ...AssetGroups.SPLASH,
            ...AssetGroups.BOTTLES,
            ...AssetGroups.LIQUIDS,
            ...AssetGroups.UI,
            ...AssetGroups.TEXT
        ];

        imageAssets.forEach(key => {
            if (!this.validateImageAsset(scene, key)) {
                missing.push(key);
            }
        });

        // 检查音频资源
        AssetGroups.SOUNDS.forEach(key => {
            if (!this.validateAudioAsset(scene, key)) {
                missing.push(key);
            }
        });

        return {
            valid: missing.length === 0,
            missing
        };
    }
}