/**
 * 随机谜题生成器
 * 生成满足以下条件的随机谜题：
 * 1. 所有颜色尽量均匀分布，每个瓶子能装4层液体
 * 2. 最后的位置有3个空瓶，其他空瓶装满
 * 3. 保证每种颜色的层数是4的倍数
 * 4. 装满的瓶子不能是4层相同液体
 */

import { ColorIds } from '@/constants/palette';

type ColorId = typeof ColorIds[number];

/**
 * 生成随机谜题
 * @param rows 行数（默认3）
 * @param cols 列数（默认6）
 * @param emptyBottles 空瓶子数（默认3，放在最后）
 * @param maxLayers 每个瓶子最大层数（默认4）
 * @returns 谜题配置，格式为 string[][][]，第一维是行，第二维是列，第三维是颜色层
 */
export function generateRandomPuzzle(
  rows: number = 3,
  cols: number = 6,
  emptyBottles: number = 3,
  maxLayers: number = 4
): string[][][] {
  const totalBottles = rows * cols;
  const filledBottles = totalBottles - emptyBottles;
  const totalLayers = filledBottles * maxLayers;
  const numColors = ColorIds.length;
  
  // 计算每种颜色的层数（必须是4的倍数，尽量均匀分布）
  const layersPerColor = calculateColorDistribution(totalLayers, numColors);
  
  // 创建颜色数组，每个颜色重复对应层数
  const colorPool: ColorId[] = [];
  ColorIds.forEach((color, index) => {
    for (let i = 0; i < layersPerColor[index]; i++) {
      colorPool.push(color);
    }
  });
  
  // 打乱颜色数组
  shuffleArray(colorPool);
  
  // 将颜色分配到瓶子中
  // 所有装满的瓶子都必须是4层，且不能是4层相同颜色
  const bottles: string[][] = [];
  let colorIndex = 0;
  
  for (let i = 0; i < filledBottles; i++) {
    const bottle: string[] = [];
    
    // 每个瓶子必须装满4层
    const layers = maxLayers;
    
    // 检查接下来4个颜色是否相同
    const next4Colors = colorPool.slice(colorIndex, colorIndex + layers);
    const allSame = next4Colors.length === layers && new Set(next4Colors).size === 1;
    
    // 如果4个颜色相同，需要交换一个不同的颜色进来
    if (allSame && colorIndex + layers < colorPool.length) {
      // 从后面找一个不同的颜色
      for (let j = colorIndex + layers; j < colorPool.length; j++) {
        if (colorPool[j] !== next4Colors[0]) {
          // 交换颜色
          [colorPool[colorIndex], colorPool[j]] = [colorPool[j], colorPool[colorIndex]];
          break;
        }
      }
    }
    
    // 填充这个瓶子（4层）
    for (let j = 0; j < layers && colorIndex < colorPool.length; j++) {
      bottle.push(colorPool[colorIndex]);
      colorIndex++;
    }
    
    bottles.push(bottle);
  }
  
  // 打乱装满的瓶子顺序
  shuffleArray(bottles);
  
  // 转换为指定行数和列数的格式
  // 最后 emptyBottles 个位置（最后一行的最后 emptyBottles 列）必须是空瓶
  const puzzle: string[][][] = [];
  let bottleIndex = 0;
  
  for (let row = 0; row < rows; row++) {
    const rowBottles: string[][] = [];
    for (let col = 0; col < cols; col++) {
      // 检查是否是最后 emptyBottles 个位置（最后一行的最后 emptyBottles 列）
      const isLastPositions = row === rows - 1 && col >= cols - emptyBottles;
      
      if (isLastPositions) {
        // 最后 emptyBottles 个位置必须是空瓶
        rowBottles.push([]);
      } else {
        // 其他位置使用装满的瓶子
        rowBottles.push(bottles[bottleIndex] || []);
        bottleIndex++;
      }
    }
    puzzle.push(rowBottles);
  }
  
  return puzzle;
}

/**
 * 计算每种颜色的层数分布（必须是4的倍数，尽量均匀）
 */
function calculateColorDistribution(totalLayers: number, numColors: number): number[] {
  // 确保总数是4的倍数
  const roundedTotal = Math.floor(totalLayers / 4) * 4;
  
  // 计算每个颜色的基础层数（向下取整到4的倍数）
  const baseLayersPerColor = Math.floor(roundedTotal / numColors / 4) * 4;
  
  // 计算剩余层数
  const remainingLayers = roundedTotal - baseLayersPerColor * numColors;
  
  // 初始化分布数组
  const distribution: number[] = new Array(numColors).fill(baseLayersPerColor);
  
  // 将剩余层数分配给颜色（每次分配4层，确保是4的倍数）
  let remaining = remainingLayers;
  while (remaining >= 4) {
    const randomIndex = Math.floor(Math.random() * numColors);
    distribution[randomIndex] += 4;
    remaining -= 4;
  }
  
  return distribution;
}

/**
 * Fisher-Yates 洗牌算法
 */
function shuffleArray<T>(array: T[]): void {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}
