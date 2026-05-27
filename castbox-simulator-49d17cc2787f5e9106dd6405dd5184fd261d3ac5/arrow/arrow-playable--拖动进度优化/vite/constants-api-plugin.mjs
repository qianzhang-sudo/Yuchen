/**
 * Vite 插件：将 constants API 集成到 dev server
 * 从 package.json 的 constantsApi 读取 configPath、apiPath
 *
 * package.json 示例:
 *   "constantsApi": {
 *     "configPath": "src/game/constants/game-constants-config.json",
 *     "apiPath": "/api/constants",
 *     "buildPath": "dist/index.html"  // 可选，有则启用 /api/build
 *   }
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import { getProjectRoot } from '../scripts/project-root-api.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function constantsApiPlugin() {
  const projectRoot = path.join(__dirname, '..');
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  } catch {
    pkg = {};
  }
  const opts = pkg.constantsApi || {};
  const configPath = path.join(projectRoot, opts.configPath || 'src/game/constants/game-constants-config.json');
  const configDir = path.dirname(configPath);
  const apiPath = opts.apiPath || '/api/constants';
  const buildPath = opts.buildPath ? path.join(projectRoot, opts.buildPath) : null;

  function runBuild() {
    return new Promise((resolve, reject) => {
      const child = spawn('npm', ['run', 'build'], {
        cwd: projectRoot,
        stdio: 'inherit',
        shell: true,
        env: { ...process.env, NODE_ENV: 'production' }
      });
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Build exited with code ${code}`));
      });
      child.on('error', reject);
    });
  }

  return {
    name: 'constants-api',
    enforce: 'pre',
    configureServer(server) {
      // /api/project-root：返回项目根目录绝对路径（供 Simulator 等工具使用）
      server.middlewares.use('/api/project-root', (req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ projectRoot: getProjectRoot() }));
          return;
        }
        next();
      });

      const handler = (req, res, next) => {
        const pathname = req.url?.split('?')[0] || req.url;
        if (pathname !== apiPath && !pathname.startsWith(apiPath + '/')) return next();
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method === 'GET') {
          try {
            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            // 若 levels.N 为文件引用，读取并内联以便 Simulator 编辑
            const levels = config.levels;
            if (levels && typeof levels === 'object' && !Array.isArray(levels)) {
              for (const id of ['1', '2', '3']) {
                const val = levels[id];
                if (typeof val === 'string') {
                  const levelPath = path.join(configDir, val);
                  if (fs.existsSync(levelPath)) {
                    levels[id] = JSON.parse(fs.readFileSync(levelPath, 'utf8'));
                  }
                }
              }
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(config));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
          return;
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => { body += chunk; });
          req.on('end', () => {
            try {
              const config = JSON.parse(body);
              // 若 levels.N 为对象，写入 level-N.json 并改为文件引用
              const levels = config.levels;
              if (levels && typeof levels === 'object' && !Array.isArray(levels)) {
                for (const id of ['1', '2', '3']) {
                  const val = levels[id];
                  if (val && typeof val === 'object' && !Array.isArray(val)) {
                    const levelPath = path.join(configDir, `level-${id}.json`);
                    fs.writeFileSync(levelPath, JSON.stringify(val, null, 2), 'utf8');
                    levels[id] = `level-${id}.json`;
                  }
                }
              }
              fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: err.message }));
            }
          });
          return;
        }
        next();
      };
      server.middlewares.use(handler);

      if (buildPath) {
        server.middlewares.use('/api/build', async (req, res, next) => {
          if (req.method !== 'POST') {
            next();
            return;
          }
          try {
            await runBuild();
            if (fs.existsSync(buildPath)) {
              const htmlContent = fs.readFileSync(buildPath);
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
              res.setHeader('Content-Type', 'text/html');
              res.end(htmlContent);
            } else {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Build failed: dist/index.html not found' }));
            }
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message }));
          }
        });
      }
    },
  };
}
