const fs = require('fs');
const path = require('path');

/**
 * 清理代码文件
 * - 删除注释掉的代码行
 * - 保留错误日志（console.error）
 * - 删除部分调试日志（可配置）
 * - 删除多余的空行（连续3行以上空行压缩为2行）
 */
function cleanupFile(filePath, options = {}) {
  const {
    removeCommentedCode = true,
    removeDebugLogs = false, // 暂时保留调试日志
    removeMultipleEmptyLines = true,
    dryRun = false
  } = options;
  
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const cleanedLines = [];
  let consecutiveEmptyLines = 0;
  let removedLines = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    let shouldRemove = false;
    
    // 检查空行
    if (trimmed === '') {
      consecutiveEmptyLines++;
      if (removeMultipleEmptyLines && consecutiveEmptyLines > 2) {
        shouldRemove = true;
      }
    } else {
      consecutiveEmptyLines = 0;
    }
    
    // 检查注释掉的代码（但保留文档注释和分隔注释）
    if (removeCommentedCode && trimmed.startsWith('//') && !trimmed.startsWith('///')) {
      const commentContent = trimmed.substring(2).trim();
      
      // 识别真正的注释掉的代码
      const codePatterns = [
        /^this\./,
        /^const /,
        /^let /,
        /^var /,
        /^if\s*\(/,
        /^for\s*\(/,
        /^while\s*\(/,
        /^return /,
        /^console\./,
        /^\w+\(/,
        /^\w+\.\w+\(/,
        /=.*;\s*$/,
        /}\s*$/,
      ];
      
      // 保留的注释模式
      const keepPatterns = [
        /^={2,}/,  // 分隔线
        /^-{2,}/,  // 分隔线
        /^导入/,   // 中文注释
        /^TODO:/,  // TODO注释
        /^FIXME:/, // FIXME注释
        /^NOTE:/,  // NOTE注释
        /^\s*$/,   // 空注释
      ];
      
      const isCode = codePatterns.some(pattern => pattern.test(commentContent));
      const shouldKeep = keepPatterns.some(pattern => pattern.test(commentContent));
      
      if (isCode && !shouldKeep) {
        shouldRemove = true;
      }
    }
    
    // 检查调试日志（如果启用）
    if (removeDebugLogs && trimmed.includes('console.log')) {
      shouldRemove = true;
    }
    
    if (!shouldRemove) {
      cleanedLines.push(line);
    } else {
      removedLines++;
    }
  }
  
  const cleanedContent = cleanedLines.join('\n');
  
  if (!dryRun) {
    // 备份原文件
    const backupPath = filePath + '.bak';
    fs.copyFileSync(filePath, backupPath);
    
    // 写入清理后的内容
    fs.writeFileSync(filePath, cleanedContent, 'utf-8');
  }
  
  return {
    originalLines: lines.length,
    cleanedLines: cleanedLines.length,
    removedLines,
    saved: lines.length - cleanedLines.length
  };
}

const files = [
  'src/game/scenes/Game.ts',
  'src/game/components/SudokuBoard.ts',
  'src/game/components/UIComponents.ts',
  'src/game/guides/GuideSystem.ts',
  'src/game/guides/TwoStepGuideController.ts'
];

console.log('代码清理报告\n' + '='.repeat(80) + '\n');
console.log('清理选项：');
console.log('  - 删除注释掉的代码：是');
console.log('  - 删除调试日志：否（保留）');
console.log('  - 压缩多余空行：是\n');

let totalSaved = 0;

files.forEach(file => {
  if (!fs.existsSync(file)) {
    console.log(`❌ 文件不存在: ${file}\n`);
    return;
  }
  
  const result = cleanupFile(file, {
    removeCommentedCode: true,
    removeDebugLogs: false,
    removeMultipleEmptyLines: true,
    dryRun: false // 设置为true进行预览
  });
  
  totalSaved += result.saved;
  
  console.log(`✅ ${file}`);
  console.log(`   原始行数: ${result.originalLines}`);
  console.log(`   清理后: ${result.cleanedLines}`);
  console.log(`   节省: ${result.saved} 行 (${((result.saved / result.originalLines) * 100).toFixed(1)}%)`);
  console.log(`   备份文件: ${file}.bak\n`);
});

console.log('='.repeat(80));
console.log(`\n总计节省: ${totalSaved} 行`);
console.log('\n所有原文件已备份为 .bak 文件');
console.log('如果清理有问题，可以从备份文件恢复');
