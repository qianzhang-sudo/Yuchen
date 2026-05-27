# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是一个基于 Phaser 3 + TypeScript + React 开发的数学益智游戏（Crossmath）。玩家需要在待选区选择正确的数字方块并将其移动至计算面板中对应的位置，使面板中的算式成立。项目使用 Vite 作为构建工具，支持单文件输出（用于可玩广告）。

## 常用命令

```bash
# 安装依赖（使用 pnpm）
pnpm install

# 启动开发服务器（端口 8080）
npm run dev

# 构建生产版本（单文件输出）
npm run build

# 代码检查
npx eslint src --ext .ts,.tsx

# TypeScript 类型检查
npx tsc --noEmit
```

## 核心架构

### 项目结构
- `src/game/` - 游戏核心代码
  - `scenes/` - Phaser 场景（Boot、Preloader、Game、GameOver）
  - `utils/` - 游戏工具类（深度管理、区域管理、响应式背景等）
  - `config/` - 游戏配置文件
  - `EventBus.ts` - React-Phaser 通信桥梁
- `src/utils/` - 通用工具类
  - `SpineManager.ts` - Spine 动画管理器
  - `AudioManager.ts` - 音效管理器
  - `ViewportManager.ts` - 视口管理器
  - `configLoader.ts` - 配置加载器
- `vite/` - Vite 构建配置和插件
  - `config.dev.mjs` - 开发环境配置
  - `config.prod.mjs` - 生产环境配置（单文件输出）
  - `auto-assets-plugin.js` - 自动资源导入插件
  - `config-embed-plugin.js` - 配置嵌入插件

### React-Phaser 通信
项目使用 EventBus 模式实现 React 和 Phaser 之间的通信：
- `EventBus.emit('event-name', data)` - 发送事件
- `EventBus.on('event-name', callback)` - 监听事件
- 每个 Scene 在 create() 方法末尾应发送 `'current-scene-ready'` 事件

### 资源管理
- 图片资源：必须使用 `import` 语法导入，不要直接使用 URL
- 音效资源：放置在 `src/assets/sounds/` 目录
- 配置文件：通过 `outputConfigLoader` 加载嵌入的配置

### 响应式设计
- 游戏基础分辨率：1080x1920（竖屏）
- 使用 `GameAreaManager` 处理屏幕方向变化
- 使用 `ResponsiveBackgroundManager` 管理背景自适应
- 使用 `ViewportManager` 处理视口缩放

## 关键系统

### Spine 动画系统
- 使用 `@esotericsoftware/spine-phaser-v3` 库
- 通过 `SpineManager` 单例管理所有 Spine 动画
- 支持多轨道动画和透明背景修复

### 音效系统
- 使用 `AudioManager` 管理所有音效
- 配置文件：`src/game/config/audio-config.ts`
- 支持背景音乐和音效分离控制

### 深度管理系统
- 使用 `DepthManager` 计算伪 3D 层级深度
- 支持多层级对象和浮动对象深度处理

## 开发注意事项

1. **日志打印**：必须单行打印，添加功能前缀（如【音效功能】）
2. **图片尺寸**：不要假定素材尺寸，动态获取 displaySize
3. **代码风格**：遵循现有代码风格，使用 TypeScript
4. **性能优化**：生产构建使用单文件输出，目标大小 < 3MB
5. **错误处理**：使用 try-catch 包裹异步操作
6. **状态管理**：通过 `constants/state.ts` 管理游戏状态

## 构建配置

### 开发环境
- 端口：8080
- 自动资源导入插件
- React 热重载

### 生产环境
- 单文件输出（viteSingleFile 插件）
- Terser 压缩（两次压缩）
- 配置文件嵌入到 HTML
- 自动清理无用脚本（remove-script.ts）

## 游戏特定逻辑

### 核心玩法
玩家需要选择正确的数字方块填入计算面板，使横向和纵向的算式都成立。

### 场景流程
1. Boot - 初始化游戏配置
2. Preloader - 加载资源
3. Game - 主游戏场景
4. GameOver - 游戏结束场景

### 交互反馈
使用 `InteractionFeedback` 类提供视觉和音效反馈：
- 点击效果
- 正确/错误提示
- 完成动画