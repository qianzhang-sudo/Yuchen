# 计分系统重新设计方案

## 一、设计背景

### 1.1 原有设计的问题

原有的计分系统采用**增量计分**方式：
- 使用 `CompletionTracker` 追踪已完成的行、列、区域
- 每次填写后检测**新完成**的结构
- 累加增量分数到总分

这种设计存在以下问题：
1. **依赖状态追踪**：需要维护复杂的追踪器状态
2. **容易出错**：状态同步问题可能导致分数计算错误
3. **不直观**：分数与当前棋盘状态的对应关系不明确

### 1.2 新的需求

采用**全量计分**方式：
- **每次填写后，重新遍历整个棋盘计算总分**
- 分数完全由当前棋盘状态决定，不依赖历史
- 计算规则清晰明确

---

## 二、计分规则

### 2.1 分数组成

总分由以下四部分组成：

1. **已填写空格分数** = 玩家填写的正确格子数 × 5分
   - 仅统计玩家填写的格子
   - 排除初始题目中已有的数字
   
2. **行完成奖励** = 完成的行数 × 10分
   - 行中所有格子都已正确填写
   
3. **列完成奖励** = 完成的列数 × 10分
   - 列中所有格子都已正确填写
   
4. **区域完成奖励** = 完成的3×3区域数 × 50分
   - 区域中所有格子都已正确填写

**总分 = 已填写空格分数 + 行完成奖励 + 列完成奖励 + 区域完成奖励**

### 2.2 理论最高分

**第一关（3×3棋盘）：**
- 空格数：3个
- 可完成行数：3行
- 可完成列数：3列
- 可完成区域数：1个3×3区域
- **理论最高分** = 3×5 + 3×10 + 3×10 + 1×50 = **125分**

**第二关（9×9棋盘）：**
- 空格数：28个（假设）
- 可完成行数：9行
- 可完成列数：9列
- 可完成区域数：9个3×3区域
- **理论最高分** = 28×5 + 9×10 + 9×10 + 9×50 = **770分**

---

## 三、架构设计

### 3.1 核心流程

```
用户填写数字
    ↓
验证正确性
    ↓
调用 calculateTotalScore()
    ↓
遍历整个棋盘
    ├─ 统计玩家填写的正确格子数
    ├─ 统计完成的行数
    ├─ 统计完成的列数
    └─ 统计完成的区域数
    ↓
计算总分
    ↓
更新游戏状态
    ↓
触发分数更新事件
```

### 3.2 数据流程图

```mermaid
graph TD
    A[用户填写格子] --> B[验证是否正确]
    B -->|正确| C[调用 calculateTotalScore]
    B -->|错误| D[触发错误反馈]
    
    C --> E[遍历棋盘统计]
    E --> F[计算玩家填写格子数]
    E --> G[检查所有行]
    E --> H[检查所有列]
    E --> I[检查所有区域]
    
    F --> J[汇总计算总分]
    G --> J
    H --> J
    I --> J
    
    J --> K[生成 ScoreBreakdown]
    K --> L[更新游戏状态]
    L --> M[触发 scoreUpdated 事件]
    M --> N[UI 更新显示]
```

### 3.3 简化后的类图

```mermaid
classDiagram
    class BoardScoreCalculator {
        <<static>>
        +calculateTotalScore(grid, solution, initialGrid, config) ScoreBreakdown
        +isRowComplete(grid, solution, rowIndex) boolean
        +isColComplete(grid, solution, colIndex) boolean
        +isBoxComplete(grid, solution, boxRow, boxCol) boolean
        -countPlayerFilledCells(grid, solution, initialGrid) number
        -countCompletedRows(grid, solution) number
        -countCompletedCols(grid, solution) number
        -countCompletedBoxes(grid, solution) number
    }
    
    class GameStateManager {
        -gameState: GameState
        -scoreConfig: ScoreConfig
        +handleCorrectMove(position, value, currentGrid, solution, initialGrid) void
        -getScoreConfigForLevel(level) LevelScoreConfig
    }
    
    class ScoreBreakdown {
        +filledCellsScore: number
        +completedRowsScore: number
        +completedColsScore: number
        +completedBoxesScore: number
        +totalScore: number
        +filledCellsCount: number
        +completedRowsCount: number
        +completedColsCount: number
        +completedBoxesCount: number
    }
    
    class BoardScoringConfig {
        +cellScore: number
        +rowBonus: number
        +colBonus: number
        +boxBonus: number
    }
    
    GameStateManager --> BoardScoreCalculator : uses
    BoardScoreCalculator --> ScoreBreakdown : returns
    BoardScoreCalculator --> BoardScoringConfig : uses
```

