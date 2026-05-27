# Board组件实现（横版）

## 1. 属性
```typescript
image: Phaser.GameObjects.Image;        // 游戏图片
points: Phaser.GameObjects.Image[] = []; // 空格位置列表
isReadySide: boolean                  //判断是否为待选数字区域
```


## 2. 点击处理
- 坐标计算：
  * 面板空格部分：直接使用配置坐标
  * 待选区数字：直接使用配置坐标
- 点击判定：
  * 点击处理：handleCellClick(row: number, col: number)
  * 数字选择：handleNumberSelect(number: number)
  * 校验填入：validateMove(row: number, col: number, value: number): boolean
  * 高亮格子：getHighlightedCells(row: number, col: number): Array<{row: number, col: number}>
  * 面板区域格子/待填数字使用矩形判定区域（Phaser.Geom.Rectangle）   
  * 检查面板：checkErrors()
  * 提示：getHint()
  * 检查完成：checkCompletion()
  * 设置depth=100确保在最上层
  * 点击时发送side信息（'Calculate'或'Ready'）到事件系统



## 3. 自适应处理
- 监听resize事件
- 重新计算裁剪区域
- 更新待选区和面板区域
- 保持图片比例不变
- 保持10px透明区域
