# 数独游戏计分系统设计方案

## 1. 设计理念与目标

### 1.1 核心设计理念

数独游戏的计分系统旨在通过科学的分数机制和视觉反馈，激励玩家进行正确的数字填入，同时对错误操作进行适度惩罚，从而：
- **提升游戏参与度**：通过即时反馈让玩家感知自己的表现
- **引导正确行为**：奖励正确填入，抑制盲目尝试
- **增强成就感**：通过星级系统让玩家获得阶段性成就
- **优化用户体验**：分数变化与动画、音效紧密结合

### 1.2 设计目标

| 目标类型 | 具体目标 | 衡量指标 |
|---------|---------|---------|
| **用户体验** | 提供清晰的分数反馈 | 分数变化可视化延迟 < 200ms |
| **游戏平衡** | 鼓励思考而非试错 | 错误惩罚与正确奖励比例合理 |
| **视觉反馈** | 直观的星级展示 | 星级图标动画流畅度 ≥ 60fps |
| **技术性能** | 高效的分数计算 | 分数更新处理时间 < 10ms |
| **可配置性** | 灵活的参数调整 | 支持运行时配置更新 |

---

## 2. 计分规则设计

### 2.1 基础计分规则

```typescript
// 基础分数配置
const SCORE_RULES = {
  CORRECT_PLACEMENT: +10,  // 正确填入加分
  WRONG_PLACEMENT: -5,     // 错误填入扣分
  MIN_SCORE: 0,           // 最低分数（不允许负分）
  INITIAL_SCORE: 0        // 初始分数
};
```

**规则说明：**
1. **正确填入奖励**：每次正确填入数字获得 10 分
2. **错误填入惩罚**：每次错误填入扣除 5 分
3. **分数下限**：分数不会低于 0，确保玩家体验不会过于负面
4. **初始分数**：游戏开始时分数为 0

### 2.2 星级评定系统

星级系统根据玩家的最终得分进行评定，提供阶段性成就激励：

```typescript
// 星级阈值配置
const STAR_THRESHOLDS = {
  ONE_STAR: 0,      // 1星：完成即可
  TWO_STARS: 30,    // 2星：得分 ≥ 30
  THREE_STARS: 50   // 3星：得分 ≥ 50（接近完美）
};
```

**星级计算逻辑：**

| 最终得分 | 星级 | 说明 |
|---------|------|------|
| 0 - 29 | ⭐ | 基础完成 |
| 30 - 49 | ⭐⭐ | 良好表现 |
| 50+ | ⭐⭐⭐ | 完美通关 |

**星级设计考量：**
- **第一关**（3×3）：6个空格，满分60分
  - 全对：60分 → 3星
  - 1次错误：55分 → 3星
  - 2次错误：50分 → 3星
  - 3-6次错误：30-45分 → 2星

- **第二关**（9×9）：预留更大评分空间

### 2.3 点击次数限制

为平衡游戏节奏和用户留存，设置点击次数上限：

```typescript
const CLICK_LIMIT = {
  MAX_CLICKS: 35,           // 最大点击次数
  WARNING_THRESHOLD: 30,    // 警告阈值
  CRITICAL_THRESHOLD: 33    // 临界阈值
};
```

**点击计数机制：**
1. 每次点击数字面板选择数字，计数 +1
2. 达到35次点击后触发自动跳转
3. 在30次、33次点击时可选显示提醒

---

## 3. 分数管理逻辑

### 3.1 分数状态管理

使用集中式状态管理器 [`GameStateManager`](../src/game/logic/GameState.ts) 管理分数：

```typescript
interface GameState {
  score: number;              // 当前分数
  clickCount: number;         // 点击计数
  stars: number;              // 当前星级
  correctPlacements: number;  // 正确填入次数
  wrongPlacements: number;    // 错误填入次数
}
```

### 3.2 分数更新流程

