#!/usr/bin/env bun

/**
 * 生产构建脚本
 * 
 * 提供多种构建模式和自动化构建流程
 * 支持质量检查、性能分析和部署准备
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

/**
 * 构建配置
 */
interface BuildConfig {
  mode: 'development' | 'production' | 'staging';
  analysis: boolean;
  legacy: boolean;
  singleFile: boolean;
  serviceWorker: boolean;
  optimize: boolean;
  verbose: boolean;
}

/**
 * 构建统计信息
 */
interface BuildStats {
  startTime: number;
  endTime: number;
  duration: number;
  outputSize: number;
  files: string[];
  errors: string[];
  warnings: string[];
}

/**
 * 构建器类
 */
class GameBuilder {
  private config: BuildConfig;
  private stats: BuildStats;

  constructor(config: Partial<BuildConfig> = {}) {
    this.config = {
      mode: 'production',
      analysis: false,
      legacy: false,
      singleFile: true,
      serviceWorker: false,
      optimize: true,
      verbose: false,
      ...config
    };

    this.stats = {
      startTime: 0,
      endTime: 0,
      duration: 0,
      outputSize: 0,
      files: [],
      errors: [],
      warnings: []
    };
  }

  /**
   * 执行构建
   */
  async build(): Promise<void> {
    
    
    

    this.stats.startTime = Date.now();

    try {
      // 1. 预构建检查
      await this.preBuildChecks();

      // 2. 清理输出目录
      await this.cleanOutput();

      // 3. 运行类型检查
      await this.runTypeCheck();

      // 4. 运行Lint检查
      await this.runLintCheck();

      // 5. 执行构建
      await this.executeBuild();

      // 6. 后构建处理
      await this.postBuildProcessing();

      // 7. 质量检查
      await this.qualityCheck();

      // 8. 生成构建报告
      await this.generateBuildReport();

      this.stats.endTime = Date.now();
      this.stats.duration = this.stats.endTime - this.stats.startTime;

      
      
      

    } catch (error) {
      this.stats.errors.push(error.message);
      console.error('❌ 构建失败:', error);
      process.exit(1);
    }
  }

  /**
   * 预构建检查
   */
  private async preBuildChecks(): Promise<void> {
    

    // 检查Node.js版本
    const nodeVersion = process.version;
    const minNodeVersion = 'v16.0.0';
    if (nodeVersion < minNodeVersion) {
      throw new Error(`需要Node.js ${minNodeVersion}或更高版本，当前版本: ${nodeVersion}`);
    }

    // 检查依赖
    if (!fs.existsSync(path.join(rootDir, 'node_modules'))) {
      
      this.execCommand('npm install');
    }

    // 检查必要文件
    const requiredFiles = [
      'src/main.tsx',
      'src/game/logic/SudokuGame.ts',
      'index.html'
    ];

    for (const file of requiredFiles) {
      const filePath = path.join(rootDir, file);
      if (!fs.existsSync(filePath)) {
        throw new Error(`缺少必要文件: ${file}`);
      }
    }

    
  }

  /**
   * 清理输出目录
   */
  private async cleanOutput(): Promise<void> {
    

    const distDir = path.join(rootDir, 'dist');
    if (fs.existsSync(distDir)) {
      fs.rmSync(distDir, { recursive: true, force: true });
    }

    fs.mkdirSync(distDir, { recursive: true });
  }

  /**
   * 运行类型检查
   */
  private async runTypeCheck(): Promise<void> {
    

    try {
      this.execCommand('npx tsc --noEmit');
      
    } catch (error) {
      this.stats.warnings.push('TypeScript类型检查发现问题');
      if (this.config.mode === 'production') {
        throw new Error('类型检查失败，生产构建中止');
      }
    }
  }

  /**
   * 运行Lint检查
   */
  private async runLintCheck(): Promise<void> {
    

    try {
      this.execCommand('npx eslint src --ext .ts,.tsx --max-warnings 0');
      
    } catch (error) {
      this.stats.warnings.push('ESLint检查发现问题');
      if (this.config.mode === 'production') {
        console.warn('⚠️  Lint检查发现问题，但继续构建');
      }
    }
  }

  /**
   * 执行构建
   */
  private async executeBuild(): Promise<void> {
    

    // 设置环境变量
    const env = {
      ...process.env,
      NODE_ENV: this.config.mode,
      ANALYZE: this.config.analysis.toString(),
      LEGACY: this.config.legacy.toString(),
      SINGLE_FILE: this.config.singleFile.toString(),
      SERVICE_WORKER: this.config.serviceWorker.toString()
    };

    // 选择构建配置
    const configFile = this.config.optimize ? 
      'vite/config.prod.enhanced.mjs' : 
      'vite/config.prod.mjs';

    const buildCommand = `npx vite build --config ${configFile}`;
    
    try {
      this.execCommand(buildCommand, { env });
      
    } catch (error) {
      throw new Error(`构建失败: ${error.message}`);
    }
  }

