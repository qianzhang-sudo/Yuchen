// 资源键值定义
export const AssetKeys = {
  // 背景
  BACKGROUND_LANDSCAPE: 'bg-landscape',
  BACKGROUND_PORTRAIT: 'bg-portrait',
  
  // 开屏
  SPLASH_LANDSCAPE: 'splash-landscape',
  SPLASH_PORTRAIT: 'splash-portrait',
  LIQUID_FLOW_LANDSCAPE: 'liquid-flow-landscape',
  LIQUID_FLOW_PORTRAIT: 'liquid-flow-portrait',
  
  // 瓶子
  BOTTLE_COCKTAIL: 'bottle-cocktail',
  BOTTLE_HIGHLIGHT: 'bottle-highlight',
  BOTTLE_MASK: 'bottle-mask',
  BOTTLE_STAR: 'bottle-star',
  BOTTLE_STRAW: 'bottle-straw',
  
  // 液体
  LIQUID_RED_SIDE: 'liquid-red-side',
  LIQUID_RED_BOTTOM: 'liquid-red-bottom',
  LIQUID_RED_TOP: 'liquid-red-top',
  LIQUID_GREEN_SIDE: 'liquid-green-side',
  LIQUID_GREEN_BOTTOM: 'liquid-green-bottom',
  LIQUID_GREEN_TOP: 'liquid-green-top',
  LIQUID_BLUE_SIDE: 'liquid-blue-side',
  LIQUID_BLUE_BOTTOM: 'liquid-blue-bottom',
  LIQUID_BLUE_TOP: 'liquid-blue-top',
  LIQUID_YELLOW_SIDE: 'liquid-yellow-side',
  LIQUID_YELLOW_BOTTOM: 'liquid-yellow-bottom',
  LIQUID_YELLOW_TOP: 'liquid-yellow-top',
  LIQUID_WATER_FLOW: 'liquid-water-flow',
  
  // UI元素
  UI_FINGER: 'ui-finger',
  UI_CLICK_CIRCLE: 'ui-click-circle',
  UI_MODAL: 'ui-modal',
  UI_MODAL_LANDSCAPE: 'ui-modal-landscape',
  UI_MODAL_PORTRAIT: 'ui-modal-portrait',
  UI_STEP_POPUP_LANDSCAPE: 'ui-step-popup-landscape',
  UI_STEP_POPUP_PORTRAIT: 'ui-step-popup-portrait',
  UI_DOWNLOAD: 'ui-download',
  UI_PRODUCT_INFO: 'ui-product-info',
  
  // 文字
  TEXT_TITLE_MAIN: 'text-title-main',
  TEXT_TITLE_ALT: 'text-title-alt',
  TEXT_INSTRUCTION: 'text-instruction',
  
  // 音效
  SOUND_BGM: 'sound-bgm',
  SOUND_POUR_WATER: 'sound-pour-water',
  SOUND_POUR_SODA: 'sound-pour-soda',
  SOUND_GLASS: 'sound-glass',
  SOUND_COMPLETE_A: 'sound-complete-a',
  SOUND_COMPLETE_B: 'sound-complete-b',
  SOUND_COMPLETE_C: 'sound-complete-c'
} as const;

