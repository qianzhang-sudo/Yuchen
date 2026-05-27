const fs = require('fs');

function analyzeStructure(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  
  const analysis = {
    className: '',
    methods: [],
    properties: [],
    imports: []
  };
  
  let currentMethod = null;
  let braceDepth = 0;
  let classStartLine = -1;
  
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const lineNum = index + 1;
    
    // 检测类定义
    if (trimmed.match(/^export\s+class\s+(\w+)/)) {
      const match = trimmed.match(/^export\s+class\s+(\w+)/);
      analysis.className = match[1];
      classStartLine = lineNum;
      braceDepth = 0;
    }
    
    // 检测导入
    if (trimmed.startsWith('import ')) {
      analysis.imports.push({ line: lineNum, content: trimmed });
    }
    
    // 在类内部，检测方法和属性
    if (classStartLine > 0) {
      // 检测方法定义
      const methodMatch = trimmed.match(/^(private|public|protected|async)?\s*(private|public|protected|async)?\s*(\w+)\s*\(/);
      if (methodMatch && !trimmed.includes('//')) {
        if (currentMethod) {
          currentMethod.endLine = lineNum - 1;
          currentMethod.lineCount = currentMethod.endLine - currentMethod.startLine + 1;
          analysis.methods.push(currentMethod);
        }
        
        const methodName = methodMatch[3];
        currentMethod = {
          name: methodName,
          visibility: methodMatch[1] || methodMatch[2] || 'public',
          startLine: lineNum,
          endLine: -1,
          lineCount: 0
        };
      }
      
      // 检测属性定义
      const propMatch = trimmed.match(/^(private|public|protected)\s+(\w+)(\?)?:\s*(.+);?$/);
      if (propMatch && !currentMethod) {
        analysis.properties.push({
          name: propMatch[2],
          visibility: propMatch[1],
          type: propMatch[4],
          line: lineNum
        });
      }
      
      // 跟踪大括号深度
      for (const char of line) {
        if (char === '{') braceDepth++;
        if (char === '}') braceDepth--;
        
        if (braceDepth === 0 && currentMethod && classStartLine > 0) {
          currentMethod.endLine = lineNum;
          currentMethod.lineCount = currentMethod.endLine - currentMethod.startLine + 1;
          analysis.methods.push(currentMethod);
          currentMethod = null;
        }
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

console.log('文件结构分析\n' + '='.repeat(100) + '\n');

files.forEach(file => {
  if (!fs.existsSync(file)) {
    console.log(`文件不存在: ${file}\n`);
    return;
  }
  
  const analysis = analyzeStructure(file);
  
  console.log(`\n文件: ${file}`);
  console.log(`类名: ${analysis.className}`);
  console.log(`导入数量: ${analysis.imports.length}`);
  console.log(`属性数量: ${analysis.properties.length}`);
  console.log(`方法数量: ${analysis.methods.length}`);
  
  // 按行数降序排序方法
  const sortedMethods = [...analysis.methods].sort((a, b) => b.lineCount - a.lineCount);
  
  console.log(`\n  前15个最大的方法:`);
  sortedMethods.slice(0, 15).forEach(method => {
    console.log(`    ${method.visibility.padEnd(10)} ${method.name.padEnd(40)} (${method.lineCount.toString().padStart(3)}行) [${method.startLine}-${method.endLine}]`);
  });
  
  // 分组建议
  console.log(`\n  拆分建议:`);
  const totalLines = sortedMethods.reduce((sum, m) => sum + m.lineCount, 0);
  const avgLinesPerFile = 350;
  const suggestedFiles = Math.ceil(totalLines / avgLinesPerFile);
  console.log(`    建议拆分成 ${suggestedFiles} 个文件（每个文件约${avgLinesPerFile}行）`);
  
  console.log('\n' + '-'.repeat(100));
});
