# Board组件实现

## 1. 属性
```typescript
image: Phaser.GameObjects.Image;        // 游戏图片
points: Phaser.GameObjects.Image[] = []; // 瓶子位置列表
isGameSide: boolean;                   // 是否为游戏区域

```

## 2. 液体处理
- 创建：
  initializeBoard()  //初始化游戏板，创建并随机分配颜色到各个试管中
  generateRandomColors()    //生成随机的颜色组合用于游戏
- 液体：
  * isMoveValid(sourceTube, targetTube)    //检查从源试管向目标试管倒水是否是一个有效移动
  * pourWater(sourceTube, targetTube)   //执行倒水操作，将水从源试管倒入目标试管
  * isTubeFull(tube)    //检查试管是否已满
  * isTubeEmpty(tube)   //检查试管是否为空
  * isTubeComplete(tube)    //检查试管是否已完成(所有水颜色相同且试管满)
  * isGameComplete()    //检查游戏是否已完成(所有试管都已完成或为空)
  * getTopColor(tube)   //获取试管顶部水的颜色
  * getTopAmount(tube)    //获取试管顶部连续同色水的数量
  * getRemainingSpace(tube)   获取试管剩余空间

- 定位：
  * 按照界面平均分布

## 3. 用户交互
  * handleTubeClick(tubeIndex)    //处理用户点击试管的事件
  * selectTube(tubeIndex)   //选中试管(高亮显示)
  * deselectTube()    //取消选中试管
  * hint()    //提供游戏提示(显示一个有效移动)
  * isClickLimitReached()   //检查是否已达到点击上限


## 4. 自适应处理
- 监听resize事件
- 更新液体位置和判定区域
- 保持图片比例不变