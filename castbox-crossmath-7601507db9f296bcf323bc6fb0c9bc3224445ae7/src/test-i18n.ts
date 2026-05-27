/**
 * 国际化功能测试脚本
 * 用于验证多语言翻译功能
 */

import { setLanguage } from './utils/i18n';


// 测试初始语言检测

// 测试翻译功能

// 测试中文翻译
setLanguage('zh-CN');

// 测试日语翻译
setLanguage('ja');

// 测试西班牙语翻译
setLanguage('es');

// 测试阿拉伯语翻译
setLanguage('ar');

// 测试不支持的语言（应该回退到英语）
setLanguage('unknown-lang');

