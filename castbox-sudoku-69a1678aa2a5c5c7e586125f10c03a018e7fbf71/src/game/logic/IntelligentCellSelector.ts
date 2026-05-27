/**
 * 智能空格选择器
 * 
 * 根据推理策略优先级选择最适合引导的空格：
 * 1. 优先选择 Naked Single（唯一候选数）
 * 2. 其次选择 Hidden Single（隐藏单一候选数）
 * 3. 再选择候选数最少的格子（2-3个候选数）
 * 4. 最后兜底方案：选择左上角第一个空格
 * 
 * @author 开发者
 * @date 2025-11-10
 * 
 * @example
 * 使用示例：
 * ```typescript
 * const reasoning = new SudokuReasoning();
 * const selector = new IntelligentCellSelector(reasoning);
 * 
 * const result = selector.selectBestCell(currentGrid, solutionGrid);
 * if (result) {
 *   console.log(`建议填入: (${result.position.row}, ${result.position.col}) = ${result.value}`);
 *   console.log(`推理策略: ${result.strategy}`);
 *   console.log(`推理依据: ${result.reason}`);
 * }
 * ```
 */

import {
  SudokuGrid,
  ReasoningResult,
  ReasoningStrategy,
  CandidateCache,
  CandidateInfo,
  IntelligentSelectorConfig
} from '../types/GameTypes';
import { SudokuReasoning } from './SudokuReasoning';
import { SudokuValidator } from './SudokuValidator';

/**
 * 智能空格选择器类
 */
export class IntelligentCellSelector {
  /** 推理引擎实例 */
  private reasoning: typeof SudokuReasoning;
  
  /** 配置参数 */
  private config: IntelligentSelectorConfig;
  
  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: IntelligentSelectorConfig = {
    preferTopLeft: true,
    enableCache: true,
    maxCandidatesThreshold: 5
  };

  /**
   * 构造函数
   * 
   * @param reasoning SudokuReasoning 实例
   * @param config 可选的配置参数
   */
  constructor(
    reasoning: typeof SudokuReasoning,
    config?: Partial<IntelligentSelectorConfig>
  ) {
    this.reasoning = reasoning;
    this.config = {
      ...IntelligentCellSelector.DEFAULT_CONFIG,
      ...config
    };
  }

  /**
   * 选择最适合引导的空格（核心方法）
   * 
   * 按照优先级选择：
   * 1. Naked Single（唯一候选数）
   * 2. Hidden Single（隐藏单一候选数）
   * 3. 候选数最少的格子（2-3个）
   * 4. 兜底方案：左上角第一个空格
   * 
   * @param grid 当前棋盘状态
   * @param solution 完整的答案（用于验证）
   * @returns 推理结果，如果没有空格则返回 null
   */
  public selectBestCell(
    grid: SudokuGrid,
    solution: SudokuGrid
  ): ReasoningResult | null {
    // 检查是否有空格
    const emptyCells = SudokuValidator.getEmptyCells(grid);
    if (emptyCells.length === 0) {
      return null;
    }

    // 计算候选数缓存（如果启用）
    const cache = this.config.enableCache 
      ? this.reasoning.calculateAllCandidates(grid)
      : undefined;

    // 策略1: 优先选择 Naked Single（唯一候选数）
    const nakedSingles = this.reasoning.findNakedSingles(grid, cache);
    if (nakedSingles.length > 0) {
      const result = this.selectTopLeftMost(nakedSingles);
      if (this.validateAnswer(result, solution)) {
        return result;
      }
    }

    // 策略2: 其次选择 Hidden Single（隐藏单一候选数）
    const hiddenSingles = this.reasoning.findHiddenSingles(grid, cache);
    if (hiddenSingles.length > 0) {
      // 优先选择行中的 Hidden Single（更容易理解）
      const rowSingles = hiddenSingles.filter(
        r => r.strategy === ReasoningStrategy.HIDDEN_SINGLE_ROW
      );
      
      if (rowSingles.length > 0) {
        const result = this.selectTopLeftMost(rowSingles);
        if (this.validateAnswer(result, solution)) {
          return result;
        }
      }
      
      // 否则选择所有 Hidden Single 中的第一个
      const result = this.selectTopLeftMost(hiddenSingles);
      if (this.validateAnswer(result, solution)) {
        return result;
      }
    }

    // 策略3: 选择候选数最少的格子
    const minCandidatesResult = this.selectByMinCandidates(grid, solution, cache);
    if (minCandidatesResult && this.validateAnswer(minCandidatesResult, solution)) {
      return minCandidatesResult;
    }

    // 策略4: 兜底方案 - 选择左上角第一个空格
    return this.fallbackSelect(grid, solution);
  }

