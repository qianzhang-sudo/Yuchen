# 全局调试接口使用指南

## 概述

为了方便用户从浏览器控制台测试遮罩修复功能，我们在游戏中添加了全局调试接口 `gameDebug`。

## 可用方法

### 1. testMaskEffect(bottleIndex?)
测试遮罩效果，显示当前遮罩状态信息。

```javascript
// 测试所有瓶子的遮罩效果
gameDebug.testMaskEffect()

// 测试第一个瓶子的遮罩效果
gameDebug.testMaskEffect(0)
```

### 2. forceGeometryMask(bottleIndex?)
强制使用几何遮罩，适用于位图遮罩有问题的情况。

```javascript
// 为所有瓶子强制应用几何遮罩
gameDebug.forceGeometryMask()

// 为第5个瓶子强制应用几何遮罩
gameDebug.forceGeometryMask(4)
```

### 3. fixBitmapMask(bottleIndex?)
尝试修复位图遮罩，专门针对"白色透明背景的杯子轮廓"格式问题。

```javascript
// 修复所有瓶子的位图遮罩
gameDebug.fixBitmapMask()

// 修复特定瓶子的位图遮罩
gameDebug.fixBitmapMask(2)
```

### 4. disableMask(bottleIndex?)
完全禁用遮罩，用于测试液体是否正常显示。

```javascript
// 禁用所有瓶子的遮罩
gameDebug.disableMask()

// 禁用特定瓶子的遮罩
gameDebug.disableMask(1)
```

### 5. getMaskFixSuggestions(bottleIndex?)
获取遮罩修复建议，根据当前状态提供修复方案。

```javascript
// 获取所有瓶子的修复建议
gameDebug.getMaskFixSuggestions()

// 获取特定瓶子的修复建议
gameDebug.getMaskFixSuggestions(3)
```

### 6. getBottleInfo(bottleIndex?)
获取瓶子的详细信息，包括位置、大小、颜色等。

```javascript
// 获取所有瓶子的信息
gameDebug.getBottleInfo()

// 获取特定瓶子的信息
gameDebug.getBottleInfo(0)
```

### 7. experimentMaskScale(scaleX?, scaleY?, bottleIndex?)
🧪 **实验性功能**：遮罩缩放实验，用于验证遮罩是否真正起作用。

```javascript
// 将所有瓶子的遮罩保持原始尺寸（默认实验，与瓶子1:1比例）
gameDebug.experimentMaskScale()

// 将所有瓶子的遮罩水平缩小到50%，垂直保持100%
gameDebug.experimentMaskScale(0.5, 1.0)

// 恢复所有瓶子的遮罩原始尺寸
gameDebug.experimentMaskScale(1.0, 1.0)

// 只对第一个瓶子进行实验（水平75%，垂直100%）
gameDebug.experimentMaskScale(0.75, 1.0, 0)

// 更极端的测试：水平缩小到30%
gameDebug.experimentMaskScale(0.3, 1.0)
```

**实验目的**：
- 验证遮罩是否真正控制液体显示边界
- 如果遮罩缩小后液体也相应收窄，说明遮罩在工作
- 如果液体没有变化，说明遮罩没有真正起作用

**参数说明**：
- `scaleX`: 水平缩放比例，默认 1.0 (100%) - 与瓶子尺寸完全一致
- `scaleY`: 垂直缩放比例，默认 1.0 (100%) - 与瓶子尺寸完全一致
- `bottleIndex`: 瓶子索引，可选，不提供则对所有瓶子执行

### 8. help()
显示帮助信息，列出所有可用方法和使用示例。

```javascript
gameDebug.help()
```

## 使用场景

### 场景1：液体溢出边界
如果发现液体溢出瓶子边界：

1. 首先查看当前状态：`gameDebug.testMaskEffect()`
2. 获取修复建议：`gameDebug.getMaskFixSuggestions()`
3. 尝试修复位图遮罩：`gameDebug.fixBitmapMask()`
4. 如果仍有问题，强制使用几何遮罩：`gameDebug.forceGeometryMask()`

### 场景2：测试特定瓶子
如果只有某个瓶子有问题：

1. 查看瓶子信息：`gameDebug.getBottleInfo(瓶子索引)`
2. 测试该瓶子的遮罩：`gameDebug.testMaskEffect(瓶子索引)`
3. 应用修复方案：`gameDebug.forceGeometryMask(瓶子索引)`

### 场景3：验证遮罩是否真正起作用
如果需要确认遮罩是否真正控制液体边界：

```javascript
// 进行遮罩缩放实验
gameDebug.experimentMaskScale(0.5, 1.0)

// 观察液体是否相应收窄，如果收窄说明遮罩在工作
// 如果液体没有变化，说明遮罩没有真正起作用

// 恢复原始尺寸
gameDebug.experimentMaskScale(1.0, 1.0)
```

### 场景4：完全禁用遮罩进行测试
如果需要确认液体本身是否正常显示：

```javascript
// 禁用所有遮罩
gameDebug.disableMask()

// 观察液体是否正常显示，然后重新应用遮罩
gameDebug.forceGeometryMask()
```

## 错误处理

调试接口包含完善的错误处理：

- 游戏未初始化时会显示友好的错误提示
- 瓶子索引超出范围时会提示正确的范围
- 所有操作都有详细的控制台日志输出

## 注意事项

1. 瓶子索引从 0 开始，最大值为瓶子总数减 1
2. 如果不提供 `bottleIndex` 参数，操作将应用到所有瓶子
3. 调试接口在游戏场景销毁时会自动清理
4. 所有操作都会在控制台输出详细的状态信息

## 快速开始

打开浏览器控制台，输入以下命令开始调试：

```javascript
// 查看帮助
gameDebug.help()

// 快速测试所有瓶子的遮罩效果
gameDebug.testMaskEffect()

// 如果有问题，获取修复建议
gameDebug.getMaskFixSuggestions()