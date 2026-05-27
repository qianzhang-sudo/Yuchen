/**
 * Simulator 插件：提供 /api/upload-icon 接口
 * 接收图片（base64）和游戏 apiBase，从游戏获取 projectRoot 后写入 src/assets/icon.png
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function uploadIconPlugin() {
  return {
    name: 'upload-icon-api',
    configureServer(server) {
      server.middlewares.use('/api/upload-icon', async (req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { apiBase, imageBase64 } = JSON.parse(body || '{}');
            if (!apiBase || !imageBase64) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: '缺少 apiBase 或 imageBase64' }));
              return;
            }

            // 从游戏获取项目根路径
            const projectRootRes = await fetch(`${apiBase.replace(/\/$/, '')}/api/project-root`);
            if (!projectRootRes.ok) {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: '无法获取游戏项目路径，请确保游戏已启动且支持 /api/project-root' }));
              return;
            }
            const { projectRoot } = await projectRootRes.json();
            if (!projectRoot) {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: '游戏未返回 projectRoot' }));
              return;
            }

            // 解析 base64（支持 data:image/png;base64,xxx 格式）
            const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
            const buf = Buffer.from(base64Data, 'base64');
            if (buf.length === 0) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: '无效的 base64 图片数据' }));
              return;
            }

            const assetsDir = path.join(projectRoot, 'src', 'assets');
            const iconPath = path.join(assetsDir, 'icon.png');
            if (!fs.existsSync(assetsDir)) {
              fs.mkdirSync(assetsDir, { recursive: true });
            }
            fs.writeFileSync(iconPath, buf);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, path: 'src/assets/icon.png' }));
          } catch (e) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: (e && e.message) || String(e) }));
          }
        });
      });
    },
  };
}
