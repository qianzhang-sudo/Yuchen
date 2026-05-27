/**
 * Vite 插件：为 simulator 提供配置热更新 API
 * - /api/constants: 读写 output-config.json
 * - /api/project-root: 返回项目根目录（用于上传素材等能力）
 * - /api/build: 触发 npm run build 并返回构建后的 index.html（可选）
 *
 * 通过 package.json 的 constantsApi 配置：
 * {
 *   "constantsApi": {
 *     "configPath": "src/game/config/output-config.json",
 *     "apiPath": "/api/constants",
 *     "buildPath": "dist/index.html",
 *     "buildCommand": "npm run build:simulator"
 *   }
 * }
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function constantsApiPlugin() {
  const projectRoot = path.join(__dirname, '..');

  let pkg = {};
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  } catch {
    pkg = {};
  }

  const opts = pkg.constantsApi || {};
  const configPath = path.join(projectRoot, opts.configPath || 'src/game/config/output-config.json');
  const apiPath = opts.apiPath || '/api/constants';
  const buildPath = opts.buildPath ? path.join(projectRoot, opts.buildPath) : null;
  const buildCommand = opts.buildCommand || 'npm run build';

  function writeJson(res, statusCode, data) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  }

  function runBuild() {
    return new Promise((resolve, reject) => {
      const child = spawn(buildCommand, {
        cwd: projectRoot,
        stdio: 'pipe',
        shell: true,
      });

      let stderr = '';
      child.stderr?.on('data', (chunk) => {
        stderr += String(chunk);
      });
      child.stdout?.on('data', (chunk) => {
        process.stdout.write(chunk);
      });
      child.stderr?.on('data', (chunk) => {
        process.stderr.write(chunk);
      });

      child.on('close', (code) => {
        if (code === 0) resolve();
        else {
          const lastErrorLine = stderr.trim().split('\n').slice(-1)[0] || '';
          reject(new Error(`Build command failed (code ${code}): ${buildCommand}${lastErrorLine ? ` | ${lastErrorLine}` : ''}`));
        }
      });
      child.on('error', reject);
    });
  }

  return {
    name: 'constants-api',
    configureServer(server) {
      server.middlewares.use(apiPath, (req, res, next) => {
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
            const data = fs.readFileSync(configPath, 'utf8');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(data);
          } catch (err) {
            writeJson(res, 500, { error: err?.message || String(err) });
          }
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const config = JSON.parse(body);
              fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
              writeJson(res, 200, { ok: true });
            } catch (err) {
              writeJson(res, 500, { error: err?.message || String(err) });
            }
          });
          return;
        }

        next();
      });

      server.middlewares.use('/api/project-root', (req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method !== 'GET') {
          next();
          return;
        }
        writeJson(res, 200, { projectRoot });
      });

      if (buildPath) {
        server.middlewares.use('/api/build', async (req, res, next) => {
          res.setHeader('Access-Control-Allow-Origin', '*');
          if (req.method === 'OPTIONS') {
            res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
            res.statusCode = 204;
            res.end();
            return;
          }
          if (req.method !== 'POST') {
            next();
            return;
          }

          try {
            await runBuild();
            if (!fs.existsSync(buildPath)) {
              writeJson(res, 500, { error: 'Build failed: dist/index.html not found' });
              return;
            }
            res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.end(fs.readFileSync(buildPath));
          } catch (err) {
            writeJson(res, 500, { error: err?.message || String(err) });
          }
        });
      }
    },
  };
}
