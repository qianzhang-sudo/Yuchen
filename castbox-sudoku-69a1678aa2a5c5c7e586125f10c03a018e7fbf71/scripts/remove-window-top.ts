#!/usr/bin/env bun

/**
 * 使用代理方式处理 window.top 访问
 * 
 * 这个脚本在 HTML 文件开头注入一个代理脚本，将 window.top 的所有访问代理到 window
 * 这样可以避免跨域问题，同时不破坏原有的代码逻辑
 * 
 * @author 开发者
 * @date 2025-01-XX
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/**
 * 生成 win.top 代理脚本
 * 这个脚本会在所有其他脚本执行前运行，定义 win = window 并创建 win.top 代理
 */
function generateWindowTopProxyScript(): string {
  return `<script>
(function() {
  'use strict';
  // win.top 代理脚本
  // 定义 win = window，然后创建 win.top 代理，避免跨域问题
  // 这个代理会将所有对 win.top 的访问重定向到 window
  
  // 定义 win = window
  var win = window;
  
  // 创建一个代理对象，将所有访问重定向到 window
  // 使用 Proxy 可以拦截所有属性访问和方法调用
  var winTopProxy = new Proxy(window, {
    get: function(target, prop) {
      // 对于所有属性访问，都返回 window 上对应的属性
      // 如果属性是函数，需要绑定 this 上下文
      var value = target[prop];
      if (typeof value === 'function') {
        return value.bind(target);
      }
      return value;
    },
    set: function(target, prop, value) {
      // 对于所有属性设置，都设置到 window 上
      target[prop] = value;
      return true;
    },
    has: function(target, prop) {
      // 检查属性是否存在
      return prop in target;
    },
    ownKeys: function(target) {
      // 返回 window 的所有自有属性键
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor: function(target, prop) {
      // 返回属性描述符
      return Reflect.getOwnPropertyDescriptor(target, prop);
    },
    defineProperty: function(target, prop, descriptor) {
      // 定义属性
      return Reflect.defineProperty(target, prop, descriptor);
    },
    deleteProperty: function(target, prop) {
      // 删除属性
      return Reflect.deleteProperty(target, prop);
    }
  });
  
  // 定义 win.top 为代理对象
  Object.defineProperty(win, 'top', {
    value: winTopProxy,
    writable: false,
    configurable: false,
    enumerable: true
  });
})();
</script>`;
}

/**
 * 检查 HTML 文件是否已经包含代理脚本
 */
function hasProxyScript(content: string): boolean {
  // 检查是否包含我们的代理脚本标识
  return content.includes('win.top 代理') || 
         content.includes('winTopProxy') ||
         content.includes('var win = window') && content.includes('win.top');
}

/**
 * 将代码中的 window.top 替换为 win.top
 */
function replaceWindowTopWithWinTop(content: string): { content: string; count: number } {
  let modified = content;
  
  // 使用单词边界 \b 确保精确匹配 window.top，避免误替换 window.topLeft 等
  // 匹配 window.top 后面跟着 . 或 ( 或 ) 或空白或行尾的情况
  const pattern = /\bwindow\.top\b/g;
  
  // 统计匹配数量
  const matches = modified.match(pattern);
  const replacementCount = matches ? matches.length : 0;
  
  // 执行替换：window.top -> win.top
  if (replacementCount > 0) {
    modified = modified.replace(pattern, 'win.top');
  }
  
  return { content: modified, count: replacementCount };
}

/**
 * 在 HTML 文件中注入代理脚本并替换 window.top
 */
function injectProxyScript(content: string): { content: string; replacements: number } {
  // 如果已经包含代理脚本，只进行替换
  const needsProxy = !hasProxyScript(content);
  let modified = content;
  let replacementCount = 0;
  
  // 替换 window.top 为 win.top
  const replaceResult = replaceWindowTopWithWinTop(modified);
  modified = replaceResult.content;
  replacementCount = replaceResult.count;
  
  // 如果需要注入代理脚本
  if (needsProxy) {
    const proxyScript = generateWindowTopProxyScript();
    
    // 优先在 <head> 标签内最前面插入
    if (modified.includes('<head>')) {
      // 在 <head> 标签后立即插入
      modified = modified.replace('<head>', `<head>\n${proxyScript}`);
    } else if (modified.includes('<html')) {
      // 如果没有 <head> 标签，在 <html> 标签后插入
      const htmlTagMatch = modified.match(/<html[^>]*>/);
      if (htmlTagMatch) {
        const htmlTagEnd = htmlTagMatch.index! + htmlTagMatch[0].length;
        modified = modified.slice(0, htmlTagEnd) + `\n${proxyScript}` + modified.slice(htmlTagEnd);
      }
    } else {
      // 如果都没有，在文件最前面插入
      modified = `${proxyScript}\n${modified}`;
    }
  }
  
  return { content: modified, replacements: replacementCount };
}