```mermaid
graph TD
    A[玩家填入数字] --> B{验证数字}
    B -->|正确| C[加10分]
    B -->|错误| D[扣5分]
    C --> E[更新GameState]
    D --> E
    E --> F[触发SCORE_UPDATE事件]
    F --> G[更新UI显示]
    F --> H[播放动画]
    F --> I[播放音效]
    G --> J[检查星级变化]
    H --> J
    I --> J
    J --> K{是否完成?}
    K -->|是| L[计算最终星级]
    K -->|否| M[继续游戏]
```

### 3.3 核心实现代码

```typescript
/**
 * 更新分数
 * @param points 分数变化（正数加分，负数扣分）
 * @param reason 分数变化原因
 */
public updateScore(points: number, reason: string = ''): void {
  const oldScore = this.gameState.score;
  const newScore = Math.max(0, oldScore + points);

  this.updateState({
    score: newScore
  });

  this.emitGameEvent(GameEventType.SCORE_UPDATE, {
    oldScore,
    newScore,
    points,
    reason,
    timestamp: this.gameState.currentTime
  });
}

/**
 * 处理正确放置
 */
public handleCorrectPlacement(position: CellPosition, value: number): void {
  this.updateScore(this.scoreConfig.correctScore, 'correct_placement');
  this.incrementClickCount();
  this.updateState({
    correctPlacements: this.gameState.correctPlacements + 1
  });
}

/**
 * 处理错误放置
 */
public handleWrongPlacement(position: CellPosition, value: number): void {
  this.updateScore(-Math.abs(this.scoreConfig.errorScore), 'wrong_placement');
  this.incrementClickCount();
  this.updateState({
    wrongPlacements: this.gameState.wrongPlacements + 1
  });
}
```

### 3.4 事件系统集成

分数更新通过事件系统通知相关组件：

```typescript
enum GameEventType {
  SCORE_UPDATE = 'score:update',
  STAR_CHANGE = 'score:star_change',
  CLICK_COUNT_UPDATE = 'score:click_count',
  CLICK_LIMIT_WARNING = 'score:click_warning'
}

interface ScoreUpdateEvent {
  oldScore: number;
  newScore: number;
  points: number;
  reason: string;
  timestamp: number;
}
```

---

## 4. UI显示方案

### 4.1 星星计分板设计

**视觉元素：**
- **位置**：
  - 竖屏：(455, 415)
  - 横屏：(1950, 410)
- **尺寸**：
  - 竖屏：170×75
  - 横屏：120×56
- **素材**：[`yellow-star.png`](../src/assets/images/ui/yellow-star.png)

**显示逻辑：**
```typescript
class ScoreDisplay {
  private starIcons: Phaser.GameObjects.Image[];
  
  updateStars(currentScore: number, config: ScoreConfig): void {
    const stars = this.calculateStars(currentScore, config.starThresholds);
    
    this.starIcons.forEach((star, index) => {
      if (index < stars) {
        star.setAlpha(1.0);  // 激活的星星
        star.setTint(0xFFD700);  // 金色
      } else {
        star.setAlpha(0.3);  // 未激活的星星
        star.setTint(0x808080);  // 灰色
      }
    });
  }
}
```

### 4.2 分数动画效果

**计分板缩放动画：**
```typescript
// 分数更新时的弹性缩放动画
private animateScoreUpdate(): void {
  this.scene.tweens.add({
    targets: this.scoreBoard,
    scaleX: 1.2,
    scaleY: 1.2,
    duration: 500,
    ease: 'Back.easeOut',
    yoyo: true,
    onComplete: () => {
      this.scoreBoard.setScale(1.0);
    }
  });
}
```

**时间线：**
1. **0ms**：检测到分数变化
2. **0-500ms**：缩放至 1.2 倍（Back.easeOut）
3. **500-1000ms**：缩放回 1.0 倍
4. **1000ms**：动画完成

### 4.3 分数变化提示

**加分提示（+10）：**
```typescript
private showScorePopup(points: number, position: { x: number, y: number }): void {
  const text = this.scene.add.text(position.x, position.y, `+${points}`, {
    fontSize: '32px',
    color: '#4CAF50',
    fontStyle: 'bold'
  });
  
  this.scene.tweens.add({
    targets: text,
    y: position.y - 50,
    alpha: 0,
    duration: 1000,
    ease: 'Power2',
    onComplete: () => text.destroy()
  });
}
```

