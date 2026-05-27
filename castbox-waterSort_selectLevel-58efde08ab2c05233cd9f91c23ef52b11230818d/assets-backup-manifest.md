# Assets 目录备份清单

## 备份时间
2025-07-15 19:33

## 当前 src/assets 目录结构

### 图片资源 (src/assets/images/)
- background.jpg (背景图片 - 待删除)
- bg-l.png (横版背景 - 待删除)
- bg-p.png (竖版背景 - 待删除)
- head-dumb.png (智商条头像 - 保留)
- head-smart.png (智商条头像 - 保留)
- unicon.png (图标 - 保留)
- text.png (文字 - 保留)
- name.png (名称 - 保留)
- iq.png (智商 - 保留)
- logo.png (标志 - 保留)

#### 瓶子素材 (src/assets/images/bottle/) - 整个目录待删除
- mask.png
- shape.png
- surface.png

#### 瓶子原始素材 (src/assets/images/bottle_original/) - 整个目录待删除
- mask.png
- shape.png
- surface.png

#### 液体颜色 (src/assets/images/colors/) - 整个目录待删除
- blue.png
- dark-red.png
- green.png
- orange.png
- pink.png
- purple.png
- red.png
- water-blue.png
- yellow.png

### 动画资源 (src/assets/animations/) - 整个目录待删除

#### 填充动画 (src/assets/animations/fill/)
- blue-1.png 到 blue-26.png (26个文件)
- darkred-02.png 到 darkred-27.png (26个文件)
- green-1.png 到 green-26.png (26个文件)
- orange-02.png 到 orange-27.png (26个文件)
- pink-1.png 到 pink-26.png (26个文件)
- purple-02.png 到 purple-27.png (26个文件)
- red-02.png 到 red-27.png (26个文件)
- waterblue-02.png 到 waterblue-27.png (26个文件)
- yellow-1.png 到 yellow-26.png (26个文件)

#### 完成动画 (src/assets/animations/complete/)
- 01.png 到 48.png (48个文件)

### 音效资源 (src/assets/sounds/) - 整个目录待删除
- 目录为空或包含音效文件

## 代码引用分析

### 主要引用文件
- src/game/scenes/Preloader.ts (大量资源加载代码)

### 引用的资源类型
1. 瓶子素材: mask, shape, surface
2. 智商条头像: dumb, smart (保留)
3. 液体颜色: yellow, red, blue, water-blue, pink, green, orange, purple, dark-red
4. 填充动画: 各颜色的1-26帧动画序列
5. 完成动画: 01-48帧动画序列
6. 其他图片: unicon, text, name, iq, logo (保留)

## 删除计划

### 待删除的文件和目录
1. src/assets/images/background.jpg
2. src/assets/images/bg-l.png
3. src/assets/images/bg-p.png
4. src/assets/images/bottle/ (整个目录)
5. src/assets/images/bottle_original/ (整个目录)
6. src/assets/images/colors/ (整个目录)
7. src/assets/animations/ (整个目录)
8. src/assets/sounds/ (整个目录)

### 保留的文件
1. src/assets/images/head-dumb.png
2. src/assets/images/head-smart.png
3. src/assets/images/unicon.png
4. src/assets/images/text.png
5. src/assets/images/name.png
6. src/assets/images/iq.png
7. src/assets/images/logo.png

### 需要更新的代码文件
1. src/game/scenes/Preloader.ts - 注释掉大量import语句和资源加载代码