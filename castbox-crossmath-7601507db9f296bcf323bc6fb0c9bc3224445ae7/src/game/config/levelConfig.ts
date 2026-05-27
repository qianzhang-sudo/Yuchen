/**
 * CrossMath 关卡配置文件
 *
 * 配置规则：
 * - '' (空字符串): 不渲染格子（空白区域）
 * - '0' 或 0: 需要玩家填写的空格子
 * - 数字 (1-99): 预先填写的数字
 * - 运算符 ('+', '-', '×', '÷', '='): 数学运算符号
 */

import { getOutputConfigValueAsync } from '../../utils/outputConfigLoader';

export type GridCell = '' | '0' | string | number;
export type GameGrid = GridCell[][];

/** 引导用空格分组：每组为若干待填格坐标 */
export type HintEmptyCellOrders = Array<Array<{ row: number; col: number }>>;

export interface LevelData {
    id: string;
    difficulty: 'easy' | 'medium' | 'hard';
    grid: GameGrid;
    availableNumbers: number[];
    solution?: GameGrid;
    /** 引导手指选格优先级分组；缺省表示不启用基于分组的引导（由 TutorialManager 决定是否关闭引导） */
    hintEmptyCellOrders?: HintEmptyCellOrders;
}

/** 从 output-config 加载后的当前关卡（须先经 loadLevelConfig） */
let loadedLevel: LevelData | null = null;

/**
 * 转换运算符
 * 将配置文件中的安全字符转换为实际运算符
 * x -> ×, d -> ÷
 */
function normalizeOperators(grid: GameGrid): GameGrid {
    return grid.map(row =>
        row.map(cell => {
            if (cell === 'x') return '×';
            if (cell === 'd') return '÷';
            return cell;
        })
    );
}

function isFillableInGrid(grid: GameGrid, row: number, col: number): boolean {
    const cell = grid[row]?.[col];
    return cell === '0' || cell === 0;
}

/**
 * 将 JSON 中的 hintEmptyCellOrders 规范为 {row,col}[][]，并校验与 grid 一致。
 * @throws Error 越界、非待填格、空组等
 */
export function normalizeAndValidateHintEmptyCellOrders(
    raw: unknown,
    grid: GameGrid
): HintEmptyCellOrders {
    if (!Array.isArray(raw) || raw.length === 0) {
        throw new Error('【关卡配置】hintEmptyCellOrders 必须为非空数组');
    }

    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;

    const parseCell = (item: unknown): { row: number; col: number } => {
        if (Array.isArray(item) && item.length >= 2) {
            const row = Number(item[0]);
            const col = Number(item[1]);
            if (!Number.isInteger(row) || !Number.isInteger(col)) {
                throw new Error(`【关卡配置】hintEmptyCellOrders 非法坐标: ${JSON.stringify(item)}`);
            }
            return { row, col };
        }
        if (item && typeof item === 'object' && 'row' in item && 'col' in item) {
            const row = Number((item as { row: number }).row);
            const col = Number((item as { col: number }).col);
            if (!Number.isInteger(row) || !Number.isInteger(col)) {
                throw new Error(`【关卡配置】hintEmptyCellOrders 非法坐标对象: ${JSON.stringify(item)}`);
            }
            return { row, col };
        }
        throw new Error(`【关卡配置】hintEmptyCellOrders 单元格式须为 [row,col] 或 {row,col}，收到: ${JSON.stringify(item)}`);
    };

    const result: HintEmptyCellOrders = [];

    for (let gi = 0; gi < raw.length; gi++) {
        const group = raw[gi];
        if (!Array.isArray(group) || group.length === 0) {
            throw new Error(`【关卡配置】hintEmptyCellOrders[${gi}] 必须为非空数组`);
        }
        const normalizedGroup: { row: number; col: number }[] = [];

        for (const cell of group) {
            const { row, col } = parseCell(cell);
            if (row < 0 || col < 0 || row >= rows || col >= cols) {
                throw new Error(
                    `【关卡配置】hintEmptyCellOrders 坐标越界 [${row},${col}]，grid 为 ${rows}x${cols}`
                );
            }
            if (!isFillableInGrid(grid, row, col)) {
                throw new Error(
                    `【关卡配置】hintEmptyCellOrders 指向非待填格 [${row},${col}]，须为 grid 中 0/'0'`
                );
            }
            normalizedGroup.push({ row, col });
        }
        result.push(normalizedGroup);
    }

    return result;
}