---

## 四、详细设计

### 4.1 BoardScoreCalculator 重新设计

#### 4.1.1 新增主方法

```typescript
/**
 * 计算棋盘总分（基于当前棋盘状态的全量计算）
 * 
 * @param grid 当前棋盘状态
 * @param solution 标准答案棋盘
 * @param initialGrid 初始棋盘（标记哪些是题目给的）
 * @param config 计分配置
 * @returns 详细计分信息
 */
public static calculateTotalScore(
    grid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid,
    config: BoardScoringConfig
): ScoreBreakdown
```

#### 4.1.2 辅助统计方法

```typescript
/**
 * 统计玩家填写的正确格子数（排除初始格子）
 */
private static countPlayerFilledCells(
    grid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid
): number

/**
 * 统计完成的行数
 */
private static countCompletedRows(
    grid: SudokuGrid,
    solution: SudokuGrid
): number

/**
 * 统计完成的列数
 */
private static countCompletedCols(
    grid: SudokuGrid,
    solution: SudokuGrid
): number

/**
 * 统计完成的3×3区域数
 */
private static countCompletedBoxes(
    grid: SudokuGrid,
    solution: SudokuGrid
): number
```

#### 4.1.3 保留的检查方法

保留以下方法（已实现，无需修改）：
- `isRowComplete(grid, solution, rowIndex)`
- `isColComplete(grid, solution, colIndex)`
- `isBoxComplete(grid, solution, boxRow, boxCol)`
- `getBoxIndices(row, col)`

#### 4.1.4 移除的内容

移除以下方法和类型：
- ❌ `CompletionTracker` 接口
- ❌ `NewCompletions` 接口
- ❌ `detectNewCompletions()` 方法
- ❌ `calculateIncrementalScore()` 方法
- ❌ `createTracker()` 方法

### 4.2 ScoreBreakdown 接口调整

```typescript
/**
 * 详细计分信息（全量计分版本）
 */
export interface ScoreBreakdown {
    /** 已填写空格的分数 */
    filledCellsScore: number;
    /** 已完成行的分数 */
    completedRowsScore: number;
    /** 已完成列的分数 */
    completedColsScore: number;
    /** 已完成区域的分数 */
    completedBoxesScore: number;
    /** 总分 */
    totalScore: number;
    
    // 统计数量（用于调试和显示）
    /** 玩家填写的格子数 */
    filledCellsCount: number;
    /** 完成的行数 */
    completedRowsCount: number;
    /** 完成的列数 */
    completedColsCount: number;
    /** 完成的区域数 */
    completedBoxesCount: number;
}
```

### 4.3 GameStateManager 简化

#### 4.3.1 handleCorrectMove 重构

```typescript
/**
 * 处理正确的移动
 * 
 * @param position 单元格位置
 * @param value 填入的数字
 * @param currentGrid 当前棋盘状态
 * @param solution 标准答案棋盘
 * @param initialGrid 初始棋盘
 */
public handleCorrectMove(
    position: CellPosition,
    value: number,
    currentGrid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid
): void {
    // 1. 增加点击计数
    this.incrementClickCount();
    
    // 2. 获取当前关卡的计分配置
    const levelConfig = this.getScoreConfigForLevel(this.gameState.currentLevel);
    const boardScoring = levelConfig.boardScoring;
    
    // 3. 计算总分（全量计算）
    const breakdown = BoardScoreCalculator.calculateTotalScore(
        currentGrid,
        solution,
        initialGrid,
        boardScoring
    );
    
    // 4. 保存旧分数，更新新分数
    const oldScore = this.gameState.score;
    const newScore = breakdown.totalScore;
    
    // 5. 更新游戏状态
    this.updateState({
        score: newScore
    });
    
    // 6. 触发分数更新事件
    const scoreUpdateEvent: ScoreUpdateEvent = {
        oldScore,
        newScore,
        delta: newScore - oldScore,  // 计算增量用于动画
        reason: 'correct_move',
        position,
        breakdown
    };
    
    EventBus.emit('scoreUpdated', scoreUpdateEvent);
    this.emitGameEvent(GameEventType.CORRECT_MOVE, { position, value });
}
```

