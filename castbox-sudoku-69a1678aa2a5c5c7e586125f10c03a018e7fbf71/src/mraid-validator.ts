/**
 * MRAID 2.0兼容性验证工具
 * 用于检查可玩广告是否符合MRAID 2.0标准
 * AppLovin平台要求MRAID 2.0支持
 */

import type { MRAID, MRAIDFeature } from './mraid-types';

export interface MRAIDValidationResult {
  isSupported: boolean;
  version: string | null;
  supportedFeatures: MRAIDFeature[];
  missingFeatures: MRAIDFeature[];
  errors: string[];
  warnings: string[];
}

/**
 * MRAID 2.0验证器
 */
export class MRAIDValidator {
  private mraid: MRAID | null = null;
  
  constructor() {
    const win = window as any;
    this.mraid = win.mraid || null;
  }
  
  /**
   * 执行完整的MRAID 2.0兼容性检查
   */
  public validate(): MRAIDValidationResult {
    const result: MRAIDValidationResult = {
      isSupported: false,
      version: null,
      supportedFeatures: [],
      missing Features: [],
      errors: [],
      warnings: []
    };
    
    // 1. 检查MRAID是否可用
    if (!this.mraid) {
      result.errors.push('MRAID对象不存在');
      return result;
    }
    
    result.isSupported = true;
    
    // 2. 检查MRAID版本
    try {
      if (typeof this.mraid.getVersion === 'function') {
        result.version = this.mraid.getVersion();
        
        // AppLovin要求MRAID 2.0+
        const version = parseFloat(result.version);
        if (version < 2.0) {
          result.warnings.push(`MRAID版本${result.version}低于2.0，AppLovin推荐2.0+`);
        }
      } else {
        result.warnings.push('getVersion()方法不存在，无法确定MRAID版本');
      }
    } catch (e) {
      result.errors.push(`获取MRAID版本失败: ${e}`);
    }
    
    // 3. 检查必需的MRAID 2.0核心方法
    const requiredMethods = [
      'getState',
      'isViewable',
      'addEventListener',
      'removeEventListener',
      'open',
      'close'
    ];
    
    for (const method of requiredMethods) {
      if (typeof (this.mraid as any)[method] !== 'function') {
        result.errors.push(`缺少必需方法: ${method}()`);
      }
    }
    
    // 4. 检查MRAID 2.0扩展功能
    const mraid2Features: MRAIDFeature[] = [
      'sms',
      'tel',
      'calendar',
      'storePicture',
      'inlineVideo'
    ];
    
    if (typeof this.mraid.supports === 'function') {
      for (const feature of mraid2Features) {
        try {
          if (this.mraid.supports(feature)) {
            result.supportedFeatures.push(feature);
          } else {
            result.missingFeatures.push(feature);
          }
        } catch (e) {
          result.warnings.push(`检查功能${feature}时出错: ${e}`);
        }
      }
    } else {
      result.warnings.push('supports()方法不存在，无法检查扩展功能');
    }
    
    // 5. 检查MRAID状态
    try {
      if (typeof this.mraid.getState === 'function') {
        const state = this.mraid.getState();
        const validStates = ['loading', 'default', 'expanded', 'resized', 'hidden'];
        
        if (!validStates.includes(state)) {
          result.warnings.push(`MRAID状态'${state}'不是标准状态`);
        }
      }
    } catch (e) {
      result.errors.push(`获取MRAID状态失败: ${e}`);
    }
    
    // 6. 检查可见性API
    try {
      if (typeof this.mraid.isViewable === 'function') {
        const isViewable = this.mraid.isViewable();
        // 这只是检查方法是否正常工作
        if (typeof isViewable !== 'boolean') {
          result.warnings.push('isViewable()返回值不是boolean类型');
        }
      }
    } catch (e) {
      result.errors.push(`检查可见性失败: ${e}`);
    }
    
    // 7. AppLovin特定检查
    const win = window as any;
    if (win.MRAID_ENV) {
      // AppLovin环境变量检测
      if (!win.MRAID_ENV.sdk) {
        result.warnings.push('MRAID_ENV.sdk未设置');
      }
    }
    
    return result;
  }
  
  /**
   * 生成人类可读的验证报告
   */
  public generateReport(): string {
    const result = this.validate();
    
    let report = `
╔═══════════════════════════════════════════════════╗
║         MRAID 2.0 兼容性验证报告                  ║
╚═══════════════════════════════════════════════════╝

`;
    
    // 基本信息
    report += `🔍 MRAID支持: ${result.isSupported ? '✅ 是' : '❌ 否'}\n`;
    report += `📌 MRAID版本: ${result.version || '未知'}\n`;
    
    if (result.version) {
      const version = parseFloat(result.version);
      if (version >= 2.0) {
        report += `✅ 符合MRAID 2.0标准 (AppLovin要求)\n`;
      } else {
        report += `⚠️  版本低于2.0 (AppLovin推荐2.0+)\n`;
      }
    }
    
    report += `\n`;
    
    // 支持的功能
    if (result.supportedFeatures.length > 0) {
      report += `✅ 支持的MRAID 2.0功能:\n`;
      result.supportedFeatures.forEach(f => {
        report += `   • ${f}\n`;
      });
      report += `\n`;
    }
    
    // 缺失的功能
    if (result.missingFeatures.length > 0) {
      report += `ℹ️  不支持的功能 (可选):\n`;
      result.missingFeatures.forEach(f => {
        report += `   • ${f}\n`;
      });
      report += `\n`;
    }
    
    // 错误
    if (result.errors.length > 0) {
      report += `❌ 错误:\n`;
      result.errors.forEach(e => {
        report += `   • ${e}\n`;
      });
      report += `\n`;
    }
    
    // 警告
    if (result.warnings.length > 0) {
      report += `⚠️  警告:\n`;
      result.warnings.forEach(w => {
        report += `   • ${w}\n`;
      });
      report += `\n`;
    }
    
    // 总结
    report += `\n`;
    report += `═══════════════════════════════════════════════════\n`;
    if (result.errors.length === 0) {
      report += `✅ 可玩广告符合MRAID 2.0标准\n`;
      report += `✅ 可以在AppLovin平台上正常运行\n`;
    } else {
      report += `❌ 发现${result.errors.length}个错误，需要修复\n`;
    }
    report += `═══════════════════════════════════════════════════\n`;
    
    return report;
  }
  
  /**
   * 在控制台打印验证报告
   */
  public printReport(): void {
    // 注意：console.log会被构建配置移除，这个方法仅用于开发
    const report = this.generateReport();
    if (typeof console !== 'undefined' && console.log) {
      console.log(report);
    }
  }
}

/**
 * 快速验证MRAID 2.0支持
 */
export function validateMRAID(): MRAIDValidationResult {
  const validator = new MRAIDValidator();
  return validator.validate();
}

/**
 * 打印MRAID验证报告（开发用）
 */
export function printMRAIDReport(): void {
  const validator = new MRAIDValidator();
  validator.printReport();
}
