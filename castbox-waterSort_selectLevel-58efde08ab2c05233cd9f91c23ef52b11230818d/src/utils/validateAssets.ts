import { AssetKeys, AssetPaths } from '@/constants/assets';

// 验证资源文件是否存在的工具函数
export async function validateAssetPaths(): Promise<{ valid: boolean; missing: string[]; errors: string[] }> {
    const missing: string[] = [];
    const errors: string[] = [];
    
    // 检查所有资源路径映射
    for (const [key, path] of Object.entries(AssetPaths)) {
        try {
            // 构建完整的资源路径
            const fullPath = `/src/assets/${path}`;
            
            // 这里我们只是验证路径格式，实际的文件存在性检查需要在运行时进行
            if (!path || path.trim() === '') {
                missing.push(key);
                errors.push(`Asset key "${key}" has empty path`);
            }
            
            // 检查路径格式
            if (!path.match(/\.(png|jpg|jpeg|gif|mp3|wav|ogg)$/i)) {
                errors.push(`Asset key "${key}" has invalid file extension: ${path}`);
            }
            
        } catch (error) {
            errors.push(`Error validating asset "${key}": ${error}`);
        }
    }
    
    return {
        valid: missing.length === 0 && errors.length === 0,
        missing,
        errors
    };
}

// 验证资源键值的一致性
export function validateAssetKeys(): { valid: boolean; issues: string[] } {
    const issues: string[] = [];
    
    // 检查AssetKeys中的所有键是否都在AssetPaths中有对应的路径
    for (const key of Object.values(AssetKeys)) {
        if (!(key in AssetPaths)) {
            issues.push(`Asset key "${key}" is missing from AssetPaths`);
        }
    }
    
    // 检查AssetPaths中的所有键是否都在AssetKeys中定义
    for (const key of Object.keys(AssetPaths)) {
        if (!Object.values(AssetKeys).includes(key as any)) {
            issues.push(`Asset path key "${key}" is not defined in AssetKeys`);
        }
    }
    
    return {
        valid: issues.length === 0,
        issues
    };
}

// 生成资源加载报告
export function generateAssetReport(): string {
    const pathValidation = validateAssetKeys();
    
    let report = '# 资源加载系统验证报告\n\n';
    
    report += '## 资源统计\n';
    report += `- 总资源数量: ${Object.keys(AssetPaths).length}\n`;
    report += `- 背景图片: ${Object.values(AssetKeys).filter(k => k.includes('bg-')).length}\n`;
    report += `- 开屏素材: ${Object.values(AssetKeys).filter(k => k.includes('splash-') || k.includes('liquid-flow-')).length}\n`;
    report += `- 瓶子素材: ${Object.values(AssetKeys).filter(k => k.includes('bottle-')).length}\n`;
    report += `- 液体素材: ${Object.values(AssetKeys).filter(k => k.includes('liquid-') && !k.includes('liquid-flow-')).length}\n`;
    report += `- UI元素: ${Object.values(AssetKeys).filter(k => k.includes('ui-')).length}\n`;
    report += `- 文字图片: ${Object.values(AssetKeys).filter(k => k.includes('text-')).length}\n`;
    report += `- 音效文件: ${Object.values(AssetKeys).filter(k => k.includes('sound-')).length}\n\n`;
    
    report += '## 验证结果\n';
    if (pathValidation.valid) {
        report += '✅ 所有资源键值映射正确\n\n';
    } else {
        report += '❌ 发现资源键值映射问题:\n';
        pathValidation.issues.forEach(issue => {
            report += `- ${issue}\n`;
        });
        report += '\n';
    }
    
    report += '## 资源路径映射\n';
    for (const [key, path] of Object.entries(AssetPaths)) {
        report += `- ${key}: ${path}\n`;
    }
    
    return report;
}

// 在开发环境中运行验证
if (import.meta.env.DEV) {
    const keyValidation = validateAssetKeys();
    if (!keyValidation.valid) {
        console.error('❌ 资源键值映射验证失败:', keyValidation.issues);
    }
    
    validateAssetPaths().then(pathValidation => {
        if (!pathValidation.valid) {
            console.error('❌ 资源路径验证失败:', pathValidation.errors);
        }
    });
}