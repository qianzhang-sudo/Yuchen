
# 智能数独推理引导系统 - 算法设计文档

## 文档信息

- **版本**: 1.0.0
- **创建日期**: 2025-11-10
- **最后更新**: 2025-11-10
- **状态**: 设计阶段

## 目录

1. [概述](#1-概述)
2. [问题分析](#2-问题分析)
3. [算法设计](#3-算法设计)
4. [数据结构设计](#4-数据结构设计)
5. [类设计](#5-类设计)
6. [集成方案](#6-集成方案)
7. [实施步骤](#7-实施步骤)
8. [性能优化](#8-性能优化)
9. [测试策略](#9-测试策略)
10. [风险评估](#10-风险评估)
11. [附录](#11-附录)

---

## 1. 概述

### 1.1 设计目标

创建一个智能推理引擎，用于：
- **准确计算**每个空格的候选数字（基于数独规则）
- **智能选择**最适合教学的空格进行引导
- **提供推理依据**，帮助玩家理解数独解题思路
- **渐进式难度**，从简单到复杂的推理策略

### 1.2 核心功能

1. **候选数计算**：根据数独规则准确计算每个空格可以填入的数字
2. **推理策略**：
   - Naked Single（唯一候选数）：某格只有一个候选数
   - Hidden Single（隐藏单一候选数）：某数字在某区域只能填入一格
3. **智能选择**：优先选择教学价值高、推理难度低的空格

### 1.3 设计原则

- **准确性优先**：候选数计算必须100%准确
- **教学导向**：选择容易理解的推理步骤
- **性能优化**：使用缓存避免重复计算
- **兼容性**：与现有系统无缝集成
- **可扩展性**：便于后续添加更多推理策略

---

## 2. 问题分析

### 2.1 现有系统问题

#### 2.1.1 `TwoStepGuideController.findFirstEmptyCell()`
```typescript
// 当前实现（简化版）
private findFirstEmptyCell(): CellPosition | null {
  const grid = this.gameStateManager.getCurrentGrid();
  // 问题：只按位置顺序查找第一个空格
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid.length; col++) {
      if (grid[row][col] === 0) {
        return { row, col };
      }
    }
  }
  return null;
}
```

**问题**：
- ❌ 没有考虑推理难度
- ❌ 没有教学价值判断
- ❌ 可能选择很难推理的空格

#### 2.1.2 `SudokuValidator.getAvailableNumbers()`
```typescript
// 当前实现
public static getAvailableNumbers(
  grid: SudokuGrid, 
  row: number, 
  col: number
): number[] {
  const size = grid.length;
  const available: number[] = [];
  
  // 问题：validateMove 被简化，总是返回 isValid: true
  for (let value = 1; value <= size; value++) {
    const validation = this.validateMove(grid, row, col, value);
    if (validation.isValid) {
      available.push(value);
    }
  }
  
  return available; // 总是返回 [1,2,3,...,size]
}
```

**问题**：
- ❌ 返回1-9所有数字，不准确
- ❌ 依赖已被简化的 validateMove
- ❌ 无法用于推理引擎

### 2.2 可复用资源

#### 2.2.1 有效的验证方法
```typescript
// ✅ 可复用
SudokuValidator.getRelatedCells(grid, row, col)  // 获取相关单元格
SudokuValidator.getEmptyCells(grid)              // 获取所有空格
SudokuValidator.isRowValid(grid, row)            // 验证行
SudokuValidator.isColumnValid(grid, col)         // 验证列
SudokuValidator.isRegionValid(grid, rRow, rCol)  // 验证区域
```

#### 2.2.2 数据结构
```typescript
// ✅ 可复用的类型定义
interface CellPosition { row: number; col: number; }
type SudokuGrid = number[][];
```

---

## 3. 算法设计

### 3.1 候选数计算算法

#### 3.1.1 算法描述

**目标**：根据数独规则计算指定空格的所有有效候选数字。

**数独规则**：
- 行约束：同一行不能有重复数字
- 列约束：同一列不能有重复数字
- 区域约束（9x9）：同一3x3区域不能有重复数字
- 特殊规则（3x3）：每个数字1-9在整个棋盘只能出现一次

**算法步骤**：

1. 初始化候选集合为所有可能数字（1-9或1-3）
2. 排除同行已存在的数字
3. 排除同列已存在的数字
4. 对于9x9数独，排除同区域已存在的数字
5. 对于3x3数独，排除整个棋盘已存在的数字
6. 返回剩余候选数字

#### 3.1.2 伪代码

```
FUNCTION calculateCandidates(grid, row, col):
    IF grid[row][col] != 0:
        RETURN [] // 已有数字的格子没有候选数
    
    size = grid.length
    candidates = SET{1, 2, ..., size} // 初始化候选集
    
    // 排除同行的数字
    FOR c FROM 0 TO size-1:
        IF grid[row][c] != 0:
            candidates.REMOVE(grid[row][c])
    
    // 排除同列的数字
    FOR r FROM 0 TO size-1:
        IF grid[r][col] != 0:
            candidates.REMOVE(grid[r][col])
    
    // 对于9x9，排除同区域的数字
    IF size == 9:
        regionRow = FLOOR(row / 3)
        regionCol = FLOOR(col / 3)
        FOR r FROM regionRow*3 TO regionRow*3+2:
            FOR c FROM regionCol*3 TO regionCol*3+2:
                IF grid[r][c] != 0:
                    candidates.REMOVE(grid[r][c])
    
    // 对于3x3，需要排除整个棋盘已有的数字（1-9每个只能出现一次）
    IF size == 3:
        FOR r FROM 0 TO 2:
            FOR c FROM 0 TO 2:
                IF grid[r][c] != 0:
                    candidates.REMOVE(grid[r][c])
    
    RETURN ARRAY(candidates)
END FUNCTION
```

#### 3.1.3 复杂度分析

- **时间复杂度**：
  - 3x3数独：O(9) - 遍历9个格子
  - 9x9数独：O(27) - 遍历行(9) + 列(9) + 区域(9)
  
- **空间复杂度**：O(9) - 候选数集合最大9个元素

- **优化策略**：使用位图(bitmask)表示候选数可进一步优化

### 3.2 唯一候选数检测（Naked Single）

#### 3.2.1 算法描述

检测只有一个候选数的空格，这是最简单的推理策略。

**定义**：如果某个空格只有一个候选数，那么该数字就是唯一解。

**优先级**：⭐⭐⭐⭐⭐（最高，最容易理解）

#### 3.2.2 伪代码

```
FUNCTION findNakedSingles(grid):
    results = []
    emptyCells = getEmptyCells(grid)
    
    FOR EACH cell IN emptyCells:
        candidates = calculateCandidates(grid, cell.row, cell.col)
        
        IF candidates.LENGTH == 1:
            results.APPEND({
                position: cell,
                value: candidates[0],
                strategy: "NAKED_SINGLE",
                reason: "该格只有一个候选数: " + candidates[0],
                difficulty: 1  // 难度等级1（最简单）
            })
    
    RETURN results
END FUNCTION
```

#### 3.2.3 复杂度分析

- **时间复杂度**：
  - 3x3：O(9 × 9) = O(81)
  - 9x9：O(81 × 27) = O(2187)
  
- **优化**：使用候选数缓存，避免重复计算

### 3.3 隐藏单一候选数检测（Hidden Single）

#### 3.3.1 算法描述

在某个区域（行、列或3x3宫）中，如果某个数字只能填入唯一一个位置，即使该位置有多个候选数，也必须填入该数字。

**定义**：在某个区域内，某个数字只能填入一个位置。

**优先级**：⭐⭐⭐⭐（较高，稍复杂但仍易理解）

#### 3.3.2 伪代码

```
FUNCTION findHiddenSinglesInRow(grid, row):
    results = []
    size = grid.length
    
    // 对每个数字1-size检查
    FOR value FROM 1 TO size:
        possiblePositions = []
        
        // 查找该数字在该行的可能位置
        FOR col FROM 0 TO size-1:
            IF grid[row][col] == 0:  // 空格
                candidates = calculateCandidates(grid, row, col)
                IF value IN candidates:
                    possiblePositions.APPEND(col)
        
        // 如果只有一个可能位置，这是隐藏单一候选数
        IF possiblePositions.LENGTH == 1:
            col = possiblePositions[0]
            results.APPEND({
                position: {row, col},
                value: value,
                strategy: "HIDDEN_SINGLE_ROW",
                reason: "数字" + value + "在第" + (row+1) + "行只能填在该位置",
                difficulty: 2  // 难度等级2
            })
    
    RETURN results
END FUNCTION

FUNCTION findHiddenSinglesInColumn(grid, col):
    // 类似行的逻辑
END FUNCTION

FUNCTION findHiddenSinglesInRegion(grid, regionRow, regionCol):
    // 对于9x9数独的3x3区域
END FUNCTION

FUNCTION findHiddenSingles(grid):
    results = []
    size = grid.length
    
    // 检查所有行
    FOR row FROM 0 TO size-1:
        results.EXTEND(findHiddenSinglesInRow(grid, row))
    
    // 检查所有列
    FOR col FROM 0 TO size-1:
        results.EXTEND(findHiddenSinglesInColumn(grid, col))
    
    // 对于9x9，检查所有3x3区域
    IF size == 9:
        FOR regionRow FROM 0 TO 2:
            FOR regionCol FROM 0 TO 2:
                results.EXTEND(findHiddenSinglesInRegion(grid, regionRow, regionCol))
    
    RETURN results
END FUNCTION
```

#### 3.3.3 复杂度分析

- **时间复杂度**：
  - 3x3：O(3 × 3 × 9) = O(81)
  - 9x9：O(27 × 9 × 9) = O(2187)（行+列+区域）

### 3.4 智能空格选择算法

#### 3.4.1 选择策略

优先级从高到低：

1. **Naked Single**（唯一候选数）- 优先级最高
2. **Hidden Single**（隐藏单一候选数）- 次优先级
3. **候选数最少**的空格 - 作为后备

**选择原则**：
- ✅ 教学价值高（容易理解）
- ✅ 推理难度低（降低挫败感）
- ✅ 位置优先（左上优先，符合阅读习惯）

#### 3.4.2 伪代码

```
FUNCTION selectBestCellForGuide(grid, solution):
    // 策略1: 寻找 Naked Single
    nakedSingles = findNakedSingles(grid)
    IF nakedSingles.LENGTH > 0:
        // 选择位置最靠前的（左上优先）
        RETURN selectTopLeftMost(nakedSingles)
    
    // 策略2: 寻找 Hidden Single
    hiddenSingles = findHiddenSingles(grid)
    IF hiddenSingles.LENGTH > 0:
        // 优先选择行中的Hidden Single（更容易理解）
        rowSingles = FILTER(hiddenSingles, s => s.strategy == "HIDDEN_SINGLE_ROW")
        IF rowSingles.LENGTH > 0:
            RETURN selectTopLeftMost(rowSingles)
        RETURN selectTopLeftMost(hiddenSingles)
    
    // 策略3: 选择候选数最少的空格
    emptyCells = getEmptyCells(grid)
    cellsWithCandidates = []
    
    FOR EACH cell IN emptyCells:
        candidates = calculateCandidates(grid, cell.row, cell.col)
        IF candidates.LENGTH > 0:
            cellsWithCandidates.APPEND({
                position: cell,
                candidates: candidates,
                candidateCount: candidates.LENGTH
            })
    
    // 按候选数排序，选择最少的
    SORT(cellsWithCandidates, BY candidateCount ASC, THEN BY position)
    
    IF cellsWithCandidates.LENGTH > 0:
        best = cellsWithCandidates[0]
        RETURN {
            position: best.position,
            value: solution[best.position.row][best.position.col],
            strategy: "MIN_CANDIDATES",
            reason: "该格有" + best.candidateCount + "个候选数",
            difficulty: 3 + best.candidateCount  // 动态难度
        }
    
    // 兜底：选择第一个空格
    RETURN {
        position: emptyCells[0],
        value: solution[emptyCells[0].row][emptyCells[0].col],
        strategy: "FALLBACK",
        reason: "默认选择",
        difficulty: 10
    }
END FUNCTION

FUNCTION selectTopLeftMost(results):
    // 选择行号最小、列号最小的位置
    SORT(results, BY position.row ASC, THEN BY position.col ASC)
    RETURN results[0]
END FUNCTION
```

#### 3.4.3 复杂度分析

- **时间复杂度**：O(N²) 其中N是棋盘大小
  - 3x3：O(81)
  - 9x9：O(2187)
  
- **优化**：使用候选数缓存，整体复杂度降低到O(N²)

---

## 4. 数据结构设计

### 4.1 推理结果数据结构

```typescript
/**
 * 推理策略类型
 */
export enum ReasoningStrategy {
  /** 唯一候选数 */
  NAKED_SINGLE = 'NAKED_SINGLE',
  /** 行中隐藏单一候选数 */
  HIDDEN_SINGLE_ROW = 'HIDDEN_SINGLE_ROW',
  /** 列中隐藏单一候选数 */
  HIDDEN_SINGLE_COLUMN = 'HIDDEN_SINGLE_COLUMN',
  /** 区域中隐藏单一候选数（仅9x9） */
  HIDDEN_SINGLE_REGION = 'HIDDEN_SINGLE_REGION',
  /** 最少候选数 */
  MIN_CANDIDATES = 'MIN_CANDIDATES',
  /** 后备方案 */
  FALLBACK = 'FALLBACK'
}

/**
 * 推理结果
 */
export interface ReasoningResult {
  /** 目标位置 */
  position: CellPosition;
  
  /** 应填入的数字 */
  value: number;
  
  /** 使用的策略 */
  strategy: ReasoningStrategy;
  
  /** 推理依据（用于展示给用户） */
  reason: string;
  
  /** 难度等级（1-10，1最简单） */
  difficulty: number;
  
  /** 该位置的所有候选数（可选） */
  candidates?: number[];
  
  /** 相关区域（用于高亮显示） */
  relatedCells?: CellPosition[];
}
```

### 4.2 候选数缓存结构

```typescript
/**
 * 候选数信息
 */
export interface CandidateInfo {
  /** 位置 */
  position: CellPosition;
  
  /** 候选数列表 */
  candidates: number[];
  
  /** 候选数数量 */
  count: number;
}

/**
 * 候选数缓存
 * 使用 Map 存储，key 为 "row-col" 格式
 */
export type CandidateCache = Map<string, CandidateInfo>;

/**
 * 创建缓存键
 */
function makeCacheKey(row: number, col: number): string {
  return `${row}-${col}`;
}
```

### 4.3 智能选择器配置

```typescript
/**
 * 智能选择器配置
 */
export interface IntelligentSelectorConfig {
  /** 是否启用候选数缓存 */
  enableCache: boolean;
  
  /** 优先使用的策略（按顺序） */
  preferredStrategies: ReasoningStrategy[];
  
  /** 最小难度阈值（低于此值才会选择） */
  minDifficultyThreshold: number;
  
  /** 是否优先选择左上位置 */
  preferTopLeft: boolean;
  
  /** 调试模式 */
  debugMode: boolean;
}

/**
 * 默认配置
 */
export const DEFAULT_SELECTOR_CONFIG: IntelligentSelectorConfig = {
  enableCache: true,
  preferredStrategies: [
    ReasoningStrategy.NAKED_SINGLE,
    ReasoningStrategy.HIDDEN_SINGLE_ROW,
    ReasoningStrategy.HIDDEN_SINGLE_COLUMN,
    ReasoningStrategy.HIDDEN_SINGLE_REGION,
    ReasoningStrategy.MIN_CANDIDATES
  ],
  minDifficultyThreshold: 5,
  preferTopLeft: true,
  debugMode: false
};
```

---

## 5. 类设计

### 5.1 SudokuReasoning 类

```typescript
/**
 * 数独推理引擎
 * 
 * 提供数独推理相关的核心算法：
 * - 候选数计算
 * - 唯一候选数检测
 * - 隐藏单一候选数检测
 */
export class SudokuReasoning {
  /**
   * 计算指定位置的候选数
   * 
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @returns 候选数数组
   */
  public static calculateCandidates(
    grid: SudokuGrid,
    row: number,
    col: number
  ): number[] {
    // 实现候选数计算算法
    // 见 3.1.2 伪代码
  }
  
  /**
   * 批量计算所有空格的候选数
   * 
   * @param grid 数独网格
   * @returns 候选数缓存
   */
  public static calculateAllCandidates(
    grid: SudokuGrid
  ): CandidateCache {
    const cache = new Map<string, CandidateInfo>();
    const emptyCells = SudokuValidator.getEmptyCells(grid);
    
    for (const cell of emptyCells) {
      const candidates = this.calculateCandidates(grid, cell.row, cell.col);
      const key = makeCacheKey(cell.row, cell.col);
      cache.set(key, {
        position: cell,
        candidates,
        count: candidates.length
      });
    }
    
    return cache;
  }
  
  /**
   * 查找所有唯一候选数（Naked Single）
   * 
   * @param grid 数独网格
   * @param cache 可选的候选数缓存
   * @returns 推理结果数组
   */
  public static findNakedSingles(
    grid: SudokuGrid,
    cache?: CandidateCache
  ): ReasoningResult[] {
    // 实现 Naked Single 检测
    // 见 3.2.2 伪代码
  }
  
  /**
   * 查找所有隐藏单一候选数（Hidden Single）
   * 
   * @param grid 数独网格
   * @param cache 可选的候选数缓存
   * @returns 推理结果数组
   */
  public static findHiddenSingles(
    grid: SudokuGrid,
    cache?: CandidateCache
  ): ReasoningResult[] {
    // 实现 Hidden Single 检测
    // 见 3.3.2 伪代码
  }
  
  /**
   * 在指定行中查找隐藏单一候选数
   */
  private static findHiddenSinglesInRow(
    grid: SudokuGrid,
    row: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    // 具体实现
  }
  
  /**
   * 在指定列中查找隐藏单一候选数
   */
  private static findHiddenSinglesInColumn(
    grid: SudokuGrid,
    col: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    // 具体实现
  }
  
  /**
   * 在指定区域中查找隐藏单一候选数（仅9x9）
   */
  private static findHiddenSinglesInRegion(
    grid: SudokuGrid,
    regionRow: number,
    regionCol: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    // 具体实现
  }
  
  /**
   * 获取推理依据的详细描述
   * 
   * @param result 推理结果
   * @returns 详细的推理描述
   */
  public static getReasoningExplanation(
    result: ReasoningResult
  ): string {
    // 根据策略类型生成详细说明
  }
}
```

### 5.2 IntelligentCellSelector 类

```typescript
/**
 * 智能空格选择器
 * 
 * 基于推理策略选择最适合教学的空格
 */
export class IntelligentCellSelector {
  private config: IntelligentSelectorConfig;
  private candidateCache?: CandidateCache;
  
  /**
   * 构造函数
   * 
   * @param config 选择器配置
   */
  constructor(config?: Partial<IntelligentSelectorConfig>) {
    this.config = { ...DEFAULT_SELECTOR_CONFIG, ...config };
  }
  
  /**
   * 选择最佳引导格子
   * 
   * @param grid 当前数独网格
   * @param solution 完整解答（用于获取正确答案）
   * @returns 推理结果或null
   */
  public selectBestCell(
    grid: SudokuGrid,
    solution: SudokuGrid
  ): ReasoningResult | null {
    // 实现智能选择算法
    // 见 3.4.2 伪代码
    
    // 1. 更新候选数缓存
    if (this.config.enableCache) {
      this.candidateCache = SudokuReasoning.calculateAllCandidates(grid);
    }
    
    // 2. 按优先级尝试各种策略
    for (const strategy of this.config.preferredStrategies) {
      const result = this.tryStrategy(grid, solution, strategy);
      if (result && result.difficulty <= this.config.minDifficultyThreshold) {
        return result;
      }
    }
    
    // 3. 兜底方案
    return this.selectFallbackCell(grid, solution);
  }
  
  /**
   * 尝试特定策略
   */
  private tryStrategy(
    grid: SudokuGrid,
    solution: SudokuGrid,
    strategy: ReasoningStrategy
  ): ReasoningResult | null {
    let results: ReasoningResult[] = [];
    
    switch (strategy) {
      case ReasoningStrategy.NAKED_SINGLE:
        results = SudokuReasoning.findNakedSingles(grid, this.candidateCache);
        break;
      case ReasoningStrategy.HIDDEN_SINGLE_ROW:
      case ReasoningStrategy.HIDDEN_SINGLE_COLUMN:
      case ReasoningStrategy.HIDDEN_SINGLE_REGION:
        results = SudokuReasoning.findHiddenSingles(grid, this.candidateCache)
          .filter(r => r.strategy === strategy);
        break;
      case ReasoningStrategy.MIN_CANDIDATES:
        return this.selectMinCandidatesCell(grid, solution);
    }
    
    if (results.length > 0) {
      return this.selectTopLeftMost(results);
    }
    
    return null;
  }
  
  /**
   * 选择候选数最少的格子
   */
  private selectMinCandidatesCell(
    grid: SudokuGrid,
    solution: SudokuGrid
  ): ReasoningResult | null {
    // 实现逻辑
  }
  
  /**
   * 选择位置最靠前的结果（左上优先）
   */
  private selectTopLeftMost(
    results: ReasoningResult[]
  ): ReasoningResult {
    if (results.length === 1) return results[0];
    
    results.sort((a, b) => {
      if (a.position.row !== b.position.row) {
        return a.position.row - b.position.row;
      }
      return a.position.col - b.position.col;
    });
    
    return results[0];
  }
  
  /**
   * 兜底方案：选择第一个空格
   */
  private selectFallbackCell(
    grid: SudokuGrid,
    solution: SudokuGrid
  ): ReasoningResult | null {
    const emptyCells = SudokuValidator.getEmptyCells(grid);
    if (emptyCells.length === 0) return null;
    
    const cell = emptyCells[0];
    return {
      position: cell,
      value: solution[cell.row][cell.col],
      strategy: ReasoningStrategy.FALLBACK,
      reason: '默认选择',
      difficulty: 10
    };
  }
  
  /**
   * 清除候选数缓存
   */
  public clearCache(): void {
    this.candidateCache = undefined;
  }
  
  /**
   * 获取调试信息
   */
  public getDebugInfo(): any {
    if (!this.config.debugMode) return null;
    
    return {
      cacheSize: this.candidateCache?.size || 0,
      config: this.config
    };
  }
}
```

### 5.3 接口和类型定义

在 `src/game/types/GameTypes.ts` 中添加：

```typescript
/**
 * 推理相关类型定义
 */

// 从 4.1 和 4.2 复制类型定义
export enum ReasoningStrategy { ... }
export interface ReasoningResult { ... }
export interface CandidateInfo { ... }
export type CandidateCache = Map<string, CandidateInfo>;

// 从 4.3 复制配置定义
export interface IntelligentSelectorConfig { ... }
export const DEFAULT_SELECTOR_CONFIG: IntelligentSelectorConfig = { ... };
```

---

## 6. 集成方案

### 6.1 修改 SudokuValidator

**目标**：修复 `getAvailableNumbers()` 方法

**方案**：
1. **选项A（推荐）**：创建新方法，保留旧方法兼容性
2. **选项B**：直接修改现有方法

#### 6.1.1 选项A：添加新方法（推荐）

```typescript
// 在 SudokuValidator 类中添加

/**
 * 准确计算可用数字（基于推理引擎）
 * @param grid 数独网格
 * @param row 行索引
 * @param col 列索引
 * @returns number[] 可用数字数组
 */
public static getAvailableNumbersAccurate(
  grid: SudokuGrid, 
  row: number, 
  col: number
): number[] {
  return SudokuReasoning.calculateCandidates(grid, row, col);
}
```

**优点**：
- ✅ 不破坏现有代码
- ✅ 逐步迁移
- ✅ A/B测试友好

**缺点**：
- ⚠️ 存在两个相似方法

#### 6.1.2 选项B：修改现有方法

```typescript
// 修改 getAvailableNumbers 方法
public static getAvailableNumbers(
  grid: SudokuGrid, 
  row: number, 
  col: number
): number[] {
  // 新实现：使用推理引擎
  return SudokuReasoning.calculateCandidates(grid, row, col);
}
```

**优点**：
- ✅ 统一接口
- ✅ 代码简洁

**缺点**：
- ⚠️ 可能影响现有功能
- ⚠️ 需要全面测试

**推荐**：先使用选项A，验证稳定后再考虑选项B。

### 6.2 集成到 TwoStepGuideController

**目标**：替换 `findFirstEmptyCell()` 为智能选择

#### 6.2.1 修改步骤

**步骤1**：添加智能选择器实例

```typescript
export class TwoStepGuideController {
  // 添加智能选择器
  private intelligentSelector: IntelligentCellSelector;
  
  constructor(...) {
    // ... 现有代码
    
    // 初始化智能选择器
    this.intelligentSelector = new IntelligentCellSelector({
      enableCache: true,
      preferTopLeft: true,
      debugMode: false
    });
  }
}
```

**步骤2**：创建新方法替代 `findFirstEmptyCell`

```typescript
/**
 * 智能选择目标格子（替代 findFirstEmptyCell）
 * 
 * @returns 推理结果或null
 */
private findBestCellForGuide(): ReasoningResult | null {
  const grid = this.gameStateManager.getCurrentGrid();
  const solution = this.configLoader.getSolution(this.currentLevel);
  
  if (!solution) {
    console.error('[TwoStepGuideController] 无法获取解答');
    return null;
  }
  
  return this.intelligentSelector.selectBestCell(grid, solution);
}
```

**步骤3**：在 `prepareStep1()` 中使用

```typescript
private prepareStep1(): void {
  this.log('准备步骤1：寻找目标空格');
  
  const overrideCell = this.resumeTargetCell;
  let targetCell: CellPosition | null = null;
  let targetValue: number | null = null;
  let reasoningInfo: ReasoningResult | null = null;

  if (overrideCell) {
    // 复用逻辑保持不变
    const cellData = this.sudokuBoard.getCellData(overrideCell.row, overrideCell.col);
    if (cellData && !cellData.isPreset && cellData.value === 0) {
      targetCell = { ...overrideCell };
      // 获取正确答案
      const solution = this.configLoader.getSolution(this.currentLevel);
      targetValue = solution?.[targetCell.row][targetCell.col] || null;
      this.log('使用已选中的空格作为引导目标', targetCell);
    }
  }

  if (!targetCell) {
    // 🔧 新逻辑：使用智能选择器
    reasoningInfo = this.findBestCellForGuide();
    
    if (reasoningInfo) {
      targetCell = reasoningInfo.position;
      targetValue = reasoningInfo.value;
      
      // 📊 记录推理信息（用于调试和教学）
      this.log('智能选择结果:', {
        position: targetCell,
        value: targetValue,
        strategy: reasoningInfo.strategy,
        reason: reasoningInfo.reason,
        difficulty: reasoningInfo.difficulty
      });
    }
  }

  if (!targetCell || !targetValue) {
    this.log('没有找到合适的空格，引导结束');
    this.resumeTargetCell = null;
    this.transitionTo(TwoStepGuideState.IDLE);
    return;
  }
  
  // ... 其余代码不变
}
```

#### 6.2.2 兼容性保证

**降级策略**：如果智能选择失败，回退到原方法

```typescript
private findBestCellForGuide(): ReasoningResult | null {
  try {
    const grid = this.gameStateManager.getCurrentGrid();
    const solution = this.configLoader.getSolution(this.currentLevel);
    
    if (!solution) {
      throw new Error('无法获取解答');
    }
    
    const result = this.intelligentSelector.selectBestCell(grid, solution);
    
    if (result) {
      return result;
    }
    
    // 智能选择返回null，使用降级方案
    console.warn('[TwoStepGuideController] 智能选择返回null，使用降级方案');
    return this.fallbackToFirstEmptyCell(grid, solution);
    
  } catch (error) {
    console.error('[TwoStepGuideController] 智能选择失败，使用降级方案', error);
    const grid = this.gameStateManager.getCurrentGrid();
    const solution = this.configLoader.getSolution(this.currentLevel);
    return this.fallbackToFirstEmptyCell(grid, solution);
  }
}

/**
 * 降级方案：使用原始的 findFirstEmptyCell 逻辑
 */
private fallbackToFirstEmptyCell(
  grid: SudokuGrid,
  solution: SudokuGrid
): ReasoningResult | null {
  const emptyCells = SudokuValidator.getEmptyCells(grid);
  if (emptyCells.length === 0) return null;
  
  const cell = emptyCells[0];
  return {
    position: cell,
    value: solution[cell.row][cell.col],
    strategy: ReasoningStrategy.FALLBACK,
    reason: '降级方案：第一个空格',
    difficulty: 10
  };
}
```

### 6.3 集成到 GuideSystem

**目标**：在 `showCellClickGuide()` 中使用智能选择

#### 6.3.1 修改方案

```typescript
export class GuideSystem {
  // 添加智能选择器
  private intelligentSelector: IntelligentCellSelector;
  
  constructor(scene: Scene, sudokuGame: SudokuGame) {
    // ... 现有代码
    
    // 初始化智能选择器
    this.intelligentSelector = new IntelligentCellSelector({
      enableCache: true,
      preferTopLeft: true,
      debugMode: false
    });
  }
  
  /**
   * 显示点击空格引导（修改版）
   */
  private showCellClickGuide(): void {
    // 🔧 使用智能选择替代 findFirstEmptyCell
    const grid = this.sudokuGame.getCurrentGrid();
    const solution = this.sudokuGame.getSolution();
    
    if (!solution) {
      console.error('[GuideSystem] 无法获取解答');
      return;
    }
    
    const reasoningResult = this.intelligentSelector.selectBestCell(grid, solution);
    
    if (reasoningResult) {
      this.setNumberSelectionTarget(null);
      this.updateTargetCell(reasoningResult.position);
      
      // 可选：记录推理信息用于分析
      if (this.config?.debugMode) {
        console.log('[GuideSystem] 智能选择结果:', reasoningResult);
      }
      
      this.showGuide(GuideType.CELL_CLICK, {
        targetPosition: reasoningResult.position
      });
    } else {
      console.warn('[GuideSystem] 智能选择失败');
    }
  }
  
  /**
   * 显示开屏引导（修改版）
   */
  private showOnboardingGuide(): void {
    // 类似修改
    const grid = this.sudokuGame.getCurrentGrid();
    const solution = this.sudokuGame.getSolution();
    
    if (!solution) return;
    
    const reasoningResult = this.intelligentSelector.selectBestCell(grid, solution);
    
    if (reasoningResult) {
      this.updateTargetCell(reasoningResult.position);
      this.showGuide(GuideType.ONBOARDING, {
        targetPosition: reasoningResult.position
      });
    }
  }
}
```

### 6.4 文件组织

创建新文件：

```
src/game/logic/
├── SudokuValidator.ts          (修改)
├── SudokuReasoning.ts          (新增)
└── IntelligentCellSelector.ts  (新增)

src/game/types/
└── GameTypes.ts                (添加新类型)

src/game/guides/
├── TwoStepGuideController.ts   (修改)
└── GuideSystem.ts              (修改)
```

---

## 7. 实施步骤

### 7.1 阶段1：基础算法实现（优先级最高）

**任务**：
- [ ] 创建 `SudokuReasoning` 类
- [ ] 实现 `calculateCandidates()` 方法
- [ ] 实现 `findNakedSingles()` 方法
- [ ] 编写单元测试

**成功标准**：
- ✅ 候选数计算100%准确
- ✅ 能正确识别所有Naked Single
- ✅ 单元测试覆盖率 > 90%

**预估时间**：2-3小时

### 7.2 阶段2：进阶推理策略（中等优先级）

**任务**：
- [ ] 实现 `findHiddenSingles()` 方法
- [ ] 实现行、列、区域的Hidden Single检测
- [ ] 编写单元测试

**成功标准**：
- ✅ 能识别所有Hidden Single
- ✅ 3x3和9x9数独都正常工作
- ✅ 单元测试通过

**预估时间**：2-3小时

### 7.3 阶段3：智能选择器（高优先级）

**任务**：
- [ ] 创建 `IntelligentCellSelector` 类
- [ ] 实现 `selectBestCell()` 方法
- [ ] 实现候选数缓存机制
- [ ] 编写单元测试

**成功标准**：
- ✅ 能选择合适的引导格子
- ✅ 优先级策略正确
- ✅ 缓存机制有效

**预估时间**：2-3小时

### 7.4 阶段4：集成测试（高优先级）

**任务**：
- [ ] 修复 `SudokuValidator.getAvailableNumbers()`
- [ ] 集成到 `TwoStepGuideController`
- [ ] 集成到 `GuideSystem`
- [ ] 编写集成测试
- [ ] 性能测试

**成功标准**：
- ✅ 与现有系统兼容
- ✅ 无性能退化
- ✅ 降级策略有效

**预估时间**：3-4小时

### 7.5 阶段5：优化和完善（中等优先级）

**任务**：
- [ ] 性能优化（位图优化等）
- [ ] 添加更多推理策略说明
- [ ] 完善错误处理
- [ ] 添加调试工具

**成功标准**：
- ✅ 性能达标（< 100ms）
- ✅ 错误处理完善
- ✅ 有调试工具支持

**预估时间**：2-3小时

### 7.6 总时间估计

- **最短**：11小时
- **最长**：16小时
- **建议**：分5天完成，每天3小时

---

## 8. 性能优化

### 8.1 候选数缓存

**问题**：重复计算候选数会降低性能

**方案**：使用 `Map` 缓存已计算的候选数

```typescript
class IntelligentCellSelector {
  private candidateCache: CandidateCache = new Map();
  
  public selectBestCell(grid: SudokuGrid, solution: SudokuGrid): ReasoningResult | null {
    // 每次选择前重建缓存
    this.candidateCache = SudokuReasoning.calculateAllCandidates(grid);
    
    // 使用缓存进行推理
    // ...
  }
}
```

**收益**：
- 3x3数独：避免 ~80次重复计算
- 9x9数独：避免 ~2000次重复计算

### 8.2 位图优化（可选）

**问题**：使用数组存储候选数占用内存

**方案**：使用位图（bitmask）

```typescript
// 候选数用位表示: bit 1 = 数字1, bit 2 = 数字2, ...
type CandidateBitmap = number;

function candidatesToBitmap(candidates: number[]): CandidateBitmap {
  let bitmap = 0;
  for (const num of candidates) {
    bitmap |= (1 << num);
  }
  return bitmap;
}

function bitmapToCandidates(bitmap: CandidateBitmap): number[] {
  const candidates: number[] = [];
  for (let i = 1; i <= 9; i++) {
    if (bitmap & (1 << i)) {
      candidates.push(i);
    }
  }
  return candidates;
}

function countCandidates(bitmap: CandidateBitmap): number {
  // 使用位计数算法
  let count = 0;
  while (bitmap) {
    count++;
    bitmap &= (bitmap - 1);
  }
  return count;
}
```

**收益**：
- 内存占用减少 ~70%
- 候选数计数更快

**权衡**：
- 代码复杂度增加
- 可读性下降

**建议**：先实现基础版本，性能不足时再优化。

### 8.3 延迟计算

**问题**：不是所有推理结果都会被使用

**方案**：按需计算，而非一次性计算所有

```typescript
public selectBestCell(grid: SudokuGrid, solution: SudokuGrid): ReasoningResult | null {
  // 策略1: 只计算 Naked Single
  const nakedSingles = this.findNakedSingles(grid);
  if (nakedSingles.length > 0) {
    return this.selectTopLeftMost(nakedSingles);
  }
  
  // 策略2: 只在需要时计算 Hidden Single
  const hiddenSingles = this.findHiddenSingles(grid);
  // ...
}
```

### 8.4 性能监控

```typescript
class PerformanceMonitor {
  private timings: Map<string, number[]> = new Map();
  
  public measure(name: string, fn: () => any): any {
    const start = performance.now();
    const result = fn();
    const duration = performance.now() - start;
    
    if (!this.timings.has(name)) {
      this.timings.set(name, []);
    }
    this.timings.get(name)!.push(duration);
    
    return result;
  }
  
  public getStats(name: string): { avg: number; max: number; min: number } {
    const times = this.timings.get(name) || [];
    return {
      avg: times.reduce((a, b) => a + b, 0) / times.length,
      max: Math.max(...times),
      min: Math.min(...times)
    };
  }
}

// 使用示例
const monitor = new PerformanceMonitor();
const result = monitor.measure('selectBestCell', () => {
  return selector.selectBestCell(grid, solution);
});
console.log(monitor.getStats('selectBestCell'));
```

---

## 9. 测试策略

### 9.1 单元测试

#### 9.1.1 候选数计算测试

```typescript
describe('SudokuReasoning.calculateCandidates', () => {
  test('空棋盘应返回所有数字', () => {
    const grid = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ];
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 0);
    expect(candidates).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  
  test('已填格子应返回空数组', () => {
    const grid = [
      [1, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ];
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 0);
    expect(candidates).toEqual([]);
  });
  
  test('应排除同行已有数字', () => {
    const grid = [
      [0, 1, 2],
      [0, 0, 0],
      [0, 0, 0]
    ];
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 0);
    expect(candidates).not.toContain(1);
    expect(candidates).not.toContain(2);
  });
  
  test('应排除同列已有数字', () => {
    const grid = [
      [0, 0, 0],
      [1, 0, 0],
      [2, 0, 0]
    ];
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 0);
    expect(candidates).not.toContain(1);
    expect(candidates).not.toContain(2);
  });
  
  test('3x3数独应排除整个棋盘已有数字', () => {
    const grid = [
      [1, 0, 0],
      [0, 2, 0],
      [0, 0, 3]
    ];
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 1);
    expect(candidates).not.toContain(1);
    expect(candidates).not.toContain(2);
    expect(candidates).not.toContain(3);
  });
  
  // 9x9数独测试
  test('9x9应排除同区域已有数字', () => {
    const grid = createEmpty9x9Grid();
    grid[0][0] = 1;
    grid[1][1] = 2;
    
    const candidates = SudokuReasoning.calculateCandidates(grid, 0, 1);
    expect(candidates).not.toContain(1);
    expect(candidates).not.toContain(2);
  });
});
```

#### 9.1.2 Naked Single 测试

```typescript
describe('SudokuReasoning.findNakedSingles', () => {
  test('应识别唯一候选数', () => {
    const grid = [
      [1, 2, 0],
      [4, 5, 6],
      [7, 8, 9]
    ];
    
    const results = SudokuReasoning.findNakedSingles(grid);
    expect(results).toHaveLength(1);
    expect(results[0].position).toEqual({ row: 0, col: 2 });
    expect(results[0].value).toBe(3);
    expect(results[0].strategy).toBe(ReasoningStrategy.NAKED_SINGLE);
  });
  
  test('没有唯一候选数时应返回空数组', () => {
    const grid = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ];
    
    const results = SudokuReasoning.findNakedSingles(grid);
    expect(results).toHaveLength(0);
  });
});
```

#### 9.1.3 Hidden Single 测试

```typescript
describe('SudokuReasoning.findHiddenSingles', () => {
  test('应识别行中的隐藏单一候选数', () => {
    // 构造测试用例：第1行中，数字9只能填在col=2
    const grid = createTestGrid();
    
    const results = SudokuReasoning.findHiddenSingles(grid);
    const rowSingles = results.filter(r => 
      r.strategy === ReasoningStrategy.HIDDEN_SINGLE_ROW
    );
    
    expect(rowSingles.length).toBeGreaterThan(0);
  });
});
```

### 9.2 集成测试

```typescript
describe('IntelligentCellSelector 集成测试', () => {
  test('应优先选择 Naked Single', () => {
    const grid = createGridWithNakedSingle();
    const solution = createSolution();
    
    const selector = new IntelligentCellSelector();
    const result = selector.selectBestCell(grid, solution);
    
    expect(result).not.toBeNull();
    expect(result!.strategy).toBe(ReasoningStrategy.NAKED_SINGLE);
  });
  
  test('没有简单策略时应选择候选数最少的格子', () => {
    const grid = createComplexGrid();
    const solution = createSolution();
    
    const selector = new IntelligentCellSelector();
    const result = selector.selectBestCell(grid, solution);
    
    expect(result).not.toBeNull();
    expect(result!.difficulty).toBeLessThan(10);
  });
  
  test('应正确处理降级情况', () => {
    const grid = createEmptyGrid();
    const solution = createSolution();
    
    const selector = new IntelligentCellSelector({
      minDifficultyThreshold: 0 // 强制降级
    });
    
    const result = selector.selectBestCell(grid, solution);
    expect(result).not.toBeNull();
  });
});
```

### 9.3 性能测试

```typescript
describe('性能测试', () => {
  test('3x3数独选择应在 10ms 内完成', () => {
    const grid = create3x3Grid();
    const solution = create3x3Solution();
    const selector = new IntelligentCellSelector();
    
    const start = performance.now();
    selector.selectBestCell(grid, solution);
    const duration = performance.now() - start;
    
    expect(duration).toBeLessThan(10);
  });
  
  test('9x9数独选择应在 100ms 内完成', () => {
    const grid = create9x9Grid();
    const solution = create9x9Solution();
    const selector = new IntelligentCellSelector();
    
    const start = performance.now();
    selector.selectBestCell(grid, solution);
    const duration = performance.now() - start;
    
    expect(duration).toBeLessThan(100);
  });
  
  test('候选数缓存应提升性能', () => {
    const grid = create9x9Grid();
    const solution = create9x9Solution();
    
    // 无缓存
    const selectorNoCache = new IntelligentCellSelector({
      enableCache: false
    });
    const startNoCache = performance.now();
    selectorNoCache.selectBestCell(grid, solution);
    const durationNoCache = performance.now() - startNoCache;
    
    // 有缓存
    const selectorWithCache = new IntelligentCellSelector({
      enableCache: true
    });
    const startWithCache = performance.now();
    selectorWithCache.selectBestCell(grid, solution);
    const durationWithCache = performance.now() - startWithCache;
    
    expect(durationWithCache).toBeLessThan(durationNoCache);
  });
});
```

### 9.4 兼容性测试

```typescript
describe('与现有系统兼容性', () => {
  test('TwoStepGuideController 集成后应正常工作', () => {
    // 模拟真实场景
    const controller = new TwoStepGuideController(/* ... */);
    controller.startGuide();
    
    // 验证引导正常启动
    expect(controller.getCurrentState()).not.toBe(TwoStepGuideState.IDLE);
  });
  
  test('降级策略应在错误时生效', () => {
    // 模拟错误情况
    const grid = null; // 错误的输入
    const selector = new IntelligentCellSelector();
    
    // 应该不会崩溃，而是返回 null 或使用降级方案
    expect(() => {
      selector.selectBestCell(grid as any, createSolution());
    }).not.toThrow();
  });
});
```

---

## 10. 风险评估

### 10.1 技术风险

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|----------|
| 候选数计算错误 | 中 | 高 | • 详尽的单元测试<br>• 与已知解答对比验证 |
| 性能问题 | 低 | 中 | • 使用缓存<br>• 性能测试<br>• 位图优化 |
| 与现有系统冲突 | 中 | 高 | • 降级策略<br>• 渐进式集成<br>• A/B测试 |
| 边界情况处理 | 中 | 中 | • 完善错误处理<br>• 边界测试用例 |

### 10.2 业务风险

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|----------|
| 引导过于简单/难 | 中 | 中 | • 难度阈值可配置<br>• 多轮用户测试 |
| 教学价值不足 | 低 | 中 | • 提供推理说明<br>• 用户反馈收集 |
| 开发时间超期 | 中 | 低 | • 分阶段实施<br>• 核心功能优先 |

### 10.3 回滚计划

如果新系统出现问题，可以快速回滚：

**步骤1**：恢复原 `findFirstEmptyCell` 方法

```typescript
// 在 TwoStepGuideController 中添加配置开关
private useIntelligentSelector: boolean = true; // 可通过配置控制

private findBestCellForGuide(): ReasoningResult | null {
  // 如果禁用智能选择，直接使用降级方案
  if (!this.useIntelligentSelector) {
    return this.fallbackToFirstEmptyCell(
      this.gameStateManager.getCurrentGrid(),
      this.configLoader.getSolution(this.currentLevel)
    );
  }
  
  // 正常的智能选择逻辑
  // ...
}
```

**步骤2**：通过配置文件回滚

```json
// config.json
{
  "guide": {
    "useIntelligentSelector": false  // 禁用智能选择器
  }
}
```

**步骤3**：紧急回滚代码

```typescript
// 注释掉智能选择相关代码，恢复原实现
private findBestCellForGuide(): ReasoningResult | null {
  // 临时回滚：使用原始逻辑
  const grid = this.gameStateManager.getCurrentGrid();
  const solution = this.configLoader.getSolution(this.currentLevel);
  
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid.length; col++) {
      if (grid[row][col] === 0) {
        return {
          position: { row, col },
          value: solution[row][col],
          strategy: ReasoningStrategy.FALLBACK,
          reason: '回滚方案',
          difficulty: 10
        };
      }
    }
  }
  return null;
}
```

---

## 11. 附录

### 11.1 数独推理策略参考

#### 11.1.1 Naked Single（唯一候选数）

**示例**：
```
初始状态：
1 2 ? | ...
4 5 6 | ...
7 8 9 | ...

分析：
- 第1行已有：1, 2
- 第3列已有：6, 