  /**
   * 后构建处理
   */
  private async postBuildProcessing(): Promise<void> {
    

    const distDir = path.join(rootDir, 'dist');

    // 计算输出大小
    this.stats.outputSize = this.calculateDirectorySize(distDir);
    this.stats.files = this.getFilesInDirectory(distDir);

    // 生成构建信息文件
    const buildInfo = {
      version: this.getVersion(),
      buildTime: new Date().toISOString(),
      mode: this.config.mode,
      config: this.config,
      stats: {
        outputSize: this.stats.outputSize,
        fileCount: this.stats.files.length,
        duration: this.stats.duration
      }
    };

    const buildInfoPath = path.join(distDir, 'build-info.json');
    fs.writeFileSync(buildInfoPath, JSON.stringify(buildInfo, null, 2));

    // 生成版本文件
    const versionInfo = {
      version: this.getVersion(),
      buildTime: new Date().toISOString(),
      gitCommit: this.getGitCommit()
    };

    const versionPath = path.join(distDir, 'version.json');
    fs.writeFileSync(versionPath, JSON.stringify(versionInfo, null, 2));

    // 复制必要的静态文件
    await this.copyStaticFiles();

    // 移除 window.top 相关代码（避免跨域问题）
    await this.removeWindowTopCode();
  }

  /**
   * 移除构建产物中的 window.top 代码
   */
  private async removeWindowTopCode(): Promise<void> {
    try {
      const scriptPath = path.join(rootDir, 'scripts', 'remove-window-top.ts');
      if (fs.existsSync(scriptPath)) {
        if (this.config.verbose) {
          console.log('🔧 移除 window.top 代码...');
        }
        this.execCommand(`bun run ${scriptPath}`);
      }
    } catch (error) {
      // 如果脚本执行失败，只记录警告，不中断构建
      this.stats.warnings.push(`移除 window.top 代码失败: ${error.message}`);
      if (this.config.verbose) {
        console.warn('⚠️  移除 window.top 代码失败，但继续构建');
      }
    }
  }

  /**
   * 质量检查
   */
  private async qualityCheck(): Promise<void> {
    

    const distDir = path.join(rootDir, 'dist');

    // 检查关键文件是否存在
    const criticalFiles = ['index.html'];
    for (const file of criticalFiles) {
      const filePath = path.join(distDir, file);
      if (!fs.existsSync(filePath)) {
        throw new Error(`关键文件缺失: ${file}`);
      }
    }

    // 检查文件大小
    const maxSingleFileSize = 10 * 1024 * 1024; // 10MB
    for (const file of this.stats.files) {
      const filePath = path.join(distDir, file);
      const stats = fs.statSync(filePath);
      
      if (stats.size > maxSingleFileSize) {
        this.stats.warnings.push(`文件过大: ${file} (${(stats.size / 1024 / 1024).toFixed(2)}MB)`);
      }
    }

    // 检查总输出大小
    const maxTotalSize = 50 * 1024 * 1024; // 50MB
    if (this.stats.outputSize > maxTotalSize) {
      this.stats.warnings.push(`总输出大小过大: ${(this.stats.outputSize / 1024 / 1024).toFixed(2)}MB`);
    }

    
  }

  /**
   * 生成构建报告
   */
  private async generateBuildReport(): Promise<void> {
    

    const report = {
      buildInfo: {
        version: this.getVersion(),
        mode: this.config.mode,
        buildTime: new Date().toISOString(),
        duration: this.stats.duration,
        config: this.config
      },
      output: {
        totalSize: this.stats.outputSize,
        fileCount: this.stats.files.length,
        files: this.stats.files.map(file => ({
          name: file,
          size: fs.statSync(path.join(rootDir, 'dist', file)).size
        }))
      },
      quality: {
        errors: this.stats.errors,
        warnings: this.stats.warnings,
        recommendations: this.generateRecommendations()
      }
    };

    const reportPath = path.join(rootDir, 'dist', 'build-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    // 生成人类可读的报告
    const humanReport = this.generateHumanReadableReport(report);
    const humanReportPath = path.join(rootDir, 'dist', 'build-report.txt');
    fs.writeFileSync(humanReportPath, humanReport);

    
  }

  /**
   * 复制静态文件
   */
  private async copyStaticFiles(): Promise<void> {
    const staticFiles = [
      { src: 'README.md', dest: 'README.md', optional: true },
      { src: 'LICENSE', dest: 'LICENSE', optional: true }
    ];

    for (const { src, dest, optional } of staticFiles) {
      const srcPath = path.join(rootDir, src);
      const destPath = path.join(rootDir, 'dist', dest);

      if (fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, destPath);
      } else if (!optional) {
        this.stats.warnings.push(`静态文件缺失: ${src}`);
      }
    }
  }

