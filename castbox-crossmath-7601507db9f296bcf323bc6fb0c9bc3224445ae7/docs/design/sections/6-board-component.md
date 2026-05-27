# Board组件实现（横版）

## 1. 属性
```typescript
image: Phaser.GameObjects.Image;        // 游戏图片
points: Phaser.GameObjects.Image[] = []; // 空格位置列表
isReadySide: boolean                  //判断是否为游戏区域
loadPredefinedPuzzle(puzzleData: PuzzleData)   //预加载
```


## 2. 面板交互处理
- 坐标计算：
  * 面板空格部分：直接使用配置坐标
  * 待选区数字方块：直接使用配置坐标

- 点击判定：
  * 获取面板格子状态：getCellState(row: number, col: number): 'empty' | 'fixed' | 'filled'
  * 使用矩形判定区域：Phaser.Geom.rectangle(x,y,num) 
  * 提示：getHint()
  * 设置depth=100确保在最上层
  * 点击时发送side信息（'Calculate'或'Ready'）到事件系统


## 3. 等式成立判断
- 检查数字方块是否放入了正确的空格中：
  * 放置区域是否在范围内：Phaser.Geom.Intersects.CircleToRectangle()
  * 验证填入数字是否正确：autoValidateOnDrop(row: number, col: number)


## 4.动画效果处理
- 判断引发的动画效果
  * 获取填入后受影响的行/列：getAffectedEquations(row: number, col: number): Array<{type: 'row' | 'column', index: number}>
  * 高亮显示：highlightValidTargets(number: number)
  * 检查是否完全完成：checkPuzzleComplete(): boolean


## 5. 自适应处理
- 监听resize事件
- 重新计算裁剪区域
- 更新待选区和面板区域
- 保持图片比例不变
- 保持10px透明区域
