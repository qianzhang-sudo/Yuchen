import { Boot } from './scenes/Boot';
import { Editor } from './scenes/Editor';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    transparent: true,
    parent: 'game-container',

    scene: [
        Boot,
        Preloader,
        Editor,
    ]
};

const StartGame = (parent: string) => {

    return new Game({ ...config, parent });

}

export default StartGame;
