/**
 * 棋盘计分计算器
 * 
 * 采用全量计分方式：每次填写后重新遍历整个棋盘计算总分
 * 分数完全由当前棋盘状态决定，不依赖历史追踪
 * 
 * @author 开发者
 * @date 2025-11-06
 */

import { SudokuGrid } from '../types/GameTypes';

/**
 * 详细计分信息
 */
export interface ScoreBreakdown {
    /** 玩家填写的格子数 */
    filledCells: number;
    /** 完成的行数 */
    completedRows: number;
    /** 完成的列数 */
    completedCols: number;
    /** 完成的3×3区域数 */
    completedBoxes: number;
    /** 格子得分 */
    cellScore: number;
    /** 行奖励 */
    rowBonus: number;
    /** 列奖励 */
    colBonus: number;
    /** 区域奖励 */
    boxBonus: number;
    /** 总分 */
    total: number;
}

/**
 * 棋盘计分配置
 */
export interface BoardScoringConfig {
    cellScore: number;
    rowBonus: number;
    colBonus: number;
    boxBonus: number;
}

/**
 * 棋盘计分计算器类
 * 
 * 提供静态方法用于计算棋盘得分和检测完成状态
 */
export class BoardScoreCalculator {
    /**
     * 根据当前棋盘状态计算总分
     * 
     * 采用全量计分方式：
     * 1. 统计玩家填写的正确格子数（排除初始格子）
     * 2. 统计完成的行数
     * 3. 统计完成的列数
     * 4. 统计完成的3×3区域数
     * 5. 计算总分 = 格子得分 + 行奖励 + 列奖励 + 区域奖励
     * 
     * @param grid 当前棋盘状态
     * @param solution 正确答案
     * @param initialGrid 初始棋盘（题目给定的数字）
     * @param config 计分配置
     * @returns 详细计分信息
     */
    public static calculateTotalScore(
        grid: SudokuGrid,
        solution: SudokuGrid,
        initialGrid: SudokuGrid,
        config: BoardScoringConfig
    ): ScoreBreakdown {
        const gridSize = grid.length;
        
        // 🔧 修复：正确计算boxSize和boxCount
        // 3x3数独：整个棋盘是1个3x3的box
        // 9x9数独：棋盘分为9个3x3的box（3行×3列）
        const boxSize = gridSize === 3 ? 3 : Math.sqrt(gridSize);
        const boxCount = gridSize === 3 ? 1 : Math.sqrt(gridSize);
        
        // 1. 统计玩家填写的正确格子数（排除初始格子）
        let filledCells = 0;
        for (let row = 0; row < gridSize; row++) {
            for (let col = 0; col < gridSize; col++) {
                const isInitial = initialGrid[row][col] !== 0;
                const isCorrect = grid[row][col] === solution[row][col] && grid[row][col] !== 0;
                
                if (!isInitial && isCorrect) {
                    filledCells++;
                }
            }
        }
        
        // 2. 统计完成的行数
        let completedRows = 0;
        for (let row = 0; row < gridSize; row++) {
            if (this.isRowComplete(grid, solution, row)) {
                completedRows++;
            }
        }
        
        // 3. 统计完成的列数
        let completedCols = 0;
        for (let col = 0; col < gridSize; col++) {
            if (this.isColComplete(grid, solution, col)) {
                completedCols++;
            }
        }
        
        // 4. 统计完成的3×3区域数
        let completedBoxes = 0;
        for (let boxRow = 0; boxRow < boxCount; boxRow++) {
            for (let boxCol = 0; boxCol < boxCount; boxCol++) {
                if (this.isBoxComplete(grid, solution, boxRow, boxCol, boxSize)) {
                    completedBoxes++;
                }
            }
        }
        
        // 5. 计算各项得分
        const cellScore = filledCells * config.cellScore;
        const rowBonus = completedRows * config.rowBonus;
        const colBonus = completedCols * config.colBonus;
        const boxBonus = completedBoxes * config.boxBonus;
        
        return {
            filledCells,
            completedRows,
            completedCols,
            completedBoxes,
            cellScore,
            rowBonus,
            colBonus,
            boxBonus,
            total: cellScore + rowBonus + colBonus + boxBonus
        };
    }

