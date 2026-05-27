/**
 * 构建前压缩 src/assets 中的 PNG/JPEG，减小打包体积。
 * 使用方式: npm run compress-assets
 * 可选: 在 npm run build 前执行一次。
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, '..', 'src', 'assets');

const dryRun = process.argv.includes('--dry-run');

async function findImages(dir, list = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!['spine', 'temp', 'cache'].includes(e.name)) await findImages(full, list);
    } else if (/\.(png|jpe?g)$/i.test(e.name)) {
      list.push(full);
    }
  }
  return list;
}

async function main() {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch (_) {
    console.error('请先安装 sharp: npm install -D sharp');
    process.exit(1);
  }

  const files = await findImages(assetsDir);
  if (files.length === 0) {
    console.log('未找到需要压缩的图片');
    return;
  }

  console.log(dryRun ? '[dry-run] 将处理以下文件:' : '开始压缩图片...');
  let totalBefore = 0;
  let totalAfter = 0;

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const before = fs.statSync(file).size;
    totalBefore += before;

    if (dryRun) {
      console.log('  ', path.relative(assetsDir, file), `(${(before / 1024).toFixed(1)} KB)`);
      totalAfter += before;
      continue;
    }

    const buf = fs.readFileSync(file);
    let out;
    try {
      const pipeline = sharp(buf);
      if (ext === '.png') {
        out = await pipeline.png({ compressionLevel: 9 }).toBuffer();
      } else {
        out = await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      }
    } catch (err) {
      console.warn('  跳过', path.relative(assetsDir, file), err.message);
      totalAfter += before;
      continue;
    }

    const after = out.length;
    if (after < before) {
      fs.writeFileSync(file, out);
      totalAfter += after;
      const pct = ((1 - after / before) * 100).toFixed(0);
      console.log('  ✓', path.relative(assetsDir, file), `${(before / 1024).toFixed(1)} KB → ${(after / 1024).toFixed(1)} KB (-${pct}%)`);
    } else {
      totalAfter += before;
    }
  }

  const saved = totalBefore - totalAfter;
  const pct = totalBefore > 0 ? ((saved / totalBefore) * 100).toFixed(1) : 0;
  console.log('');
  console.log(`总计: ${(totalBefore / 1024 / 1024).toFixed(2)} MB → ${(totalAfter / 1024 / 1024).toFixed(2)} MB, 节省 ${(saved / 1024 / 1024).toFixed(2)} MB (${pct}%)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
