const fs = require('fs');

function analyzeFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  
  const analysis = {
    totalLines: lines.length,
    consoleLogs: [],
    commentedCode: [],
    emptyLines: 0,
    commentLines: 0
  };
  
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    
    // 检测空行
    if (trimmed === '') {
      analysis.emptyLines++;
    }
    
    // 检测 console.log
    if (trimmed.includes('console.log') || trimmed.includes('console.error') || trimmed.includes('console.warn')) {
      analysis.consoleLogs.push({ line: index + 1, content: line });
    }
    
    // 检测注释掉的代码
    if (trimmed.startsWith('//') && !trimmed.startsWith('///')) {
      // 检查是否是真正的注释掉的代码（不是文档注释）
      const commentContent = trimmed.substring(2).trim();
      if (commentContent.includes('=') || commentContent.includes('(') || commentContent.includes(';') || commentContent.startsWith('this.')) {
        analysis.commentedCode.push({ line: index + 1, content: line });
      } else if (!commentContent.startsWith('=') && !commentContent.startsWith('导入')) {
        analysis.commentLines++;
      }
    }
  });
  
  return analysis;
}

const files = [
  'src/game/scenes/Game.ts',
  'src/game/components/SudokuBoard.ts',
  'src/game/components/UIComponents.ts',
  'src/game/guides/GuideSystem.ts',
  'src/game/guides/TwoStepGuideController.ts'
];

console.log('代码质量分析报告\n' + '='.repeat(80) + '\n');

files.forEach(file => {
  if (!fs.existsSync(file)) {
    console.log(`文件不存在: ${file}\n`);
    return;
  }
  
  const analysis = analyzeFile(file);
  
  console.log(`\n文件: ${file}`);
  console.log(`总行数: ${analysis.totalLines}`);
  console.log(`空行数: ${analysis.emptyLines}`);
  console.log(`注释行数: ${analysis.commentLines}`);
  console.log(`Console日志数: ${analysis.consoleLogs.length}`);
  console.log(`注释掉的代码行数: ${analysis.commentedCode.length}`);
  
  const cleanableLines = analysis.consoleLogs.length + analysis.commentedCode.length;
  console.log(`可清理的行数估算: ${cleanableLines}`);
  console.log(`清理后估算行数: ${analysis.totalLines - cleanableLines}`);
  
  if (analysis.consoleLogs.length > 0) {
    console.log(`\n  前10个Console日志:`);
    analysis.consoleLogs.slice(0, 10).forEach(item => {
      console.log(`    行${item.line}: ${item.content.trim()}`);
    });
  }
  
  if (analysis.commentedCode.length > 0) {
    console.log(`\n  前10个注释掉的代码:`);
    analysis.commentedCode.slice(0, 10).forEach(item => {
      console.log(`    行${item.line}: ${item.content.trim()}`);
    });
  }
  
  console.log('\n' + '-'.repeat(80));
});
