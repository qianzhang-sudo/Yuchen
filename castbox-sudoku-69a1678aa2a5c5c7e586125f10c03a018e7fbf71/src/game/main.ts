import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
// import { Game as MainGameLand } from './scenes/Game-LandScape';
import { CANVAS, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';

//  Find out more information about the Game Config at:
//  https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig

/**
 * 检测当前屏幕方向并返回正确的画布尺寸
 */
function getCanvasSizeForCurrentOrientation(): { width: number; height: number } {
    const isLandscape = window.innerWidth > window.innerHeight;
    
    if (isLandscape) {
        // 横屏模式：1920×1080
        return { width: 1920, height: 1080 };
    } else {
        // 竖屏模式：1080×1920
        return { width: 1080, height: 1920 };
    }
}

/**
 * 获取基础游戏配置
 */
function getBaseConfig(): Phaser.Types.Core.GameConfig {
    return {
        type: CANVAS, // 强制使用 Canvas 模式以提高广告平台兼容性
        transparent: true,
        scene: [
            Boot,
            Preloader,
            MainGame,
            GameOver,
            // MainGameLand
        ]
    };
}

const StartGame = (parent: string) => {
    // 在游戏创建前检测屏幕方向并设置正确的画布尺寸
    const canvasSize = getCanvasSizeForCurrentOrientation();
    const baseConfig = getBaseConfig();
    
    
    
    const config: Phaser.Types.Core.GameConfig = {
        ...baseConfig,
        width: canvasSize.width,
        height: canvasSize.height,
        parent
    };

    return new Game(config);
}

export default StartGame;

