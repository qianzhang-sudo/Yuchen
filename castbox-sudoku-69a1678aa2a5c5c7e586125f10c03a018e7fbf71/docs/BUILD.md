# 生产构建指南

本文档介绍数独游戏项目的生产构建配置和使用方法。

## 构建命令

### 基础构建命令

```bash
# 标准生产构建（使用原始配置）
npm run build

# 增强生产构建（推荐）
npm run build:enhanced

# 开发环境构建
npm run dev
```

### 高级构建命令

```bash
# 带Bundle分析的构建
npm run build:analysis

# 支持传统浏览器的构建
npm run build:legacy

# 预发布环境构建
npm run build:staging

# 完整构建（包含所有功能）
npm run build:full
```

### 质量检查命令

```bash
# TypeScript类型检查
npm run type-check

# ESLint代码检查
npm run lint

# 修复ESLint问题
npm run lint:fix

# 预览构建结果
npm run preview
```

## 构建配置

### 增强构建配置特性

- **代码分割**: 智能分割React、Phaser、游戏逻辑等模块
- **Tree Shaking**: 移除未使用的代码
- **压缩优化**: 使用Terser进行高级压缩
- **资源优化**: 图像压缩、音频优化
- **缓存策略**: 基于内容哈希的长期缓存
- **Bundle分析**: 详细的包大小分析报告

### 构建目标

#### 生产环境 (production)
- 最大压缩和优化
- 移除所有调试代码
- 启用所有性能优化
- 目标包大小: < 10MB

#### 预发布环境 (staging)
- 包含调试信息
- 启用Bundle分析
- 性能监控
- 目标包大小: < 15MB

#### 开发环境 (development)
- 快速构建
- 保留调试信息
- 不进行压缩
- 支持热重载

## 输出文件结构

```
dist/
├── index.html              # 主HTML文件
├── assets/
│   ├── js/
│   │   ├── main-[hash].js        # 主入口文件
│   │   ├── react-vendor-[hash].js # React相关库
│   │   ├── phaser-vendor-[hash].js # Phaser库
│   │   ├── game-core-[hash].js    # 游戏核心逻辑
│   │   └── game-components-[hash].js # 游戏组件
│   ├── images/
│   │   └── [name]-[hash].[ext]    # 图像资源
│   ├── audio/
│   │   └── [name]-[hash].[ext]    # 音频资源
│   └── fonts/
│       └── [name]-[hash].[ext]    # 字体资源
├── build-info.json         # 构建信息
├── version.json            # 版本信息
├── build-report.json       # 构建报告
├── build-report.txt        # 人类可读的构建报告
└── analysis/               # Bundle分析报告（如果启用）
    ├── bundle-analysis.json
    └── bundle-report.html
```

## 环境变量

构建过程支持以下环境变量：

```bash
# 启用Bundle分析
ANALYZE=true npm run build:enhanced

# 启用传统浏览器支持
LEGACY=true npm run build:enhanced

# 禁用单文件构建
SINGLE_FILE=false npm run build:enhanced

# 启用Service Worker
SERVICE_WORKER=true npm run build:enhanced
```

## 性能优化

### 代码分割策略

1. **vendor分割**: React、Phaser等第三方库单独打包
2. **功能分割**: 按游戏功能模块分割
3. **路由分割**: 按页面/场景分割（如果适用）
4. **动态导入**: 延迟加载非关键代码

### 资源优化

1. **图像优化**:
   - 自动转换为WebP格式（支持的浏览器）
   - 压缩质量85%
   - 最大尺寸2048x2048

2. **音频优化**:
   - 主格式MP3，备用OGG/WAV
   - 128kbps比特率
   - 自动压缩

3. **字体优化**:
   - 仅包含使用的字符
   - WOFF2优先，WOFF备用
   - 预加载关键字体

### 缓存策略

- **HTML文件**: `no-cache`（总是检查更新）
- **JS/CSS文件**: `max-age=31536000`（一年，依赖哈希更新）
- **图像/字体**: `max-age=31536000`（一年）
- **音频文件**: `max-age=2592000`（一个月）

## 质量检查

### 自动检查

构建过程会自动执行以下检查：

1. **类型检查**: TypeScript类型验证
2. **语法检查**: ESLint代码规范检查
3. **文件大小检查**: 警告过大的文件
4. **依赖检查**: 检查重复依赖

### 性能标准

- **单文件大小**: < 10MB
- **总包大小**: < 50MB（开发环境）、< 15MB（生产环境）
- **First Contentful Paint**: < 2秒
- **Largest Contentful Paint**: < 4秒

### 兼容性标准

- **Chrome**: >= 63
- **Firefox**: >= 67
- **Safari**: >= 11.1
- **Edge**: >= 79
- **IE**: 11（传统构建）

## 部署准备

### 生产部署检查清单

- [ ] 运行完整构建测试
- [ ] 检查Bundle分析报告
- [ ] 验证所有资源加载正常
- [ ] 测试兼容性
- [ ] 检查性能指标
- [ ] 验证错误处理
- [ ] 测试离线功能（如果启用SW）

### 部署文件

部署时需要上传`dist`目录下的所有文件：

```bash
# 上传到服务器
rsync -av dist/ user@server:/path/to/webroot/

# 或者打包部署
tar -czf sudoku-game-v1.0.0.tar.gz -C dist .
```

### 服务器配置

推荐的服务器配置：

1. **GZIP压缩**: 启用所有文本文件的GZIP压缩
2. **缓存头**: 按照缓存策略设置HTTP头
3. **HTTPS**: 强制使用HTTPS
4. **Security Headers**: 设置安全相关头部

## 故障排除

### 常见构建问题

#### 1. 内存不足
```bash
# 增加Node.js内存限制
NODE_OPTIONS="--max-old-space-size=4096" npm run build:enhanced
```

#### 2. 构建时间过长
```bash
# 使用并行构建
npm run build:enhanced -- --verbose
```

#### 3. 包大小过大
```bash
# 运行Bundle分析
npm run build:analysis
# 检查 dist/analysis/bundle-report.html
```

#### 4. 兼容性问题
```bash
# 使用传统浏览器构建
npm run build:legacy
```

### 调试技巧

1. **启用详细日志**:
   ```bash
   npm run build:enhanced -- --verbose
   ```

2. **检查构建报告**:
   查看`dist/build-report.txt`了解构建详情

3. **分析Bundle**:
   使用`npm run build:analysis`生成详细分析

4. **本地预览**:
   使用`npm run preview`在本地测试构建结果

## 更新日志

### v1.0.0
- 初始版本
- 基础构建配置
- 增强构建功能
- Bundle分析
- 传统浏览器支持

---

更多信息请参考项目文档或联系开发团队。