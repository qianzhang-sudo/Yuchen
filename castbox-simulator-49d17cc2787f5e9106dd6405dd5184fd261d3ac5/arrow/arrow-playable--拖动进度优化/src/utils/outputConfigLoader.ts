/**
 * Output Config 加载器 - 专门处理嵌入式配置的加载和访问
 * 提供便捷的方法来从嵌入的 output-config.json 中获取配置值
 */

import { parseEncodedConfig } from './configLoader';

// 类型定义
type OutputConfig = Record<string, any>;

/** 开发环境缓存：避免重复 fetch + parse 5MB+ 配置 */
let _devConfigCache: OutputConfig | null = null;
let _devConfigPromise: Promise<OutputConfig> | null = null;

// 全局变量声明
declare global {
  interface Window {
    EMBEDDED_CONFIG?: Record<string, string>;
  }
}

/**
 * 获取嵌入的 output-config 数据
 * @returns 解析后的配置对象，如果获取失败则返回空对象
 */
export function getOutputConfig(): OutputConfig {
  // 开发环境：返回空对象，建议使用异步方法
  if (import.meta.env.DEV) {
    console.warn('开发环境下请使用 getOutputConfigAsync() 方法');
    return {};
  }

  // 生产环境：从嵌入的数据中解析
  if (typeof window !== 'undefined' && window.EMBEDDED_CONFIG) {
    console.log('🔍 [生产环境-同步] 检测到嵌入配置:', Object.keys(window.EMBEDDED_CONFIG));
    
    const parsedConfig = parseEncodedConfig(window.EMBEDDED_CONFIG, 'output-config.json');
    
    if (parsedConfig) {
      console.log('✅ [生产环境-同步] 成功解析配置');
      return parsedConfig;
    } else {
      console.error('❌ [生产环境-同步] 配置解析失败');
    }
  } else {
    console.warn('⚠️ [生产环境-同步] 未检测到嵌入配置');
  }

  return {};
}

/**
 * 异步获取嵌入的 output-config 数据
 * @returns Promise<OutputConfig> 解析后的配置对象
 */
export async function getOutputConfigAsync(): Promise<OutputConfig> {
  // 开发环境：使用 fetch 读取配置文件，带缓存避免重复加载 5MB+ 配置
  if (import.meta.env.DEV) {
    if (_devConfigCache) return _devConfigCache;
    if (_devConfigPromise) return _devConfigPromise;
    _devConfigPromise = (async () => {
      try {
        const response = await fetch('/src/game/config/output-config.json');
        if (response.ok) {
          const config = (await response.json()) || {};
          _devConfigCache = config;
          return config;
        }
        console.warn('开发环境下无法加载 output-config.json: HTTP', response.status);
        return {};
      } catch (error) {
        console.warn('开发环境下无法加载 output-config.json:', error);
        return {};
      } finally {
        _devConfigPromise = null;
      }
    })();
    return _devConfigPromise;
  }

  // 生产环境：从嵌入的数据中解析，若未就绪则短时轮询（处理脚本执行顺序边缘情况）
  const tryParse = (): OutputConfig => {
    if (typeof window === 'undefined' || !window.EMBEDDED_CONFIG) return {};
    const parsed = parseEncodedConfig(window.EMBEDDED_CONFIG, 'output-config.json');
    return parsed && typeof parsed === 'object' ? parsed : {};
  };

  let config = tryParse();
  console.log('[outputConfigLoader] prod first try', JSON.stringify({ hasConfig: Object.keys(config).length > 0, hasEmbed: !!window.EMBEDDED_CONFIG }));
  if (Object.keys(config).length > 0) return config;

  // 重试：EMBEDDED_CONFIG 可能尚未执行，等待最多 300ms
  const maxWait = 300;
  const interval = 20;
  for (let elapsed = 0; elapsed < maxWait; elapsed += interval) {
    await new Promise((r) => setTimeout(r, interval));
    config = tryParse();
    if (Object.keys(config).length > 0) {
      console.log('[outputConfigLoader] prod retry ok', { elapsed: elapsed + interval });
      return config;
    }
  }
  console.warn('[outputConfigLoader] prod retry exhausted, config empty');
  return {};
}

/**
 * 从 output-config 中获取指定路径的值
 * @param path 配置路径，支持点号分隔的嵌套路径，如 'game.difficulty' 或 'ui.theme.colors.primary'
 * @param defaultValue 默认值，当路径不存在时返回
 * @returns 配置值或默认值
 */
export function getOutputConfigValue<T = any>(path: string, defaultValue?: T): T {
  const config = getOutputConfig();
  
  // 如果是 Promise（开发环境），需要异步处理
  if (config instanceof Promise) {
    console.warn('getOutputConfigValue 在开发环境中返回了 Promise，请使用 getOutputConfigValueAsync');
    return defaultValue as T;
  }
  
  return getNestedValue(config, path, defaultValue);
}

/**
 * 异步从 output-config 中获取指定路径的值
 * @param path 配置路径，支持点号分隔的嵌套路径
 * @param defaultValue 默认值，当路径不存在时返回
 * @returns Promise<T> 配置值或默认值
 */
export async function getOutputConfigValueAsync<T = any>(path: string, defaultValue?: T): Promise<T> {
  const config = await getOutputConfigAsync();
  return getNestedValue(config, path, defaultValue);
}

/**
 * 从嵌套对象中获取指定路径的值
 * @param obj 目标对象
 * @param path 路径字符串，如 'a.b.c'
 * @param defaultValue 默认值
 * @returns 找到的值或默认值
 */
function getNestedValue<T = any>(obj: any, path: string, defaultValue?: T): T {
  if (!obj || typeof obj !== 'object') {
    return defaultValue as T;
  }

  const keys = path.split('.');
  let current = obj;

  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return defaultValue as T;
    }
    current = current[key];
  }

  return current !== undefined ? current : defaultValue as T;
}

/**
 * 检查 output-config 是否已加载
 * @returns boolean 是否已加载配置
 */
export function isOutputConfigLoaded(): boolean {
  if (import.meta.env.DEV) {
    // 开发环境中总是返回 true，因为我们可以动态加载
    return true;
  }

  // 生产环境中检查是否有嵌入的配置
  return typeof window !== 'undefined' && !!window.EMBEDDED_CONFIG;
}

/**
 * 获取所有可用的配置键
 * @returns Promise<string[]> 配置键数组
 */
export async function getOutputConfigKeys(): Promise<string[]> {
  const config = await getOutputConfigAsync();
  return Object.keys(config);
}

/**
 * 调试用：打印当前的配置状态
 */
export function debugOutputConfig(): void {
  console.group('🔧 Output Config Debug Info');
  console.log('Environment:', import.meta.env.DEV ? 'Development' : 'Production');
  console.log('Config loaded:', isOutputConfigLoaded());
  
  if (typeof window !== 'undefined' && window.EMBEDDED_CONFIG) {
    console.log('Embedded configs available:', Object.keys(window.EMBEDDED_CONFIG));
  }
  
  getOutputConfigAsync().then(config => {
    console.log('Current config:', config);
    console.log('Config keys:', Object.keys(config));
  }).catch(error => {
    console.error('Error loading config:', error);
  }).finally(() => {
    console.groupEnd();
  });
}