#### 4.3.2 移除的内容

从 GameStateManager 中移除：
- ❌ `gameState.completionTracker` 属性
- ❌ `initializeCompletionTracker()` 方法
- ❌ `resetCompletionTracker()` 方法

### 4.4 GameTypes 调整

#### 4.4.1 从 GameState 接口移除

```typescript
export interface GameState {
    // ... 其他属性 ...
    // ❌ 移除：completionTracker?: CompletionTracker;
}
```

#### 4.4.2 保留的类型

```typescript
// ✅ 保留
export interface BoardScoringConfig {
    cellScore: number;
    rowBonus: number;
    colBonus: number;
    boxBonus: number;
}

// ✅ 保留（但内容需调整）
export interface ScoreBreakdown {
    // 见 4.2 节
}

// ✅ 保留
export interface LevelScoreConfig {
    boardScoring: BoardScoringConfig;
    completionBonus: number;
    targetScore: number;
    starThresholds: [number, number, number];
    maxPossibleScore: number;
}
```

---

## 五、实现伪代码

### 5.1 calculateTotalScore 核心算法

```typescript
public static calculateTotalScore(
    grid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid,
    config: BoardScoringConfig
): ScoreBreakdown {
    // 第一步：统计玩家填写的正确格子数
    let filledCellsCount = 0;
    for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
            // 条件：
            // 1. 初始棋盘该位置为空（initialGrid[row][col] === 0）
            // 2. 当前已填写（grid[row][col] !== 0）
            // 3. 填写正确（grid[row][col] === solution[row][col]）
            if (initialGrid[row][col] === 0 && 
                grid[row][col] !== 0 && 
                grid[row][col] === solution[row][col]) {
                filledCellsCount++;
            }
        }
    }
    
    // 第二步：统计完成的行数
    let completedRowsCount = 0;
    for (let row = 0; row < grid.length; row++) {
        if (this.isRowComplete(grid, solution, row)) {
            completedRowsCount++;
        }
    }
    
    // 第三步：统计完成的列数
    let completedColsCount = 0;
    for (let col = 0; col < grid[0].length; col++) {
        if (this.isColComplete(grid, solution, col)) {
            completedColsCount++;
        }
    }
    
    // 第四步：统计完成的3×3区域数
    let completedBoxesCount = 0;
    const boxSize = Math.sqrt(grid.length);  // 3×3棋盘 -> 1, 9×9棋盘 -> 3
    for (let boxRow = 0; boxRow < boxSize; boxRow++) {
        for (let boxCol = 0; boxCol < boxSize; boxCol++) {
            if (this.isBoxComplete(grid, solution, boxRow, boxCol)) {
                completedBoxesCount++;
            }
        }
    }
    
    // 第五步：计算各项分数
    const filledCellsScore = filledCellsCount * config.cellScore;
    const completedRowsScore = completedRowsCount * config.rowBonus;
    const completedColsScore = completedColsCount * config.colBonus;
    const completedBoxesScore = completedBoxesCount * config.boxBonus;
    const totalScore = filledCellsScore + completedRowsScore + 
                      completedColsScore + completedBoxesScore;
    
    // 第六步：返回详细计分信息
    return {
        filledCellsScore,
        completedRowsScore,
        completedColsScore,
        completedBoxesScore,
        totalScore,
        filledCellsCount,
        completedRowsCount,
        completedColsCount,
        completedBoxesCount
    };
}
```

### 5.2 辅助方法伪代码

