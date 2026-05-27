#!/usr/bin/env node
/**
 * PNG compression tool – compress PNGs in src/assets (or given dir).
 * Uses sharp: max compression, optional quality for palette.
 *
 * Usage:
 *   npm run compress-png                    # fragment only, quality 70 (more compression)
 *   npm run compress-png -- --quality=60    # more aggressive (smaller, more lossy)
 *   npm run compress-png -- --colors=128   # fewer palette colors
 *   npm run compress-png -- --lossless
 *   npm run compress-png -- --dry-run
 *   npm run compress-png -- path/to/folder
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDir = path.join(__dirname, '..', 'src', 'assets', 'images', 'effects', 'fragment');

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dryRun = process.argv.includes('--dry-run');
const lossless = process.argv.includes('--lossless');
const targetDir = args[0] ? path.resolve(process.cwd(), args[0]) : defaultDir;

// --quality=N (1-100, default 70 for more compression) and --colors=N (2-256)
const qualityMatch = process.argv.find((a) => a.startsWith('--quality='));
const colorsMatch = process.argv.find((a) => a.startsWith('--colors='));
const quality = qualityMatch ? Math.max(1, Math.min(100, parseInt(qualityMatch.split('=')[1], 10) || 70)) : 70;
const colors = colorsMatch ? Math.max(2, Math.min(256, parseInt(colorsMatch.split('=')[1], 10) || 128)) : 256;

const pngOptions = lossless
  ? { compressionLevel: 9 }
  : { compressionLevel: 9, palette: true, quality, colours: colors };

function findPngs(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!['spine', 'temp', 'cache', 'node_modules'].includes(e.name)) findPngs(full, list);
    } else if (/\.png$/i.test(e.name)) list.push(full);
  }
  return list;
}

async function main() {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch (_) {
    console.error('Install sharp first: npm install -D sharp');
    process.exit(1);
  }

  const files = findPngs(targetDir);
  if (files.length === 0) {
    console.log('No PNG files in', targetDir);
    return;
  }

  console.log(dryRun ? '[dry-run]' : 'Compressing', files.length, 'PNG(s) in', path.relative(process.cwd(), targetDir), lossless ? '(lossless)' : `(palette quality=${quality} colors=${colors})`);
  let totalBefore = 0;
  let totalAfter = 0;

  for (const file of files) {
    const before = fs.statSync(file).size;
    totalBefore += before;

    if (dryRun) {
      console.log('  ', path.relative(targetDir, file), (before / 1024).toFixed(1) + ' KB');
      totalAfter += before;
      continue;
    }

    const buf = fs.readFileSync(file);
    let out;
    try {
      out = await sharp(buf)
        .png(pngOptions)
        .toBuffer();
    } catch (err) {
      console.warn('  skip', path.relative(targetDir, file), err.message);
      totalAfter += before;
      continue;
    }

    const after = out.length;
    if (after < before) {
      fs.writeFileSync(file, out);
      totalAfter += after;
      const pct = ((1 - after / before) * 100).toFixed(0);
      console.log('  ✓', path.relative(targetDir, file), (before / 1024).toFixed(1) + ' → ' + (after / 1024).toFixed(1) + ' KB (-' + pct + '%)');
    } else {
      totalAfter += before;
    }
  }

  const saved = totalBefore - totalAfter;
  const pct = totalBefore > 0 ? ((saved / totalBefore) * 100).toFixed(1) : 0;
  console.log('');
  console.log('Total:', (totalBefore / 1024 / 1024).toFixed(2), 'MB →', (totalAfter / 1024 / 1024).toFixed(2), 'MB, saved', (saved / 1024 / 1024).toFixed(2), 'MB (' + pct + '%)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
