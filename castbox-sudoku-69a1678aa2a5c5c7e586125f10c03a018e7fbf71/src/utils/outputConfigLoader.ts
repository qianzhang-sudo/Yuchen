/**
 * Output Config 加载器 - 简化的配置加载和访问
 * 优先级：window.EMBEDDED_CONFIG > 静态导入的 output-config.json
 */

import outputConfig from '../game/config/output-config.json';
import { GameLevel } from '../game/types/GameTypes';

// 延迟导入 gameStateManager 以避免循环依赖
let gameStateManagerInstance: any = null;
function getGameStateManager() {
  if (!gameStateManagerInstance) {
    try {
      // 使用动态导入避免循环依赖
      const { gameStateManager } = require('../game/logic/GameState');
      gameStateManagerInstance = gameStateManager;
    } catch (e) {
      // 如果导入失败，返回 null
      return null;
    }
  }
  return gameStateManagerInstance;
}

// 类型定义
type OutputConfig = Record<string, any>;

// 全局变量声明
declare global {
  interface Window {
    EMBEDDED_CONFIG?: any;
  }
}

/**
 * 解析 window.EMBEDDED_CONFIG 中的 base64 编码配置
 * @param encodedData 编码的数据对象 {"output-config.json": "application/octet-stream---base64content"}
 * @returns 解析后的配置对象，如果解析失败则返回 null
 */
function parseEmbeddedConfig(encodedData: any): any | null {
  const filename = 'output-config.json';
  
  if (!encodedData || typeof encodedData !== 'object' || !encodedData[filename]) {
    return null;
  }

  const data = encodedData[filename];
  
  // 检查格式是否正确
  if (typeof data !== 'string' || !data.includes('---')) {
    return null;
  }
  
  const [prefix, base64Content] = data.split('---');
  
  if (prefix !== 'application/octet-stream' || !base64Content) {
    return null;
  }
  
  try {
    // 在浏览器环境中解码 base64
    const decoded = atob(base64Content);
    return JSON.parse(decoded);
  } catch (e) {
    console.error('[outputConfigLoader] Failed to decode or parse embedded config:', e);
    return null;
  }
}

/**
 * 获取配置数据（简化版本）
 * @returns 配置对象
 */
export function getConfig(): any {
  let config;
  
  // 优先使用 window.EMBEDDED_CONFIG
  if (typeof window !== 'undefined' && (window as any).EMBEDDED_CONFIG) {
    const embeddedData = (window as any).EMBEDDED_CONFIG;
    const parsedConfig = parseEmbeddedConfig(embeddedData);
    
    if (parsedConfig) {
      config = parsedConfig;
      console.log('[outputConfigLoader] 使用 window.EMBEDDED_CONFIG (已解析):', config);
    } else {
      // 如果解析失败，回退到静态导入
      config = outputConfig;
      console.warn('[outputConfigLoader] window.EMBEDDED_CONFIG 解析失败，使用静态导入配置');
    }
  } else {
    // 回退到静态导入的配置
    config = outputConfig;
    console.log('[outputConfigLoader] 使用静态导入配置:', config);
  }
  
  console.log('[outputConfigLoader] guideGestureInterval 值:', config?.guideGestureInterval);
  
  return config;
}

/**
 * 从 output-config 中获取指定路径的值
 * @param path 配置路径，支持点号分隔的嵌套路径，如 'game.difficulty' 或 'ui.theme.colors.primary'
 * @returns 配置值
 * @throws 当配置路径不存在时抛出错误
 */
export function getOutputConfigValue<T = any>(path: string): T {
  const config = getConfig();
  const value = getNestedValue(config, path);
  if (value === undefined) {
    throw new Error(`配置项 ${path} 缺失`);
  }
  return value;
}

/**
 * 从嵌套对象中获取指定路径的值
 * @param obj 目标对象
 * @param path 路径字符串，如 'a.b.c'
 * @returns 找到的值，如果不存在则返回 undefined
 */
function getNestedValue<T = any>(obj: any, path: string): T | undefined {
  if (!obj || typeof obj !== 'object') {
    return undefined;
  }

  const keys = path.split('.');
  let current = obj;

  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = current[key];
  }

  return current;
}

/**
 * 检查 output-config 是否已加载
 * @returns boolean 是否已加载配置
 */
export function isOutputConfigLoaded(): boolean {
  const config = getConfig();
  return config && Object.keys(config).length > 0;
}

/**
 * 获取所有可用的配置键
 * @returns string[] 配置键数组
 */
export function getOutputConfigKeys(): string[] {
  const config = getConfig();
  return Object.keys(config);
}

/**
 * 下载触发配置接口
 */
export interface DownloadTriggerConfig {
  /** 填写正确的步数阈值（从第二关开始计数） */
  correctStepsThreshold: number;
  /** 填写错误次数阈值（从第二关开始计数） */
  errorCountThreshold: number;
}

/**
 * 获取下载触发配置
 * @returns DownloadTriggerConfig 下载触发配置
 * @throws 当配置缺失时抛出错误
 */
export function getDownloadTriggerConfig(): DownloadTriggerConfig {
  const config = getConfig();
  const downloadConfig = getNestedValue(config, 'downloadTrigger');
  
  if (!downloadConfig) {
    throw new Error('downloadTrigger 配置项缺失');
  }
  
  return downloadConfig;
}

/**
 * 获取引导手势时间间隔配置
 * @param level 可选，指定关卡。如果不提供，则尝试从游戏状态管理器获取当前关卡
 * @returns number 引导手势出现的时间间隔（毫秒）
 * @throws 当配置缺失时抛出错误
 */
export function getGuideGestureInterval(level?: GameLevel): number {
  const config = getConfig();
  
  // 尝试获取当前关卡（如果未提供）
  let currentLevel = level;
  if (!currentLevel) {
    try {
      const stateManager = getGameStateManager();
      if (stateManager) {
        const gameState = stateManager.getState();
        currentLevel = gameState?.currentLevel;
      }
    } catch (e) {
      // 如果无法获取游戏状态，使用默认配置
      console.warn('[outputConfigLoader] 无法获取游戏状态，使用默认 guideGestureInterval');
    }
  }
  
  // 如果有关卡信息，尝试获取该关卡的配置
  if (currentLevel) {
    const levelKey = currentLevel === GameLevel.LEVEL_1 ? 'level1' : 'level2';
    const levelConfig = config?.[levelKey];
    
    if (levelConfig && levelConfig.guideGestureInterval !== undefined) {
      return levelConfig.guideGestureInterval;
    }
  }
  
  // 回退到全局默认配置
  if (!config || config.guideGestureInterval === undefined) {
    throw new Error('guideGestureInterval 配置项缺失');
  }
  
  return config.guideGestureInterval;
}

/**
 * 调试用：打印当前的配置状态
 */
export function debugOutputConfig(): void {
  console.group('🔧 Output Config Debug Info');
  
  const config = getConfig();
  console.log('当前配置:', config);
  console.log('配置来源:', typeof window !== 'undefined' && window.EMBEDDED_CONFIG ? 'window.EMBEDDED_CONFIG' : '静态导入');
  
  console.groupEnd();
}