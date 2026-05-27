const fs = require('fs');
const path = require('path');

function countLines(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  return content.split('\n').length;
}

function findTsFiles(dir) {
  const results = [];
  const items = fs.readdirSync(dir);
  
  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      results.push(...findTsFiles(fullPath));
    } else if (item.endsWith('.ts') || item.endsWith('.tsx')) {
      const lines = countLines(fullPath);
      results.push({ file: fullPath, lines });
    }
  }
  
  return results;
}

const files = findTsFiles('src/game');
files.sort((a, b) => b.lines - a.lines);

console.log('文件行数统计（按行数降序）：\n');
files.forEach(({ file, lines }) => {
  console.log(`${lines.toString().padStart(5)} 行 - ${file}`);
});

console.log('\n\n超过1000行的文件：');
const largeFiles = files.filter(f => f.lines > 1000);
largeFiles.forEach(({ file, lines }) => {
  console.log(`${lines.toString().padStart(5)} 行 - ${file}`);
});
