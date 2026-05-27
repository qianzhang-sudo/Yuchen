/**
 * Crossmath 游戏棋盘配置
 */
import { loadConfig } from '../../utils/configLoader';
import outputConfig from './output-config.json';

// 样式配置接口
export interface StyleConfig {
    cell: {
        size: number;           // 格子大小
        borderWidth: number;    // 边框宽度
        borderColor: number;    // 边框颜色
    };
    numberPool: {
        columns: number;        // 列数
        rows: number;          // 行数
        /** 列间距（像素）。出量 JSON 可写 0~1：× 逻辑画布宽（竖屏 1080 / 横屏 1920）；>1 视为像素 */
        horizontalGap: number;
        /** 行间距（像素）。出量 JSON 可写 0~1：× 逻辑画布高（竖屏 1920 / 横屏 1080）；>1 视为像素 */
        verticalGap: number;
    };
    colors: {
        emptyCell: number;      // 空格背景色（浅黄）
        fixedCell: number;      // 固定数字/运算符背景色（暗黄）
        selectedCell: number;   // 选中格子背景色（浅绿）
        numberBlock: number;    // 数字块背景色
        selectedNumber: number; // 数字块选中背景色
        hoverColor: number;     // 悬停颜色
        errorCell: number;      // 错误格子背景色（浅红）
        correctCell: number;    // 正确格子背景色（浅绿）
        disabledAlpha: number;  // 禁用透明度
    };
    fonts: {
        numberSize: string;     // 数字字体大小
        operatorSize: string;   // 运算符字体大小
        fontFamily: string;     // 字体
        fontStyle: string;      // 字体样式
        fixedColor: string;     // 固定数字/运算符颜色
        filledColor: string;    // 填入数字颜色
        numberPoolColor: string; // 数字池字体颜色
    };
    selectIndicator: {
        size: number;          // 选中指示器尺寸（正方形边长）
    };
    /**
     * 数字/符号贴图在 fit 进格子后的额外缩放，key 为纹理名（如 num-38、op-plus、op-divide）。
     * 用于数字池、填入格子的绿色 num-* 等；不含棋盘黑色数字。
     * 可由 STYLE_CONFIG.shared.numberImageScales 与各方向 portrait|landscape 合并覆盖。
     */
    numberImageScales: Record<string, number>;
    /**
     * 棋盘预填黑色数字贴图（board-num-*）在单元格内 fit 后的额外倍率；与 numberImageScales 独立。
     * key 可为 board-num-17 或 num-17（二者互为别名，仅在此表内解析）。
     * 可由 STYLE_CONFIG.shared.blackNumberImageScales 与各方向 portrait|landscape 合并覆盖。
     */
    blackNumberImageScales: Record<string, number>;
}

// 棋盘固定配置（不随屏幕方向改变）
export interface BoardConfig {
    // 棋盘固定尺寸
    size: {
        width: number;
        height: number;
    };

    // 格子配置
    grid: {
        cellSize: number;        // 每个格子大小
        gap: number;             // 格子间距
        fontSize: number;        // 数字字体大小
        operatorSize: number;    // 运算符字体大小
    };
}

// 空格位置信息
export interface EmptySlot {
    id: number;           // 空格编号 (1-14)
    row: number;          // 行索引
    col: number;          // 列索引
    x: number;            // 相对于棋盘的x坐标
    y: number;            // 相对于棋盘的y坐标
    correctAnswer?: number; // 正确答案
}

// 横竖屏位置配置
export interface OrientationConfig {
    /** 棋盘整块区域中心在屏幕上的位置（normalized：0~1；0.5 为画布水平/垂直中心） */
    boardPosition: { x: number; y: number };
    /** 棋盘根容器 scale（默认 1） */
    boardScale: number;
    /** 数字池整块区域中心在屏幕上的位置（同上） */
    numberPoolPosition: { x: number; y: number };
    /** 数字池根容器 scale（默认 1） */
    numberPoolScale: number;
}

export interface GroupContainerOffset {
    /** -1~1：-1 最左/最上，0 居中，1 最右/最下 */
    x: number;
    y: number;
}

export interface GroupContainerConfig {
    group1: GroupContainerOffset;
    group2: GroupContainerOffset;
}

// 谜题数据结构
export interface PuzzleData {
    // 网格布局（5x5的算式网格）
    grid: (number | null | string)[][];  // number:固定数字, null:空格, string:运算符

    // 待选数字池
    numberPool: number[];  // 14个待选数字

    // 答案映射
    solution: Map<string, number>;  // key: "row-col", value: 正确数字
}

type AnyRecord = Record<string, any>;