**扣分提示（-5）：**
- 颜色：红色 (#F44336)
- 动画：向上浮动 + 淡出
- 持续时间：1000ms
### 4.4 ScoreBoard定位策略

ScoreBoard组件采用独立的定位策略，不依赖于配置文件，而是通过动态计算确保在不同屏幕方向下都能正确显示。

#### 4.4.1 定位策略原则

**核心策略：**
1. **不使用配置文件定位**：ScoreBoard组件不通过[`ui-layout-config.ts`](../src/game/config/ui-layout-config.ts)来设置位置，而是采用程序化动态定位
2. **水平居中对齐**：ScoreBoard始终相对于游戏画布（Canvas）水平居中显示
3. **固定相对位置**：ScoreBoard位于棋盘顶部上方固定距离（100单位/像素）
4. **动态尺寸计算**：基于各UI元素的`displaySize`属性动态计算精确位置

**设计优势：**
- 避免配置文件冗余，减少维护成本
- 自动适配不同尺寸的棋盘
- 横竖屏切换时自动重新计算位置
- 计算逻辑清晰，易于调试和修改

#### 4.4.2 位置计算实现

**主计算公式：**

```typescript
/**
 * 计算ScoreBoard的中心位置
 * @returns 返回ScoreBoard应该放置的位置坐标
 */
calculateScoreBoardPosition(): { x: number, y: number } {
  // 1. 获取棋盘的边界信息
  const boardBounds = this.sudokuBoard.getBounds();
  
  // 2. 计算水平居中位置（相对于画布中心）
  const centerX = this.cameras.main.centerX;
  
  // 3. 计算垂直位置（棋盘上方100单位）
  const offsetY = 100;
  const y = boardBounds.top - offsetY;
  
  return { x: centerX, y };
}
```

**关键参数说明：**
- `boardBounds.top`：棋盘的顶部Y坐标（世界坐标系）
- `cameras.main.centerX`：画布的水平中心点X坐标
- `offsetY`：ScoreBoard与棋盘顶部的间距，默认100像素

#### 4.4.3 星星和分数的布局计算

ScoreBoard内部包含三个星星图标和一个分数文本，它们的排列也需要基于`displaySize`动态计算：

```typescript
/**
 * 计算并布局星星和分数显示
 */
layoutStarsAndScore(): void {
  // 获取星星图标的实际显示尺寸
  const starDisplaySize = this.getStarDisplaySize();
  
  // 计算星星之间的间距（基于星星宽度的比例）
  const starSpacing = starDisplaySize.width * 0.3; // 星星宽度的30%
  
  // 计算三个星星的总宽度
  const totalStarsWidth = (starDisplaySize.width * 3) + (starSpacing * 2);
  
  // 计算第一个星星的起始X坐标（确保整组星星居中）
  const startX = -totalStarsWidth / 2;
  
  // 布局三个星星
  this.stars.forEach((star, index) => {
    const xPos = startX + (index * (starDisplaySize.width + starSpacing));
    star.setPosition(xPos, 0);
    star.setDisplaySize(starDisplaySize.width, starDisplaySize.height);
  });
  
  // 计算分数文本位置（星星下方）
  const scoreOffsetY = starDisplaySize.height * 0.6; // 星星高度的60%
  this.scoreText.setPosition(0, scoreOffsetY);
}

/**
 * 获取星星的显示尺寸（基于当前屏幕方向）
 */
private getStarDisplaySize(): { width: number, height: number } {
  const isPortrait = this.cameras.main.width < this.cameras.main.height;
  
  if (isPortrait) {
    // 竖屏模式：较大的星星
    return { width: 50, height: 50 };
  } else {
    // 横屏模式：较小的星星
    return { width: 35, height: 35 };
  }
}
```

**布局参数说明：**
- `starSpacing`：星星之间的间距，为星星宽度的30%
- `totalStarsWidth`：三个星星加上两个间距的总宽度
- `scoreOffsetY`：分数文本距离星星的垂直偏移，为星星高度的60%

#### 4.4.4 横竖屏适配策略

ScoreBoard的定位需要在横竖屏切换时重新计算：

```typescript
/**
 * 响应屏幕方向变化
 */
handleOrientationChange(): void {
  // 1. 重新计算ScoreBoard位置
  const newPosition = this.calculateScoreBoardPosition();
  this.scoreBoard.setPosition(newPosition.x, newPosition.y);
  
  // 2. 重新布局内部元素（星星和分数）
  this.layoutStarsAndScore();
  
  // 3. 可选：添加平滑过渡动画
  this.scene.tweens.add({
    targets: this.scoreBoard,
    x: newPosition.x,
    y: newPosition.y,
    duration: 300,
    ease: 'Power2'
  });
}
```

**适配要点：**
1. **监听方向变化**：通过[`OrientationManager`](../src/game/managers/OrientationManager.ts)监听`resize`事件
2. **重新计算位置**：调用`calculateScoreBoardPosition()`获取新位置
3. **更新内部布局**：调用`layoutStarsAndScore()`重新排列星星和分数
4. **平滑过渡**：可选添加Tween动画使位置变化更自然

#### 4.4.5 完整示例代码

```typescript
/**
 * ScoreBoard组件类
 */
export class ScoreBoard extends Phaser.GameObjects.Container {
  private stars: Phaser.GameObjects.Image[];
  private scoreText: Phaser.GameObjects.Text;
  private sudokuBoard: Phaser.GameObjects.Container;
  
  constructor(scene: Phaser.Scene, sudokuBoard: Phaser.GameObjects.Container) {
    // 初始化容器（位置会在稍后计算）
    super(scene, 0, 0);
    
    this.sudokuBoard = sudokuBoard;
    this.stars = [];
    
    // 创建三个星星图标
    for (let i = 0; i < 3; i++) {
      const star = scene.add.image(0, 0, 'yellow-star');
      star.setOrigin(0.5);
      this.add(star);
      this.stars.push(star);
    }
    
    // 创建分数文本
    this.scoreText = scene.add.text(0, 0, '0', {
      fontSize: '32px',
      color: '#FFD700',
      fontStyle: 'bold',
      fontFamily: 'Arial'
    });
    this.scoreText.setOrigin(0.5);
    this.add(this.scoreText);
    
    // 初始化位置和布局
    this.updatePosition();
    this.layoutStarsAndScore();
    
    // 添加到场景
    scene.add.existing(this);
  }
  
  /**
   * 更新ScoreBoard位置
   */
  updatePosition(): void {
    const position = this.calculateScoreBoardPosition();
    this.setPosition(position.x, position.y);
  }
  
  /**
   * 计算ScoreBoard的中心位置
   */
  private calculateScoreBoardPosition(): { x: number, y: number } {
    const boardBounds = this.sudokuBoard.getBounds();
    const centerX = this.scene.cameras.main.centerX;
    const offsetY = 100;
    const y = boardBounds.top - offsetY;
    
    return { x: centerX, y };
  }
  
  /**
   * 布局星星和分数
   */
  private layoutStarsAndScore(): void {
    const starDisplaySize = this.getStarDisplaySize();
    const starSpacing = starDisplaySize.width * 0.3;
    const totalStarsWidth = (starDisplaySize.width * 3) + (starSpacing * 2);
    const startX = -totalStarsWidth / 2;
    
    this.stars.forEach((star, index) => {
      const xPos = startX + (index * (starDisplaySize.width + starSpacing));
      star.setPosition(xPos, 0);
      star.setDisplaySize(starDisplaySize.width, starDisplaySize.height);
    });
    
    const scoreOffsetY = starDisplaySize.height * 0.6;
    this.scoreText.setPosition(0, scoreOffsetY);
  }
  
  /**
   * 获取星星显示尺寸
   */
  private getStarDisplaySize(): { width: number, height: number } {
    const isPortrait = this.scene.cameras.main.width < this.scene.cameras.main.height;
    return isPortrait 
      ? { width: 50, height: 50 }
      : { width: 35, height: 35 };
  }
  
  /**
   * 更新分数显示
   */
  updateScore(score: number): void {
    this.scoreText.setText(score.toString());
  }
  
  /**
   * 更新星级显示
   */
  updateStars(starCount: number): void {
    this.stars.forEach((star, index) => {
      if (index < starCount) {
        star.setAlpha(1.0);
        star.setTint(0xFFD700); // 金色
      } else {
        star.setAlpha(0.3);
        star.setTint(0x808080); // 灰色
      }
    });
  }
  
  /**
   * 响应屏幕方向变化
   */
  handleOrientationChange(): void {
    this.updatePosition();
    this.layoutStarsAndScore();
  }
}
```

**使用示例：**

```typescript
// 在Game场景中创建ScoreBoard
class GameScene extends Phaser.Scene {
  private scoreBoard: ScoreBoard;
  private sudokuBoard: Phaser.GameObjects.Container;
  
  create() {
    // 创建棋盘（假设已创建）
    this.sudokuBoard = this.createSudokuBoard();
    
    // 创建ScoreBoard
    this.scoreBoard = new ScoreBoard(this, this.sudokuBoard);
    
    // 监听屏幕尺寸变化
    this.scale.on('resize', () => {
      this.scoreBoard.handleOrientationChange();
    });
    
    // 监听分数更新事件
    this.events.on('score:update', (score: number) => {
      this.scoreBoard.updateScore(score);
    });
    
    // 监听星级变化事件
    this.events.on('score:star_change', (stars: number) => {
      this.scoreBoard.updateStars(stars);
    });
  }
}
```

#### 4.4.6 注意事项

1. **深度管理**：ScoreBoard应该设置较高的深度值，确保在所有游戏元素之上显示
   ```typescript
   this.scoreBoard.setDepth(1000);
   ```

2. **边界检查**：在某些极端屏幕尺寸下，需要检查ScoreBoard是否超出可视范围
   ```typescript
   const minY = 50; // 最小Y坐标
   const calculatedY = Math.max(minY, boardBounds.top - 100);
   ```

3. **性能优化**：避免在每一帧都重新计算位置，只在必要时（如resize事件）更新
   ```typescript
   // 使用防抖避免频繁计算
   this.resizeDebounce = debounce(() => {
     this.scoreBoard.handleOrientationChange();
   }, 100);
   ```

4. **坐标系统**：确保所有计算使用统一的坐标系（世界坐标或相机坐标）


---

## 5. 技术实现方案

### 5.1 配置接口设计

```typescript
/**
 * 分数配置接口
 */
export interface ScoreConfig {
  /** 正确填入得分 */
  correctScore: number;
  
  /** 错误填入扣分 */
  errorScore: number;
  
  /** 星星等级阈值 [1星, 2星, 3星] */
  starThresholds: number[];
  
  /** 最大点击次数 */
  maxClickCount: number;
}

/**
 * 默认配置
 */
export const DEFAULT_SCORE_CONFIG: ScoreConfig = {
  correctScore: 10,
  errorScore: 5,
  starThresholds: [0, 30, 50],
  maxClickCount: 35
};
```

### 5.2 分数计算器

```typescript
/**
 * 分数计算工具类
 */
export class ScoreCalculator {
  /**
   * 计算星级
   */
  static calculateStars(score: number, thresholds: number[]): number {
    if (score >= thresholds[2]) return 3;
    if (score >= thresholds[1]) return 2;
    if (score >= thresholds[0]) return 1;
    return 0;
  }
  
  /**
   * 计算预期最高分
   */
  static calculateMaxScore(emptyCells: number, correctScore: number): number {
    return emptyCells * correctScore;
  }
  
  /**
   * 计算完成度
   */
  static calculateCompletion(
    correctPlacements: number,
    totalEmptyCells: number
  ): number {
    return (correctPlacements / totalEmptyCells) * 100;
  }
}
```

### 5.3 状态持久化

```typescript
/**
 * 分数状态持久化
 */
export class ScorePersistence {
  private static readonly STORAGE_KEY = 'sudoku_score_state';
  
  /**
   * 保存分数状态
   */
  static saveState(state: GameState): void {
    try {
      const data = {
        score: state.score,
        stars: state.stars,
        clickCount: state.clickCount,
        timestamp: Date.now()
      };
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('保存分数状态失败:', error);
    }
  }
  
  /**
   * 加载分数状态
   */
  static loadState(): Partial<GameState> | null {
    try {
      const data = localStorage.getItem(this.STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('加载分数状态失败:', error);
      return null;
    }
  }
}
```

---

## 6. 用户体验优化

### 6.1 即时反馈设计

**多维度反馈组合：**

| 操作结果 | 视觉反馈 | 听觉反馈 | 触觉反馈 |
|---------|---------|---------|---------|
| **正确填入** | 绿色+10弹出、星星闪烁 | 成功音效 | 震动（移动端） |
| **错误填入** | 红色-5弹出、单元格摇晃 | 错误音效 | 强震动 |
| **获得星星** | 星星点亮动画 | 特殊音效 | 长震动 |
| **接近上限** | 计数闪烁警告 | 警告音 | 脉冲震动 |

### 6.2 进度可视化

**实时进度指示：**
```typescript
class ProgressIndicator {
  updateProgress(state: GameState, totalCells: number): void {
    const completion = (state.correctPlacements / totalCells) * 100;
    const maxScore = totalCells * 10;
    const scorePercentage = (state.score / maxScore) * 100;
    
    // 显示完成度和分数百分比
    this.completionBar.setFillStyle(0x4CAF50);
    this.completionBar.fillRect(0, 0, completion * 2, 10);
  }
}
```

### 6.3 防误操作设计

1. **分数保护机制**：
   - 分数不会低于0
   - 避免恶意扣分影响体验

2. **操作确认**（可选）：
   - 在关键操作前显示预览
   - 提供撤销功能（高级版本）

3. **智能提示**：
   - 连续错误3次后提示
   - 分数异常下降时警告

---

## 7. 配置参数建议

### 7.1 难度级别配置

```typescript
const DIFFICULTY_CONFIGS = {
  EASY: {
    correctScore: 15,
    errorScore: 3,
    starThresholds: [0, 40, 70],
    maxClickCount: 50
  },
  NORMAL: {
    correctScore: 10,
    errorScore: 5,
    starThresholds: [0, 30, 50],
    maxClickCount: 35
  },
  HARD: {
    correctScore: 8,
    errorScore: 8,
    starThresholds: [0, 25, 40],
    maxClickCount: 25
  }
};
```

### 7.2 关卡特定配置

```typescript
// 第一关（3×3）配置
const LEVEL1_CONFIG: ScoreConfig = {
  correctScore: 10,
  errorScore: 5,
  starThresholds: [0, 30, 50],
  maxClickCount: 20  // 更严格的限制
};

// 第二关（9×9）配置
const LEVEL2_CONFIG: ScoreConfig = {
  correctScore: 10,
  errorScore: 5,
  starThresholds: [0, 100, 200],
  maxClickCount: 100  // 更宽松的限制
};
```

### 7.3 动画配置

```typescript
const ANIMATION_CONFIG = {
  SCORE_UPDATE: {
    duration: 1000,
    ease: 'Back.easeOut',
    scale: 1.2
  },
  STAR_ACTIVATION: {
    duration: 800,
    ease: 'Elastic.easeOut',
    rotation: Math.PI * 2
  },
  POPUP_TEXT: {
    duration: 1000,
    distance: 50,
    ease: 'Power2'
  }
};
```

---

## 8. 实现优先级

### Phase 1 - 核心功能（P0）
- [ ] 基础分数计算逻辑
- [ ] GameStateManager 集成
- [ ] 正确/错误判定接口
- [ ] 分数事件系统

### Phase 2 - UI展示（P1）
- [ ] 星星计分板渲染
- [ ] 分数更新动画
- [ ] 加分/扣分弹出提示
- [ ] 星级变化动画

### Phase 3 - 用户体验（P2）
- [ ] 音效集成
- [ ] 进度可视化
- [ ] 点击次数提醒
- [ ] 移动端震动反馈

### Phase 4 - 高级功能（P3）
- [ ] 分数历史记录
- [ ] 最佳成绩统计
- [ ] 社交分享功能
- [ ] 成就系统集成

---

## 9. 测试建议

### 9.1 单元测试

```typescript
describe('ScoreCalculator', () => {
  test('正确计算星级', () => {
    expect(ScoreCalculator.calculateStars(55, [0, 30, 50])).toBe(3);
    expect(ScoreCalculator.calculateStars(35, [0, 30, 50])).toBe(2);
    expect(ScoreCalculator.calculateStars(10, [0, 30, 50])).toBe(1);
  });
  
  test('分数不会低于0', () => {
    const state = new GameStateManager();
    state.updateScore(-100);
    expect(state.getScore()).toBe(0);
  });
});
```

### 9.2 集成测试

```typescript
describe('Score System Integration', () => {
  test('完整游戏流程分数计算', () => {
    const game = new GameStateManager();
    
    // 6个正确填入
    for (let i = 0; i < 6; i++) {
      game.handleCorrectPlacement({ row: 0, col: i }, i + 1);
    }
    
    expect(game.getScore()).toBe(60);
    expect(game.getStars()).toBe(3);
  });
});
```

### 9.3 性能测试

```typescript
describe('Score System Performance', () => {
  test('分数更新性能', () => {
    const start = performance.now();
    
    for (let i = 0; i < 1000; i++) {
      GameStateManager.getInstance().updateScore(10);
    }
    
    const duration = performance.now() - start;
    expect(duration).toBeLessThan(100); // 1000次更新 < 100ms
  });
});
```

### 9.4 边界测试

| 测试场景 | 输入 | 预期输出 | 备注 |
|---------|------|---------|------|
| 负分保护 | score: -50 | 0 | 分数下限 |
| 极高分数 | score: 99999 | 99999 | 无上限 |
| 空阈值数组 | thresholds: [] | 0 stars | 容错处理 |
| 点击上限 | clicks: 35 | 触发跳转 | 限制机制 |

---

## 10. 总结

### 10.1 设计亮点

1. **科学的奖惩机制**：正确奖励与错误惩罚比例为 2:1，鼓励思考
2. **清晰的星级系统**：三档星级提供明确的成就目标
3. **丰富的视觉反馈**：多维度动画提升沉浸感
4. **灵活的配置系统**：支持不同难度和关卡的快速调整
5. **高性能实现**：事件驱动架构确保流畅体验

### 10.2 扩展性考虑

- **多语言支持**：分数提示文本国际化
- **主题定制**：支持不同视觉风格的星星和计分板
- **数据分析**：预留埋点接口收集用户行为数据
- **A/B测试**：配置系统支持动态调整参数

### 10.3 维护建议

1. **定期评估**：根据用户数据调整计分参数
2. **性能监控**：监控分数更新的性能指标
3. **错误日志**：记录异常的分数变化情况
4. **版本管理**：配置变更需记录版本号

---

## 附录

### A. 相关文件

- 类型定义：[`src/game/types/GameTypes.ts`](../src/game/types/GameTypes.ts)
- 状态管理：[`src/game/logic/GameState.ts`](../src/game/logic/GameState.ts)
- UI组件：[`src/game/components/UIComponents.ts`](../src/game/components/UIComponents.ts)
- 动画管理：[`src/game/animations/AnimationManager.ts`](../src/game/animations/AnimationManager.ts)

### B. 参考资料

- [完整设计文档](./250822-你也过不了第二关/完整设计文档.md)
- [游戏逻辑设计](./250822-你也过不了第二关/design/sections/4-game-logic.md)
- [实现规范](./250822-你也过不了第二关/design/sections/5-implementation-specs.md)

### C. 更新记录

| 版本 | 日期 | 内容 | 作者 |
|------|------|------|------|
| 1.0 | 2025-08-27 | 初始版本，基础计分系统设计 | 开发团队 |
| 1.1 | 2025-11-06 | 完善技术实现和测试方案 | 开发团队 |

---

**文档状态**：✅ 完成  
**最后更新**：2025-11-06  
**维护者**：开发团队