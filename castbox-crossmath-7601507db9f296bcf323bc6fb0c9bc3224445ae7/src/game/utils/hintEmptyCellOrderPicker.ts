import type { CrossmathBoard } from '../components/CrossmathBoard';
import type { GameGrid, HintEmptyCellOrders } from '../config/levelConfig';

function cellKey(row: number, col: number): string {
    return `${row},${col}`;
}

function unfilledFillableInGroup(
    board: CrossmathBoard,
    group: Array<{ row: number; col: number }>
): Array<{ row: number; col: number }> {
    return group.filter(({ row, col }) => {
        const g = board.getLevelGrid()[row]?.[col];
        const fillable = g === '0' || g === 0;
        return fillable && !board.isCellFilled(row, col);
    });
}

/**
 * 第一个与「当前仍空待填格」有交集的组下标
 */
export function resolveActiveTierIndex(board: CrossmathBoard, hintOrders: HintEmptyCellOrders): number {
    for (let i = 0; i < hintOrders.length; i++) {
        if (unfilledFillableInGroup(board, hintOrders[i]).length > 0) {
            return i;
        }
    }
    return -1;
}

/**
 * 未选格：当前组内与可填空格交集中均匀随机
 */
export function pickCellForNoneSelected(
    board: CrossmathBoard,
    hintOrders: HintEmptyCellOrders,
    random: () => number
): { row: number; col: number } {
    const tier = resolveActiveTierIndex(board, hintOrders);
    if (tier < 0) {
        throw new Error('【引导】hintEmptyCellOrders：没有任何一组与当前可填空格有交集');
    }
    const candidates = unfilledFillableInGroup(board, hintOrders[tier]);
    if (candidates.length === 0) {
        throw new Error('【引导】hintEmptyCellOrders：当前组内无可用待填格');
    }
    const idx = Math.floor(random() * candidates.length);
    return candidates[idx];
}

function parseSolutionNumber(value: GridCellLike): number | null {
    if (typeof value === 'number' && value > 0) {
        return value;
    }
    if (typeof value === 'string' && value !== '' && value !== '0' && !Number.isNaN(Number(value))) {
        const n = Number(value);
        return n > 0 ? n : null;
    }
    return null;
}

type GridCellLike = GameGrid[number][number];

function getCorrectCellsForNumber(
    board: CrossmathBoard,
    solution: GameGrid,
    number: number
): Array<{ row: number; col: number }> {
    const { rows, cols } = board.getGridSize();
    const cells: Array<{ row: number; col: number }> = [];
    const grid = board.getLevelGrid();

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const solVal = solution[row]?.[col];
            const n = parseSolutionNumber(solVal as GridCellLike);
            if (n !== number) {
                continue;
            }
            const orig = grid[row]?.[col];
            if (orig === '0' || orig === 0) {
                if (!board.isCellFilled(row, col)) {
                    cells.push({ row, col });
                }
            }
        }
    }
    return cells;
}

type ScoredCell = {
    row: number;
    col: number;
    minEmptyCount: number;
    emptyCount: { horizontal: number; vertical: number };
};

function scoreCellsForSmartPick(board: CrossmathBoard, cells: Array<{ row: number; col: number }>): ScoredCell[] {
    return cells.map(({ row, col }) => {
        const emptyCount = board.getEmptyCountInEquations(row, col);
        const validCounts: number[] = [];
        if (emptyCount.horizontal > 0) {
            validCounts.push(emptyCount.horizontal);
        }
        if (emptyCount.vertical > 0) {
            validCounts.push(emptyCount.vertical);
        }
        const minEmptyCount = validCounts.length > 0 ? Math.min(...validCounts) : 999;
        return { row, col, emptyCount, minEmptyCount };
    });
}

function sortCandidatesSmart(a: ScoredCell, b: ScoredCell): number {
    if (a.minEmptyCount !== b.minEmptyCount) {
        return a.minEmptyCount - b.minEmptyCount;
    }
    const totalA = a.emptyCount.horizontal + a.emptyCount.vertical;
    const totalB = b.emptyCount.horizontal + b.emptyCount.vertical;
    if (totalA !== totalB) {
        return totalA - totalB;
    }
    if (a.row !== b.row) {
        return a.row - b.row;
    }
    return a.col - b.col;
}

/**
 * 已选数字：第一个与 H 有交集的组，在交集中智能排序取最优；否则抛错
 */
export function pickCellForNumberSelected(
    board: CrossmathBoard,
    solution: GameGrid,
    hintOrders: HintEmptyCellOrders,
    selectedNumber: number
): { row: number; col: number } {
    const H = getCorrectCellsForNumber(board, solution, selectedNumber);
    if (H.length === 0) {
        throw new Error(`【引导】数字 ${selectedNumber} 无未填的正确目标格`);
    }

    const hSet = new Set(H.map(c => cellKey(c.row, c.col)));

    for (let k = 0; k < hintOrders.length; k++) {
        const group = hintOrders[k];
        const intersection = group.filter(({ row, col }) => hSet.has(cellKey(row, col)) && !board.isCellFilled(row, col));
        if (intersection.length === 0) {
            continue;
        }
        const scored = scoreCellsForSmartPick(board, intersection);
        let pool = scored.filter(c => c.emptyCount.horizontal === 1 || c.emptyCount.vertical === 1);
        if (pool.length === 0) {
            pool = scored;
        }
        pool.sort(sortCandidatesSmart);
        const best = pool[0];
        return { row: best.row, col: best.col };
    }

    throw new Error(`【引导】hint 分组与数字 ${selectedNumber} 的正确目标格无交集`);
}
