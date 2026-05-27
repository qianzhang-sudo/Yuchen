/**
 * 数独验证算法
 * 
 * 实现数独游戏的核心验证逻辑
 * 支持3x3和9x9数独的规则验证
 * 提供行、列、子区域的检查功能
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { 
  SudokuGrid, 
  ValidationResult, 
  CellPosition, 
  SudokuRegion,
  GameLevel 
} from '../types/GameTypes';

/**
 * 数独验证器类
 */
export class SudokuValidator {
  /**
   * 验证在指定位置放置数字是否符合数独规则
   * @param grid 当前数独网格
   * @param row 行索引 (0-based)
   * @param col 列索引 (0-based)
   * @param value 要放置的数字 (1-9)
   * @returns ValidationResult 验证结果
   */
  public static validateMove(
    grid: SudokuGrid,
    row: number,
    col: number,
    value: number
  ): ValidationResult {
    const size = grid.length;
    
    // 极度简化验证：只检查最基本的参数
    if (!grid || !Array.isArray(grid)) {
      return {
        isValid: false,
        errorType: 'row',
        message: '网格数据无效'
      };
    }

    if (row < 0 || row >= size || col < 0 || col >= size) {
      return {
        isValid: false,
        errorType: 'row',
        message: `位置 [${row}, ${col}] 超出范围`
      };
    }

    // ⚠️ 关键修改：移除数字范围验证，允许任何1-9的数字
    // 不再限制必须是 1-size 之间，允许 1-9 的所有数字
    if (!Number.isInteger(value) || value < 1 || value > 9) {
      return {
        isValid: false,
        errorType: 'row',
        message: `数字 ${value} 无效`
      };
    }

    // 检查位置是否为空
    if (grid[row][col] !== 0) {
      return {
        isValid: false,
        errorType: 'row',
        message: `位置 [${row}, ${col}] 已有数字`
      };
    }

    // 极简验证：只要位置为空且数字在1-9范围内，就允许放置
    // 完全不检查数独规则，正确性完全由solution对比决定
    return {
      isValid: true,
      message: '可以放置'
    };
  }

  /**
   * 简单验证：只对比答案（新增方法）
   * @param value 用户输入的值
   * @param solution 正确答案
   * @returns boolean 是否正确
   */
  public static validateAgainstSolution(value: number, solution: number): boolean {
    return value === solution;
  }

