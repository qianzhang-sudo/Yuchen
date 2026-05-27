# 液体间距调试指南

## 概述
液体间距修正值用于处理素材的向下凹陷部分，让液体层看起来更自然。现在支持两种间距调整：
- **液体层间距**: 控制液体层之间的垂直间距
- **顶部图片间距**: 控制顶部图片相对于液体层的垂直偏移

## 重要说明
**液体层数组结构**：`liquidStacks` 数组是正序的
- `liquidStacks[0]` = 顶部液体（最顶层）
- `liquidStacks[1]` = 中间液体
- `liquidStacks[liquidStacks.length - 1]` = 底部液体（最底层）

只有数组**第一个元素**（真正的顶部液体）才会显示顶部图片！

## 调试方法

### 1. 获取当前间距值
```javascript
// 在浏览器控制台中执行
const bottle = window.game.scene.scenes[0].children.list.find(child => child.id);


```

### 2. 调整液体间距
```javascript
// 调整液体层间距（推荐使用）
bottle.setLiquidSpacing(-20);  // 设置为-20像素
bottle.setLiquidSpacing(-15);  // 设置为-15像素
bottle.setLiquidSpacing(0);    // 移除间距修正
```

### 3. 调整顶部图片间距
```javascript
// 调整顶部图片间距
bottle.setTopImageSpacing(-8);   // 设置为-8像素
bottle.setTopImageSpacing(-5);   // 设置为-5像素（默认）
bottle.setTopImageSpacing(0);    // 移除顶部图片偏移
```

### 4. 更新顶部液体图片
```javascript
// 强制更新顶部液体的top图片（当液体层发生变化后）
bottle.updateTopLiquidImage();
```

### 5. 实时调试
```javascript
// 快速测试不同的间距值
const liquidSpacingValues = [-25, -20, -18, -15, -10, -5, 0];
const topSpacingValues = [-10, -8, -5, -3, 0];

// 测试液体层间距
liquidSpacingValues.forEach((value, index) => {
  setTimeout(() => {
    
    bottle.setLiquidSpacing(value);
  }, index * 1000);
});

// 测试顶部图片间距
topSpacingValues.forEach((value, index) => {
  setTimeout(() => {
    
    bottle.setTopImageSpacing(value);
  }, index * 1000);
});
```

## 间距值说明

### 液体层间距
- **负值** (-18): 液体层向上偏移，用于处理素材凹陷
- **零值** (0): 无间距修正，液体层紧密排列
- **正值** (+5): 液体层向下偏移（通常不需要）

### 顶部图片间距
- **负值** (-5): 顶部图片向上偏移，与液体层更好地贴合
- **零值** (0): 顶部图片与液体层顶部对齐
- **正值** (+3): 顶部图片向下偏移（通常不需要）

## 推荐值

### 液体层间距
- **默认值**: -18 像素
- **紧密排列**: 0 像素
- **更紧密**: -25 像素
- **更宽松**: -10 像素

### 顶部图片间距
- **默认值**: -5 像素
- **紧密贴合**: -8 像素
- **标准对齐**: 0 像素
- **轻微分离**: -3 像素

## 调试技巧

1. 观察液体层之间的重叠情况
2. 检查液体表面是否看起来自然
3. 验证顶部图片是否与液体层正确对齐
4. 测试不同屏幕尺寸下的效果
5. 验证倒水动画的视觉效果
6. 使用 `bottle.forceShowLiquidImagesDebug()` 强制显示所有液体图片进行调试
7. 当液体层发生变化后，使用 `bottle.updateTopLiquidImage()` 更新顶部图片

## 技术说明

### 顶部图片缩放方式
- **使用 `setScale()` 而不是 `setDisplaySize()`**
- **优势**：
  - 保持原始图片的宽高比
  - 避免图片变形
  - 更精确的尺寸控制
  - 支持动画缩放效果

### 缩放计算
```javascript
// 计算统一的缩放值（基于宽度）
const scale = (目标宽度) / 原始图片宽度;

// 应用统一的缩放（保持原始宽高比）
top.setScale(scale);
```

### 常见问题解决

#### 顶部图片被压成一条线
**原因**：全局缩放同步代码覆盖了正确的缩放值
**解决方案**：在 `Game.ts` 中修改缩放同步逻辑，为顶部图片使用正确的缩放计算

```javascript
// 错误的做法（会导致压扁）
stack.layers.top.setScale(baseScaleX, baseScaleY);

// 正确的做法（使用统一的scale）
const scale = (bottle.bottleWidth * 0.8) / stack.layers.top.width;
stack.layers.top.setScale(scale);
```
