import fs from 'fs';
import path from 'path';

/**
 * Vite 插件：将配置文件嵌入到 HTML 中
 * 支持将 JSON 配置文件转换为 base64 编码并嵌入到构建后的 HTML
 */
export function configEmbedPlugin(options = {}) {
  const {
    root = process.cwd(), // 项目根目录，避免 process.cwd() 在 spawn 等场景下错误
    configFiles = ['src/game/config/output-config.json'], // 默认配置文件列表
    embedKey = 'EMBEDDED_CONFIG', // 嵌入到 HTML 中的变量名
    verbose = false
  } = options;

  return {
    name: 'config-embed-plugin',
    
    writeBundle(options, bundle) {
      if (verbose) {
        console.log('🔧 Config Embed Plugin: Processing configuration files in writeBundle...');
      }

      // 读取并处理所有配置文件（使用 root 确保路径正确）
      const embeddedConfigs = {};
      
      for (const configFile of configFiles) {
        try {
          const configPath = path.join(root, configFile);
          
          if (fs.existsSync(configPath)) {
            const configContent = fs.readFileSync(configPath, 'utf-8');
            const fileName = path.basename(configFile);
            
            // 将 JSON 内容转换为 base64
            const base64Content = Buffer.from(configContent, 'utf-8').toString('base64');
            
            // 使用正确的格式：application/octet-stream---[jsonbase64]
            embeddedConfigs[fileName] = `application/octet-stream---${base64Content}`;
            
            if (verbose) {
              console.log(`✅ Processed: ${fileName} (${configContent.length} chars -> ${base64Content.length} base64 chars)`);
            }
          } else {
            if (verbose) {
              console.warn(`⚠️  Config file not found: ${configFile}`);
            }
          }
        } catch (error) {
          console.error(`❌ Error processing config file ${configFile}:`, error.message);
        }
      }

      // 查找输出目录中的 HTML 文件并嵌入配置（outputDir 相对 root 解析）
      const outputDir = path.isAbsolute(options.dir || '') ? (options.dir || 'dist') : path.join(root, options.dir || 'dist');
      const htmlFiles = fs.readdirSync(outputDir).filter(file => file.endsWith('.html'));
      
      htmlFiles.forEach(fileName => {
        const filePath = path.join(outputDir, fileName);
        
        try {
          let htmlContent = fs.readFileSync(filePath, 'utf-8');
          
          // 创建嵌入脚本（data-embed-config 标记：remove-script 不包装此脚本）
          // 插入到 <head> 后、其他脚本前，确保游戏加载前配置已就绪
          const embedScript = `
<script data-embed-config="true">window.${embedKey}=${JSON.stringify(embeddedConfigs)};</script>`;

          if (htmlContent.includes('<head>')) {
            htmlContent = htmlContent.replace('<head>', `<head>${embedScript}`);
          } else if (htmlContent.includes('</head>')) {
            htmlContent = htmlContent.replace('</head>', `${embedScript}\n</head>`);
          } else {
            htmlContent = htmlContent.replace('<body>', `<body>${embedScript}`);
          }
          
          fs.writeFileSync(filePath, htmlContent);
          
          if (verbose) {
            console.log(`🎯 Embedded ${Object.keys(embeddedConfigs).length} config(s) into ${fileName}`);
          }
        } catch (error) {
          console.error(`❌ Error processing HTML file ${fileName}:`, error.message);
        }
      });
    }
  };
}