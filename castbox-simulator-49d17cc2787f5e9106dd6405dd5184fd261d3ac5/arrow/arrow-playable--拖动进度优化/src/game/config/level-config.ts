/**
 * 关卡配置（箭头排布） - 从 output-config.json 的 level / levels 节点读取
 * levels 可为内联对象或文件引用（如 "level-1.json"），文件引用时从 config 目录加载
 */

import { parseEncodedConfig } from '../../utils/configLoader';
import { getOutputConfigAsync, getOutputConfigValue, getOutputConfigValueAsync } from '../../utils/outputConfigLoader';
import { getAsset } from 'virtual:game-assets';
import defaultLevelScreenshot from '../../assets/screenshot-ready.png';
import { getPersistentSelectedLevel } from '../levelSelection';
import type { LevelData, LevelMeta, LevelConfig, ArrowData } from '../types/Board';

/** 默认关卡数据（当 output-config 未提供 level 时使用） */
export const DEFAULT_LEVEL_DATA: LevelData = {
  meta: {
    version: '1.0',
    created: new Date().toISOString(),
    levelName: '测试关卡',
    author: 'Test',
    description: '5x5测试棋盘'
  },
  config: {
    width: 5,
    height: 5,
    rule: { exitMode: 'A' }
  },
  arrows: [
    { id: 'arrow1', indices: [10, 11, 16, 17, 18, 23], style: { color: '#000000' } },
    { id: 'arrow2', indices: [0, 1, 2], style: { color: '#000000' } },
    { id: 'arrow3', indices: [4, 9, 14], style: { color: '#000000' } }
  ]
};

function isMeta(v: unknown): v is LevelMeta {
  return !!v && typeof v === 'object' && typeof (v as LevelMeta).version === 'string';
}

function isConfig(v: unknown): v is LevelConfig {
  if (!v || typeof v !== 'object') return false;
  const c = v as Record<string, unknown>;
  return typeof c.width === 'number' && typeof c.height === 'number';
}

function isArrowData(v: unknown): v is ArrowData {
  if (!v || typeof v !== 'object') return false;
  const a = v as Record<string, unknown>;
  return Array.isArray(a.indices) && a.indices.every((i: unknown) => typeof i === 'number');
}

function normalizeLevelData(raw: unknown): LevelData {
  if (!raw || typeof raw !== 'object') return DEFAULT_LEVEL_DATA;
  const o = raw as Record<string, unknown>;

  const meta: LevelMeta = isMeta(o.meta)
    ? o.meta
    : DEFAULT_LEVEL_DATA.meta;

  const config: LevelConfig = isConfig(o.config)
    ? o.config as LevelConfig
    : DEFAULT_LEVEL_DATA.config;

  const arrows: ArrowData[] = Array.isArray(o.arrows)
    ? o.arrows.filter(isArrowData).map((a) => ({
        id: a.id,
        indices: a.indices,
        style: a.style ? { color: a.style.color } : undefined
      }))
    : DEFAULT_LEVEL_DATA.arrows;

  return { meta, config, arrows };
}

/**
 * 同步获取关卡数据（生产环境从嵌入配置读，开发环境无 level 时返回默认关卡）
 */
export function getLevelDataSync(): LevelData {
  const raw = getOutputConfigValue<unknown>('level');
  return normalizeLevelData(raw);
}

/** 从文件加载关卡：开发环境 fetch，生产环境从 EMBEDDED_CONFIG 解析 */
async function loadLevelFromFile(filename: string): Promise<unknown> {
  if (import.meta.env.DEV) {
    const url = `/src/game/config/${filename}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    return JSON.parse(await res.text());
  }
  if (typeof window !== 'undefined' && window.EMBEDDED_CONFIG) {
    return parseEncodedConfig(window.EMBEDDED_CONFIG, filename);
  }
  return null;
}

/**
 * 根据 levelId 获取关卡数据：优先读 levels[levelId]，不存在则回退到 level
 * levels[id] 为字符串时视为文件引用（如 level-1.json），从 config 目录加载
 */
export async function getLevelDataByLevelId(levelId: number): Promise<LevelData> {
  const config = await getOutputConfigAsync();
  const levels = config?.levels as Record<string, unknown> | undefined;
  let raw = levels?.[String(levelId)] ?? config?.level;
  if (typeof raw === 'string') {
    raw = await loadLevelFromFile(raw);
  }
  const result = normalizeLevelData(raw);
  const logData = { levelId, hasLevels: !!levels, hasRaw: !!raw, arrowsCount: result.arrows?.length, usedDefault: result.arrows?.length === 3 && !raw };
  console.log('[level-config] getLevelDataByLevelId', JSON.stringify(logData));
  return result;
}

/**
 * 获取关卡预览截图：
 * - levelPreviewScreenshots 值为文件路径时（含 '/'）：
 *   - 开发环境：直接通过 vite dev server URL 访问，HEAD 确认存在后返回
 *   - 生产环境：从路径推导 virtual:game-assets 的 key（去掉 src/assets/ 前缀，'/' → '_'，去扩展名）
 * - 兼容旧格式（纯 asset key）：走 getAsset
 */
export async function getLevelScreenshot(levelId: number): Promise<string | null> {
  const config = await getOutputConfigAsync();
  const mapping = config?.levelPreviewScreenshots as Record<string, string> | undefined;
  const pathOrKey = mapping?.[String(levelId)];
  if (!pathOrKey) return defaultLevelScreenshot;

  if (pathOrKey.includes('/')) {
    if (import.meta.env.DEV) {
      const url = `/${pathOrKey}`;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (res.ok) return `${url}?t=${Date.now()}`;
      } catch {}
      return defaultLevelScreenshot;
    } else {
      const assetsPrefix = 'src/assets/';
      const relative = pathOrKey.startsWith(assetsPrefix)
        ? pathOrKey.slice(assetsPrefix.length)
        : pathOrKey;
      const keyWithoutExt = relative.substring(0, relative.lastIndexOf('.'));
      const key = keyWithoutExt.replace(/\//g, '_');
      const url = getAsset(key);
      if (url) return url;
      return defaultLevelScreenshot;
    }
  }

  // 兼容旧格式：直接作为 asset key 使用
  const url = getAsset(pathOrKey);
  if (url) return url;
  return defaultLevelScreenshot;
}

/**
 * 异步获取关卡数据（兼容：内部调用 getLevelDataByLevelId(getPersistentSelectedLevel())）
 */
export async function getLevelDataAsync(): Promise<LevelData> {
  return getLevelDataByLevelId(getPersistentSelectedLevel());
}
