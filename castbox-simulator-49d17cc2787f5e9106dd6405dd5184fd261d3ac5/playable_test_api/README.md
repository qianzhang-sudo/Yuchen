# Config API 热更新脚本

本目录包含 config 热更新相关的所有脚本，供新 playable 项目复用。

## 文件清单

| 文件 | 用途 |
|------|------|
| `scripts/test-config-api.mjs` | 逐步检测项目是否已正确接入 config API |
| `scripts/constants-editor-server.mjs` | 独立编辑器服务（可选，用于无 Simulator 时的数值编辑） |
| `vite/constants-api-plugin.mjs` | Vite 插件，提供 `/api/constants` GET/POST 及 `/api/build` |

## 新项目接入步骤

### 1. 复制文件

```bash
# 复制到项目根目录
cp -r playable_test_api/scripts your-project/
cp -r playable_test_api/vite your-project/
```

### 2. 配置 package.json

```json
{
  "constantsApi": {
    "configPath": "src/game/config/output-config.json",
    "apiPath": "/api/constants",
    "buildPath": "dist/index.html"
  },
  "scripts": {
    "test:config_api": "node scripts/test-config-api.mjs",
    "dev-tools": "node --watch scripts/constants-editor-server.mjs"
  }
}
```

### 3. 在 Vite 配置中注册插件

```javascript
// vite/config.dev.mjs
import { constantsApiPlugin } from "./constants-api-plugin.mjs";

export default defineConfig({
  plugins: [
    constantsApiPlugin(),
    // ...
  ],
  server: {
    watch: {
      ignored: ['**/output-config.json'],
    },
  },
});
```

### 4. 运行测试

```bash
# 先启动 dev
npm run dev

# 另开终端运行
npm run test:config_api
```

## 热更新流程

1. Simulator (8080) 的 ConstantsEditor 请求 `http://localhost:PORT/api/constants`
2. 修改后保存 → POST 写入配置 JSON
3. 失焦或按 Enter → 派发 `constants-saved` → 重载 iframe → 游戏用新配置渲染

## 注意事项

- `constants-editor-server.mjs` 为独立模式，需配合 Vite proxy 使用；若使用 Simulator 的 ConstantsEditor，可直接用 `constants-api-plugin`，无需此脚本
- 插件已内置 CORS，支持跨域请求