// 资源路径映射
export const AssetPaths = {
  // 背景
  [AssetKeys.BACKGROUND_LANDSCAPE]: 'images/backgrounds/landscape.png',
  [AssetKeys.BACKGROUND_PORTRAIT]: 'images/backgrounds/portrait.png',
  
  // 开屏
  [AssetKeys.SPLASH_LANDSCAPE]: 'images/splash/splash-landscape.png',
  [AssetKeys.SPLASH_PORTRAIT]: 'images/splash/splash-portrait.png',
  [AssetKeys.LIQUID_FLOW_LANDSCAPE]: 'images/splash/liquid-flow-landscape.png',
  [AssetKeys.LIQUID_FLOW_PORTRAIT]: 'images/splash/liquid-flow-portrait.png',
  
  // 瓶子
  [AssetKeys.BOTTLE_COCKTAIL]: 'images/bottles/cocktail-glass.png',
  [AssetKeys.BOTTLE_HIGHLIGHT]: 'images/bottles/bottle-highlight.png',
  [AssetKeys.BOTTLE_MASK]: 'images/bottles/bottle-mask.png',
  [AssetKeys.BOTTLE_STAR]: 'images/bottles/star-effect.png',
  [AssetKeys.BOTTLE_STRAW]: 'images/bottles/straw.png',
  
  // 液体
  [AssetKeys.LIQUID_RED_SIDE]: 'images/liquids/red-side.png',
  [AssetKeys.LIQUID_RED_BOTTOM]: 'images/liquids/red-bottom.png',
  [AssetKeys.LIQUID_RED_TOP]: 'images/liquids/red-top.png',
  [AssetKeys.LIQUID_GREEN_SIDE]: 'images/liquids/green-side.png',
  [AssetKeys.LIQUID_GREEN_BOTTOM]: 'images/liquids/green-bottom.png',
  [AssetKeys.LIQUID_GREEN_TOP]: 'images/liquids/green-top.png',
  [AssetKeys.LIQUID_BLUE_SIDE]: 'images/liquids/blue-side.png',
  [AssetKeys.LIQUID_BLUE_BOTTOM]: 'images/liquids/blue-bottom.png',
  [AssetKeys.LIQUID_BLUE_TOP]: 'images/liquids/blue-top.png',
  [AssetKeys.LIQUID_YELLOW_SIDE]: 'images/liquids/yellow-side.png',
  [AssetKeys.LIQUID_YELLOW_BOTTOM]: 'images/liquids/yellow-bottom.png',
  [AssetKeys.LIQUID_YELLOW_TOP]: 'images/liquids/yellow-top.png',
  [AssetKeys.LIQUID_WATER_FLOW]: 'images/liquids/water-flow.png',
  
  // UI元素
  [AssetKeys.UI_FINGER]: 'images/ui/finger.png',
  [AssetKeys.UI_CLICK_CIRCLE]: 'images/ui/click-circle.png',
  [AssetKeys.UI_MODAL]: 'images/ui/modal.png',
  [AssetKeys.UI_MODAL_LANDSCAPE]: 'images/ui/modal-landscape.png',
  [AssetKeys.UI_MODAL_PORTRAIT]: 'images/ui/modal-portrait.png',
  [AssetKeys.UI_STEP_POPUP_LANDSCAPE]: 'images/ui/step-popup-landscape.png',
  [AssetKeys.UI_STEP_POPUP_PORTRAIT]: 'images/ui/step-popup-portrait.png',
  [AssetKeys.UI_DOWNLOAD]: 'images/download.png',
  [AssetKeys.UI_PRODUCT_INFO]: 'images/ui/product-info.png',
  
  // 文字
  [AssetKeys.TEXT_TITLE_MAIN]: 'images/text/title-main.png',
  [AssetKeys.TEXT_TITLE_ALT]: 'images/text/title-alt.png',
  [AssetKeys.TEXT_INSTRUCTION]: 'images/text/instruction.png',
  
  // 音效
  [AssetKeys.SOUND_BGM]: 'sounds/bgm.mp3',
  [AssetKeys.SOUND_POUR_WATER]: 'sounds/pour-water.mp3',
  [AssetKeys.SOUND_POUR_SODA]: 'sounds/pour-soda.mp3',
  [AssetKeys.SOUND_GLASS]: 'sounds/glass.mp3',
  [AssetKeys.SOUND_COMPLETE_A]: 'sounds/complete-a.mp3',
  [AssetKeys.SOUND_COMPLETE_B]: 'sounds/complete-b.mp3',
  [AssetKeys.SOUND_COMPLETE_C]: 'sounds/complete-c.mp3'
} as const;

// 资源类型定义
export type AssetKey = keyof typeof AssetKeys;
export type AssetPath = typeof AssetPaths[keyof typeof AssetPaths];

// 辅助函数：根据键获取资源路径
export function getAssetPath(key: string): string {
  return AssetPaths[key as keyof typeof AssetPaths] || '';
}

// 按类型分组的资源键
export const AssetGroups = {
  BACKGROUNDS: [
    AssetKeys.BACKGROUND_LANDSCAPE,
    AssetKeys.BACKGROUND_PORTRAIT
  ],
  SPLASH: [
    AssetKeys.SPLASH_LANDSCAPE,
    AssetKeys.SPLASH_PORTRAIT,
    AssetKeys.LIQUID_FLOW_LANDSCAPE,
    AssetKeys.LIQUID_FLOW_PORTRAIT
  ],
  BOTTLES: [
    AssetKeys.BOTTLE_COCKTAIL,
    AssetKeys.BOTTLE_HIGHLIGHT,
    AssetKeys.BOTTLE_MASK,
    AssetKeys.BOTTLE_STAR,
    AssetKeys.BOTTLE_STRAW
  ],
  LIQUIDS: [
    AssetKeys.LIQUID_RED_SIDE,
    AssetKeys.LIQUID_RED_BOTTOM,
    AssetKeys.LIQUID_RED_TOP,
    AssetKeys.LIQUID_GREEN_SIDE,
    AssetKeys.LIQUID_GREEN_BOTTOM,
    AssetKeys.LIQUID_GREEN_TOP,
    AssetKeys.LIQUID_BLUE_SIDE,
    AssetKeys.LIQUID_BLUE_BOTTOM,
    AssetKeys.LIQUID_BLUE_TOP,
    AssetKeys.LIQUID_YELLOW_SIDE,
    AssetKeys.LIQUID_YELLOW_BOTTOM,
    AssetKeys.LIQUID_YELLOW_TOP,
    AssetKeys.LIQUID_WATER_FLOW
  ],
  UI: [
    AssetKeys.UI_FINGER,
    AssetKeys.UI_CLICK_CIRCLE,
    AssetKeys.UI_MODAL,
    AssetKeys.UI_MODAL_LANDSCAPE,
    AssetKeys.UI_MODAL_PORTRAIT,
    AssetKeys.UI_PRODUCT_INFO
  ],
  TEXT: [
    AssetKeys.TEXT_TITLE_MAIN,
    AssetKeys.TEXT_TITLE_ALT,
    AssetKeys.TEXT_INSTRUCTION
  ],
  SOUNDS: [
    AssetKeys.SOUND_BGM,
    AssetKeys.SOUND_POUR_WATER,
    AssetKeys.SOUND_POUR_SODA,
    AssetKeys.SOUND_GLASS,
    AssetKeys.SOUND_COMPLETE_A,
    AssetKeys.SOUND_COMPLETE_B,
    AssetKeys.SOUND_COMPLETE_C
  ]
} as const;