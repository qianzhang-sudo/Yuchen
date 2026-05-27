# AppLovin HTML Playable 规范符合性检查

## 📋 检查日期
2025-12-16

## ✅ AppLovin官方规范检查清单

### 行为要求 (Behavioral Requirements)

#### 1. ✅ 文件大小 (File Size)
- **要求**: ≤ 5 MB
- **当前**: 1.96 MB (2,058,677 字节)
- **状态**: ✅ 符合

#### 2. ✅ 文件类型 (File Type)
- **要求**: 单个HTML文件
- **实现**: viteSingleFile插件 ([`vite/config.prod.mjs:29`](../vite/config.prod.mjs#L29))
- **输出**: `dist/index.html` (单文件)
- **状态**: ✅ 符合

#### 3. ✅ 资源内联 (All Resources Embedded)
- **要求**: 所有资源必须base64或base122内联，禁止外部资源
- **实现**: 
  - autoAssetsPlugin转换所有资源为base64
  - viteSingleFile内联所有JS/CSS
- **验证**: 构建输出显示 "Inlining: index-*.js" 和 "style-*.css"
- **状态**: ✅ 符合

#### 4. ✅ 横竖屏兼容 (Orientation Compatibility)
- **要求**: 必须支持横屏和竖屏
- **实现**: 
  - OrientationManager ([`src/game/managers/OrientationManager.ts`](../src/game/managers/OrientationManager.ts))
  - App.tsx中的orientation检测
  - 响应式布局系统
- **状态**: ✅ 符合

#### 5. ⚠️ 广告计时器 (Ad Timer Initialization)
- **要求**: 计时器必须在首次用户交互后才启动
- **状态**: ⚠️ 需要确认游戏逻辑中是否有计时器
- **建议**: 如果有计时器，确保在用户交互后启动

#### 6. ✅ 交互性 (Interactivity)
- **要求**: 可玩且第一次点击不跳转app store
- **实现**: 
  - 完整的游戏逻辑
  - 下载函数在特定条件触发 ([`src/game/scenes/constants/download.ts`](../src/game/scenes/constants/download.ts))
- **状态**: ✅ 符合（第一次点击是游戏交互，不会跳转）

#### 7. ✅ 加载时间 (Load Time)
- **要求**: 必须在合理时间内完全加载并可交互
- **文件大小**: 1.96 MB（合理）
- **状态**: ✅ 应该符合

#### 8. ✅ 音频不自动播放 (No Auto-Play)
- **要求**: 
  - 音频在首次用户交互前必须静音
  - 广告关闭时音频必须停止或静音
- **实现**: 
  - AudioManager ([`src/utils/AudioManager.ts`](../src/utils/AudioManager.ts))
  - `userInteracted` flag (第78-101行)
  - 'pauseAd'事件监听 (第136-141行)
- **状态**: ✅ 符合

#### 9. ✅ 不自动点击 (No Auto-Click)
- **要求**: 不能自动点击或自动跳转
- **实现**: 所有下载都需要用户明确点击
- **状态**: ✅ 符合

#### 10. ✅ 无外部请求 (No External Requests)
- **要求**: 禁止外部网络调用
- **检查**: ✅ 无fetch/XMLHttpRequest/axios
- **状态**: ✅ 符合

### 技术要求 (Technical Requirements)

#### 1. ✅ MRAID v2.0支持
- **要求**: HTML广告必须支持MRAID v2.0
- **实现**: [`src/viewable-handler.ts`](../src/viewable-handler.ts)
- **关键点**:
  - ✅ 等待ready事件 (第8-14行)
  - ✅ 检查getState()不是'loading' (第8行)
  - ✅ 使用mraid.open()进行点击操作 ([`src/game/scenes/constants/download.ts:26`](../src/game/scenes/constants/download.ts#L26))
- **状态**: ✅ 符合

**MRAID实现检查**:
```typescript
// ✅ 正确：等待ready事件
if (mraid && mraid.getState() === 'loading') {
    mraid.addEventListener('ready', onSdkReady);
} else {
    onSdkReady();
}

// ✅ 正确：使用mraid.open()
if (typeof mraid !== 'undefined' && mraid.open) {
    mraid.open(link);
}
```

#### 2. ✅ WebGL降级方案
- **要求**: 如果使用WebGL，必须提供UI降级
- **实现**: 
  - Phaser配置使用`AUTO`模式 ([`src/game/main.ts:11`](../src/game/main.ts#L11))
  - Phaser自动在WebGL失败时降级到Canvas
- **状态**: ✅ 符合

## 🔍 潜在问题分析

基于AppLovin官方规范，当前项目**理论上应该符合所有要求**。

### 可能导致加载失败的原因

#### 1. ⚠️ StrictMode在生产环境
```typescript
// 当前配置
ReactDOM.createRoot(root).render(
    <React.StrictMode>  // ⚠️ 在生产环境可能有问题
        <App />
    </React.StrictMode>
)
```

**AppLovin建议**: 在生产构建中移除StrictMode
- StrictMode会触发双重渲染
- 可能导致WebView性能问题

**建议修复**:
```typescript
ReactDOM.createRoot(root).render(<App />);
```

#### 2. ⚠️ viewable-handler缺少安全检查
<function_calls>
<invoke name="update_todo_list">
<parameter name="todos">[x] 检查MRAID ready事件等待 - ✅ 符合
[x] 检查外部网络请求 - ✅ 无外部请求
[x] 检查音频自动播放 - ✅ 符合（用户交互后）
[x] 检查WebGL降级方案 - ✅ AUTO模式自动降级
[x] 检查横竖屏兼容性 - ✅ 符合
[x] 检查第一次点击是否会跳转 - ✅ 不跳转
[x] 验证所有资源已内联 - ✅ viteSingleFile处理
[-] 发现关键问题：StrictMode在生产环境
[-] 创建完整的规范检查报告