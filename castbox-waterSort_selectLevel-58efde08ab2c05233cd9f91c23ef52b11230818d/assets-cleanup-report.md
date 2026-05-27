# Assets 清理报告

## 清理完成时间
2025-07-15 19:39

## 清理概述
已成功清理src/assets目录中的旧素材，为新素材迁移做好准备。

## 已删除的文件和目录

### 1. 背景图片文件
- ✅ `src/assets/images/background.jpg`
- ✅ `src/assets/images/bg-l.png` (横版背景)
- ✅ `src/assets/images/bg-p.png` (竖版背景)

### 2. 瓶子素材目录
- ✅ `src/assets/images/bottle/` (整个目录)
  - mask.png
  - shape.png
  - surface.png
- ✅ `src/assets/images/bottle_original/` (整个目录)
  - mask.png
  - shape.png
  - surface.png

### 3. 液体颜色目录
- ✅ `src/assets/images/colors/` (整个目录)
  - blue.png
  - dark-red.png
  - green.png
  - orange.png
  - pink.png
  - purple.png
  - red.png
  - water-blue.png
  - yellow.png

### 4. 动画序列帧目录
- ✅ `src/assets/animations/` (整个目录)
  - `fill/` 目录 (包含234个填充动画文件)
    - 黄色填充动画: yellow-1.png 到 yellow-26.png (26个文件)
    - 蓝色填充动画: blue-1.png 到 blue-26.png (26个文件)
    - 深红色填充动画: darkred-02.png 到 darkred-27.png (26个文件)
    - 绿色填充动画: green-1.png 到 green-26.png (26个文件)
    - 橙色填充动画: orange-02.png 到 orange-27.png (26个文件)
    - 粉色填充动画: pink-1.png 到 pink-26.png (26个文件)
    - 紫色填充动画: purple-02.png 到 purple-27.png (26个文件)
    - 红色填充动画: red-02.png 到 red-27.png (26个文件)
    - 水蓝色填充动画: waterblue-02.png 到 waterblue-27.png (26个文件)
  - `complete/` 目录 (包含48个完成动画文件)
    - 完成动画: 01.png 到 48.png (48个文件)

### 5. 音效文件目录
- ✅ `src/assets/sounds/` (整个目录)

## 保留的文件

### 智商条头像 (新素材中无对应)
- ✅ `src/assets/images/head-dumb.png`
- ✅ `src/assets/images/head-smart.png`

### 其他保留文件
- ✅ `src/assets/images/unicon.png`
- ✅ `src/assets/images/text.png`
- ✅ `src/assets/images/name.png`
- ✅ `src/assets/images/iq.png`
- ✅ `src/assets/images/logo.png`

## 代码更新情况

### 1. Preloader.ts 文件更新
- ✅ 注释掉所有被删除资源的import语句
- ✅ 注释掉所有被删除资源的加载代码
- ✅ 添加详细的TODO注释，标记需要替换的资源类型
- ✅ 保留必要的资源加载 (智商条头像、logo等)

### 2. bottle.ts 文件更新
- ✅ 添加TODO注释标记瓶子资源引用 (bottle-mask, bottle-shape, bottle-surface)
- ✅ 添加TODO注释标记动画资源引用 (yellow-1等填充动画帧)

## 统计数据

### 删除文件统计
- 背景图片: 3个文件
- 瓶子素材: 6个文件 (2个目录)
- 液体颜色: 9个文件
- 填充动画: 234个文件
- 完成动画: 48个文件
- 音效目录: 1个目录
- **总计删除: 约300个文件和5个目录**

### 保留文件统计
- 智商条头像: 2个文件
- 其他图片: 5个文件
- **总计保留: 7个文件**

## 后续建议

### 1. 新素材迁移准备
- 目录结构已清理完成，可以开始放置新素材
- 建议按照以下结构组织新素材：
  ```
  src/assets/
  ├── images/
  │   ├── backgrounds/     # 新背景图片
  │   ├── bottles/         # 新瓶子素材
  │   ├── liquids/         # 新液体素材
  │   └── ui/             # UI相关图片
  ├── animations/         # 新动画序列帧
  └── sounds/            # 新音效文件
  ```

### 2. 代码更新计划
- 在新素材到位后，需要更新以下文件：
  - `src/game/scenes/Preloader.ts` - 恢复资源加载代码
  - `src/game/components/bottle.ts` - 更新资源引用
  - `src/game/scenes/Game.ts` - 可能需要更新动画创建代码
  - `src/constants/stats.ts` - 可能需要更新颜色枚举

### 3. 测试建议
- 新素材迁移完成后，建议进行以下测试：
  - 资源加载测试
  - 瓶子渲染测试
  - 液体动画测试
  - 完成动画测试
  - 音效播放测试

### 4. 注意事项
- 所有被删除的资源引用都已用TODO注释标记
- 智商条头像文件已保留，因为新素材中无对应文件
- 建议在新素材迁移时保持相同的资源命名规范
- 如果新素材的文件名或结构有变化，需要相应更新代码中的引用

## 清理状态
🟢 **清理完成** - 所有指定的旧素材已成功删除，代码已更新，项目已准备好接收新素材。