/**
 * 从 output-config 的 `puzzle` 异步加载关卡；无内置后备，缺失或校验失败会抛错。
 */
export async function loadLevelConfig(): Promise<LevelData> {
    if (loadedLevel) {
        // #region agent log
        fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H1',location:'levelConfig.ts:loadLevelConfig',message:'cache-hit',data:{levelId:loadedLevel.id,gridRows:loadedLevel.grid.length,gridCols:loadedLevel.grid[0]?.length ?? 0},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        return loadedLevel;
    }
    try {
        const puzzleConfig = await getOutputConfigValueAsync<LevelData | undefined>('puzzle');
        // #region agent log
        fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H2',location:'levelConfig.ts:loadLevelConfig',message:'puzzle-fetched',data:{hasPuzzle:!!puzzleConfig,levelId:puzzleConfig?.id ?? null,gridRows:Array.isArray(puzzleConfig?.grid)?puzzleConfig?.grid.length:null,gridCols:Array.isArray(puzzleConfig?.grid)?(puzzleConfig?.grid?.[0]?.length ?? null):null,availableCount:Array.isArray(puzzleConfig?.availableNumbers)?puzzleConfig?.availableNumbers.length:null},timestamp:Date.now()})}).catch(()=>{});
        // #endregion

        if (!puzzleConfig || !Array.isArray(puzzleConfig.grid) || !Array.isArray(puzzleConfig.availableNumbers)) {
            throw new Error(
                '【关卡配置】output-config 中缺少有效的 puzzle（需包含 grid、availableNumbers 数组）'
            );
        }

        puzzleConfig.grid = normalizeOperators(puzzleConfig.grid);
        if (puzzleConfig.solution) {
            puzzleConfig.solution = normalizeOperators(puzzleConfig.solution);
        }

        if (puzzleConfig.hintEmptyCellOrders !== undefined && puzzleConfig.hintEmptyCellOrders !== null) {
            // #region agent log
            fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H3',location:'levelConfig.ts:loadLevelConfig',message:'hint-validate-start',data:{hintGroupCount:Array.isArray(puzzleConfig.hintEmptyCellOrders)?puzzleConfig.hintEmptyCellOrders.length:null},timestamp:Date.now()})}).catch(()=>{});
            // #endregion
            puzzleConfig.hintEmptyCellOrders = normalizeAndValidateHintEmptyCellOrders(
                puzzleConfig.hintEmptyCellOrders,
                puzzleConfig.grid
            );
        }

        loadedLevel = puzzleConfig as LevelData;
        // #region agent log
        fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H1',location:'levelConfig.ts:loadLevelConfig',message:'load-success',data:{levelId:loadedLevel.id,gridRows:loadedLevel.grid.length,gridCols:loadedLevel.grid[0]?.length ?? 0,hasSolution:!!loadedLevel.solution},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        return loadedLevel;
    } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7694/ingest/e647addd-e485-4bc5-8e7c-1b99d5a8e2b1',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'c10d74'},body:JSON.stringify({sessionId:'c10d74',runId:'check-load',hypothesisId:'H4',location:'levelConfig.ts:loadLevelConfig',message:'load-failed',data:{error:error instanceof Error?error.message:String(error)},timestamp:Date.now()})}).catch(()=>{});
        // #endregion
        throw error;
    }
}

/**
 * 获取当前关卡（须在 Preloader 中已成功执行 loadLevelConfig）
 */
export function getCurrentLevel(): LevelData {
    if (!loadedLevel) {
        throw new Error('【关卡配置】尚未加载：请先调用 loadLevelConfig()');
    }
    return loadedLevel;
}

/**
 * 按 id 取关（异步）；仅当已加载的 puzzle.id 匹配时返回
 */
export async function getLevel(id: string): Promise<LevelData | undefined> {
    const level = await loadLevelConfig();
    return level.id === id ? level : undefined;
}