  /**
   * 生成建议
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.stats.outputSize > 20 * 1024 * 1024) {
      recommendations.push('考虑启用代码分割以减少包大小');
    }

    if (this.stats.warnings.length > 0) {
      recommendations.push('修复构建警告以提高代码质量');
    }

    if (!this.config.analysis) {
      recommendations.push('运行bundle分析以优化包大小');
    }

    if (!this.config.serviceWorker) {
      recommendations.push('考虑启用Service Worker以提高缓存性能');
    }

    return recommendations;
  }

  /**
   * 生成人类可读报告
   */
  private generateHumanReadableReport(report: any): string {
    return `
数独游戏构建报告
================

构建信息:
- 版本: ${report.buildInfo.version}
- 模式: ${report.buildInfo.mode}
- 构建时间: ${report.buildInfo.buildTime}
- 构建耗时: ${(report.buildInfo.duration / 1000).toFixed(2)}秒

输出统计:
- 总大小: ${(report.output.totalSize / 1024 / 1024).toFixed(2)}MB
- 文件数量: ${report.output.fileCount}

质量检查:
- 错误: ${report.quality.errors.length}
- 警告: ${report.quality.warnings.length}

${report.quality.warnings.length > 0 ? `
警告列表:
${report.quality.warnings.map(w => `- ${w}`).join('\n')}
` : ''}

${report.quality.recommendations.length > 0 ? `
建议:
${report.quality.recommendations.map(r => `- ${r}`).join('\n')}
` : ''}

文件列表:
${report.output.files.map(f => `- ${f.name} (${(f.size / 1024).toFixed(1)}KB)`).join('\n')}
`;
  }

  /**
   * 执行命令
   */
  private execCommand(command: string, options: any = {}): void {
    if (this.config.verbose) {
      
    }

    try {
      execSync(command, {
        cwd: rootDir,
        stdio: this.config.verbose ? 'inherit' : 'pipe',
        encoding: 'utf8',
        ...options
      });
    } catch (error) {
      throw new Error(`命令执行失败: ${command}\n${error.message}`);
    }
  }

  /**
   * 计算目录大小
   */
  private calculateDirectorySize(dir: string): number {
    let totalSize = 0;

    const files = fs.readdirSync(dir);
    for (const file of files) {
      const filePath = path.join(dir, file);
      const stats = fs.statSync(filePath);

      if (stats.isDirectory()) {
        totalSize += this.calculateDirectorySize(filePath);
      } else {
        totalSize += stats.size;
      }
    }

    return totalSize;
  }

  /**
   * 获取目录中的所有文件
   */
  private getFilesInDirectory(dir: string, basePath: string = ''): string[] {
    const files: string[] = [];

    const items = fs.readdirSync(dir);
    for (const item of items) {
      const itemPath = path.join(dir, item);
      const relativePath = path.join(basePath, item);
      const stats = fs.statSync(itemPath);

      if (stats.isDirectory()) {
        files.push(...this.getFilesInDirectory(itemPath, relativePath));
      } else {
        files.push(relativePath);
      }
    }

    return files;
  }

  /**
   * 获取版本号
   */
  private getVersion(): string {
    try {
      const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
      return packageJson.version || '1.0.0';
    } catch {
      return '1.0.0';
    }
  }

  /**
   * 获取Git提交hash
   */
  private getGitCommit(): string {
    try {
      return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
    } catch {
      return 'unknown';
    }
  }
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv.slice(2);
  const config: Partial<BuildConfig> = {};

  // 解析命令行参数
  for (const arg of args) {
    switch (arg) {
      case '--analysis':
        config.analysis = true;
        break;
      case '--legacy':
        config.legacy = true;
        break;
      case '--no-single-file':
        config.singleFile = false;
        break;
      case '--service-worker':
        config.serviceWorker = true;
        break;
      case '--no-optimize':
        config.optimize = false;
        break;
      case '--verbose':
        config.verbose = true;
        break;
      case '--staging':
        config.mode = 'staging';
        break;
      case '--development':
        config.mode = 'development';
        break;
    }
  }

  const builder = new GameBuilder(config);
  await builder.build();
}

// 运行构建
if (import.meta.main) {
  main().catch(console.error);
}

export { GameBuilder };