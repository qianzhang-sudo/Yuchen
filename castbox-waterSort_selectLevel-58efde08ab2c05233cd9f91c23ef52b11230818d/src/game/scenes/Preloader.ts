import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { AssetKeys, AssetPaths, AssetGroups } from '@/constants/assets';

// 保留的现有资源
import unicon from '@/assets/images/unicon.png';
import titleAlt from '@/assets/images/text/title-alt.png';
import name from '@/assets/images/name.png';
// import iq from '@/assets/images/iq.png';  // 未使用
// import dumb from '@/assets/images/head-dumb.png';  // 未使用
// import smart from '@/assets/images/head-smart.png';  // 未使用
import logo from '@/assets/images/logo.png';
import download from '@/assets/images/download.png';

// 新的资源导入
import backgroundLandscape from '@/assets/images/backgrounds/landscape.png';
import backgroundPortrait from '@/assets/images/backgrounds/portrait.png';

// 以下资源已在React组件中直接导入，不需要在Phaser中加载
// import splashLandscape from '@/assets/images/splash/splash-landscape.png';
// import splashPortrait from '@/assets/images/splash/splash-portrait.png';
// import liquidFlowLandscape from '@/assets/images/splash/liquid-flow-landscape.png';
// import liquidFlowPortrait from '@/assets/images/splash/liquid-flow-portrait.png';

import bottleCocktail from '@/assets/images/bottles/cocktail-glass.png';
import bottleHighlight from '@/assets/images/bottles/bottle-highlight.png';
import bottleMask from '@/assets/images/bottles/bottle-mask.png';
import bottleStar from '@/assets/images/bottles/star-effect.png';
import bottleStraw from '@/assets/images/bottles/straw.png';

import liquidRedSide from '@/assets/images/liquids/red-side.png';
import liquidRedBottom from '@/assets/images/liquids/red-bottom.png';
import liquidRedTop from '@/assets/images/liquids/red-top.png';
import liquidGreenSide from '@/assets/images/liquids/green-side.png';
import liquidGreenBottom from '@/assets/images/liquids/green-bottom.png';
import liquidGreenTop from '@/assets/images/liquids/green-top.png';
import liquidBlueSide from '@/assets/images/liquids/blue-side.png';
import liquidBlueBottom from '@/assets/images/liquids/blue-bottom.png';
import liquidBlueTop from '@/assets/images/liquids/blue-top.png';
import liquidYellowSide from '@/assets/images/liquids/yellow-side.png';
import liquidYellowBottom from '@/assets/images/liquids/yellow-bottom.png';
import liquidYellowTop from '@/assets/images/liquids/yellow-top.png';
import liquidWaterFlow from '@/assets/images/liquids/water-flow.png';

import uiFinger from '@/assets/images/ui/finger.png';
import uiClickCircle from '@/assets/images/ui/click-circle.png';
import uiModal from '@/assets/images/ui/modal.png';
import uiModalLandscape from '@/assets/images/ui/modal-landscape.png';
import uiModalPortrait from '@/assets/images/ui/modal-portrait.png';
// 使用现有的modal图片作为步数弹窗的后备方案
// 如果有专门的step-popup图片，替换下面的导入路径
import uiStepPopupLandscape from '@/assets/images/ui/modal-landscape.png';
import uiStepPopupPortrait from '@/assets/images/ui/modal-portrait.png';
import uiProductInfo from '@/assets/images/ui/product-info.png';

// textTitleMain和textInstruction已在React SplashScreen中直接导入
// import textTitleMain from '@/assets/images/text/title-main.png';
import textTitleAlt from '@/assets/images/text/title-alt.png';
// import textInstruction from '@/assets/images/text/instruction.png';

import soundBgm from '@/assets/sounds/bgm.mp3';
import soundPourWater from '@/assets/sounds/pour-water.mp3';
import soundPourSoda from '@/assets/sounds/pour-soda.mp3';
import soundGlass from '@/assets/sounds/glass.mp3';
import soundCompleteA from '@/assets/sounds/complete-a.mp3';
import soundCompleteB from '@/assets/sounds/complete-b.mp3';
import soundCompleteC from '@/assets/sounds/complete-c.mp3';

export class Preloader extends Scene {
    constructor() {
        super('Preloader');
    }

    init() {
        // 不设置任何背景颜色，保持完全透明
        // 不创建任何UI元素
    }