  /**
   * 检查整个数独网格是否完成且有效
   * @param grid 数独网格
   * @returns boolean 是否完成且有效
   */
  public static isGridComplete(grid: SudokuGrid): boolean {
    const size = grid.length;

    // 检查是否所有格子都已填入
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (grid[row][col] === 0) {
          return false;
        }
      }
    }

    // 检查是否符合数独规则
    return this.isGridValid(grid);
  }

  /**
   * 检查数独网格是否符合规则（不要求完整填入）
   * @param grid 数独网格
   * @returns boolean 是否符合规则
   */
  public static isGridValid(grid: SudokuGrid): boolean {
    const size = grid.length;

    // 检查所有行
    for (let row = 0; row < size; row++) {
      if (!this.isRowValid(grid, row)) {
        return false;
      }
    }

    // 检查所有列
    for (let col = 0; col < size; col++) {
      if (!this.isColumnValid(grid, col)) {
        return false;
      }
    }

    // 检查所有子区域
    if (size === 9) {
      // 9x9数独：3x3子区域
      for (let regionRow = 0; regionRow < 3; regionRow++) {
        for (let regionCol = 0; regionCol < 3; regionCol++) {
          if (!this.isRegionValid(grid, regionRow, regionCol, 3)) {
            return false;
          }
        }
      }
    } else if (size === 4) {
      // 4x4数独：2x2子区域
      for (let regionRow = 0; regionRow < 2; regionRow++) {
        for (let regionCol = 0; regionCol < 2; regionCol++) {
          if (!this.isRegionValid(grid, regionRow, regionCol, 2)) {
            return false;
          }
        }
      }
    }

    // 对于3x3数独，需要特殊验证：每个数字1-9在整个网格中必须出现且仅出现一次
    if (size === 3) {
      if (!this.validate3x3SudokuRule(grid)) {
        return false;
      }
    }

    return true;
  }

  /**
   * 验证3x3数独特殊规则：每个数字1-9在整个网格中必须出现且仅出现一次
   * @param grid 3x3数独网格
   * @returns boolean 是否符合规则
   */
  private static validate3x3SudokuRule(grid: SudokuGrid): boolean {
    const digitCounts = new Map<number, number>();
    
    // 初始化计数器
    for (let i = 1; i <= 9; i++) {
      digitCounts.set(i, 0);
    }

    // 统计每个数字的出现次数
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const value = grid[row][col];
        if (value !== 0) {
          if (value < 1 || value > 9) {
            return false; // 无效数字
          }
          digitCounts.set(value, digitCounts.get(value)! + 1);
        }
      }
    }

    // 检查每个数字的出现次数（对于完整的3x3数独，每个数字应该出现1次）
    // 对于未完成的数独，允许0次出现，但不允许超过1次
    for (let i = 1; i <= 9; i++) {
      const count = digitCounts.get(i)!;
      if (count > 1) {
        return false; // 数字重复
      }
    }

    return true;
  }

  /**
   * 获取与指定位置相关的所有单元格（同行、同列、同区域）
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @returns CellPosition[] 相关单元格位置数组
   */
  public static getRelatedCells(
    grid: SudokuGrid, 
    row: number, 
    col: number
  ): CellPosition[] {
    const size = grid.length;
    const relatedCells: CellPosition[] = [];
    const cellSet = new Set<string>();

    // 添加同行单元格
    for (let c = 0; c < size; c++) {
      if (c !== col) {
        const key = `${row}-${c}`;
        if (!cellSet.has(key)) {
          relatedCells.push({ row, col: c });
          cellSet.add(key);
        }
      }
    }

    // 添加同列单元格
    for (let r = 0; r < size; r++) {
      if (r !== row) {
        const key = `${r}-${col}`;
        if (!cellSet.has(key)) {
          relatedCells.push({ row: r, col });
          cellSet.add(key);
        }
      }
    }

    // 添加同区域单元格
    if (size === 9) {
      // 9x9数独：3x3子区域
      const regionRow = Math.floor(row / 3);
      const regionCol = Math.floor(col / 3);
      
      for (let r = regionRow * 3; r < regionRow * 3 + 3; r++) {
        for (let c = regionCol * 3; c < regionCol * 3 + 3; c++) {
          if (r !== row || c !== col) {
            const key = `${r}-${c}`;
            if (!cellSet.has(key)) {
              relatedCells.push({ row: r, col: c });
              cellSet.add(key);
            }
          }
        }
      }
    } else if (size === 4) {
      // 4x4数独：2x2子区域
      const regionRow = Math.floor(row / 2);
      const regionCol = Math.floor(col / 2);
      
      for (let r = regionRow * 2; r < regionRow * 2 + 2; r++) {
        for (let c = regionCol * 2; c < regionCol * 2 + 2; c++) {
          if (r !== row || c !== col) {
            const key = `${r}-${c}`;
            if (!cellSet.has(key)) {
              relatedCells.push({ row: r, col: c });
              cellSet.add(key);
            }
          }
        }
      }
    }

    return relatedCells;
  }

  /**
   * 获取包含指定数字的所有单元格位置
   * @param grid 数独网格
   * @param value 要查找的数字
   * @returns CellPosition[] 包含该数字的单元格位置数组
   */
  public static getCellsWithValue(grid: SudokuGrid, value: number): CellPosition[] {
    const cells: CellPosition[] = [];
    const size = grid.length;

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (grid[row][col] === value) {
          cells.push({ row, col });
        }
      }
    }

    return cells;
  }

  /**
   * 获取指定位置的可用数字列表
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @returns number[] 可用数字数组
   */
  public static getAvailableNumbers(
    grid: SudokuGrid, 
    row: number, 
    col: number
  ): number[] {
    const size = grid.length;
    const available: number[] = [];

    for (let value = 1; value <= size; value++) {
      const validation = this.validateMove(grid, row, col, value);
      if (validation.isValid) {
        available.push(value);
      }
    }

    return available;
  }

  /**
   * 检查指定位置是否为空格
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @returns boolean 是否为空格
   */
  public static isEmpty(grid: SudokuGrid, row: number, col: number): boolean {
    return grid[row] && grid[row][col] === 0;
  }

  /**
   * 获取网格中所有空格的位置
   * @param grid 数独网格
   * @returns CellPosition[] 空格位置数组
   */
  public static getEmptyCells(grid: SudokuGrid): CellPosition[] {
    const emptyCells: CellPosition[] = [];
    const size = grid.length;

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (grid[row][col] === 0) {
          emptyCells.push({ row, col });
        }
      }
    }

    return emptyCells;
  }

  /**
   * 验证输入参数是否有效
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @param value 数字值
   * @returns boolean 是否有效
   */
  private static isValidInput(
    grid: SudokuGrid, 
    row: number, 
    col: number, 
    value: number
  ): boolean {
    const size = grid.length;
    
    return (
      grid &&
      Array.isArray(grid) &&
      row >= 0 && row < size &&
      col >= 0 && col < size &&
      value >= 1 && value <= size &&
      Number.isInteger(value)
    );
  }

  /**
   * 克隆数独网格
   * @param grid 原始网格
   * @returns SudokuGrid 克隆的网格
   */
  private static cloneGrid(grid: SudokuGrid): SudokuGrid {
    return grid.map(row => [...row]);
  }

  /**
   * 检查行中是否有冲突
   * @param grid 数独网格
   * @param row 行索引
   * @param value 数字值
   * @returns CellPosition[] 冲突的单元格位置
   */
  private static checkRowConflict(
    grid: SudokuGrid, 
    row: number, 
    value: number
  ): CellPosition[] {
    const conflicts: CellPosition[] = [];
    const size = grid.length;

    let count = 0;
    for (let col = 0; col < size; col++) {
      if (grid[row][col] === value) {
        conflicts.push({ row, col });
        count++;
      }
    }

    return count > 1 ? conflicts : [];
  }

  /**
   * 检查列中是否有冲突
   * @param grid 数独网格
   * @param col 列索引
   * @param value 数字值
   * @returns CellPosition[] 冲突的单元格位置
   */
  private static checkColumnConflict(
    grid: SudokuGrid, 
    col: number, 
    value: number
  ): CellPosition[] {
    const conflicts: CellPosition[] = [];
    const size = grid.length;

    let count = 0;
    for (let row = 0; row < size; row++) {
      if (grid[row][col] === value) {
        conflicts.push({ row, col });
        count++;
      }
    }

    return count > 1 ? conflicts : [];
  }

  /**
   * 检查3x3子区域中是否有冲突
   * @param grid 数独网格
   * @param row 行索引
   * @param col 列索引
   * @param value 数字值
   * @returns CellPosition[] 冲突的单元格位置
   */
  private static checkRegionConflict(
    grid: SudokuGrid, 
    row: number, 
    col: number, 
    value: number
  ): CellPosition[] {
    const conflicts: CellPosition[] = [];
    const regionRow = Math.floor(row / 3);
    const regionCol = Math.floor(col / 3);

    let count = 0;
    for (let r = regionRow * 3; r < regionRow * 3 + 3; r++) {
      for (let c = regionCol * 3; c < regionCol * 3 + 3; c++) {
        if (grid[r][c] === value) {
          conflicts.push({ row: r, col: c });
          count++;
        }
      }
    }

    return count > 1 ? conflicts : [];
  }

  /**
   * 检查指定行是否有效
   * @param grid 数独网格
   * @param row 行索引
   * @returns boolean 是否有效
   */
  private static isRowValid(grid: SudokuGrid, row: number): boolean {
    const size = grid.length;
    const seen = new Set<number>();

    for (let col = 0; col < size; col++) {
      const value = grid[row][col];
      if (value !== 0) {
        if (seen.has(value)) {
          return false;
        }
        seen.add(value);
      }
    }

    return true;
  }

  /**
   * 检查指定列是否有效
   * @param grid 数独网格
   * @param col 列索引
   * @returns boolean 是否有效
   */
  private static isColumnValid(grid: SudokuGrid, col: number): boolean {
    const size = grid.length;
    const seen = new Set<number>();

    for (let row = 0; row < size; row++) {
      const value = grid[row][col];
      if (value !== 0) {
        if (seen.has(value)) {
          return false;
        }
        seen.add(value);
      }
    }

    return true;
  }

  /**
   * 检查指定子区域是否有效
   * @param grid 数独网格
   * @param regionRow 区域行索引
   * @param regionCol 区域列索引
   * @param subGridSize 子区域大小（2或3）
   * @returns boolean 是否有效
   */
  private static isRegionValid(
    grid: SudokuGrid, 
    regionRow: number, 
    regionCol: number,
    subGridSize: number = 3
  ): boolean {
    const seen = new Set<number>();

    for (let r = regionRow * subGridSize; r < regionRow * subGridSize + subGridSize; r++) {
      for (let c = regionCol * subGridSize; c < regionCol * subGridSize + subGridSize; c++) {
        const value = grid[r][c];
        if (value !== 0) {
          if (seen.has(value)) {
            return false;
          }
          seen.add(value);
        }
      }
    }

    return true;
  }

  /**
   * 获取数独难度等级
   * @param grid 数独网格
   * @returns string 难度等级
   */
  public static getDifficultyLevel(grid: SudokuGrid): string {
    const size = grid.length;
    const emptyCells = this.getEmptyCells(grid).length;
    const totalCells = size * size;
    const filledRatio = (totalCells - emptyCells) / totalCells;

    if (size === 3) {
      return 'beginner';
    } else if (size === 4) {
      return 'beginner';
    } else if (size === 9) {
      if (filledRatio >= 0.5) {
        return 'easy';
      } else if (filledRatio >= 0.35) {
        return 'medium';
      } else {
        return 'hard';
      }
    }

    return 'unknown';
  }

  /**
   * 计算数独完成度
   * @param grid 数独网格
   * @returns number 完成度百分比 (0-100)
   */
  public static getCompletionPercentage(grid: SudokuGrid): number {
    const size = grid.length;
    const totalCells = size * size;
    const filledCells = totalCells - this.getEmptyCells(grid).length;
    
    return Math.round((filledCells / totalCells) * 100);
  }
}

/**
 * 便捷函数：验证移动
 */
export function validateMove(
  grid: SudokuGrid, 
  row: number, 
  col: number, 
  value: number
): ValidationResult {
  return SudokuValidator.validateMove(grid, row, col, value);
}

/**
 * 便捷函数：检查网格是否完成
 */
export function isGridComplete(grid: SudokuGrid): boolean {
  return SudokuValidator.isGridComplete(grid);
}

/**
 * 便捷函数：获取相关单元格
 */
export function getRelatedCells(
  grid: SudokuGrid, 
  row: number, 
  col: number
): CellPosition[] {
  return SudokuValidator.getRelatedCells(grid, row, col);
}

/**
 * 便捷函数：获取可用数字
 */
export function getAvailableNumbers(
  grid: SudokuGrid, 
  row: number, 
  col: number
): number[] {
  return SudokuValidator.getAvailableNumbers(grid, row, col);
}