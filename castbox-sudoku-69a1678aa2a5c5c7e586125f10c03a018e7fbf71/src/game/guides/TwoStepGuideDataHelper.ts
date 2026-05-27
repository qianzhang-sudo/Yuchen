/**
 * 两步式引导数据辅助工具
 * 
 * 负责查找和获取引导所需的数据
 */

import { CellPosition, GameLevel } from '../types/GameTypes';
import { SudokuBoard } from '../components/SudokuBoard';
import { IntelligentCellSelector } from '../logic/IntelligentCellSelector';
import { SudokuReasoning } from '../logic/SudokuReasoning';

export class TwoStepGuideDataHelper {
  /**
   * 查找最佳空格
   */
  static findBestEmptyCell(
    sudokuBoard: SudokuBoard,
    intelligentSelector: IntelligentCellSelector,
    currentLevel: GameLevel
  ): CellPosition | null {
    try {
      const grid = sudokuBoard.getCurrentGrid();
      const solution = this.getSolutionGrid(sudokuBoard);
      
      // 第一关特殊处理：首次引导固定到第二行第一列(row=1, col=0)
      if (currentLevel === GameLevel.LEVEL_1) {
        const boardType = sudokuBoard.getBoardType?.();
        if (boardType === '4x4') {
          // 检查(1,0)是否为空且可见
          const cellData = sudokuBoard.getCellData(1, 0);
          if (cellData && !cellData.isPreset && cellData.value === 0) {
            if (!sudokuBoard.isCellInteractive || sudokuBoard.isCellInteractive(1, 0)) {
              return { row: 1, col: 0 }; // 固定返回第二行第一列
            }
          }
        }
      }
      
      if (!grid || !solution) {
        return this.findFirstEmptyCellSimple(sudokuBoard);
      }
      
      // 使用智能选择器
      const result = intelligentSelector.selectBestCellForGuide(
        grid,
        solution,
        currentLevel
      );
      
      if (result && result.cell) {
        // 检查智能选择的单元格是否在可见区域内
        if (sudokuBoard.isCellInteractive && !sudokuBoard.isCellInteractive(result.cell.row, result.cell.col)) {
          // 不可见，使用降级方案查找可见区域的空格
          return this.findFirstEmptyCellSimple(sudokuBoard);
        }
        return result.cell;
      }
      
      // 降级方案：查找第一个空格
      return this.findFirstEmptyCellSimple(sudokuBoard);
      
    } catch (error) {
      console.warn('[TwoStepGuideController] 智能选择失败，使用降级方案', error);
      return this.findFirstEmptyCellSimple(sudokuBoard);
    }
  }
  
  /**
   * 简单查找第一个空格
   */
  static findFirstEmptyCellSimple(sudokuBoard: SudokuBoard): CellPosition | null {
    const grid = sudokuBoard.getCurrentGrid();
    if (!grid) return null;
    
    for (let row = 0; row < grid.length; row++) {
      for (let col = 0; col < grid[row].length; col++) {
        const cellData = sudokuBoard.getCellData(row, col);
        if (cellData && !cellData.isPreset && cellData.value === 0) {
          // 检查单元格是否在渐进式渲染的可见区域内
          if (sudokuBoard.isCellInteractive && !sudokuBoard.isCellInteractive(row, col)) {
            continue; // 跳过不可见/不可交互的单元格
          }
          return { row, col };
        }
      }
    }
    
    return null;
  }
  
  /**
   * 获取解答网格
   */
  static getSolutionGrid(sudokuBoard: SudokuBoard): number[][] | null {
    try {
      // 尝试从棋盘的答案数据获取
      const answerData = (sudokuBoard as any).answerData;
      if (answerData && Array.isArray(answerData)) {
        return answerData;
      }
      
      // 尝试从 initialData 获取答案
      const initialData = (sudokuBoard as any).initialData;
      if (initialData?.answer && Array.isArray(initialData.answer)) {
        return initialData.answer;
      }
      
      return null;
    } catch (error) {
      return null;
    }
  }
  
  /**
   * 获取正确答案
   */
  static getCorrectAnswer(sudokuBoard: SudokuBoard, row: number, col: number): number | null {
    try {
      const solution = this.getSolutionGrid(sudokuBoard);
      if (!solution || !solution[row] || solution[row][col] === undefined) {
        return null;
      }
      return solution[row][col];
    } catch (error) {
      return null;
    }
  }
}
