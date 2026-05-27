# 广告平台兼容性问题排查与解决方案

## 已修复的问题

### 1. ✅ 移除外部CDN依赖
**问题：** index.html 加载 unpkg.com 的 vconsole，广告平台可能阻止外部CDN
**解决：** 移除了 vconsole 的CDN链接

### 2. ✅ 优化 Viewport 设置
**问题：** 缺少必要的移动端viewport设置
**解决：** 添加了 `maximum-scale=1.0, user-scalable=no`

### 3. ✅ 移除 React StrictMode
**问题：** StrictMode 可能在某些广告平台的 webview 中导致双重渲染问题
**解决：** 移除了 `<React.StrictMode>` 包裹

### 4. ✅ 增强错误处理
**问题：** 缺少全局错误捕获，导致任何错误都会白屏
**解决：** 
- 在 src/main.tsx 添加全局错误处理器
- 在 src/viewable-handler.ts 添加 try-catch 保护
- 在 src/App.tsx 添加错误边界

### 5. ✅ MRAID API 兼容性
**问题：** 不同广告平台的 MRAID 实现可能不同
**解决：** 
- 添加类型检查（typeof check）
- 添加降级处理（fallback）
- 确保没有 MRAID 时也能正常运行

## 潜在的其他问题

### 1. 资源加载问题
**可能的问题：**
- 图片、音频等资源文件过大
- 资源路径不正确
- 广告平台的网络限制

**建议排查：**
```bash
# 检查构建后的文件大小
npm run build
# 查看 dist 目录下文件大小
```

**解决方案：**
- 优化图片大小（使用压缩工具）
- 使用 base64 内联小图片
- 延迟加载非必要资源

### 2. ES6+ 语法兼容性
**可能的问题：**
- 广告平台的 webview 可能不支持某些新语法
- 缺少必要的 polyfill

**建议排查：**
检查以下文件是否使用了可能不兼容的语法：
- Optional chaining (`?.`)
- Nullish coalescing (`??`)
- BigInt
- 其他 ES2020+ 特性

**解决方案：**
在 vite.config 中配置 legacy 模式：
```javascript
import legacy from '@vitejs/plugin-legacy'

plugins: [
  legacy({
    targets: ['defaults', 'not IE 11']
  })
]
```

### 3. Canvas/WebGL 支持
**可能的问题：**
- Phaser 依赖 Canvas/WebGL
- 某些广告平台可能限制 WebGL

**建议排查：**
检查 src/game/main.ts 中的配置：
```typescript
type: AUTO, // 会自动选择 WebGL 或 Canvas
```

**解决方案：**
强制使用 Canvas 模式：
```typescript
type: Phaser.CANVAS,
```

### 4. 内存限制
**可能的问题：**
- 广告平台对内存使用有严格限制
- 大量资源导致内存溢出

**解决方案：**
- 减少同时加载的资源
- 使用资源池管理
- 及时销毁不用的对象

## 推荐的调试步骤

### 1. 本地测试
```bash
# 构建生产版本
npm run build

# 使用简单的 HTTP 服务器测试
npx serve dist
```

### 2. 添加日志输出
在关键位置添加 console.log：
- React 组件挂载时
- Phaser 游戏初始化时
- 资源加载时
- MRAID 事件触发时

### 3. 测试检查清单
- [ ] HTML 是否正确加载（查看网络请求）
- [ ] React 是否正确渲染（检查 DOM 元素）
- [ ] Phaser 游戏是否初始化（检查 canvas 元素）
- [ ] 资源是否全部加载（检查网络请求）
- [ ] MRAID API 是否可用（检查 console）
- [ ] 是否有 JavaScript 错误（检查 console）

### 4. 广告平台特定测试
不同广告平台可能有不同的限制：

#### Google Ads (AdMob)
- 最大文件大小：5MB
- 支持 MRAID 2.0
- 建议测试工具：Google Ads Creative Preview

#### Facebook Ads
- 最大文件大小：2MB（HTML5）
- 支持简化的 MRAID API
- 建议测试工具：Facebook Playable Preview

#### Unity Ads
- 最大文件大小：5MB
- 支持 Unity Playable API
- 建议测试工具：Unity Dashboard Preview

#### IronSource
- 最大文件大小：5MB  
- 支持 MRAID 和 dapi
- 建议测试工具：IronSource Playable Testing Tool

## 紧急降级方案

如果仍然白屏，可以尝试以下最小化配置：

### 1. 创建简化的入口文件
```typescript
// 最小化测试
console.log('App starting...');

try {
  // 只初始化最基本的功能
  document.body.innerHTML = '<div>Test</div>';
} catch (e) {
  console.error('Error:', e);
}
```

### 2. 逐步添加功能
按以下顺序逐步添加：
1. 基础 HTML 渲染
2. React 渲染
3. Phaser 初始化
4. 资源加载
5. 游戏逻辑

### 3. 使用降级资源
- 使用更小的图片
- 使用更少的资源
- 简化游戏逻辑

## 联系支持

如果以上方法都无法解决问题，需要：
1. 收集详细的错误日志
2. 记录广告平台和设备信息
3. 提供可复现的测试用例
4. 联系广告平台技术支持

## 更新记录

- 2025-12-09: 初始版本，修复基础兼容性问题