function toNumber(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** 元素整体缩放，需 >0；非法或未写则回退 */
function mergeScale(override: unknown, fallback: number): number {
    const v = toNumber(override, fallback);
    return v > 0 ? v : fallback;
}

function isPlainObject(v: unknown): v is AnyRecord {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** 合并正数倍数；非法值跳过 */
function mergeRecordNumberScales(base: Record<string, number>, patch: unknown): Record<string, number> {
    const out = { ...base };
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return out;
    for (const [k, v] of Object.entries(patch as AnyRecord)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            out[k] = v;
        }
    }
    return out;
}

/** 与 ORIENTATION/GUI position 一致：0~1 乘轴长；>1 视为像素 */
function resolveNormalizedOrPixelAlongAxis(value: number, axisSize: number): number {
    if (value >= 0 && value <= 1) {
        return value * axisSize;
    }
    return value;
}

/** 与 NumberPool/CrossmathBoard 使用的逻辑画布一致 */
const STYLE_LOGICAL_CANVAS = {
    portrait: { width: 1080, height: 1920 },
    landscape: { width: 1920, height: 1080 }
} as const;

/** 棋盘：优先 `board: { position, scale }`，否则兼容扁平 `boardPosition` / `boardScale` */
function mergeBoardFromOrientationBranch(branch: AnyRecord, defaults: OrientationConfig) {
    const nested = branch.board;
    if (isPlainObject(nested)) {
        return {
            boardPosition: {
                x: toNumber(nested.position?.x, defaults.boardPosition.x),
                y: toNumber(nested.position?.y, defaults.boardPosition.y)
            },
            boardScale: mergeScale(nested.scale, defaults.boardScale)
        };
    }
    return {
        boardPosition: {
            x: toNumber(branch.boardPosition?.x, defaults.boardPosition.x),
            y: toNumber(branch.boardPosition?.y, defaults.boardPosition.y)
        },
        boardScale: mergeScale(branch.boardScale, defaults.boardScale)
    };
}

/** 数字池：优先 `numberPool: { position, scale }`，否则兼容扁平 `numberPoolPosition` / `numberPoolScale` */
function mergeNumberPoolFromOrientationBranch(branch: AnyRecord, defaults: OrientationConfig) {
    const nested = branch.numberPool;
    if (isPlainObject(nested)) {
        return {
            numberPoolPosition: {
                x: toNumber(nested.position?.x, defaults.numberPoolPosition.x),
                y: toNumber(nested.position?.y, defaults.numberPoolPosition.y)
            },
            numberPoolScale: mergeScale(nested.scale, defaults.numberPoolScale)
        };
    }
    return {
        numberPoolPosition: {
            x: toNumber(branch.numberPoolPosition?.x, defaults.numberPoolPosition.x),
            y: toNumber(branch.numberPoolPosition?.y, defaults.numberPoolPosition.y)
        },
        numberPoolScale: mergeScale(branch.numberPoolScale, defaults.numberPoolScale)
    };
}

// 默认竖屏样式配置
const DEFAULT_PORTRAIT_STYLE_CONFIG: StyleConfig = {
    cell: {
        size: 108,                // 格子大小
        borderWidth: 1,          // 边框宽度
        borderColor: 0x888888    // 边框颜色
    },
    numberPool: {
        columns: 7,              // 7列
        rows: 2,                 // 2行
        horizontalGap: 26,       // 水平间距10px
        verticalGap: 30          // 垂直间距10px
    },
    colors: {
        emptyCell: 0xfef8e3,     // 空格背景色（浅黄 #fef8e3）
        fixedCell: 0xffedaf,     // 固定数字/运算符背景色（暗黄 #ffedaf）
        selectedCell: 0xd4f9cc,  // 选中格子背景色（浅绿 #d4f9cc）
        numberBlock: 0xe4f6f3,   // 数字块背景色（浅绿 #e4f6f3）
        selectedNumber: 0xb8e6b3, // 数字块选中背景色（深绿 #b8e6b3）
        hoverColor: 0xd0f0cd,    // 悬停颜色（更浅的绿 #d0f0cd）
        errorCell: 0xffcccc,     // 错误格子背景色（浅红 #ffcccc）
        correctCell: 0xc8f7c5,   // 正确格子背景色（浅绿 #c8f7c5）
        disabledAlpha: 0.0       // 禁用透明度（完全透明）
    },
    fonts: {
        numberSize: '72px',      // 数字字体大小
        operatorSize: '72px',    // 运算符字体大小
        fontFamily: 'Arial, sans-serif',
        fontStyle: 'bold',
        fixedColor: '#333333',   // 固定数字/运算符颜色
        filledColor: '#0066cc',  // 填入数字颜色
        numberPoolColor: '#000000' // 数字池字体颜色（黑色）
    },
    selectIndicator: {
        size: 128                // 选中指示器尺寸（比格子稍大）
    },
    numberImageScales: {},
    blackNumberImageScales: {}
};

// 默认横屏样式配置
const DEFAULT_LANDSCAPE_STYLE_CONFIG: StyleConfig = {
    cell: {
        size: 96,                // 格子大小
        borderWidth: 1,          // 边框宽度
        borderColor: 0x888888    // 边框颜色
    },
    numberPool: {
        columns: 7,              // 7列
        rows: 2,                 // 2行
        horizontalGap: 23,       // 水平间距10px
        verticalGap: 50          // 垂直间距10px
    },
    colors: {
        emptyCell: 0xfef8e3,     // 空格背景色（浅黄 #fef8e3）
        fixedCell: 0xffedaf,     // 固定数字/运算符背景色（暗黄 #ffedaf）
        selectedCell: 0xd4f9cc,  // 选中格子背景色（浅绿 #d4f9cc）
        numberBlock: 0xe4f6f3,   // 数字块背景色（浅绿 #e4f6f3）
        selectedNumber: 0xb8e6b3, // 数字块选中背景色（深绿 #b8e6b3）
        hoverColor: 0xd0f0cd,    // 悬停颜色（更浅的绿 #d0f0cd）
        errorCell: 0xffcccc,     // 错误格子背景色（浅红 #ffcccc）
        correctCell: 0xc8f7c5,   // 正确格子背景色（浅绿 #c8f7c5）
        disabledAlpha: 0.0       // 禁用透明度（完全透明）
    },
    fonts: {
        numberSize: '60px',      // 数字字体大小
        operatorSize: '60px',    // 运算符字体大小
        fontFamily: 'Arial, sans-serif',
        fontStyle: 'bold',
        fixedColor: '#333333',   // 固定数字/运算符颜色
        filledColor: '#0066cc',  // 填入数字颜色
        numberPoolColor: '#000000' // 数字池字体颜色（黑色）
    },
    selectIndicator: {
        size: 108                // 选中指示器尺寸（比格子稍大）
    },
    numberImageScales: {},
    blackNumberImageScales: {}
};

export const DEFAULT_ORIENTATION_CONFIG: { portrait: OrientationConfig; landscape: OrientationConfig } = {
    portrait: {
        // 竖屏 1080x1920；坐标为棋盘/数字池几何中心（由默认关卡网格 + 默认 STYLE 推算，与旧「左上角」布局对齐）
        boardPosition: { x: 0.403241, y: 0.41263 },
        boardScale: 1,
        numberPoolPosition: { x: 0.477315, y: 0.688802 },
        numberPoolScale: 1
    },
    landscape: {
        // 横屏 1920x1080
        boardPosition: { x: 0.642448, y: 0.377083 },
        boardScale: 1,
        numberPoolPosition: { x: 0.679427, y: 0.843055 },
        numberPoolScale: 1
    }
};

const RAW_OUTPUT_CONFIG = loadConfig(outputConfig, 'output-config.json', {} as AnyRecord) as AnyRecord;

const STYLE_CONFIG_OVERRIDE =
    RAW_OUTPUT_CONFIG.STYLE_CONFIG ||
    RAW_OUTPUT_CONFIG.styleConfig ||
    RAW_OUTPUT_CONFIG.layout?.STYLE_CONFIG ||
    RAW_OUTPUT_CONFIG.layout?.styleConfig ||
    {};

const STYLE_SHARED_NUMBER_IMAGE_SCALES: unknown = STYLE_CONFIG_OVERRIDE.shared?.numberImageScales;
const STYLE_SHARED_BLACK_NUMBER_IMAGE_SCALES: unknown = STYLE_CONFIG_OVERRIDE.shared?.blackNumberImageScales;

const ORIENTATION_CONFIG_OVERRIDE =
    RAW_OUTPUT_CONFIG.ORIENTATION_CONFIG ||
    RAW_OUTPUT_CONFIG.orientationConfig ||
    RAW_OUTPUT_CONFIG.layout?.ORIENTATION_CONFIG ||
    RAW_OUTPUT_CONFIG.layout?.orientationConfig ||
    {};

const GROUP_CONTAINER_CONFIG_OVERRIDE =
    RAW_OUTPUT_CONFIG.GROUP_CONTAINER_CONFIG ||
    RAW_OUTPUT_CONFIG.groupContainerConfig ||
    RAW_OUTPUT_CONFIG.layout?.GROUP_CONTAINER_CONFIG ||
    RAW_OUTPUT_CONFIG.layout?.groupContainerConfig ||
    {};

const UI_CONFIG_OVERRIDE =
    RAW_OUTPUT_CONFIG.UI_CONFIG ||
    RAW_OUTPUT_CONFIG.uiConfig ||
    RAW_OUTPUT_CONFIG.layout?.UI_CONFIG ||
    RAW_OUTPUT_CONFIG.layout?.uiConfig ||
    {};

export type LocalizedText = string | Record<string, string>;

export const MULTI_LANGUAGE_CONFIG: Record<string, LocalizedText> =
    (RAW_OUTPUT_CONFIG.multi_language ||
        RAW_OUTPUT_CONFIG.multi_languafe ||
        RAW_OUTPUT_CONFIG.MULTI_LANGUAGE ||
        RAW_OUTPUT_CONFIG.MULTI_LANGUAFE ||
        {}) as Record<string, LocalizedText>;

function mergeStyleConfig(
    defaultStyle: StyleConfig,
    override: AnyRecord = {},
    logicalCanvas: { width: number; height: number }
): StyleConfig {
    const overrideCell = override.cell || {};
    const overridePool = override.numberPool || {};
    const nextCellSize = toNumber(overrideCell.size ?? override.cellSize, defaultStyle.cell.size);
    const nextBorderWidth = toNumber(overrideCell.borderWidth ?? override.borderWidth, defaultStyle.cell.borderWidth);
    const nextColumns = Math.max(1, Math.floor(toNumber(overridePool.columns ?? override.columns, defaultStyle.numberPool.columns)));
    const nextRows = Math.max(1, Math.floor(toNumber(overridePool.rows ?? override.row ?? override.rowCount, defaultStyle.numberPool.rows)));

    const rawHGap = toNumber(
        overridePool.horizontalGap ?? defaultStyle.numberPool.horizontalGap,
        defaultStyle.numberPool.horizontalGap
    );
    const rawVGap = toNumber(
        overridePool.verticalGap ?? defaultStyle.numberPool.verticalGap,
        defaultStyle.numberPool.verticalGap
    );
    const nextHorizontalGap = resolveNormalizedOrPixelAlongAxis(rawHGap, logicalCanvas.width);
    const nextVerticalGap = resolveNormalizedOrPixelAlongAxis(rawVGap, logicalCanvas.height);

    const numberImageScales = mergeRecordNumberScales(
        mergeRecordNumberScales(defaultStyle.numberImageScales, STYLE_SHARED_NUMBER_IMAGE_SCALES),
        override.numberImageScales
    );

    const blackNumberImageScales = mergeRecordNumberScales(
        mergeRecordNumberScales(defaultStyle.blackNumberImageScales, STYLE_SHARED_BLACK_NUMBER_IMAGE_SCALES),
        override.blackNumberImageScales
    );

    return {
        ...defaultStyle,
        numberImageScales,
        blackNumberImageScales,
        cell: {
            ...defaultStyle.cell,
            ...overrideCell,
            size: nextCellSize,
            borderWidth: nextBorderWidth
        },
        numberPool: {
            ...defaultStyle.numberPool,
            ...overridePool,
            columns: nextColumns,
            rows: nextRows,
            horizontalGap: nextHorizontalGap,
            verticalGap: nextVerticalGap
        }
    };
}

export function mergeOrientationConfig(
    defaultConfig: { portrait: OrientationConfig; landscape: OrientationConfig },
    override: AnyRecord = {}
): { portrait: OrientationConfig; landscape: OrientationConfig } {
    const portrait = override.portrait || {};
    const landscape = override.landscape || {};

    const pBoard = mergeBoardFromOrientationBranch(portrait, defaultConfig.portrait);
    const pPool = mergeNumberPoolFromOrientationBranch(portrait, defaultConfig.portrait);
    const lBoard = mergeBoardFromOrientationBranch(landscape, defaultConfig.landscape);
    const lPool = mergeNumberPoolFromOrientationBranch(landscape, defaultConfig.landscape);

    return {
        portrait: {
            ...pBoard,
            ...pPool
        },
        landscape: {
            ...lBoard,
            ...lPool
        }
    };
}

function normalizeGroupOffsetValue(value: unknown, fallback: number): number {
    const v = toNumber(value, fallback);
    return Math.max(-1, Math.min(1, v));
}

export const DEFAULT_GROUP_CONTAINER_CONFIG: { portrait: GroupContainerConfig; landscape: GroupContainerConfig } = {
    portrait: {
        group1: { x: 0, y: 0 },
        group2: { x: 0, y: 0 }
    },
    landscape: {
        group1: { x: 0, y: 0 },
        group2: { x: 0, y: 0 }
    }
};

export function mergeGroupContainerConfig(
    defaults: { portrait: GroupContainerConfig; landscape: GroupContainerConfig },
    override: AnyRecord = {}
): { portrait: GroupContainerConfig; landscape: GroupContainerConfig } {
    const portrait = override.portrait || {};
    const landscape = override.landscape || {};

    return {
        portrait: {
            group1: {
                x: normalizeGroupOffsetValue(portrait.group1?.x, defaults.portrait.group1.x),
                y: normalizeGroupOffsetValue(portrait.group1?.y, defaults.portrait.group1.y)
            },
            group2: {
                x: normalizeGroupOffsetValue(portrait.group2?.x, defaults.portrait.group2.x),
                y: normalizeGroupOffsetValue(portrait.group2?.y, defaults.portrait.group2.y)
            }
        },
        landscape: {
            group1: {
                x: normalizeGroupOffsetValue(landscape.group1?.x, defaults.landscape.group1.x),
                y: normalizeGroupOffsetValue(landscape.group1?.y, defaults.landscape.group1.y)
            },
            group2: {
                x: normalizeGroupOffsetValue(landscape.group2?.x, defaults.landscape.group2.x),
                y: normalizeGroupOffsetValue(landscape.group2?.y, defaults.landscape.group2.y)
            }
        }
    };
}

// 运行时可由 output-config.json 覆盖的样式配置
export const PORTRAIT_STYLE_CONFIG: StyleConfig = mergeStyleConfig(
    DEFAULT_PORTRAIT_STYLE_CONFIG,
    STYLE_CONFIG_OVERRIDE.portrait || {},
    STYLE_LOGICAL_CANVAS.portrait
);
export const LANDSCAPE_STYLE_CONFIG: StyleConfig = mergeStyleConfig(
    DEFAULT_LANDSCAPE_STYLE_CONFIG,
    STYLE_CONFIG_OVERRIDE.landscape || {},
    STYLE_LOGICAL_CANVAS.landscape
);

// 默认样式配置（向后兼容）
export const STYLE_CONFIG = PORTRAIT_STYLE_CONFIG;

// UI配置接口
export interface UIConfig {
    title: {
        /** 标题图中心点（normalized：0~1），配合 setOrigin(0.5) */
        position: { x: number; y: number }; // normalized：0~1
        /** icon-full 缩放，默认 1 */
        scale: number;
        fontSize: string;
        fontColor: string;
        fontFamily: string;
        spacing: number;  // logo和文字之间的间距
    };
    subtitle: {
        brain: {
            /** 文案锚点（normalized：0~1），setOrigin(0.5) */
            position: { x: number; y: number };
            /** 整体缩放（0 表示隐藏） */
            scale: number;
            /** 替代原脑子.png 的字符串 */
            text: string;
            fontSize: string;
            fontColor: string;
            fontFamily: string;
        };
        textGroup: {
            /**
             * 文案排版锚点（normalized：0~1）。对应当前实现为第一行 line1 的右侧中点（origin 1,0.5），
             * 不是整块副标题的几何中心；调整 lineSpacing 等可相对此点排布。
             */
            position: { x: number; y: number };
            /** line1/line2/age 统一 scale，默认 1 */
            scale: number;
            lineSpacing: number;  // 两行文字之间的间距
            horizontalSpacing: number;  // 左侧文字和右侧数字的间距
            line1: {  // Your Brain
                i18nKey: string;  // 多语言key
                fontSize: string;
                fontColor: string;
                fontFamily: string;
            };
            line2: {  // Age:
                i18nKey: string;  // 多语言key
                fontSize: string;
                fontColor: string;
                fontFamily: string;
            };
            age: {  // 年龄数字
                value: number;
                fontSize: string;
                fontColor: string;
                fontFamily: string;
                offsetY: number;  // Y轴微调偏移，用于精确对齐底边缘
            };
        };
    };
    installButton: {
        /** CTA 按钮中心点（normalized：0~1），容器内背景为 setOrigin(0.5) */
        position: { x: number; y: number };
        /** 按钮容器基准缩放（呼吸动画在此基础上 tween），默认 1 */
        scale: number;
        width: number;
        height: number;
        fontSize: string;
        fontColor: string;
        fontFamily: string;
    };
    /** installText.png 装饰图（与 CTA 的 install.png 无关），中心点 normalized，scale 为 0 时隐藏 */
    installTextImage: {
        position: { x: number; y: number };
        scale: number;
    };
    /** 右上角 installText 的多语言文本层，相对 installTextImage 中心使用像素偏移 */
    installTextLabel: {
        offset: { x: number; y: number };
        scale: number;
        width: number;
        height: number;
        fontSize: string;
        fontColor: string;
        fontFamily: string;
    };
    /** CrossMath.png 品牌/标题图（与 icon-full 独立），中心点 normalized，scale 为 0 时隐藏 */
    crossMathImage: {
        position: { x: number; y: number };
        scale: number;
    };
}

function mergeUIPosition(
    base: { x: number; y: number },
    override: AnyRecord | undefined
): { x: number; y: number } {
    if (!override || typeof override !== 'object') {
        return { ...base };
    }
    return {
        x: toNumber(override.x, base.x),
        y: toNumber(override.y, base.y)
    };
}

function mergeSubtitleLine(
    base: { i18nKey: string; fontSize: string; fontColor: string; fontFamily: string },
    patch: AnyRecord | undefined
): { i18nKey: string; fontSize: string; fontColor: string; fontFamily: string } {
    if (!patch || typeof patch !== 'object') {
        return { ...base };
    }
    return {
        i18nKey: typeof patch.i18nKey === 'string' ? patch.i18nKey : base.i18nKey,
        fontSize: typeof patch.fontSize === 'string' ? patch.fontSize : base.fontSize,
        fontColor: typeof patch.fontColor === 'string' ? patch.fontColor : base.fontColor,
        fontFamily: typeof patch.fontFamily === 'string' ? patch.fontFamily : base.fontFamily
    };
}

function mergeFontSize(value: unknown, fallback: string): string {
    if (typeof value === 'string') {
        return value;
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
        return `${value}px`;
    }

    return fallback;
}

/** 将 output-config 中的 UI_CONFIG 片段合并进默认 UIConfig（未写到的字段保留默认） */
export function mergeUIConfig(base: UIConfig, patch: AnyRecord = {}): UIConfig {
    const titleP = patch.title || {};
    const subP = patch.subtitle || {};
    const brainP = subP.brain || {};
    const tgP = subP.textGroup || {};
    const ageP = tgP.age || {};
    const instP = patch.installButton || {};
    const instTextImgP = patch.installTextImage || {};
    const instTextLabelP = patch.installTextLabel || {};
    const crossMathP = patch.crossMathImage || {};

    const defaultBrainPx =
        parseInt(String(base.subtitle.brain.fontSize).replace(/px$/i, '').trim(), 10) || 200;
    const mergedBrainFontSize =
        typeof brainP.fontSize === 'string'
            ? brainP.fontSize
            : typeof brainP.fontSize === 'number'
              ? `${brainP.fontSize}px`
              : brainP.size !== undefined
                ? `${toNumber(brainP.size, defaultBrainPx)}px`
                : base.subtitle.brain.fontSize;

    return {
        title: {
            ...base.title,
            position: mergeUIPosition(base.title.position, titleP.position),
            scale: mergeScale(titleP.scale, base.title.scale),
            fontSize: typeof titleP.fontSize === 'string' ? titleP.fontSize : base.title.fontSize,
            fontColor: typeof titleP.fontColor === 'string' ? titleP.fontColor : base.title.fontColor,
            fontFamily: typeof titleP.fontFamily === 'string' ? titleP.fontFamily : base.title.fontFamily,
            spacing: toNumber(titleP.spacing, base.title.spacing)
        },
        subtitle: {
            brain: {
                ...base.subtitle.brain,
                position: mergeUIPosition(base.subtitle.brain.position, brainP.position),
                scale:
                    typeof brainP.scale === 'number' && Number.isFinite(brainP.scale)
                        ? brainP.scale
                        : base.subtitle.brain.scale,
                text:
                    typeof brainP.text === 'string'
                        ? brainP.text
                        : base.subtitle.brain.text,
                fontSize: mergedBrainFontSize,
                fontColor: typeof brainP.fontColor === 'string' ? brainP.fontColor : base.subtitle.brain.fontColor,
                fontFamily: typeof brainP.fontFamily === 'string' ? brainP.fontFamily : base.subtitle.brain.fontFamily
            },
            textGroup: {
                ...base.subtitle.textGroup,
                position: mergeUIPosition(base.subtitle.textGroup.position, tgP.position),
                scale: mergeScale(tgP.scale, base.subtitle.textGroup.scale),
                lineSpacing: toNumber(tgP.lineSpacing, base.subtitle.textGroup.lineSpacing),
                horizontalSpacing: toNumber(tgP.horizontalSpacing, base.subtitle.textGroup.horizontalSpacing),
                line1: mergeSubtitleLine(base.subtitle.textGroup.line1, tgP.line1),
                line2: mergeSubtitleLine(base.subtitle.textGroup.line2, tgP.line2),
                age: {
                    ...base.subtitle.textGroup.age,
                    value: Math.floor(toNumber(ageP.value, base.subtitle.textGroup.age.value)),
                    fontSize: typeof ageP.fontSize === 'string' ? ageP.fontSize : base.subtitle.textGroup.age.fontSize,
                    fontColor: typeof ageP.fontColor === 'string' ? ageP.fontColor : base.subtitle.textGroup.age.fontColor,
                    fontFamily: typeof ageP.fontFamily === 'string' ? ageP.fontFamily : base.subtitle.textGroup.age.fontFamily,
                    offsetY: toNumber(ageP.offsetY, base.subtitle.textGroup.age.offsetY)
                }
            }
        },
        installButton: {
            ...base.installButton,
            position: mergeUIPosition(base.installButton.position, instP.position),
            scale: mergeScale(instP.scale, base.installButton.scale),
            width: toNumber(instP.width, base.installButton.width),
            height: toNumber(instP.height, base.installButton.height),
            fontSize: typeof instP.fontSize === 'string' ? instP.fontSize : base.installButton.fontSize,
            fontColor: typeof instP.fontColor === 'string' ? instP.fontColor : base.installButton.fontColor,
            fontFamily: typeof instP.fontFamily === 'string' ? instP.fontFamily : base.installButton.fontFamily
        },
        installTextImage: {
            ...base.installTextImage,
            position: mergeUIPosition(base.installTextImage.position, instTextImgP.position),
            scale:
                typeof instTextImgP.scale === 'number' && Number.isFinite(instTextImgP.scale)
                    ? instTextImgP.scale
                    : base.installTextImage.scale
        },
        installTextLabel: {
            ...base.installTextLabel,
            offset: mergeUIPosition(base.installTextLabel.offset, instTextLabelP.offset),
            scale:
                typeof instTextLabelP.scale === 'number' && Number.isFinite(instTextLabelP.scale)
                    ? instTextLabelP.scale
                    : base.installTextLabel.scale,
            width: toNumber(instTextLabelP.width, base.installTextLabel.width),
            height: toNumber(instTextLabelP.height, base.installTextLabel.height),
            fontSize: mergeFontSize(instTextLabelP.fontSize, base.installTextLabel.fontSize),
            fontColor:
                typeof instTextLabelP.fontColor === 'string'
                    ? instTextLabelP.fontColor
                    : base.installTextLabel.fontColor,
            fontFamily:
                typeof instTextLabelP.fontFamily === 'string'
                    ? instTextLabelP.fontFamily
                    : base.installTextLabel.fontFamily
        },
        crossMathImage: {
            ...base.crossMathImage,
            position: mergeUIPosition(base.crossMathImage.position, crossMathP.position),
            scale:
                typeof crossMathP.scale === 'number' && Number.isFinite(crossMathP.scale)
                    ? crossMathP.scale
                    : base.crossMathImage.scale
        }
    };
}

// 竖屏 UI 默认（与 output-config.json 中 UI_CONFIG.portrait 合并）
const DEFAULT_PORTRAIT_UI_CONFIG: UIConfig = {
    title: {
        position: { x: 0.259259, y: 0.947917 }, // icon-full 中心
        scale: 1,

        fontSize: '64px',
        fontColor: '#333333',
        fontFamily: 'Arial, sans-serif',
        spacing: 20
    },
    subtitle: {
        brain: {
            position: { x: 0.157407, y: 0.088542 },
            scale: 1,
            text: '🧠',
            fontSize: '200px',
            fontColor: '#000000',
            fontFamily: 'Arial, sans-serif'
        },
        textGroup: {
            position: { x: 0.694444, y: 0.0625 },  // 文案整体基准坐标（normalized）
            scale: 1,
            lineSpacing: 220,  // 两行间距
            horizontalSpacing: 15,  // 左右间距
            line1: {
                i18nKey: 'yourBrain',
                fontSize: '82px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif'
            },
            line2: {
                i18nKey: 'age',
                fontSize: '160px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif'
            },
            age: {
                value: 66,
                fontSize: '240px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif',
                offsetY: 25  // 向下微调3px使底边缘对齐
            }
        }
    },
    installButton: {
        position: { x: 0.5, y: 0.833333 }, // CTA 中心
        scale: 1,
        width: 260 * 1.5,  // 390
        height: 80 * 1.5,
        fontSize: '48px',
        fontColor: '#000000',  // 改为黑色
        fontFamily: 'Arial, sans-serif'
    },
    installTextImage: {
        position: { x: 0.5, y: 0.86 },
        scale: 1
    },
    installTextLabel: {
        offset: { x: 0, y: 0 },
        scale: 1,
        width: 0,
        height: 0,
        fontSize: '44px',
        fontColor: '#000000',
        fontFamily: '"Noto Sans SC", "PingFang SC", sans-serif'
    },
    crossMathImage: {
        position: { x: 0.5, y: 0.065 },
        scale: 0.4
    }
};

// 横屏 UI 默认（与 output-config.json 中 UI_CONFIG.landscape 合并）
const DEFAULT_LANDSCAPE_UI_CONFIG: UIConfig = {
    title: {
        position: { x: 0.208333, y: 0.231481 }, // icon-full 中心
        scale: 1,

        fontSize: '64px',
        fontColor: '#333333',
        fontFamily: 'Arial, sans-serif',
        spacing: 15
    },
    subtitle: {
        brain: {
            position: { x: 0.234375, y: 0.462963 },
            scale: 1,
            text: '🧠',
            fontSize: '200px',
            fontColor: '#000000',
            fontFamily: 'Arial, sans-serif'
        },
        textGroup: {
            position: { x: 0.234375, y: 0.666667 },  // 文案整体基准坐标（normalized）
            scale: 1,
            lineSpacing: 128,  // 两行间距
            horizontalSpacing: 12,  // 左右间距
            line1: {
                i18nKey: 'yourBrain',
                fontSize: '64px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif'
            },
            line2: {
                i18nKey: 'age',
                fontSize: '96px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif'
            },
            age: {
                value: 66,
                fontSize: '160px',
                fontColor: '#000000',
                fontFamily: 'Arial, sans-serif',
                offsetY: 25  // 向下微调5px使底边缘对齐
            }
        }
    },
    installButton: {
        position: { x: 0.234375, y: 0.888889 }, // CTA 中心
        scale: 1,
        width: 312,
        height: 90,
        fontSize: '48px',

        fontColor: '#000000',  // 改为黑色
        fontFamily: 'Arial, sans-serif'
    },
    installTextImage: {
        position: { x: 0.71, y: 0.63 },
        scale: 1
    },
    installTextLabel: {
        offset: { x: 0, y: 0 },
        scale: 1,
        width: 0,
        height: 0,
        fontSize: '40px',
        fontColor: '#000000',
        fontFamily: '"Noto Sans SC", "PingFang SC", sans-serif'
    },
    crossMathImage: {
        position: { x: 0.5, y: 0.11 },
        scale: 0.35
    }
};

/** 合并 output-config 后的竖屏 / 横屏 UI（GameTitle 等请引用此常量） */
export const PORTRAIT_UI_CONFIG: UIConfig = mergeUIConfig(
    DEFAULT_PORTRAIT_UI_CONFIG,
    UI_CONFIG_OVERRIDE.portrait || {}
);
export const LANDSCAPE_UI_CONFIG: UIConfig = mergeUIConfig(
    DEFAULT_LANDSCAPE_UI_CONFIG,
    UI_CONFIG_OVERRIDE.landscape || {}
);

// 横竖屏位置配置（可由 output-config 覆盖）
export const ORIENTATION_CONFIG = mergeOrientationConfig(DEFAULT_ORIENTATION_CONFIG, ORIENTATION_CONFIG_OVERRIDE);
export const GROUP_CONTAINER_CONFIG = mergeGroupContainerConfig(
    DEFAULT_GROUP_CONTAINER_CONFIG,
    GROUP_CONTAINER_CONFIG_OVERRIDE
);

// 固定的棋盘配置
export const BOARD_CONFIG: BoardConfig = {
    size: {
        width: 930,
        height: 1155
    },
    grid: {
        cellSize: 100,
        gap: 10,
        fontSize: 48,
        operatorSize: 36
    }
};

/** 数字池 → 棋盘的飞行动画与答错反馈，由 output-config 的 numberFlightAnim 或扁平字段覆盖 */
export interface NumberFlightAnimConfig {
    /** 答对：位移主时长；缩放分段、落地弹性等按该值比例计算 */
    correctFlightMs: number;
    /** 答错：抛物线飞向目标格 */
    wrongApproachMs: number;
    /** 答错：到达目标后的放大弹跳 */
    wrongImpactMs: number;
    /** 答错：飞回数字池 */
    wrongReturnMs: number;
    /** 答错：红/绿切换闪烁间隔（Phaser Timer delay） */
    wrongRedFlashDelayMs: number;
    /**
     * 答错：红色闪烁重复次数（Phaser repeat，与首帧合计共 repeat+1 次回调）。
     * 与 wrongRedFlashDelayMs 相乘约等于闪烁总时长，建议与 wrongShakeDurationMs 接近。
     */
    wrongRedFlashRepeat: number;
    /** 答错：飞行数字在目标格上的摇晃时长（ms） */
    wrongShakeDurationMs: number;
    /** 答错：摇晃初始最大角度（度） */
    wrongShakeInitialAmplitudeDeg: number;
    /** 答错：摇晃阻尼系数（越大衰减越快） */
    wrongShakeDamping: number;
    /** 答错：摇晃起始等效频率（Hz） */
    wrongShakeBaseFrequencyHz: number;
    /** 答错：摇晃频率上限（Hz） */
    wrongShakeMaxFrequencyHz: number;
    /** 答错：飞回时阴影偏移进出各一段的时长（ms） */
    wrongShadowBumpMs: number;
    /** 答错：落地后与摇晃前阴影对齐 tween 时长（ms） */
    wrongShadowAlignMs: number;
    /** 答错：整段错误动画后解锁交互的延迟（ms） */
    wrongCompleteDelayMs: number;
}

const DEFAULT_NUMBER_FLIGHT_ANIM: NumberFlightAnimConfig = {
    correctFlightMs: 800,
    wrongApproachMs: 500,
    wrongImpactMs: 150,
    wrongReturnMs: 500,
    wrongRedFlashDelayMs: 150,
    wrongRedFlashRepeat: 5,
    wrongShakeDurationMs: 900,
    wrongShakeInitialAmplitudeDeg: 20,
    wrongShakeDamping: 1.5,
    wrongShakeBaseFrequencyHz: 2,
    wrongShakeMaxFrequencyHz: 5,
    wrongShadowBumpMs: 250,
    wrongShadowAlignMs: 150,
    wrongCompleteDelayMs: 900
};

function clampFlightMs(value: unknown, fallback: number, min = 50, max = 8000): number {
    const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
    return Math.max(min, Math.min(max, n));
}

function clampFlightFloat(value: unknown, fallback: number, min: number, max: number): number {
    const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
    return Math.max(min, Math.min(max, n));
}

function clampFlightInt(value: unknown, fallback: number, min: number, max: number): number {
    const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback;
    return Math.max(min, Math.min(max, n));
}

function parseNumberFlightAnimConfig(root: AnyRecord): NumberFlightAnimConfig {
    const nestedRaw = root.numberFlightAnim;
    const nested =
        nestedRaw !== null && typeof nestedRaw === 'object' && !Array.isArray(nestedRaw)
            ? (nestedRaw as AnyRecord)
            : null;
    const src = nested || root;
    const parsed: NumberFlightAnimConfig = {
        correctFlightMs: clampFlightMs(
            src.correctFlightMs ?? root.numberFlightCorrectMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.correctFlightMs
        ),
        wrongApproachMs: clampFlightMs(
            src.wrongApproachMs ?? root.numberFlightWrongApproachMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongApproachMs
        ),
        wrongImpactMs: clampFlightMs(
            src.wrongImpactMs ?? root.numberFlightWrongImpactMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongImpactMs,
            20,
            3000
        ),
        wrongReturnMs: clampFlightMs(
            src.wrongReturnMs ?? root.numberFlightWrongReturnMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongReturnMs
        ),
        wrongRedFlashDelayMs: clampFlightMs(
            src.wrongRedFlashDelayMs ?? root.numberFlightWrongRedFlashDelayMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongRedFlashDelayMs,
            30,
            2000
        ),
        wrongRedFlashRepeat: clampFlightInt(
            src.wrongRedFlashRepeat ?? root.numberFlightWrongRedFlashRepeat,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongRedFlashRepeat,
            0,
            30
        ),
        wrongShakeDurationMs: clampFlightMs(
            src.wrongShakeDurationMs ?? root.numberFlightWrongShakeDurationMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShakeDurationMs,
            100,
            8000
        ),
        wrongShakeInitialAmplitudeDeg: clampFlightFloat(
            src.wrongShakeInitialAmplitudeDeg ?? root.numberFlightWrongShakeInitialAmplitudeDeg,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShakeInitialAmplitudeDeg,
            0,
            90
        ),
        wrongShakeDamping: clampFlightFloat(
            src.wrongShakeDamping ?? root.numberFlightWrongShakeDamping,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShakeDamping,
            0.1,
            10
        ),
        wrongShakeBaseFrequencyHz: clampFlightFloat(
            src.wrongShakeBaseFrequencyHz ?? root.numberFlightWrongShakeBaseFrequencyHz,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShakeBaseFrequencyHz,
            0.2,
            20
        ),
        wrongShakeMaxFrequencyHz: clampFlightFloat(
            src.wrongShakeMaxFrequencyHz ?? root.numberFlightWrongShakeMaxFrequencyHz,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShakeMaxFrequencyHz,
            0.5,
            30
        ),
        wrongShadowBumpMs: clampFlightMs(
            src.wrongShadowBumpMs ?? root.numberFlightWrongShadowBumpMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShadowBumpMs,
            30,
            3000
        ),
        wrongShadowAlignMs: clampFlightMs(
            src.wrongShadowAlignMs ?? root.numberFlightWrongShadowAlignMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongShadowAlignMs,
            20,
            3000
        ),
        wrongCompleteDelayMs: clampFlightMs(
            src.wrongCompleteDelayMs ?? root.numberFlightWrongCompleteDelayMs,
            DEFAULT_NUMBER_FLIGHT_ANIM.wrongCompleteDelayMs,
            0,
            15000
        )
    };
    if (parsed.wrongShakeMaxFrequencyHz < parsed.wrongShakeBaseFrequencyHz) {
        parsed.wrongShakeMaxFrequencyHz = parsed.wrongShakeBaseFrequencyHz;
    }
    return parsed;
}

export const NUMBER_FLIGHT_ANIM_CONFIG: NumberFlightAnimConfig = parseNumberFlightAnimConfig(RAW_OUTPUT_CONFIG);

// 游戏进度配置
export interface GameProgressConfig {
    showProductAfterCount: number;  // 填写多少个数字后显示产品信息
    enableProductPopup: boolean;     // 是否启用产品弹窗
}

// 默认游戏进度配置
const DEFAULT_GAME_PROGRESS_CONFIG: GameProgressConfig = {
    showProductAfterCount: 5,       // 填写5个正确数字后显示
    enableProductPopup: true         // 启用产品弹窗
};

export const GAME_PROGRESS_CONFIG: GameProgressConfig = {
    showProductAfterCount: RAW_OUTPUT_CONFIG.showProductAfterCount || DEFAULT_GAME_PROGRESS_CONFIG.showProductAfterCount,
    enableProductPopup:
        typeof RAW_OUTPUT_CONFIG.enableProductPopup === 'boolean'
            ? RAW_OUTPUT_CONFIG.enableProductPopup
            : DEFAULT_GAME_PROGRESS_CONFIG.enableProductPopup
};

/** 数字池首次出现时的依次弹入动画；output-config 写 false 可关闭（缺省 true） */
export const PLAY_NUMBER_POOL_INTRO: boolean =
    typeof RAW_OUTPUT_CONFIG.playNumberPoolIntro === 'boolean'
        ? RAW_OUTPUT_CONFIG.playNumberPoolIntro
        : true;

export const SHOW_FPS_LABEL: boolean =
    typeof RAW_OUTPUT_CONFIG.showFpsLabel === 'boolean'
        ? RAW_OUTPUT_CONFIG.showFpsLabel
        : false;

// 输出配置信息用于调试

// 示例谜题的空格答案（用于验证）
export const EMPTY_SLOTS_ANSWERS = new Map<string, number>([
    ['0-2', 12],  // 第1行第3格: 24 + 12 = 36
    ['0-8', 32],  // 第1行第9格: 竖向等式需要
    ['2-0', 2],   // 第3行第1格: 2 + 2 = 4
    ['2-2', 2],   // 第3行第3格: 2 + 2 = 4
    ['2-6', 9],   // 第3行第7格: 竖向等式需要
    ['4-0', 28],  // 第5行第1格: 28 × ? = 56 (竖向)
    ['4-4', 9],   // 第5行第5格: 9 - 5 = 4 (竖向)
    ['4-8', 6],   // 第5行第9格: 11 - 5 = 6
    ['6-6', 11],  // 第7行第7格: 20 - 9 = 11
    ['6-8', 7],   // 第7行第9格: 竖向等式需要
    ['8-2', 3],   // 第9行第3格: 84 ÷ 3 = 28 (需要验证)
    ['8-4', 27],  // 第9行第5格: 3 × 9 = 27 (竖向)
    ['10-2', 32], // 第11行第3格: 竖向等式需要
    ['10-6', 6]   // 第11行第7格: 63 + 6 = 69
]);

// 示例谜题数据（与 output-config.json 中 puzzle 设计对齐时可在此维护示例）
export const SAMPLE_PUZZLE: PuzzleData = {
    grid: [
        ['24', '+', null,  '=', '36', '',   '',   '', null],
        ['', '',   '÷', '',  '÷', '',   '',   '',   '-'],
        [null,  '+',  null,  '=',  '4',  '',  null,    '',   '23'],
        ['×',  '',   '=', '',   '=',  '',   '+', '', '='],
        [null,   '',  '6',  '',  null, '-',   '5',  '=',   null],
        ['=',   '',  '',   '',  '',  '',  '=',   '',   ''],
        ['56',  '',  '20', '-', '9', '=',   null,  '',  null],
        ['', '',  '+',  '',  '×', '',   '',   '',   '×'],
        ['84',   '÷', null,  '=', null,  '',  '',  '',   '23'],
        ['',   '',  '=',  '',  '=', '',   '',   '',   '='],
        ['',   '',  null,  '',  '63','+',  null,  '=',  '69']
    ],
    numberPool: [7, 32, 6, 11, 2, 2, 28, 9, 6, 27, 4, 12, 3, 12],
    solution: EMPTY_SLOTS_ANSWERS
};
