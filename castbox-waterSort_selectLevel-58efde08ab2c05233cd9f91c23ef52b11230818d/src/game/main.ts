// import { Boot } from './scenes/Boot';
// import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
// import { Game as MainGameLand } from './scenes/Game-LandScape';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { Splash } from './scenes/Splash';

//  Find out more information about the Game Config at:
//  https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
import { LayoutConfig } from '@/constants/layout';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: LayoutConfig.DESIGN_WIDTH,
    height: LayoutConfig.DESIGN_HEIGHT,
    transparent: true,
    fps: { target: 60 }, // 设置目标帧率为 60
    parent: 'game-container',
    scene: [
        // Boot,
        Preloader,
        // Splash,    // 移除开屏场景，改用React实现
        MainGame,
        // GameOver,
        // MainGameLand
    ],
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