    preload() {
        // 只监听加载完成事件，不监听进度事件
        this.load.on('complete', this.loadComplete, this);

        // 保留的现有资源
        this.load.image('unicon', unicon);
        this.load.image('logo', logo);
        this.load.image(AssetKeys.TEXT_TITLE_ALT, titleAlt);
        this.load.image('name', name);
        this.load.image(AssetKeys.UI_DOWNLOAD, download);

        // 加载背景图片
        this.load.image(AssetKeys.BACKGROUND_LANDSCAPE, backgroundLandscape);
        this.load.image(AssetKeys.BACKGROUND_PORTRAIT, backgroundPortrait);

        // 开屏素材已在React组件中处理，不需要在Phaser中加载
        // this.load.image(AssetKeys.SPLASH_LANDSCAPE, splashLandscape);
        // this.load.image(AssetKeys.SPLASH_PORTRAIT, splashPortrait);
        // this.load.image(AssetKeys.LIQUID_FLOW_LANDSCAPE, liquidFlowLandscape);
        // this.load.image(AssetKeys.LIQUID_FLOW_PORTRAIT, liquidFlowPortrait);

        // 加载瓶子素材
        this.load.image(AssetKeys.BOTTLE_COCKTAIL, bottleCocktail);
        this.load.image(AssetKeys.BOTTLE_HIGHLIGHT, bottleHighlight);
        this.load.image(AssetKeys.BOTTLE_MASK, bottleMask);
        this.load.image(AssetKeys.BOTTLE_STAR, bottleStar);
        this.load.image(AssetKeys.BOTTLE_STRAW, bottleStraw);

        // 加载液体素材
        this.load.image(AssetKeys.LIQUID_RED_SIDE, liquidRedSide);
        this.load.image(AssetKeys.LIQUID_RED_BOTTOM, liquidRedBottom);
        this.load.image(AssetKeys.LIQUID_RED_TOP, liquidRedTop);
        this.load.image(AssetKeys.LIQUID_GREEN_SIDE, liquidGreenSide);
        this.load.image(AssetKeys.LIQUID_GREEN_BOTTOM, liquidGreenBottom);
        this.load.image(AssetKeys.LIQUID_GREEN_TOP, liquidGreenTop);
        this.load.image(AssetKeys.LIQUID_BLUE_SIDE, liquidBlueSide);
        this.load.image(AssetKeys.LIQUID_BLUE_BOTTOM, liquidBlueBottom);
        this.load.image(AssetKeys.LIQUID_BLUE_TOP, liquidBlueTop);
        this.load.image(AssetKeys.LIQUID_YELLOW_SIDE, liquidYellowSide);
        this.load.image(AssetKeys.LIQUID_YELLOW_BOTTOM, liquidYellowBottom);
        this.load.image(AssetKeys.LIQUID_YELLOW_TOP, liquidYellowTop);
        this.load.image(AssetKeys.LIQUID_WATER_FLOW, liquidWaterFlow);

        // 加载UI元素
        this.load.image(AssetKeys.UI_FINGER, uiFinger);
        this.load.image(AssetKeys.UI_CLICK_CIRCLE, uiClickCircle);
        this.load.image(AssetKeys.UI_MODAL, uiModal);
        this.load.image(AssetKeys.UI_MODAL_LANDSCAPE, uiModalLandscape);
        this.load.image(AssetKeys.UI_MODAL_PORTRAIT, uiModalPortrait);
        this.load.image(AssetKeys.UI_STEP_POPUP_LANDSCAPE, uiStepPopupLandscape);
        this.load.image(AssetKeys.UI_STEP_POPUP_PORTRAIT, uiStepPopupPortrait);
        this.load.image(AssetKeys.UI_PRODUCT_INFO, uiProductInfo);

        // 加载文字图片
        // TEXT_TITLE_MAIN和TEXT_INSTRUCTION已在React SplashScreen中处理
        // this.load.image(AssetKeys.TEXT_TITLE_MAIN, textTitleMain);
        this.load.image(AssetKeys.TEXT_TITLE_ALT, textTitleAlt);
        // this.load.image(AssetKeys.TEXT_INSTRUCTION, textInstruction);

        // 加载音效文件
        this.load.audio(AssetKeys.SOUND_BGM, soundBgm);
        this.load.audio(AssetKeys.SOUND_POUR_WATER, soundPourWater);
        this.load.audio(AssetKeys.SOUND_POUR_SODA, soundPourSoda);
        this.load.audio(AssetKeys.SOUND_GLASS, soundGlass);
        this.load.audio(AssetKeys.SOUND_COMPLETE_A, soundCompleteA);
        this.load.audio(AssetKeys.SOUND_COMPLETE_B, soundCompleteB);
        this.load.audio(AssetKeys.SOUND_COMPLETE_C, soundCompleteC);
    }

    private loadComplete() {
        // 加载完成后立即启动游戏，不显示任何文字或延迟
        this.startGame();
    }

    private startGame() {
        // 资源加载完成后直接切换到Game场景
        this.scene.start('Game');
        
        // 发送加载完成事件
        EventBus.emit('preloader-complete');
        
        // 发送游戏加载完成事件，通知React层
        EventBus.emit('game-loaded');
    }

    loadFont(name: string, url: string) {
        var newFont = new FontFace(name, `url(${url})`);
        newFont.load().then(function (loaded) {
            document.fonts.add(loaded);
        }).catch(function (error) {
            return error;
        });
    }

    create() {
        // 这个方法在preload完成后自动调用
        // 实际的场景启动逻辑已经移到loadComplete中
    }

    base64ToArrayBuffer(base64: string) {
        var binaryString = atob(base64);
        var bytes = new Uint8Array(binaryString.length);
        for (var i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes.buffer;
    }
}