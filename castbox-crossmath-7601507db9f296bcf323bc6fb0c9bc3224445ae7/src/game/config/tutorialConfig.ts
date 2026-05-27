/**
 * 引导状态（当前交互为「先选格再点数字」，主要使用 NONE_SELECTED / CELL_SELECTED）
 */
export enum TutorialState {
    NONE_SELECTED = 'none_selected',
    CELL_SELECTED = 'cell_selected',
    NUMBER_SELECTED = 'number_selected',
    COMPLETED = 'completed'
}

/** 手指淡入/淡出/摆动半周期：待纳入 output-config，见计划文档 */
export const TUTORIAL_ANIM_DEFAULTS = {
    fadeInMs: 300,
    fadeOutMs: 200,
    swingHalfDurationMs: 400,
    /** 引导手指从棋盘飞向数字池的位移时长 */
    flyToTargetMs: 400
};