  /**
   * 验证推理结果的答案是否正确
   * 
   * @param result 推理结果
   * @param solution 正确答案
   * @returns 是否正确
   */
  public validateAnswer(
    result: ReasoningResult,
    solution: SudokuGrid
  ): boolean {
    const { row, col } = result.position;
    return solution[row][col] === result.value;
  }

  /**
   * 选择候选数最少的格子
   * 
   * 优先选择2个候选数的格子，其次选择3个候选数的格子。
   * 相同候选数时，选择左上角的格子。
   * 
   * @param grid 当前棋盘状态
   * @param solution 完整的答案
   * @param cache 可选的候选数缓存
   * @returns 推理结果，如果没有合适的格子则返回 null
   */
  private selectByMinCandidates(
    grid: SudokuGrid,
    solution: SudokuGrid,
    cache?: CandidateCache
  ): ReasoningResult | null {
    const candidateCache = cache || this.reasoning.calculateAllCandidates(grid);
    
    // 收集所有候选数信息并按数量排序
    const cellsWithCandidates: CandidateInfo[] = Array.from(candidateCache.values())
      .filter(info => {
        // 过滤掉候选数为0的格子（不应该存在，但为了安全）
        // 过滤掉候选数超过阈值的格子（太难）
        return info.count > 0 && 
               (!this.config.maxCandidatesThreshold || 
                info.count <= this.config.maxCandidatesThreshold);
      })
      .sort((a, b) => {
        // 首先按候选数数量排序（升序）
        if (a.count !== b.count) {
          return a.count - b.count;
        }
        
        // 候选数相同时，按位置排序（左上优先）
        if (this.config.preferTopLeft) {
          if (a.position.row !== b.position.row) {
            return a.position.row - b.position.row;
          }
          return a.position.col - b.position.col;
        }
        
        return 0;
      });

    if (cellsWithCandidates.length === 0) {
      return null;
    }

    // 选择候选数最少的格子
    const best = cellsWithCandidates[0];
    const { row, col } = best.position;
    const correctValue = solution[row][col];

    return {
      position: best.position,
      value: correctValue,
      strategy: ReasoningStrategy.MIN_CANDIDATES,
      reason: this.generateMinCandidatesReason(best, correctValue),
      difficulty: 3 + best.count, // 动态难度：3 + 候选数数量
      candidates: best.candidates,
      relatedCells: SudokuValidator.getRelatedCells(grid, row, col)
    };
  }

  /**
   * 兜底选择方案
   * 
   * 选择左上角第一个空格，返回基本的推理结果。
   * 此方案用于所有策略都无法找到合适格子的情况。
   * 
   * @param grid 当前棋盘状态
   * @param solution 完整的答案
   * @returns 推理结果，如果没有空格则返回 null
   */
  private fallbackSelect(
    grid: SudokuGrid,
    solution: SudokuGrid
  ): ReasoningResult | null {
    const emptyCells = SudokuValidator.getEmptyCells(grid);
    
    if (emptyCells.length === 0) {
      return null;
    }

    // 选择第一个空格（已按左上优先排序）
    const position = emptyCells[0];
    const { row, col } = position;
    const correctValue = solution[row][col];

    return {
      position,
      value: correctValue,
      strategy: ReasoningStrategy.FALLBACK,
      reason: `第${row + 1}行第${col + 1}列可以填入数字${correctValue}。`,
      difficulty: 10, // 最高难度（因为没有明确的推理依据）
      candidates: this.reasoning.getCandidates(grid, row, col),
      relatedCells: SudokuValidator.getRelatedCells(grid, row, col)
    };
  }

  /**
   * 选择位置最靠前的结果（左上优先）
   * 
   * @param results 推理结果数组
   * @returns 位置最靠前的结果
   */
  private selectTopLeftMost(results: ReasoningResult[]): ReasoningResult {
    if (results.length === 0) {
      throw new Error('结果数组不能为空');
    }

    if (!this.config.preferTopLeft) {
      return results[0];
    }

    // 按行、列排序，选择左上角的格子
    return results.sort((a, b) => {
      if (a.position.row !== b.position.row) {
        return a.position.row - b.position.row;
      }
      return a.position.col - b.position.col;
    })[0];
  }

  /**
   * 生成最少候选数策略的推理说明
   * 
   * @param info 候选数信息
   * @param correctValue 正确的值
   * @returns 推理说明文本
   */
  private generateMinCandidatesReason(
    info: CandidateInfo,
    correctValue: number
  ): string {
    const { row, col } = info.position;
    const rowDisplay = row + 1;
    const colDisplay = col + 1;
    const candidatesStr = info.candidates.join('、');

    let reason = `第${rowDisplay}行第${colDisplay}列有${info.count}个候选数：${candidatesStr}。`;
    
    if (info.count === 2) {
      reason += '在这些候选数中，';
    } else {
      reason += '通过进一步分析，';
    }
    
    reason += `数字${correctValue}是正确答案。`;
    
    return reason;
  }
}