/**
 * 处理单个 HTML 文件
 */
function processHtmlFile(filePath: string): { success: boolean; injected: boolean; replacements: number; error?: string } {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    
    // 注入代理脚本并替换 window.top
    const result = injectProxyScript(content);
    
    // 如果有修改，保存文件
    if (result.replacements > 0 || !hasProxyScript(content)) {
      fs.writeFileSync(filePath, result.content, 'utf8');
      return { 
        success: true, 
        injected: !hasProxyScript(content),
        replacements: result.replacements 
      };
    }
    
    return { success: true, injected: false, replacements: 0 };
  } catch (error) {
    return { 
      success: false, 
      injected: false,
      replacements: 0,
      error: error instanceof Error ? error.message : String(error) 
    };
  }
}

/**
 * 查找并处理所有 HTML 文件
 */
function processDistDirectory(distDir: string): void {
  if (!fs.existsSync(distDir)) {
    console.error(`❌ 目录不存在: ${distDir}`);
    process.exit(1);
  }

  const htmlFiles: string[] = [];
  
  // 递归查找所有 HTML 文件
  function findHtmlFiles(dir: string): void {
    const items = fs.readdirSync(dir);
    
    for (const item of items) {
      const itemPath = path.join(dir, item);
      const stats = fs.statSync(itemPath);
      
      if (stats.isDirectory()) {
        findHtmlFiles(itemPath);
      } else if (item.endsWith('.html')) {
        htmlFiles.push(itemPath);
      }
    }
  }
  
  findHtmlFiles(distDir);
  
  if (htmlFiles.length === 0) {
    console.log('⚠️  未找到 HTML 文件');
    return;
  }
  
  console.log(`📝 找到 ${htmlFiles.length} 个 HTML 文件，开始处理...`);
  
  let totalInjected = 0;
  let totalReplacements = 0;
  let alreadyHasProxy = 0;
  let successCount = 0;
  let failCount = 0;
  
  for (const filePath of htmlFiles) {
    const relativePath = path.relative(distDir, filePath);
    const result = processHtmlFile(filePath);
    
    if (result.success) {
      successCount++;
      totalReplacements += result.replacements;
      
      if (result.injected) {
        totalInjected++;
        if (result.replacements > 0) {
          console.log(`✅ ${relativePath}: 已注入 win.top 代理脚本，替换了 ${result.replacements} 处 window.top`);
        } else {
          console.log(`✅ ${relativePath}: 已注入 win.top 代理脚本`);
        }
      } else if (result.replacements > 0) {
        console.log(`✅ ${relativePath}: 替换了 ${result.replacements} 处 window.top`);
      } else {
        alreadyHasProxy++;
        console.log(`ℹ️  ${relativePath}: 已包含代理脚本，无需修改`);
      }
    } else {
      failCount++;
      console.error(`❌ ${relativePath}: ${result.error}`);
    }
  }
  
  console.log('\n📊 处理完成:');
  console.log(`   - 成功: ${successCount} 个文件`);
  console.log(`   - 失败: ${failCount} 个文件`);
  console.log(`   - 新注入代理: ${totalInjected} 个文件`);
  console.log(`   - 已有代理: ${alreadyHasProxy} 个文件`);
  console.log(`   - 总替换数: ${totalReplacements} 处 window.top -> win.top`);
  
  if (totalInjected > 0 || totalReplacements > 0) {
    console.log(`\n✨ 已成功处理！所有 window.top 已替换为 win.top，并创建了 win.top 代理`);
  } else if (alreadyHasProxy > 0) {
    console.log(`\nℹ️  所有文件都已包含代理脚本，无需修改`);
  }
}

/**
 * 主函数
 */
function main() {
  const distDir = path.join(rootDir, 'dist');
  
  // 如果提供了自定义路径，使用自定义路径
  const customPath = process.argv[2];
  const targetDir = customPath ? path.resolve(customPath) : distDir;
  
  console.log(`🔍 开始处理目录: ${targetDir}`);
  processDistDirectory(targetDir);
}

// 运行脚本
if (import.meta.main) {
  main();
}

export { generateWindowTopProxyScript, injectProxyScript, hasProxyScript, replaceWindowTopWithWinTop, processHtmlFile, processDistDirectory };
