/**
 * 数独推理引擎
 * 
 * 提供数独推理相关的核心算法：
 * - 候选数计算：基于数独规则准确计算每个空格可以填入的数字
 * - 唯一候选数检测：检测只有一个候选数的空格（Naked Single）
 * - 推理说明生成：生成易于理解的推理依据文本
 * 
 * @author 开发者
 * @date 2025-11-10
 */

import { 
  SudokuGrid, 
  CellPosition, 
  ReasoningResult,
  ReasoningStrategy,
  CandidateInfo,
  CandidateCache
} from '../types/GameTypes';
import { SudokuValidator } from './SudokuValidator';

/**
 * 数独推理类
 * 
 * 实现智能数独推理引导系统的基础推理算法
 */
export class SudokuReasoning {
  /**
   * 创建缓存键
   * @param row 行索引
   * @param col 列索引
   * @returns 缓存键字符串
   */
  private static makeCacheKey(row: number, col: number): string {
    return `${row}-${col}`;
  }

  /**
   * 计算指定位置的候选数
   * 
   * 根据数独规则准确计算某个空格可以填入的所有数字。
   * 考虑以下约束：
   * - 行约束：同一行不能有重复数字
   * - 列约束：同一列不能有重复数字
   * - 区域约束（9x9）：同一3x3区域不能有重复数字
   * - 特殊规则（3x3）：每个数字1-9在整个棋盘只能出现一次
   * 
   * @param grid 数独网格
   * @param row 行索引 (0-based)
   * @param col 列索引 (0-based)
   * @returns 候选数数组，如果格子已填则返回空数组
   * 
   * @example
   * ```typescript
   * const grid = [[1, 0, 3], [0, 2, 0], [0, 0, 0]];
   * const candidates = SudokuReasoning.getCandidates(grid, 0, 1);
   * // 返回可能的候选数，例如 [4, 5, 6, 7, 8, 9]
   * ```
   */
  public static getCandidates(
    grid: SudokuGrid,
    row: number,
    col: number
  ): number[] {
    // 如果格子已有数字，没有候选数
    if (grid[row][col] !== 0) {
      return [];
    }

    const size = grid.length;
    const candidates = new Set<number>();
    
    // 初始化候选集合为所有可能数字
    for (let i = 1; i <= size; i++) {
      candidates.add(i);
    }

    // 排除同行已存在的数字
    for (let c = 0; c < size; c++) {
      if (grid[row][c] !== 0) {
        candidates.delete(grid[row][c]);
      }
    }

    // 排除同列已存在的数字
    for (let r = 0; r < size; r++) {
      if (grid[r][col] !== 0) {
        candidates.delete(grid[r][col]);
      }
    }

    // 对于9x9数独，排除同区域已存在的数字
    if (size === 9) {
      const regionRow = Math.floor(row / 3);
      const regionCol = Math.floor(col / 3);
      
      for (let r = regionRow * 3; r < regionRow * 3 + 3; r++) {
        for (let c = regionCol * 3; c < regionCol * 3 + 3; c++) {
          if (grid[r][c] !== 0) {
            candidates.delete(grid[r][c]);
          }
        }
      }
    }

    // 对于3x3数独，需要排除整个棋盘已有的数字（1-9每个只能出现一次）
    if (size === 3) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (grid[r][c] !== 0) {
            candidates.delete(grid[r][c]);
          }
        }
      }
    }

    // 转换为数组并排序
    return Array.from(candidates).sort((a, b) => a - b);
  }

  /**
   * 批量计算所有空格的候选数
   * 
   * 遍历整个数独网格，为每个空格计算候选数，并存储在缓存中。
   * 这样可以避免重复计算，提高性能。
   * 
   * @param grid 数独网格
   * @returns 候选数缓存 Map，键为 "row-col" 格式
   * 
   * @example
   * ```typescript
   * const grid = [[1, 0, 3], [0, 2, 0], [0, 0, 0]];
   * const cache = SudokuReasoning.calculateAllCandidates(grid);
   * const info = cache.get('0-1'); // 获取位置 (0,1) 的候选数信息
   * ```
   */
  public static calculateAllCandidates(grid: SudokuGrid): CandidateCache {
    const cache = new Map<string, CandidateInfo>();
    const emptyCells = SudokuValidator.getEmptyCells(grid);
    
    for (const cell of emptyCells) {
      const candidates = this.getCandidates(grid, cell.row, cell.col);
      const key = this.makeCacheKey(cell.row, cell.col);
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
   * 检测只有一个候选数的空格。这是最简单的推理策略。
   * 如果某个空格只有一个候选数，那么该数字就是唯一解。
   * 
   * **推理依据**：
   * - 该格子在考虑所有约束（行、列、区域）后，只剩下一个可能的数字
   * - 这是数独中最基础、最容易理解的推理方法
   * 
   * @param grid 数独网格
   * @param cache 可选的候选数缓存（提供缓存可提高性能）
   * @returns 推理结果数组，每个结果包含位置、数字、推理依据等信息
   * 
   * @example
   * ```typescript
   * const grid = [[1, 0, 3], [0, 2, 0], [0, 0, 0]];
   * const results = SudokuReasoning.findNakedSingles(grid);
   * // 返回所有只有一个候选数的格子信息
   * ```
   */
  public static findNakedSingles(
    grid: SudokuGrid,
    cache?: CandidateCache
  ): ReasoningResult[] {
    const results: ReasoningResult[] = [];
    
    // 如果没有提供缓存，计算所有候选数
    const candidateCache = cache || this.calculateAllCandidates(grid);
    
    // 遍历所有空格
    for (const info of candidateCache.values()) {
      // 如果只有一个候选数，这是 Naked Single
      if (info.count === 1) {
        const value = info.candidates[0];
        results.push({
          position: info.position,
          value,
          strategy: ReasoningStrategy.NAKED_SINGLE,
          reason: this.explainNakedSingle(info.position, value, grid),
          difficulty: 1, // 难度等级1（最简单）
          candidates: info.candidates,
          relatedCells: SudokuValidator.getRelatedCells(
            grid, 
            info.position.row, 
            info.position.col
          )
        });
      }
    }
    
    return results;
  }

  /**
   * 生成唯一候选数的推理说明
   * 
   * 为 Naked Single 推理生成详细的说明文本，帮助用户理解为什么这个格子只能填这个数字。
   * 说明会指出该数字是唯一候选数，以及它是如何被推导出来的。
   * 
   * @param position 格子位置
   * @param value 唯一候选数
   * @param grid 数独网格
   * @returns 推理说明文本
   * 
   * @example
   * ```typescript
   * const explanation = SudokuReasoning.explainNakedSingle(
   *   { row: 0, col: 1 }, 
   *   5, 
   *   grid
   * );
   * // 返回类似：
   * // "第1行第2列只能填入数字5。根据数独规则，考虑同行、同列和同区域的约束，这是该位置的唯一候选数。"
   * ```
   */
  public static explainNakedSingle(
    position: CellPosition,
    value: number,
    grid: SudokuGrid
  ): string {
    const size = grid.length;
    const rowDisplay = position.row + 1; // 转换为1-based显示
    const colDisplay = position.col + 1; // 转换为1-based显示

    // 基础说明
    let explanation = `第${rowDisplay}行第${colDisplay}列只能填入数字${value}。`;
    
    // 分析约束来源
    const constraints: string[] = [];
    
    // 检查同行约束
    const rowNumbers = new Set<number>();
    for (let c = 0; c < size; c++) {
      if (grid[position.row][c] !== 0) {
        rowNumbers.add(grid[position.row][c]);
      }
    }
    if (rowNumbers.size > 0) {
      constraints.push('同行');
    }
    
    // 检查同列约束
    const colNumbers = new Set<number>();
    for (let r = 0; r < size; r++) {
      if (grid[r][position.col] !== 0) {
        colNumbers.add(grid[r][position.col]);
      }
    }
    if (colNumbers.size > 0) {
      constraints.push('同列');
    }
    
    // 对于9x9，检查同区域约束
    if (size === 9) {
      const regionRow = Math.floor(position.row / 3);
      const regionCol = Math.floor(position.col / 3);
      const regionNumbers = new Set<number>();
      
      for (let r = regionRow * 3; r < regionRow * 3 + 3; r++) {
        for (let c = regionCol * 3; c < regionCol * 3 + 3; c++) {
          if (grid[r][c] !== 0) {
            regionNumbers.add(grid[r][c]);
          }
        }
      }
      if (regionNumbers.size > 0) {
        constraints.push('同区域');
      }
    }
    
    // 构建完整说明
    if (constraints.length > 0) {
      explanation += `根据数独规则，考虑${constraints.join('、')}的约束，这是该位置的唯一候选数。`;
    } else {
      explanation += '根据数独规则，这是该位置的唯一候选数。';
    }
    
    return explanation;
  }

  /**
   * 获取推理依据的详细描述
   *
   * 根据推理结果的策略类型，生成更详细的推理描述。
   * 这个方法可以用于为用户提供更丰富的推理信息。
   *
   * @param result 推理结果
   * @returns 详细的推理描述
   */
  public static getReasoningExplanation(result: ReasoningResult): string {
    switch (result.strategy) {
      case ReasoningStrategy.NAKED_SINGLE:
        return `【唯一候选数】${result.reason}`;
      
      case ReasoningStrategy.HIDDEN_SINGLE_ROW:
        return `【行中隐藏单一候选数】${result.reason}`;
      
      case ReasoningStrategy.HIDDEN_SINGLE_COLUMN:
        return `【列中隐藏单一候选数】${result.reason}`;
      
      case ReasoningStrategy.HIDDEN_SINGLE_REGION:
        return `【区域中隐藏单一候选数】${result.reason}`;
      
      case ReasoningStrategy.MIN_CANDIDATES:
        return `【最少候选数策略】${result.reason}`;
      
      case ReasoningStrategy.FALLBACK:
        return `【默认选择】${result.reason}`;
      
      default:
        return result.reason;
    }
  }

  /**
   * 在指定行中查找隐藏单一候选数（Hidden Single）
   *
   * 对于每个数字1-size，检查它在该行中是否只能填入唯一一个位置。
   * 即使该位置有多个候选数，如果某个数字在该行只能填在这个位置，
   * 那么该位置就必须填入这个数字。
   *
   * @param grid 数独网格
   * @param row 行索引 (0-based)
   * @param cache 可选的候选数缓存
   * @returns 该行中找到的隐藏单一候选数结果数组
   * @private
   */
  private static findHiddenSingleInRow(
    grid: SudokuGrid,
    row: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    const results: ReasoningResult[] = [];
    const size = grid.length;
    const candidateCache = cache || this.calculateAllCandidates(grid);
    
    // 对每个数字1-size检查
    for (let value = 1; value <= size; value++) {
      const possiblePositions: number[] = [];
      
      // 查找该数字在该行的可能位置
      for (let col = 0; col < size; col++) {
        if (grid[row][col] === 0) { // 空格
          const key = this.makeCacheKey(row, col);
          const info = candidateCache.get(key);
          
          if (info && info.candidates.includes(value)) {
            possiblePositions.push(col);
          }
        }
      }
      
      // 如果只有一个可能位置，这是隐藏单一候选数
      if (possiblePositions.length === 1) {
        const col = possiblePositions[0];
        const position = { row, col };
        const key = this.makeCacheKey(row, col);
        const info = candidateCache.get(key);
        
        results.push({
          position,
          value,
          strategy: ReasoningStrategy.HIDDEN_SINGLE_ROW,
          reason: this.explainHiddenSingle(position, value, 'row'),
          difficulty: 2, // 难度等级2
          candidates: info?.candidates,
          relatedCells: SudokuValidator.getRelatedCells(grid, row, col)
        });
      }
    }
    
    return results;
  }

  /**
   * 在指定列中查找隐藏单一候选数（Hidden Single）
   *
   * 对于每个数字1-size，检查它在该列中是否只能填入唯一一个位置。
   * 即使该位置有多个候选数，如果某个数字在该列只能填在这个位置，
   * 那么该位置就必须填入这个数字。
   *
   * @param grid 数独网格
   * @param col 列索引 (0-based)
   * @param cache 可选的候选数缓存
   * @returns 该列中找到的隐藏单一候选数结果数组
   * @private
   */
  private static findHiddenSingleInColumn(
    grid: SudokuGrid,
    col: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    const results: ReasoningResult[] = [];
    const size = grid.length;
    const candidateCache = cache || this.calculateAllCandidates(grid);
    
    // 对每个数字1-size检查
    for (let value = 1; value <= size; value++) {
      const possiblePositions: number[] = [];
      
      // 查找该数字在该列的可能位置
      for (let row = 0; row < size; row++) {
        if (grid[row][col] === 0) { // 空格
          const key = this.makeCacheKey(row, col);
          const info = candidateCache.get(key);
          
          if (info && info.candidates.includes(value)) {
            possiblePositions.push(row);
          }
        }
      }
      
      // 如果只有一个可能位置，这是隐藏单一候选数
      if (possiblePositions.length === 1) {
        const row = possiblePositions[0];
        const position = { row, col };
        const key = this.makeCacheKey(row, col);
        const info = candidateCache.get(key);
        
        results.push({
          position,
          value,
          strategy: ReasoningStrategy.HIDDEN_SINGLE_COLUMN,
          reason: this.explainHiddenSingle(position, value, 'column'),
          difficulty: 2, // 难度等级2
          candidates: info?.candidates,
          relatedCells: SudokuValidator.getRelatedCells(grid, row, col)
        });
      }
    }
    
    return results;
  }

  /**
   * 在指定3x3区域中查找隐藏单一候选数（Hidden Single）
   *
   * 仅适用于9x9数独。对于每个数字1-9，检查它在该3x3区域中
   * 是否只能填入唯一一个位置。
   *
   * @param grid 数独网格（必须是9x9）
   * @param regionRow 区域行索引 (0-2)
   * @param regionCol 区域列索引 (0-2)
   * @param cache 可选的候选数缓存
   * @returns 该区域中找到的隐藏单一候选数结果数组
   * @private
   */
  private static findHiddenSingleInRegion(
    grid: SudokuGrid,
    regionRow: number,
    regionCol: number,
    cache?: CandidateCache
  ): ReasoningResult[] {
    const results: ReasoningResult[] = [];
    const size = grid.length;
    
    // 只适用于9x9数独
    if (size !== 9) {
      return results;
    }
    
    const candidateCache = cache || this.calculateAllCandidates(grid);
    
    // 对每个数字1-9检查
    for (let value = 1; value <= 9; value++) {
      const possiblePositions: CellPosition[] = [];
      
      // 遍历该3x3区域的所有格子
      for (let r = regionRow * 3; r < regionRow * 3 + 3; r++) {
        for (let c = regionCol * 3; c < regionCol * 3 + 3; c++) {
          if (grid[r][c] === 0) { // 空格
            const key = this.makeCacheKey(r, c);
            const info = candidateCache.get(key);
            
            if (info && info.candidates.includes(value)) {
              possiblePositions.push({ row: r, col: c });
            }
          }
        }
      }
      
      // 如果只有一个可能位置，这是隐藏单一候选数
      if (possiblePositions.length === 1) {
        const position = possiblePositions[0];
        const key = this.makeCacheKey(position.row, position.col);
        const info = candidateCache.get(key);
        
        results.push({
          position,
          value,
          strategy: ReasoningStrategy.HIDDEN_SINGLE_REGION,
          reason: this.explainHiddenSingle(position, value, 'box'),
          difficulty: 2, // 难度等级2
          candidates: info?.candidates,
          relatedCells: SudokuValidator.getRelatedCells(
            grid,
            position.row,
            position.col
          )
        });
      }
    }
    
    return results;
  }

  /**
   * 查找所有隐藏单一候选数（Hidden Single）
   *
   * 在某个区域（行、列或3x3宫）中，如果某个数字只能填入唯一一个位置，
   * 即使该位置有多个候选数，也必须填入该数字。
   *
   * **推理策略**：
   * - 检查每一行：某数字在该行是否只有一个位置可以填
   * - 检查每一列：某数字在该列是否只有一个位置可以填
   * - 检查每个3x3区域（仅9x9）：某数字在该区域是否只有一个位置可以填
   *
   * **优先级**：难度等级2，次于Naked Single
   *
   * @param grid 数独网格
   * @param cache 可选的候选数缓存（提供缓存可提高性能）
   * @returns 推理结果数组，每个结果包含位置、数字、推理依据等信息
   *
   * @example
   * ```typescript
   * const grid = [[1, 0, 3], [0, 2, 0], [0, 0, 0]];
   * const results = SudokuReasoning.findHiddenSingles(grid);
   * // 返回所有隐藏单一候选数的格子信息
   * ```
   */
  public static findHiddenSingles(
    grid: SudokuGrid,
    cache?: CandidateCache
  ): ReasoningResult[] {
    const results: ReasoningResult[] = [];
    const size = grid.length;
    const candidateCache = cache || this.calculateAllCandidates(grid);
    
    // 用于去重的Set（同一个格子可能在不同区域都是Hidden Single）
    const foundCells = new Set<string>();
    
    // 检查所有行
    for (let row = 0; row < size; row++) {
      const rowResults = this.findHiddenSingleInRow(grid, row, candidateCache);
      for (const result of rowResults) {
        const key = this.makeCacheKey(result.position.row, result.position.col);
        if (!foundCells.has(key)) {
          foundCells.add(key);
          results.push(result);
        }
      }
    }
    
    // 检查所有列
    for (let col = 0; col < size; col++) {
      const colResults = this.findHiddenSingleInColumn(grid, col, candidateCache);
      for (const result of colResults) {
        const key = this.makeCacheKey(result.position.row, result.position.col);
        if (!foundCells.has(key)) {
          foundCells.add(key);
          results.push(result);
        }
      }
    }
    
    // 对于9x9数独，检查所有3x3区域
    if (size === 9) {
      for (let regionRow = 0; regionRow < 3; regionRow++) {
        for (let regionCol = 0; regionCol < 3; regionCol++) {
          const regionResults = this.findHiddenSingleInRegion(
            grid,
            regionRow,
            regionCol,
            candidateCache
          );
          for (const result of regionResults) {
            const key = this.makeCacheKey(result.position.row, result.position.col);
            if (!foundCells.has(key)) {
              foundCells.add(key);
              results.push(result);
            }
          }
        }
      }
    }
    
    return results;
  }

  /**
   * 生成隐藏单一候选数的推理说明
   *
   * 为 Hidden Single 推理生成详细的中文说明文本，帮助用户理解
   * 为什么某个数字在某个区域只能填在这个位置。
   *
   * @param cell 格子位置
   * @param number 要填入的数字
   * @param region 在哪个区域是唯一的 ('row' | 'column' | 'box')
   * @returns 推理说明文本
   *
   * @example
   * ```typescript
   * // 行示例
   * const explanation = SudokuReasoning.explainHiddenSingle(
   *   { row: 2, col: 1 },
   *   5,
   *   'row'
   * );
   * // 返回："数字5在第3行只能填入第2列的位置，因为该行其他空格都已被排除。"
   *
   * // 列示例
   * const explanation = SudokuReasoning.explainHiddenSingle(
   *   { row: 4, col: 0 },
   *   7,
   *   'column'
   * );
   * // 返回："数字7在第1列只能填入第5行的位置，因为该列其他空格都已被排除。"
   *
   * // 区域示例
   * const explanation = SudokuReasoning.explainHiddenSingle(
   *   { row: 1, col: 2 },
   *   3,
   *   'box'
   * );
   * // 返回："数字3在左上角3x3区域内只能填入(2,3)位置，因为该区域其他空格都已被排除。"
   * ```
   */
  public static explainHiddenSingle(
    cell: CellPosition,
    number: number,
    region: 'row' | 'column' | 'box'
  ): string {
    const rowDisplay = cell.row + 1; // 转换为1-based显示
    const colDisplay = cell.col + 1; // 转换为1-based显示
    
    switch (region) {
      case 'row':
        return `数字${number}在第${rowDisplay}行只能填入第${colDisplay}列的位置，因为该行其他空格都已被排除。`;
      
      case 'column':
        return `数字${number}在第${colDisplay}列只能填入第${rowDisplay}行的位置，因为该列其他空格都已被排除。`;
      
      case 'box': {
        // 计算3x3区域的描述
        const regionRow = Math.floor(cell.row / 3);
        const regionCol = Math.floor(cell.col / 3);
        
        // 区域位置描述
        const regionNames = [
          ['左上角', '上方', '右上角'],
          ['左侧', '中央', '右侧'],
          ['左下角', '下方', '右下角']
        ];
        
        const regionName = regionNames[regionRow][regionCol];
        
        return `数字${number}在${regionName}3x3区域内只能填入(${rowDisplay},${colDisplay})位置，因为该区域其他空格都已被排除。`;
      }
      
      default:
        return `数字${number}只能填入第${rowDisplay}行第${colDisplay}列。`;
    }
  }
}