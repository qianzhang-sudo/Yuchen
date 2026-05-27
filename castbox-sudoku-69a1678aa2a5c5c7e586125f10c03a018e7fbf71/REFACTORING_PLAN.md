# 代码重构计划 - 文件拆分

## 概述
将超过1000行的文件拆分为多个不超过400行的文件，提高代码可维护性。

## 需要拆分的文件

### 1. Game.ts (2023行) ✅ 部分完成
**拆分策略：**
- ✅ `GameInitialization.ts` - 初始化相关方法（已创建）
- ✅ `GameUICreation.ts` - UI创建相关方法（已创建）
- ⏳ `GameLayout.ts` - 布局更新相关方法（待创建）
- ⏳ `GameEvents.ts` - 事件处理相关方法（待创建）
- ⏳ `GameLevelSwitch.ts` - 关卡切换相关方法（待创建）
- ⏳ `Game.ts` - 主类，保留核心结构和主要方法（需要重构）

### 2. UIComponents.ts (1915行) ⏳ 进行中
**拆分策略：**
- ✅ `UIBase.ts` - 基础UI类和类型定义（已创建）
- ✅ `TitleElement.ts` - 标题组件（已创建）
- ⏳ `StarBoardElement.ts` - 星星显示板组件（约900行，需要进一步拆分）
  - `StarBoardElement.ts` - 主类（核心逻辑）
  - `StarBoardParticles.ts` - 粒子效果相关
  - `StarBoardAnimations.ts` - 动画相关
- ⏳ `FingerGuideElement.ts` - 手指引导组件
- ⏳ `InteractiveButtonElement.ts` - 交互按钮组件
- ⏳ `ProductInfoElement.ts` - 产品信息组件
- ⏳ `UIManager.ts` - UI管理器

### 3. SudokuBoard.ts (1981行) ⏳ 待拆分
**拆分策略：**
- `SudokuBoard.ts` - 主类（核心逻辑，约400行）
- `SudokuBoardCells.ts` - 单元格相关方法（约400行）
- `SudokuBoardHighlights.ts` - 高亮系统相关（约400行）
- `SudokuBoardCompletion.ts` - 完成检测和动画（约400行）
- `SudokuBoardAnimations.ts` - 错误动画相关（约380行）

### 4. GuideSystem.ts (1615行) ⏳ 待拆分
**拆分策略：**
- `GuideSystem.ts` - 主类（核心逻辑，约400行）
- `GuideSystemVisual.ts` - 视觉渲染相关（气泡和手指，约400行）
- `GuideSystemLogic.ts` - 引导逻辑相关（约400行）
- `GuideSystemAnimations.ts` - 动画相关（约415行）

## 拆分原则

1. **按功能模块拆分** - 每个文件负责一个明确的功能模块
2. **保持接口一致性** - 拆分后的文件通过导入/导出保持原有接口
3. **每个文件不超过400行** - 确保代码可读性和可维护性
4. **保持依赖关系清晰** - 避免循环依赖

## 下一步行动

1. 继续完成 UIComponents.ts 的拆分
2. 拆分 SudokuBoard.ts
3. 拆分 GuideSystem.ts
4. 完成 Game.ts 的剩余拆分
5. 更新所有导入语句
6. 测试确保功能正常

## 注意事项

- 拆分时需要保持原有功能不变
- 注意处理私有方法和属性的访问
- 确保类型定义正确导出
- 更新所有相关的导入语句
