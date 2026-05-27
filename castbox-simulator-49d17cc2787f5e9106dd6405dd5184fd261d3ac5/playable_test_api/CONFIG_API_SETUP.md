# Config API 接入指南
可以运行 npm run dev，然后运行test-config-api.mjs，terminal会print 检查结果和建议
要让一个游戏在 `npm run dev` 时正确连上 config API（供 Simulator 的 ConstantsEditor 使用），需要满足下面这些条件，：

---

## 1. 在 package.json 中配置 constantsApi

```json
"constantsApi": {
  "configPath": "src/game/constants/game-constants-config.json",
  "apiPath": "/api/constants",
  "buildPath": "dist/index.html"
}
```

| 字段 | 说明 |
|------|------|
| **configPath** | JSON 配置文件路径（相对项目根目录） |
| **apiPath** | API 路径，默认 `/api/constants` |
| **buildPath** | 可选，有则启用 `/api/build` 接口，用于下载构建产物 |

---

## 2. 准备配置文件

确保 `configPath` 指向的 JSON 文件存在，且为合法 JSON，例如：

```json
{
  "GAME_CONFIG": {
    "TUBE_CAPACITY": 8,
    "BALL_SIZE": 82
  }
}
```

---

## 3. 在 Vite 配置中注册 constantsApiPlugin

在 dev 用的 Vite 配置（如 `vite/config.dev.mjs`）中：

```javascript
import { constantsApiPlugin } from "./constants-api-plugin.mjs";

export default defineConfig({
  plugins: [
    // ... 其他插件
    constantsApiPlugin(),
  ],
  server: {
    port: 8081,  // 或你使用的端口
    // ...
  },
});
```

---

## 4. 使用 constants-api-plugin

从已有项目（如 `phaser-cv-demo`、`arrow-playable--main`）或 `playable_test_api` 复制 `vite/constants-api-plugin.mjs`，或新建同名插件，实现 `/api/constants` 的 GET/POST 中间件。

插件会：

- **GET** `/api/constants`：读取并返回 configPath 的 JSON
- **POST** `/api/constants`：接收 JSON，写入 configPath

---

## 5. CORS（跨域）

Simulator 在 8080，游戏在 8081/8082，属于跨域。插件需要返回 CORS 头，例如：

```javascript
res.setHeader('Access-Control-Allow-Origin', '*');
```

并处理 `OPTIONS` 预检请求。

---

## 6. 在 Simulator 中指定端口

Simulator 通过 **Port** 输入框指定游戏端口。在工具栏的 Port 输入框中填入游戏 dev 端口（如 8081、8082），ConstantsEditor 会请求 `http://localhost:PORT/api/constants`。

---

## 检查清单

| 步骤 | 检查项 |
|------|--------|
| 1 | package.json 中有 constantsApi 配置 |
| 2 | configPath 指向的 JSON 文件存在 |
| 3 | Vite 配置中注册了 constantsApiPlugin() |
| 4 | 存在 constants-api-plugin.mjs 且包含 CORS 处理 |
| 5 | 游戏 dev server 已启动（npm run dev） |
| 6 | Simulator 的 Port 输入框填入正确的游戏端口 |