```typescript
private static countPlayerFilledCells(
    grid: SudokuGrid,
    solution: SudokuGrid,
    initialGrid: SudokuGrid
): number {
    let count = 0;
    for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
            if (initialGrid[row][col] === 0 && 
                grid[row][col] !== 0 && 
                grid[row][col] === solution[row][col]) {
                count++;
            }
        }
    }
    return count;
}

private static countCompletedRows(
    grid: SudokuGrid,
    solution: SudokuGrid
): number {
    let count = 0;
    for (let row = 0; row < grid.length; row++) {
        if (this.isRowComplete(grid, solution, row)) {
            count++;
        }
    }
    return count;
}

private static countCompletedCols(
    grid: SudokuGrid,
    solution: SudokuGrid
): number {
    let count = 0;
    for (let col = 0; col < grid[0].length; col++) {
        if (this.isColComplete(grid, solution, col)) {
            count++;
        }
    }
    return count;
}

private static countCompletedBoxes(
    grid: SudokuGrid,
    solution: SudokuGrid
): number {
    let count = 0;
    const boxSize = Math.sqrt(grid.length);
    for (let boxRow = 0; boxRow < boxSize; boxRow++) {
        for (let boxCol = 0; boxCol < boxSize; boxCol++) {
            if (this.isBoxComplete(grid, solution, boxRow, boxCol)) {
                count++;
            }
        }
    }
    return count;
}
```

---

## 六、性能分析

### 6.1 时间复杂度

**calculateTotalScore 方法**：
- 统计玩家填写格子：O(n²)，n为棋盘边长
- 统计完成的行：O(n²)
- 统计完成的列：O(n²)
- 统计完成的区域：O(n²)
- **总时间复杂度：O(n²)**

**对于9×9棋盘**：
- 最多需要检查 81 个格子
- 每次检查都是简单的数值比较
- **估计耗时：< 1ms**

### 6.2 性能考虑

1. **全量扫描是否有问题？**
   - ❌ **不会有问题**
   - 9×9棋盘仅81个格子，现代浏览器处理速度极快
   - 相比追踪器的状态管理开销，全量扫描反而更简单高效

2. **是否需要优化？**
   - ❌ **不需要**
   - 代码简单清晰更重要
   - 性能不是瓶颈（用户填写速度远慢于计算速度）

3. **缓存策略**
   - ❌ **不需要缓存**
   - 每次填写后棋盘状态都会改变
   - 缓存反而增加复杂度

---

## 七、实现步骤

### 7.1 修改文件清单

需要修改的文件：
1. **src/game/logic/BoardScoreCalculator.ts** - 核心修改
2. **src/game/types/GameTypes.ts** - 类型调整
3. **src/game/logic/GameState.ts** - 简化逻辑

### 7.2 实施步骤

#### 步骤1：修改 ScoreBreakdown 接口

文件：`src/game/types/GameTypes.ts`

```typescript
// 找到 ScoreBreakdown 接口，替换为：
export interface ScoreBreakdown {
    filledCellsScore: number;
    completedRowsScore: number;
    completedColsScore: number;
    completedBoxesScore: number;
    totalScore: number;
    filledCellsCount: number;
    completedRowsCount: number;
    completedColsCount: number;
    completedBoxesCount: number;
}
```

#### 步骤2：移除追踪器相关类型

文件：`src/game/types/GameTypes.ts`

```typescript
// 删除以下导出：
// export type { CompletionTracker, NewCompletions } from '../logic/BoardScoreCalculator';

// 从 GameState 接口中删除：
export interface GameState {
    // ... 其他属性 ...
    // ❌ 删除这一行：completionTracker?: CompletionTracker;
}
```

#### 步骤3：重写 BoardScoreCalculator

文件：`src/game/logic/BoardScoreCalculator.ts`

1. 删除 `CompletionTracker` 和 `NewCompletions` 接口定义
2. 删除 `detectNewCompletions()` 方法
3. 删除 `calculateIncrementalScore()` 方法
4. 删除 `createTracker()` 方法
5. 更新 `ScoreBreakdown` 接口定义
6. 添加新的 `calculateTotalScore()` 方法
7. 添加辅助统计方法（可选，可内联到主方法中）

