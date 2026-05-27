# Playables 可玩广告项目集合

本目录为按**玩法**整理的可玩广告（Playable）项目集合，每个子目录为独立项目拷贝，可直接运行与构建。

---

## 一、目录结构说明

- **一级目录 = 玩法**：如 `ballsort`、`watersort`、`sudoku`、`solitaire` 等。
- **二级目录 = 某仓库的某分支拷贝**，命名规则：`{原仓库名}--{分支名}`  
  例如：`ballsort-playable--main`、`watersort-playable--v2`、`sudoku-playable-v2--main`。

每个二级目录都是一份**完整、独立**的项目（无 `.git`），可单独安装依赖、运行和打包。

```
playables/
├── ballsort/           # 玩法：球类排序
│   ├── ballsort-playable--main/
│   ├── ballsort-multi--main/
│   └── ...
├── watersort/          # 玩法：水排序
├── nutssort/           # 玩法：坚果排序
├── sudoku/             # 玩法：数独
├── solitaire/          # 玩法：纸牌
├── ten-pair/           # 玩法：十对
├── findit/             # 玩法：找一找
├── findout/            # 玩法：找出
├── jigsaw/             # 玩法：拼图
├── block/              # 玩法：方块
├── arrow/              # 玩法：箭头
├── bus/                # 玩法：巴士
├── crossmath/          # 玩法：交叉数学
├── dof/                # 玩法：dof
├── README.md           # 本说明
└── 校验结果.md         # 合并校验记录（如有）
```

---

## 二、运行说明

### 环境要求

- **Node.js**：建议 18+（具体以各项目 `package.json` / 文档为准）
- **包管理器**：`npm`、`pnpm` 或 `bun` 均可（各项目可能不同，优先看项目内 lock 文件）

### 运行单个项目（开发模式）

1. 进入要运行的项目目录（玩法目录下的某个 `xxx--分支名` 目录）  
   例如：
   ```bash
   cd playables/ballsort/ballsort-multi--main
   ```
2. 安装依赖（首次或 `package.json` 变更后）：
   ```bash
   npm install
   # 或
   pnpm install
   # 或
   bun install
   ```
3. 启动开发服务器：
   ```bash
   npm run dev
   # 或
   pnpm dev
   ```
   常见脚本：`dev` 为本地开发，浏览器访问脚本输出中的本地地址（如 `http://localhost:5173`）。

### 构建单个项目（生产/可玩广告包）

在对应项目目录下执行：

```bash
npm run build
# 或
pnpm build
```

构建产物一般在项目根目录的 `dist/` 下（具体以项目 `vite.config` 或脚本为准），可用于上传或嵌入可玩广告。

### 注意事项

- 本目录下**没有统一的根 `package.json`**，不能在本目录根执行 `npm run dev`；必须在**具体某个玩法下的具体项目目录**内操作。
- 不同项目可能使用不同 Vite 配置（如 `vite/config.dev.mjs`、`config.prod.mjs`），以各项目内 `package.json` 的 `scripts` 为准。
- 若遇到依赖或 Node 版本问题，请在该项目目录内查看其自有 README 或文档。

---

## 三、使用说明

### 如何选择要运行的项目

1. **按玩法**：先选玩法目录（如 `ballsort`、`watersort`）。
2. **按版本/分支**：再选具体拷贝目录（如 `ballsort-playable--main`、`ballsort-multi--液体球效果`），目录名中的 `--` 后为原仓库分支名，便于区分不同版本或需求。

### 如何新增或更新拷贝

本目录由**脚本**从各 playable 源仓库按分支生成，**不要在本目录内直接改代码并指望同步回原仓库**（此处为无 `.git` 的拷贝）。

- 若需**更新**某玩法下某分支的代码：在仓库根目录重新执行拷贝脚本即可覆盖对应 `{原仓库名}--{分支名}` 目录。
- 若需**新增**玩法或仓库：需修改拷贝脚本中的玩法与仓库映射，再执行脚本。合并规则与脚本说明见上级目录的 `playables-合并方案-最终版.md` 与 `scripts/copy-playable-branches.ps1`。

### 相关文档

- **合并方案与映射表**：`d:\workspace\playables-合并方案-最终版.md`
- **拷贝脚本**：`d:\workspace\scripts\copy-playable-branches.ps1`
- **校验结果**（如有）：本目录下的 `校验结果.md`

---

## 四、玩法与目录对照（速查）

| 玩法目录   | 说明           |
|------------|----------------|
| ballsort   | 球类排序       |
| watersort  | 水排序         |
| nutssort   | 坚果排序       |
| sudoku     | 数独           |
| solitaire  | 纸牌（接龙等） |
| ten-pair   | 十对           |
| findit     | 找一找         |
| findout    | 找出           |
| jigsaw     | 拼图           |
| block      | 方块           |
| arrow      | 箭头           |
| bus        | 巴士           |
| crossmath  | 交叉数学       |
| dof        | dof            |

以上为运行与使用说明，具体项目逻辑与配置以各子目录内代码和文档为准。
