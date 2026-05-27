/**
 * 生产环境优化插件
 * 
 * 提供高级的构建优化功能
 * 包括代码分割、Bundle分析、兼容性支持等
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';

/**
 * 默认配置
 */
const defaultOptions = {
  enableCodeSplitting: true,
  enableTreeShaking: true,
  enableBundleAnalysis: false,
  enableLegacySupport: false,
  compressionLevel: 'medium',
  enablePreloading: true,
  enableCriticalCSS: true,
  enableResourceHints: true,
  enableServiceWorker: false
};

/**
 * 生产优化插件
 * @param {Object} options 配置选项
 */
export function productionOptimizationPlugin(options = {}) {
  const resolvedOptions = { ...defaultOptions, ...options };
  
  return {
    name: 'production-optimization',
    
    buildStart() {
      if (resolvedOptions.enableBundleAnalysis) {
        
      }
      
      if (resolvedOptions.enableLegacySupport) {
        
      }
    },
    
    configResolved(config) {
      // 根据配置调整构建选项
      if (resolvedOptions.enableTreeShaking) {
        this.setupTreeShaking(config);
      }
      
      if (resolvedOptions.enableCodeSplitting) {
        this.setupCodeSplitting(config);
      }
      
      if (resolvedOptions.enableLegacySupport) {
        this.setupLegacySupport(config);
      }
    },
    
    generateBundle(opts, bundle) {
      if (resolvedOptions.enableBundleAnalysis) {
        this.generateBundleAnalysis(bundle);
      }
      
      if (resolvedOptions.enablePreloading) {
        this.generatePreloadHints(bundle);
      }
      
      if (resolvedOptions.enableResourceHints) {
        this.generateResourceHints(bundle);
      }
    },
    
    writeBundle(opts, bundle) {
      const outputDir = opts.dir || 'dist';
      
      if (resolvedOptions.enableBundleAnalysis) {
        this.writeBundleReport(outputDir, bundle);
      }
      
      if (resolvedOptions.enableServiceWorker) {
        this.generateServiceWorker(outputDir, bundle);
      }
      
      this.generateOptimizationReport(outputDir, bundle);
    },
    
    /**
     * 设置Tree Shaking
     */
    setupTreeShaking(config) {
      
      
      if (!config.build.rollupOptions) {
        config.build.rollupOptions = {};
      }
      
      config.build.rollupOptions.treeshake = {
        moduleSideEffects: false,
        propertyReadSideEffects: false,
        tryCatchDeoptimization: false,
        correctVarValueBeforeDeclaration: false,
        annotations: true,
        unknownGlobalSideEffects: false
      };
    },
    
    /**
     * 设置代码分割
     */
    setupCodeSplitting(config) {
      
      
      if (!config.build.rollupOptions) {
        config.build.rollupOptions = {};
      }
      
      if (!config.build.rollupOptions.output) {
        config.build.rollupOptions.output = {};
      }
      
      // 智能代码分割策略
      const existingManualChunks = config.build.rollupOptions.output.manualChunks || {};
      
      config.build.rollupOptions.output.manualChunks = (id) => {
        // 如果已有手动分割配置，优先使用
        if (typeof existingManualChunks === 'function') {
          const result = existingManualChunks(id);
          if (result) return result;
        } else if (typeof existingManualChunks === 'object') {
          for (const [chunk, modules] of Object.entries(existingManualChunks)) {
            if (modules.some(module => id.includes(module))) {
              return chunk;
            }
          }
        }
        
        // 自动分割逻辑
        if (id.includes('node_modules')) {
          if (id.includes('react')) {
            return 'react-vendor';
          }
          if (id.includes('phaser')) {
            return 'phaser-vendor';
          }
          if (id.includes('spine')) {
            return 'spine-vendor';
          }
          return 'vendor';
        }
        
        if (id.includes('/game/optimization/')) {
          return 'game-optimization';
        }
        
        if (id.includes('/game/tests/')) {
          return 'game-tests';
        }
        
        if (id.includes('/game/components/')) {
          return 'game-components';
        }
        
        if (id.includes('/game/logic/')) {
          return 'game-core';
        }
      };
    },
    
    /**
     * 设置传统浏览器支持
     */
    setupLegacySupport(config) {
      
      
      // 调整目标浏览器
      config.build.target = ['es2015', 'chrome63', 'firefox67', 'safari11.1'];
      
      // 添加polyfill
      if (!config.define) {
        config.define = {};
      }
      
      config.define.__LEGACY_BUILD__ = true;
    },
    
    /**
     * 生成Bundle分析
     */
    generateBundleAnalysis(bundle) {
      const analysis = {
        totalSize: 0,
        chunks: [],
        assets: [],
        dependencies: {}
      };
      
      for (const [fileName, chunk] of Object.entries(bundle)) {
        const size = chunk.code ? Buffer.byteLength(chunk.code, 'utf8') : 
                    chunk.source ? chunk.source.length : 0;
        
        analysis.totalSize += size;
        
        if (chunk.isEntry) {
          analysis.chunks.push({
            name: fileName,
            size: size,
            type: 'entry',
            modules: chunk.modules ? Object.keys(chunk.modules) : []
          });
        } else if (chunk.isDynamicEntry) {
          analysis.chunks.push({
            name: fileName,
            size: size,
            type: 'dynamic',
            modules: chunk.modules ? Object.keys(chunk.modules) : []
          });
        } else {
          analysis.assets.push({
            name: fileName,
            size: size,
            type: this.getAssetType(fileName)
          });
        }
        
        // 分析依赖关系
        if (chunk.modules) {
          for (const moduleId of Object.keys(chunk.modules)) {
            if (!analysis.dependencies[moduleId]) {
              analysis.dependencies[moduleId] = [];
            }
            analysis.dependencies[moduleId].push(fileName);
          }
        }
      }
      
      this.bundleAnalysis = analysis;
    },
    
    /**
     * 生成预加载提示
     */
    generatePreloadHints(bundle) {
      const preloadHints = [];
      
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.isEntry) {
          preloadHints.push({
            href: `./${fileName}`,
            as: 'script',
            rel: 'preload'
          });
        }
        
        if (fileName.endsWith('.css')) {
          preloadHints.push({
            href: `./${fileName}`,
            as: 'style',
            rel: 'preload'
          });
        }
        
        if (this.isCriticalAsset(fileName)) {
          const assetType = this.getAssetType(fileName);
          if (assetType) {
            preloadHints.push({
              href: `./${fileName}`,
              as: assetType,
              rel: 'preload'
            });
          }
        }
      }
      
      this.preloadHints = preloadHints;
    },
    
    /**
     * 生成资源提示
     */
    generateResourceHints(bundle) {
      const resourceHints = [];
      
      // DNS预解析
      resourceHints.push({
        rel: 'dns-prefetch',
        href: '//fonts.googleapis.com'
      });
      
      // 预连接
      resourceHints.push({
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossorigin: 'anonymous'
      });
      
      this.resourceHints = resourceHints;
    },
    
    /**
     * 写入Bundle报告
     */
    writeBundleReport(outputDir, bundle) {
      if (!this.bundleAnalysis) return;
      
      const reportDir = path.join(outputDir, 'analysis');
      if (!fs.existsSync(reportDir)) {
        fs.mkdirSync(reportDir, { recursive: true });
      }
      
      // 写入JSON报告
      const jsonReport = path.join(reportDir, 'bundle-analysis.json');
      fs.writeFileSync(jsonReport, JSON.stringify(this.bundleAnalysis, null, 2));
      
      // 生成HTML报告
      const htmlReport = this.generateHTMLReport(this.bundleAnalysis);
      const htmlReportPath = path.join(reportDir, 'bundle-report.html');
      fs.writeFileSync(htmlReportPath, htmlReport);
      
      
    },
    
    /**
     * 生成Service Worker
     */
    generateServiceWorker(outputDir, bundle) {
      const swContent = this.generateServiceWorkerContent(bundle);
      const swPath = path.join(outputDir, 'sw.js');
      fs.writeFileSync(swPath, swContent);
      
      
    },
    
    /**
     * 生成优化报告
     */
    generateOptimizationReport(outputDir, bundle) {
      const report = {
        buildTime: new Date().toISOString(),
        options: resolvedOptions,
        summary: {
          totalFiles: Object.keys(bundle).length,
          totalSize: this.bundleAnalysis ? this.bundleAnalysis.totalSize : 0,
          compressionRatio: 0,
          chunks: this.bundleAnalysis ? this.bundleAnalysis.chunks.length : 0
        },
        optimizations: {
          treeshaking: resolvedOptions.enableTreeShaking,
          codeSplitting: resolvedOptions.enableCodeSplitting,
          minification: true,
          compression: resolvedOptions.compressionLevel
        },
        recommendations: this.generateRecommendations(bundle)
      };
      
      const reportPath = path.join(outputDir, 'optimization-report.json');
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      
      
    },
    
    /**
     * 生成建议
     */
    generateRecommendations(bundle) {
      const recommendations = [];
      
      if (!this.bundleAnalysis) return recommendations;
      
      // 检查大文件
      const largeChunks = this.bundleAnalysis.chunks.filter(chunk => chunk.size > 500000);
      if (largeChunks.length > 0) {
        recommendations.push({
          type: 'warning',
          message: `发现${largeChunks.length}个大型chunks (>500KB)，考虑进一步分割`,
          files: largeChunks.map(chunk => chunk.name)
        });
      }
      
      // 检查重复依赖
      const duplicateDeps = this.findDuplicateDependencies();
      if (duplicateDeps.length > 0) {
        recommendations.push({
          type: 'info',
          message: '发现重复依赖，可以通过代码分割优化',
          dependencies: duplicateDeps
        });
      }
      
      // 检查未使用的代码
      recommendations.push({
        type: 'info',
        message: '建议使用Bundle分析工具检查未使用的代码'
      });
      
      return recommendations;
    },
    
    /**
     * 获取资源类型
     */
    getAssetType(fileName) {
      const ext = path.extname(fileName).toLowerCase();
      
      if (['.js', '.mjs'].includes(ext)) return 'script';
      if (['.css'].includes(ext)) return 'style';
      if (['.woff', '.woff2', '.ttf', '.otf'].includes(ext)) return 'font';
      if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'].includes(ext)) return 'image';
      if (['.mp3', '.wav', '.ogg'].includes(ext)) return 'audio';
      if (['.mp4', '.webm'].includes(ext)) return 'video';
      
      return null;
    },
    
    /**
     * 判断是否为关键资源
     */
    isCriticalAsset(fileName) {
      const criticalPatterns = [
        /main\./,
        /app\./,
        /index\./,
        /critical/,
        /above-fold/
      ];
      
      return criticalPatterns.some(pattern => pattern.test(fileName));
    },
    
    /**
     * 查找重复依赖
     */
    findDuplicateDependencies() {
      if (!this.bundleAnalysis || !this.bundleAnalysis.dependencies) {
        return [];
      }
      
      const duplicates = [];
      const depCount = {};
      
      for (const [moduleId, chunks] of Object.entries(this.bundleAnalysis.dependencies)) {
        if (chunks.length > 1) {
          duplicates.push({
            module: moduleId,
            chunks: chunks,
            count: chunks.length
          });
        }
      }
      
      return duplicates;
    },
    
    /**
     * 生成HTML报告
     */
    generateHTMLReport(analysis) {
      return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Bundle分析报告</title>
    <style>
        body { font-family: 'Microsoft YaHei', Arial, sans-serif; margin: 20px; background-color: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 8px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin: 20px 0; }
        .stat-card { background-color: #f9f9f9; padding: 20px; border-radius: 8px; text-align: center; }
        .stat-value { font-size: 32px; font-weight: bold; color: #333; }
        .stat-label { color: #666; margin-top: 10px; }
        .chunks-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        .chunks-table th, .chunks-table td { border: 1px solid #ddd; padding: 12px; text-align: left; }
        .chunks-table th { background-color: #f2f2f2; }
        .size-bar { background-color: #e0e0e0; height: 20px; border-radius: 10px; overflow: hidden; }
        .size-fill { background-color: #4CAF50; height: 100%; transition: width 0.3s ease; }
        .chart-container { margin: 20px 0; padding: 20px; background-color: #f9f9f9; border-radius: 8px; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Bundle分析报告</h1>
        
        <div class="summary">
            <div class="stat-card">
                <div class="stat-value">${(analysis.totalSize / 1024 / 1024).toFixed(2)}</div>
                <div class="stat-label">总大小 (MB)</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${analysis.chunks.length}</div>
                <div class="stat-label">代码块数量</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${analysis.assets.length}</div>
                <div class="stat-label">资源文件数量</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${Object.keys(analysis.dependencies).length}</div>
                <div class="stat-label">模块数量</div>
            </div>
        </div>
        
        <h2>代码块详情</h2>
        <table class="chunks-table">
            <thead>
                <tr>
                    <th>文件名</th>
                    <th>类型</th>
                    <th>大小</th>
                    <th>可视化</th>
                </tr>
            </thead>
            <tbody>
                ${analysis.chunks.map(chunk => `
                    <tr>
                        <td>${chunk.name}</td>
                        <td>${chunk.type}</td>
                        <td>${(chunk.size / 1024).toFixed(2)} KB</td>
                        <td>
                            <div class="size-bar">
                                <div class="size-fill" style="width: ${(chunk.size / analysis.totalSize * 100).toFixed(1)}%"></div>
                            </div>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        
        <div style="margin-top: 40px; color: #666; font-size: 14px;">
            报告生成时间: ${new Date().toLocaleString('zh-CN')}
        </div>
    </div>
</body>
</html>`;
    },
    
    /**
     * 生成Service Worker内容
     */
    generateServiceWorkerContent(bundle) {
      const assets = Object.keys(bundle).filter(key => !key.endsWith('.map'));
      
      return `
// 数独游戏 Service Worker
const CACHE_NAME = 'sudoku-game-v${Date.now()}';
const urlsToCache = [
  './',
  ${assets.map(asset => `'./${asset}'`).join(',\n  ')}
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // 返回缓存版本或获取网络版本
        return response || fetch(event.request);
      })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});`;
    }
  };
}