#!/usr/bin/env node
/**
 * 将 output-config.json 中的 levels 拆分为 3 个独立的 JSON 文件
 * 输出: level-1.json, level-2.json, level-3.json
 * 并更新 output-config.json 中的 levels 为文件引用
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configDir = path.join(__dirname, '../src/game/config');
const outputConfigPath = path.join(configDir, 'output-config.json');

const config = JSON.parse(fs.readFileSync(outputConfigPath, 'utf-8'));
const levels = config.levels;

if (!levels || typeof levels !== 'object') {
  console.error('output-config.json 中未找到 levels 对象');
  process.exit(1);
}

const levelIds = ['1', '2', '3'];
for (const id of levelIds) {
  const data = levels[id];
  if (!data) {
    console.warn(`levels.${id} 不存在，跳过`);
    continue;
  }
  const outPath = path.join(configDir, `level-${id}.json`);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`✅ 已写入 ${path.basename(outPath)}`);
}

// 更新 output-config.json：levels 改为文件引用
config.levels = {
  '1': 'level-1.json',
  '2': 'level-2.json',
  '3': 'level-3.json'
};

fs.writeFileSync(outputConfigPath, JSON.stringify(config, null, 2), 'utf-8');
console.log('✅ 已更新 output-config.json 中的 levels 为文件引用');
