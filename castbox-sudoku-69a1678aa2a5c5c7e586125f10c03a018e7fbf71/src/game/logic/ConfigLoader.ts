/**
 * 配置加载器
 * 
 * 负责加载和解析游戏配置数据
 * 
 * @author 开发者
 * @date 2025-08-27
 */

import { GameConfig, LevelConfig, SudokuGrid, GameLevel, CellData, CellState } from '../types/GameTypes';
import { getConfig } from '../../utils/outputConfigLoader';

/**
 * 配置加载器类
 */
export class ConfigLoader {
  private static instance: ConfigLoader;
  private gameConfig: GameConfig | null = null;
  private isLoaded: boolean = false;

  /**
   * 获取单例实例
   */
  public static getInstance(): ConfigLoader {
    if (!ConfigLoader.instance) {
      ConfigLoader.instance = new ConfigLoader();
    }
    return ConfigLoader.instance;
  }

  /**
   * 私有构造函数，确保单例模式
   */
  private constructor() {}

  /**
   * 加载游戏配置
   */
  public async loadConfig(): Promise<GameConfig> {
    if (this.isLoaded && this.gameConfig) {
      return this.gameConfig;
    }

    try {
      // 使用 outputConfigLoader 获取配置（优先级：window.EMBEDDED_CONFIG > 静态导入）
      const configData = getConfig();
      if (!configData) {
        throw new Error('配置数据为空');
      }
      this.gameConfig = configData as GameConfig;
      this.isLoaded = true;
      console.log('[ConfigLoader] 配置加载成功，来源:',
        typeof window !== 'undefined' && (window as any).EMBEDDED_CONFIG ? 'window.EMBEDDED_CONFIG' : '静态导入');
      return this.gameConfig;
    } catch (error) {
      console.error('配置加载失败:', error);
      throw new Error('配置文件加载失败');
    }
  }

  /**
   * 获取已加载的配置
   */
  public getConfig(): GameConfig | null {
    return this.gameConfig;
  }

  /**
   * 获取指定关卡配置
   */
  public getLevelConfig(level: GameLevel): LevelConfig {
    if (!this.gameConfig) {
      throw new Error('配置尚未加载');
    }

    switch (level) {
      case GameLevel.LEVEL_1:
        return this.gameConfig.level1;
      case GameLevel.LEVEL_2:
        return this.gameConfig.level2;
      default:
        throw new Error(`无效的关卡编号: ${level}`);
    }
  }

  /**
   * 获取第一关配置
   */
  public getLevel1Config(): LevelConfig {
    return this.getLevelConfig(GameLevel.LEVEL_1);
  }

  /**
   * 获取第二关配置
   */
  public getLevel2Config(): LevelConfig {
    return this.getLevelConfig(GameLevel.LEVEL_2);
  }

  /**
   * 检查配置是否已加载
   */
  public isConfigLoaded(): boolean {
    return this.isLoaded && this.gameConfig !== null;
  }

  /**
   * 重新加载配置
   */
  public async reloadConfig(): Promise<GameConfig> {
    this.gameConfig = null;
    this.isLoaded = false;
    return this.loadConfig();
  }

  /**
   * 获取关卡的空格数量
   */
  public getEmptyCellCount(level: GameLevel): number {
    const levelConfig = this.getLevelConfig(level);
    let count = 0;

    for (const row of levelConfig.initialGrid) {
      for (const cell of row) {
        if (cell === 0) {
          count++;
        }
      }
    }

    return count;
  }

  /**
   * 获取关卡的预设数字数量
   */
  public getPresetCellCount(level: GameLevel): number {
    const levelConfig = this.getLevelConfig(level);
    const gridSize = levelConfig.initialGrid.length;
    const totalCells = gridSize * gridSize;
    const emptyCells = this.getEmptyCellCount(level);
    
    return totalCells - emptyCells;
  }

  /**
   * 获取关卡网格大小
   */
  public getGridSize(level: GameLevel): number {
    const levelConfig = this.getLevelConfig(level);
    return levelConfig.initialGrid.length;
  }

  /**
   * 检查指定位置是否为预设数字
   */
  public isPresetCell(level: GameLevel, row: number, col: number): boolean {
    const levelConfig = this.getLevelConfig(level);
    return levelConfig.initialGrid[row][col] !== 0;
  }

  /**
   * 获取指定位置的正确答案
   */
  public getCorrectAnswer(level: GameLevel, row: number, col: number): number {
    const levelConfig = this.getLevelConfig(level);
    return levelConfig.solution[row][col];
  }

  /**
   * 创建关卡的初始单元格数据数组
   */
  public createInitialCellData(level: GameLevel): CellData[][] {
    const levelConfig = this.getLevelConfig(level);
    const size = levelConfig.initialGrid.length;
    const cellData: CellData[][] = [];

    for (let row = 0; row < size; row++) {
      const rowData: CellData[] = [];
      for (let col = 0; col < size; col++) {
        const initialValue = levelConfig.initialGrid[row][col];
        const solutionValue = levelConfig.solution[row][col];
        const isPreset = initialValue !== 0;

        rowData.push({
          position: { row, col },
          value: initialValue,
          solution: solutionValue,
          state: isPreset ? CellState.PRESET : CellState.EMPTY,
          isPreset,
          highlightType: undefined
        });
      }
      cellData.push(rowData);
    }

    return cellData;
  }
}

/**
 * 导出单例实例
 */
export const configLoader = ConfigLoader.getInstance();

/**
 * 便捷函数：异步加载配置
 */
export async function loadGameConfig(): Promise<GameConfig> {
  return configLoader.loadConfig();
}

/**
 * 便捷函数：获取关卡配置
 */
export function getLevelConfig(level: GameLevel): LevelConfig {
  return configLoader.getLevelConfig(level);
}

/**
 * 便捷函数：检查配置是否已加载
 */
export function isConfigLoaded(): boolean {
  return configLoader.isConfigLoaded();
}