    /**
     * 检查指定行是否完成
     * 
     * @param grid 当前棋盘状态
     * @param solution 标准答案棋盘
     * @param rowIndex 行索引（0-based）
     * @returns 如果该行所有格子都已填写且与答案匹配则返回true
     */
    public static isRowComplete(grid: SudokuGrid, solution: SudokuGrid, rowIndex: number): boolean {
        if (!grid || !solution || rowIndex < 0 || rowIndex >= grid.length) {
            return false;
        }

        const gridSize = grid.length;
        const row = grid[rowIndex];
        const solutionRow = solution[rowIndex];

        // 检查该行的所有格子
        for (let col = 0; col < gridSize; col++) {
            // 检查是否已填写（非0）
            if (row[col] === 0) {
                return false;
            }
            // 检查是否与答案匹配
            if (row[col] !== solutionRow[col]) {
                return false;
            }
        }

        return true;
    }

    /**
     * 检查指定列是否完成
     * 
     * @param grid 当前棋盘状态
     * @param solution 标准答案棋盘
     * @param colIndex 列索引（0-based）
     * @returns 如果该列所有格子都已填写且与答案匹配则返回true
     */
    public static isColComplete(grid: SudokuGrid, solution: SudokuGrid, colIndex: number): boolean {
        if (!grid || !solution || colIndex < 0 || grid.length === 0 || colIndex >= grid[0].length) {
            return false;
        }

        const gridSize = grid.length;

        // 检查该列的所有格子
        for (let row = 0; row < gridSize; row++) {
            // 检查是否已填写（非0）
            if (grid[row][colIndex] === 0) {
                return false;
            }
            // 检查是否与答案匹配
            if (grid[row][colIndex] !== solution[row][colIndex]) {
                return false;
            }
        }

        return true;
    }

    /**
     * 检查指定区域是否完成
     * 
     * @param grid 当前棋盘状态
     * @param solution 标准答案棋盘
     * @param boxRow 区域行索引（0-based，对于3x3棋盘为0，对于9x9棋盘为0-2）
     * @param boxCol 区域列索引（0-based，对于3x3棋盘为0，对于9x9棋盘为0-2）
     * @returns 如果该区域所有格子都已填写且与答案匹配则返回true
     */
    public static isBoxComplete(grid: SudokuGrid, solution: SudokuGrid, boxRow: number, boxCol: number, boxSize?: number): boolean {
        if (!grid || !solution || grid.length === 0) {
            return false;
        }

        const gridSize = grid.length;
        // 🔧 修复：使用传入的boxSize，或根据gridSize计算
        const actualBoxSize = boxSize ?? (gridSize === 3 ? 3 : Math.sqrt(gridSize));
        const boxCount = gridSize === 3 ? 1 : Math.sqrt(gridSize);

        // 验证区域索引的有效性
        if (boxRow < 0 || boxRow >= boxCount || boxCol < 0 || boxCol >= boxCount) {
            return false;
        }

        // 计算区域的起始坐标
        const startRow = boxRow * actualBoxSize;
        const startCol = boxCol * actualBoxSize;

        // 检查该区域的所有格子
        for (let r = 0; r < actualBoxSize; r++) {
            for (let c = 0; c < actualBoxSize; c++) {
                const row = startRow + r;
                const col = startCol + c;

                // 检查是否已填写（非0）
                if (grid[row][col] === 0) {
                    return false;
                }
                // 检查是否与答案匹配
                if (grid[row][col] !== solution[row][col]) {
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * 获取单元格所属的区域索引（内部辅助方法）
     * 
     * @param row 单元格行索引
     * @param col 单元格列索引
     * @param boxSize 区域大小（3x3棋盘为1，9x9棋盘为3）
     * @returns 区域索引对象 { boxRow, boxCol }
     */
    private static getBoxIndices(row: number, col: number, boxSize: number): { boxRow: number; boxCol: number } {
        return {
            boxRow: Math.floor(row / boxSize),
            boxCol: Math.floor(col / boxSize)
        };
    }
}