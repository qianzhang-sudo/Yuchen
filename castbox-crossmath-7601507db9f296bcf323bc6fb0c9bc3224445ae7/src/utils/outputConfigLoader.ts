/**
 * Output Config 加载器 - 专门处理嵌入式配置的加载和访问
 * 提供便捷的方法来从嵌入的 output-config.json 中获取配置值
 */

import { parseEncodedConfig } from './configLoader';

// 类型定义
type OutputConfig = Record<string, any>;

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
    return {};
  }

  // 生产环境：从嵌入的数据中解析
  if (typeof window !== 'undefined' && window.EMBEDDED_CONFIG) {
    
    const parsedConfig = parseEncodedConfig(window.EMBEDDED_CONFIG, 'output-config.json');
    
    if (parsedConfig) {
      return parsedConfig;
    } else {
      console.error('❌ [生产环境-同步] 配置解析失败');
    }
  } else {
  }

  return {};
}

/**
 * 异步获取嵌入的 output-config 数据
 * @returns Promise<OutputConfig> 解析后的配置对象
 */
export async function getOutputConfigAsync(): Promise<OutputConfig> {
  // 开发环境：使用 fetch 读取配置文件
  if (import.meta.env.DEV) {
    try {
      const response = await fetch('/src/game/config/output-config.json');
      if (response.ok) {
        const config = await response.json();
        // #region agent log
        fetch('http://127.0.0.1:7552/ingest/c8445706-882c-4cb7-ae31-653b9466a5f1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'5f7270'},body:JSON.stringify({sessionId:'5f7270',hypothesisId:'H2',location:'outputConfigLoader.ts:getOutputConfigAsync',message:'dev fetch ok',data:{status:response.status,hasPuzzle:!!config?.puzzle,topKeyCount:config?Object.keys(config).length:0},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        return config || {};
      } else {
        // #region agent log
        fetch('http://127.0.0.1:7552/ingest/c8445706-882c-4cb7-ae31-653b9466a5f1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'5f7270'},body:JSON.stringify({sessionId:'5f7270',hypothesisId:'H2',location:'outputConfigLoader.ts:getOutputConfigAsync',message:'dev fetch not ok',data:{status:response.status},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        return {};
      }
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7552/ingest/c8445706-882c-4cb7-ae31-653b9466a5f1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'5f7270'},body:JSON.stringify({sessionId:'5f7270',hypothesisId:'H2',location:'outputConfigLoader.ts:getOutputConfigAsync',message:'dev fetch threw',data:{err:String(error)},timestamp:Date.now()})}).catch(()=>{});
      // #endregion
      return {};
    }
  }

  // 生产环境：从嵌入的数据中解析
  if (typeof window !== 'undefined' && window.EMBEDDED_CONFIG) {
    
    const parsedConfig = parseEncodedConfig(window.EMBEDDED_CONFIG, 'output-config.json');
    
    if (parsedConfig) {
      // #region agent log
      fetch('http://127.0.0.1:7552/ingest/c8445706-882c-4cb7-ae31-653b9466a5f1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'5f7270'},body:JSON.stringify({sessionId:'5f7270',hypothesisId:'H4',location:'outputConfigLoader.ts:getOutputConfigAsync',message:'prod embedded parsed',data:{hasPuzzle:!!parsedConfig.puzzle,topKeyCount:Object.keys(parsedConfig).length},timestamp:Date.now()})}).catch(()=>{});
      // #endregion
      return parsedConfig;
    } else {
      console.error('❌ [生产环境] 配置解析失败');
    }
  } else {
    // #region agent log
    fetch('http://127.0.0.1:7552/ingest/c8445706-882c-4cb7-ae31-653b9466a5f1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'5f7270'},body:JSON.stringify({sessionId:'5f7270',hypothesisId:'H4',location:'outputConfigLoader.ts:getOutputConfigAsync',message:'prod no embedded',data:{},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
  }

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
  /* no-op: 调试输出已移除 */
}