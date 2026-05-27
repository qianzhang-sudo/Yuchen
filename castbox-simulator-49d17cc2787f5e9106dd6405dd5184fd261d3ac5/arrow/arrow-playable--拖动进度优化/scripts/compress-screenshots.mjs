#!/usr/bin/env node
/**
 * 压缩 output-config.json 中的关卡预览截图到 1MB 以内
 *
 * 用法：node scripts/compress-screenshots.mjs [configPath]
 *
 * 默认处理 src/game/config/output-config.json
 * 将 LEVEL_PREVIEW_SCREENSHOTS 和 levelPreviewScreenshots 中的 PNG base64
 * 压缩为 JPEG（最大宽度 480px，质量 75），目标总大小 < 1MB
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const configPath = process.argv[2] || path.join(process.cwd(), 'src/game/config/output-config.json');
const MAX_TOTAL_BYTES = 1024 * 1024; // 1MB
const MAX_WIDTH = 480;
const JPEG_QUALITY = 75;

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mime: match[1], base64: match[2] };
}

function toDataUrl(mime, base64) {
  return `data:${mime};base64,${base64}`;
}

async function compressImage(dataUrl) {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) return dataUrl;
  const buf = Buffer.from(parsed.base64, 'base64');
  const meta = await sharp(buf).metadata();
  const needResize = meta.width > MAX_WIDTH;
  let pipeline = sharp(buf);
  if (needResize) {
    pipeline = pipeline.resize(MAX_WIDTH, null, { withoutEnlargement: true });
  }
  const jpegBuf = await pipeline.jpeg({ quality: JPEG_QUALITY }).toBuffer();
  return toDataUrl('image/jpeg', jpegBuf.toString('base64'));
}

async function processScreenshotMap(map) {
  if (!map || typeof map !== 'object') return map;
  const result = {};
  for (const [k, v] of Object.entries(map)) {
    if (typeof v === 'string' && v.length > 100) {
      result[k] = await compressImage(v);
    } else {
      result[k] = v;
    }
  }
  return result;
}

async function main() {
  const absPath = path.resolve(configPath);
  if (!fs.existsSync(absPath)) {
    console.error('Config not found:', absPath);
    process.exit(1);
  }

  console.log('Reading', absPath);
  const config = JSON.parse(fs.readFileSync(absPath, 'utf8'));

  const beforeLps = config.LEVEL_PREVIEW_SCREENSHOTS
    ? JSON.stringify(config.LEVEL_PREVIEW_SCREENSHOTS).length
    : 0;
  const beforeLps2 = config.levelPreviewScreenshots
    ? JSON.stringify(config.levelPreviewScreenshots).length
    : 0;

  if (config.LEVEL_PREVIEW_SCREENSHOTS) {
    console.log('Compressing LEVEL_PREVIEW_SCREENSHOTS...');
    config.LEVEL_PREVIEW_SCREENSHOTS = await processScreenshotMap(config.LEVEL_PREVIEW_SCREENSHOTS);
  }
  if (config.levelPreviewScreenshots) {
    console.log('Compressing levelPreviewScreenshots...');
    config.levelPreviewScreenshots = await processScreenshotMap(config.levelPreviewScreenshots);
  }

  const afterLps = config.LEVEL_PREVIEW_SCREENSHOTS
    ? JSON.stringify(config.LEVEL_PREVIEW_SCREENSHOTS).length
    : 0;
  const afterLps2 = config.levelPreviewScreenshots
    ? JSON.stringify(config.levelPreviewScreenshots).length
    : 0;

  const totalAfter = afterLps + afterLps2;
  console.log('LEVEL_PREVIEW_SCREENSHOTS:', (beforeLps / 1024).toFixed(1), 'KB ->', (afterLps / 1024).toFixed(1), 'KB');
  console.log('levelPreviewScreenshots:', (beforeLps2 / 1024).toFixed(1), 'KB ->', (afterLps2 / 1024).toFixed(1), 'KB');
  console.log('Total screenshots:', (totalAfter / 1024).toFixed(1), 'KB', totalAfter <= MAX_TOTAL_BYTES ? '✓' : '(exceeds 1MB)');

  fs.writeFileSync(absPath, JSON.stringify(config, null, 2), 'utf8');
  console.log('Saved', absPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
