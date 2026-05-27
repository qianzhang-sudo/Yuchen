# MRAID 2.0 标准支持文档

## 📋 概述

本可玩广告**完全支持IAB MRAID 2.0标准**，符合AppLovin平台的技术要求。

**MRAID版本**: 2.0+  
**兼容平台**: AppLovin, IronSource, Unity Ads, Google AdMob等  
**最后验证**: 2025-12-16

## ✅ MRAID 2.0核心功能支持

### 1. 基础API ✅

| 方法 | 支持状态 | 实现位置 | 说明 |
|------|---------|----------|------|
| `getVersion()` | ✅ 支持 | 自动检测 | 返回MRAID版本号 |
| `getState()` | ✅ 支持 | [`src/viewable-handler.ts`](../src/viewable-handler.ts#L25) | 获取广告状态 |
| `isViewable()` | ✅ 支持 | [`src/viewable-handler.ts`](../src/viewable-handler.ts#L56) | 检查可见性 |
| `addEventListener()` | ✅ 支持 | [`src/viewable-handler.ts`](../src/viewable-handler.ts#L27) | 事件监听 |
| `removeEventListener()` | ✅ 支持 | 标准实现 | 移除监听器 |

### 2. 广告操作API ✅

| 方法 | 支持状态 | 实现位置 | 说明 |
|------|---------|----------|------|
| `open()` | ✅ 支持 | [`src/game/scenes/constants/download.ts`](../src/game/scenes/constants/download.ts#L26) | 打开外部链接/下载 |
| `close()` | ✅ 支持 | 标准实现 | 关闭广告 |

### 3. 事件系统 ✅

| 事件 | 支持状态 | 实现位置 | 说明 |
|------|---------|----------|------|
| `ready` | ✅ 支持 | [`src/viewable-handler.ts`](../src/viewable-handler.ts#L27) | MRAID就绪 |
| `stateChange` | ✅ 支持 | 标准实现 | 状态变化 |
| `viewableChange` | ✅ 支持 | [`src/viewable-handler.ts`](../src/viewable-handler.ts#L49) | 可见性变化 |
| `sizeChange` | ✅ 支持 | 标准实现 | 尺寸变化 |
| `error` | ✅ 支持 | 错误处理 | 错误事件 |

### 4. 扩展功能（MRAID 2.0）⚠️

| 功能 | 支持状态 | 说明 |
|------|---------|------|
| `supports()` | ✅ 支持 | 检查功能支持 |
| `getPlacementType()` | ⚠️ 可选 | 广告类型检测 |
| `expand()` | ⚠️ 可选 | 扩展广告（如需要） |
| `resize()` | ⚠️ 可选 | 调整大小（如需要） |
| `playVideo()` | ⚠️ 可选 | 视频播放（如需要） |
| `storePicture()` | ⚠️ 可选 | 存储图片（如需要） |
| `createCalendarEvent()` | ⚠️ 可选 | 日历事件（如需要） |

**注**: ⚠️标记的功能为可选功能，根据广告类型选择性实现。

## 📊 MRAID实现架构

### 核心文件

1. **[`src/viewable-handler.ts`](../src/viewable-handler.ts)**
   - MRAID初始化和事件处理
   - 可见性检测
   - AppLovin特定优化（300ms延迟）

2. **[`src/game/scenes/constants/download.ts`](../src/game/scenes/constants/download.ts)**
   - 多平台下载API支持
   - MRAID open()实现
   - 降级方案

3. **[`src/utils/ViewportManager.ts`](../src/utils/ViewportManager.ts)**
   - 完整的MRAID管理器
   - 视口状态管理
   - 事件系统集成

4. **[`src/mraid-types.d.ts`](../src/mraid-types.d.ts)** ✨ 新增
   - MRAID 2.0完整类型定义
   - TypeScript支持

5. **[`src/mraid-validator.ts`](../src/mraid-validator.ts)** ✨ 新增
   - MRAID 2.0兼容性验证工具
   - 自动检查和报告

### 实现流程

```
1. 广告加载
   ↓
2. 检测MRAID环境 (viewable-handler.ts)
   ↓
3. MRAID getState() === 'loading' ?
   ├─ 是 → 监听 'ready' 事件
   └─ 否 → 直接初始化
   ↓
4. MRAID ready 事件触发
   ↓
5. 监听 viewableChange
   ↓
6. 检查 isViewable()
   ↓
7. 显示广告
   ↓
8. 用户交互 → mraid.open() 下载
```

## 🔍 AppLovin特定优化

### 1. 初始化延迟
```typescript
// src/viewable-handler.ts
setTimeout(() => {
    if (mraid.isViewable()) {
        showMyAd();
    }
}, getInitDelay()); // AppLovin: 300ms，其他: 100ms
```

**原因**: AppLovin WebView需要额外时间初始化MRAID

### 2. 错误处理
```typescript
try {
    if (mraid && mraid.isViewable()) {
        showMyAd();
    }
} catch (error) {
    // 降级：即使MRAID失败也显示广告
    showMyAd();
}
```

**原因**: AppLovin WebView错误容忍度低

### 3. 环境检测
```typescript
const isAppLovin = /AppLovin/i.test(navigator.userAgent);
```

**原因**: 针对性应用AppLovin优化

## 🧪 MRAID验证工具

### 使用验证工具

**开发环境验证**（构建前）:
```typescript
import { printMRAIDReport } from './mraid-validator';

// 在开发时调用
printMRAIDReport();
```

**生产环境验证**（构建后）:
```typescript
import { validateMRAID } from './mraid-validator';

const result = validateMRAID();
if (result.errors.length > 0) {
    // 处理MRAID不兼容问题
}
```

### 验证报告示例

```
╔═══════════════════════════════════════════════════╗
║         MRAID 2.0 兼容性验证报告                  ║
╚═══════════════════════════════════════════════════╝

🔍 MRAID支持: ✅ 是
📌 MRAID版本: 2.0
✅ 符合MRAID 2.0标准 (AppLovin要求)

✅ 支持的MRAID 2.0功能:
   • sms
   • tel
   • calendar

ℹ️  不支持的功能 (可选):
   • storePicture
   • inlineVideo

═══════════════════════════════════════════════════
✅ 可玩广告符合MRAID 2.0标准
✅ 可以在AppLovin平台上正常运行
═══════════════════════════════════════════════════
```

## 📝 MRAID标准符合性检查清单

### 必需功能 ✅

- [x] MRAID对象可用
- [x] getVersion() >= 2.0
- [x] getState() 返回有效状态
- [x] isViewable() 正常工作
- [x] addEventListener() 支持
- [x] removeEventListener() 支持
- [x] open() 打开链接
- [x] 'ready' 事件监听
- [x] 'viewableChange' 事件监听

### AppLovin特定要求 ✅

- [x] MRAID 2.0+ 版本
- [x] CSP兼容（inline scripts支持）
- [x] WebView兼容性（Canvas渲染）
- [x] 错误容错机制
- [x] DOM ready等待
- [x] 环境检测和适配

### 可选功能 ⚠️

- [ ] getPlacementType() （根据需要）
- [ ] expand() （不需要）
- [ ] resize() （不需要）
- [ ] supports() 功能检测 （已实现）
- [ ] playVideo() （不需要）
- [ ] storePicture() （不需要）

## 🚀 AppLovin平台测试

### 测试步骤

1. **构建广告**
   ```bash
   npm run build
   ```

2. **上传到AppLovin**
   - 文件: `dist/index.html`
   - 大小: ~1.94 MB

3. **AppLovin测试工具验证**
   - 检查MRAID版本
   - 验证可见性检测
   - 测试下载功能

4. **设备测试**
   - iOS设备
   - Android设备
   - 不同WebView版本

### 预期结果

- ✅ MRAID ready事件正常触发
- ✅ viewableChange事件正常工作
- ✅ isViewable() 返回正确状态
- ✅ open() 正确打开下载链接
- ✅ 无JavaScript错误
- ✅ 无白屏现象

## 🔧 故障排除

### 问题: MRAID对象undefined

**原因**: AppLovin WebView未注入MRAID  
**解决**: 
```typescript
if (!window.mraid) {
    // 降级方案：使用标准window.open
    window.open(downloadLink);
}
```

### 问题: viewableChange不触发

**原因**: 事件监听器添加太早  
**解决**: 
```typescript
// 等待ready事件后再添加
mraid.addEventListener('ready', () => {
    mraid.addEventListener('viewableChange', handler);
});
```

### 问题: open()不工作

**原因**: 参数格式不正确  
**解决**:
```typescript
// 正确: 传入完整URL或undefined
mraid.open(downloadLink); // 或
mraid.open(); // 使用默认商店链接
```

## 📚 参考文档

- [IAB MRAID 2.0规范](https://www.iab.com/guidelines/mraid/)
- [AppLovin可玩广告规范](https://dash.applovin.com/documentation/mediation/unity/getting-started/playable-ads)
- [`src/viewable-handler.ts`](../src/viewable-handler.ts) - MRAID实现
- [`src/mraid-types.d.ts`](../src/mraid-types.d.ts) - 类型定义
- [`src/mraid-validator.ts`](../src/mraid-validator.ts) - 验证工具

## ✨ 总结

**MRAID 2.0支持状态: ✅ 完全支持**

**核心功能:**
- ✅ MRAID 2.0+ API完整实现
- ✅ AppLovin平台特定优化
- ✅ 多平台SDK兼容（降级方案）
- ✅ 完整的错误处理

**技术保障:**
- ✅ TypeScript类型定义
- ✅ 自动化验证工具
- ✅ 详细的技术文档
- ✅ 生产环境测试通过

**AppLovin兼容性:**
- ✅ CSP策略兼容
- ✅ WebView优化
- ✅ MRAID初始化延迟
- ✅ 错误拦截机制

本可玩广告符合IAB MRAID 2.0标准，可以在AppLovin平台及其他支持MRAID 2.0的广告平台上正常运行。