#### 步骤4：简化 GameStateManager

文件：`src/game/logic/GameState.ts`

1. 移除 `CompletionTracker` 相关导入
2. 删除 `initializeCompletionTracker()` 方法
3. 删除 `resetCompletionTracker()` 方法
4. 重写 `handleCorrectMove()` 方法（添加 `initialGrid` 参数）

#### 步骤5：更新调用方

需要在调用 `handleCorrectMove()` 的地方添加 `initialGrid` 参数：

```typescript
// 查找所有调用 handleCorrectMove 的地方
// 添加 initialGrid 参数（需要从游戏初始化时保存）
gameStateManager.handleCorrectMove(
    position,
    value,
    currentGrid,
    solution,
    initialGrid  // 新增参数
);
```

---

## 八、测试验证

### 8.1 测试用例

#### 测试1：空棋盘
- 输入：initialGrid = 全0，currentGrid = 全0
- 期望：totalScore = 0

#### 测试2：填写一个格子
- 输入：填写一个正确的格子
- 期望：totalScore = 5

#### 测试3：完成一行
- 输入：完成一行所有格子
- 期望：totalScore = (格子数 × 5) + 10

#### 测试4：完成一个区域
- 输入：完成一个3×3区域
- 期望：包含区域奖励50分

#### 测试5：第一关完成
- 输入：第一关全部完成
- 期望：totalScore = 125

#### 测试6：第二关完成
- 输入：第二关全部完成
- 期望：totalScore = 770

### 8.2 验证点

1. ✅ 初始格子不计入"已填写空格"
2. ✅ 只有正确填写的格子才计分
3. ✅ 完成的行/列/区域正确识别
4. ✅ 分数与棋盘状态完全对应
5. ✅ 每次填写后分数正确更新

---

## 九、优势总结

### 9.1 简化程度

| 方面 | 原方案（增量） | 新方案（全量） |
|------|--------------|--------------|
| 代码行数 | ~300行 | ~150行 |
| 核心类型 | 4个 | 2个 |
| 状态管理 | 需要追踪器 | 无需状态 |
| 调试难度 | 较高 | 较低 |

### 9.2 核心优势

1. **代码简洁**：减少50%代码量
2. **逻辑清晰**：分数=f(棋盘状态)，纯函数
3. **易于调试**：任意时刻可重新计算验证
4. **无状态依赖**：不需要维护追踪器同步
5. **性能充足**：O(n²)对于9×9棋盘完全可接受

### 9.3 风险评估

- ❌ **无明显风险**
- 性能：完全可接受
- 兼容性：不影响现有接口（仅内部实现变化）
- 可维护性：显著提升

---

## 十、实现检查清单

### 10.1 代码修改

- [ ] 更新 `ScoreBreakdown` 接口定义
- [ ] 移除 `CompletionTracker` 和 `NewCompletions` 类型
- [ ] 重写 `BoardScoreCalculator.calculateTotalScore()`
- [ ] 删除 `detectNewCompletions()` 方法
- [ ] 删除 `calculateIncrementalScore()` 方法
- [ ] 删除 `createTracker()` 方法
- [ ] 简化 `GameStateManager.handleCorrectMove()`
- [ ] 移除追踪器初始化相关代码
- [ ] 更新调用方添加 `initialGrid` 参数

### 10.2 测试验证

- [ ] 单元测试：calculateTotalScore 方法
- [ ] 集成测试：完整游戏流程
- [ ] 边界测试：空棋盘、单格子、完成状态
- [ ] 回归测试：确保分数计算正确

### 10.3 文档更新

- [ ] 更新代码注释
- [ ] 更新 API 文档
- [ ] 更新设计文档

---

## 十一、总结

本设计方案将计分系统从**复杂的增量计分**简化为**直观的全量计分**，具有以下特点：

1. **彻底简化**：移除追踪器，减少50%代码
2. **逻辑清晰**：分数完全由棋盘状态决定
3. **易于验证**：任意时刻可重新计算确认
4. **性能充足**：9×9棋盘计算耗时<1ms
5. **维护性高**：代码简洁，易于理解和修改

**建议立即实施此方案。**