/**
 * 按 id 取关（同步）；仅当已缓存且 id 匹配时返回
 */
export function getLevelSync(id: string): LevelData | undefined {
    return loadedLevel?.id === id ? loadedLevel : undefined;
}

// 验证答案是否正确
export function validateSolution(grid: GameGrid, solution: GameGrid): boolean {
    for (let row = 0; row < grid.length; row++) {
        for (let col = 0; col < grid[row].length; col++) {
            const cellValue = grid[row][col];
            const solutionValue = solution[row][col];

            // 只验证数字格子（0或'0'的位置）
            if ((cellValue === '0' || cellValue === 0) && solutionValue !== cellValue) {
                return false;
            }
        }
    }
    return true;
}

// 提取等式进行验证
export function extractEquations(grid: GameGrid): Array<{
    type: 'horizontal' | 'vertical';
    equation: string;
    isValid: boolean;
}> {
    const equations: Array<{
        type: 'horizontal' | 'vertical';
        equation: string;
        isValid: boolean;
    }> = [];

    // 提取横向等式
    for (let row = 0; row < grid.length; row++) {
        let equation = '';
        let hasEquals = false;

        for (let col = 0; col < grid[row].length; col++) {
            const cell = grid[row][col];

            if (cell !== '' && cell !== '0' && cell !== 0) {
                equation += cell;
                if (cell === '=') {
                    hasEquals = true;
                }
            } else if (cell === '0' || cell === 0) {
                // 如果遇到未填充的格子，重置
                if (hasEquals && equation.length > 2) {
                    equations.push({
                        type: 'horizontal',
                        equation,
                        isValid: false // 包含未填充格子的等式标记为无效
                    });
                }
                equation = '';
                hasEquals = false;
            } else if (cell === '' && equation.length > 0 && hasEquals) {
                // 遇到空格且已有完整等式
                equations.push({
                    type: 'horizontal',
                    equation,
                    isValid: validateEquation(equation)
                });
                equation = '';
                hasEquals = false;
            }
        }

        // 行末检查
        if (equation.length > 0 && hasEquals) {
            equations.push({
                type: 'horizontal',
                equation,
                isValid: validateEquation(equation)
            });
        }
    }

    // 提取纵向等式（类似逻辑）
    for (let col = 0; col < grid[0].length; col++) {
        let equation = '';
        let hasEquals = false;

        for (let row = 0; row < grid.length; row++) {
            const cell = grid[row][col];

            if (cell !== '' && cell !== '0' && cell !== 0) {
                equation += cell;
                if (cell === '=') {
                    hasEquals = true;
                }
            } else if (cell === '0' || cell === 0) {
                if (hasEquals && equation.length > 2) {
                    equations.push({
                        type: 'vertical',
                        equation,
                        isValid: false
                    });
                }
                equation = '';
                hasEquals = false;
            } else if (cell === '' && equation.length > 0 && hasEquals) {
                equations.push({
                    type: 'vertical',
                    equation,
                    isValid: validateEquation(equation)
                });
                equation = '';
                hasEquals = false;
            }
        }

        if (equation.length > 0 && hasEquals) {
            equations.push({
                type: 'vertical',
                equation,
                isValid: validateEquation(equation)
            });
        }
    }

    return equations;
}

// 验证单个等式
function validateEquation(equation: string): boolean {
    try {
        // 解析等式
        const parts = equation.split('=');
        if (parts.length !== 2) return false;

        const left = parts[0];
        const right = parseFloat(parts[1]);

        // 计算左侧表达式
        const result = evaluateExpression(left);

        // 比较结果
        return Math.abs(result - right) < 0.001;
    } catch {
        return false;
    }
}

// 计算表达式
function evaluateExpression(expr: string): number {
    // 替换运算符
    expr = expr.replace(/×/g, '*').replace(/÷/g, '/');

    // 简单的表达式求值（实际项目中应该使用更安全的方法）
    // 这里仅作为示例
    try {
        // 使用Function构造函数来避免eval
        return new Function('return ' + expr)();
    } catch {
        return NaN;
    }
}