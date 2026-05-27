import { defineConfig } from 'vite';
import { viteSingleFile } from "vite-plugin-singlefile";
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from "url";
import { autoAssetsPlugin } from "./auto-assets-plugin.js";
import { configEmbedPlugin } from "./config-embed-plugin.js";
import { enhancedAutoAssetsPlugin } from "./enhanced-auto-assets-plugin.js";
import { productionOptimizationPlugin } from "./production-optimization-plugin.js";

/**
 * 增强的生产构建配置
 * 包含高级优化、代码分割、缓存策略等
 */

const isAnalysis = process.env.ANALYZE === 'true';
const isLegacyBuild = process.env.LEGACY === 'true';

const phasermsg = () => {
    return {
        name: 'phasermsg',
        buildStart() {
            process.stdout.write(`🚀 Building for production (Enhanced)...\n`);
            if (isAnalysis) {
                process.stdout.write(`📊 Bundle analysis enabled\n`);
            }
            if (isLegacyBuild) {
                process.stdout.write(`🔄 Legacy browser support enabled\n`);
            }
        },
        buildEnd() {
            const line = "-".repeat(60);
            const msg = `✨ 数独游戏构建完成！Ready for production deployment! ✨`;
            process.stdout.write(`${line}\n${msg}\n${line}\n`);
            
            if (isAnalysis) {
                process.stdout.write(`📊 Check dist/analysis/ for bundle reports\n`);
            }
        }
    }
}

export default defineConfig({
    base: './',
    plugins: [
        react({
            // React优化配置
            babel: {
                plugins: [
                    // AppLovin兼容性：移除所有console（包括error和warn）
                    ['transform-remove-console']
                ]
            }
        }),
        phasermsg(),
        viteSingleFile({
            // 单文件配置优化
            removeViteModuleLoader: true,
            inlinePattern: ['**/*.css']
        }),
        enhancedAutoAssetsPlugin({
            assetsDir: 'src/assets',
            fileTypes: '**/*.{png,jpg,jpeg,gif,webp,mp3,wav,ogg,json,atlas,txt}',
            excludePatterns: ['**/spine/**', '**/temp/**', '**/cache/**'],
            verbose: true,
            enableOptimization: true,
            imageOptimization: {
                enabled: true,
                quality: 85,
                maxWidth: 2048,
                maxHeight: 2048
            },
            audioProcessing: {
                enabled: true,
                preferredFormat: 'mp3',
                fallbackFormats: ['ogg', 'wav']
            }
        }),
        configEmbedPlugin({
            configFiles: ['src/game/config/output-config.json'],
            embedKey: 'EMBEDDED_CONFIG',
            verbose: true,
            minify: true
        }),
        productionOptimizationPlugin({
            enableCodeSplitting: true,
            enableTreeShaking: true,
            enableBundleAnalysis: isAnalysis,
            enableLegacySupport: isLegacyBuild,
            compressionLevel: 'high'
        })
    ],
    resolve: {
        alias: [
            { find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url)) },
            { find: '@game', replacement: fileURLToPath(new URL('../src/game', import.meta.url)) },
            { find: '@assets', replacement: fileURLToPath(new URL('../src/assets', import.meta.url)) },
            { find: '@components', replacement: fileURLToPath(new URL('../src/components', import.meta.url)) }
        ]
    },
    define: {
        // 环境变量定义
        __DEV__: false,
        __PROD__: true,
        __VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0'),
        __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
        'process.env.NODE_ENV': JSON.stringify('production')
    },
    logLevel: 'warning',
    build: {
        target: isLegacyBuild ? ['es2015', 'chrome63', 'firefox67', 'safari11.1'] : 'es2020',
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false, // 生产环境不需要源码映射
        minify: 'terser',
        terserOptions: {
            compress: {
                passes: 3,
                drop_console: true,
                drop_debugger: true,
                pure_funcs: [
                    'console.log',
                    'console.info',
                    'console.debug',
                    'console.warn',      // AppLovin关键：移除warn
                    'console.error',     // AppLovin关键：移除error
                    'console.trace',
                    'console.time',
                    'console.timeEnd'
                ],
                unsafe: true,
                unsafe_comps: true,
                unsafe_Function: true,
                unsafe_math: true,
                unsafe_symbols: true,
                unsafe_methods: true,
                unsafe_proto: true,
                unsafe_regexp: true,
                unsafe_undefined: true,
                toplevel: true
            },
            mangle: {
                safari10: true,
                toplevel: true
            },
            format: {
                comments: false,
                ecma: 2020
            }
        },
        rollupOptions: {
            input: {
                main: fileURLToPath(new URL('../index.html', import.meta.url))
            },
            output: {
                // 代码分割策略
                manualChunks: {
                    // React相关
                    'react-vendor': ['react', 'react-dom'],
                    // Phaser相关
                    'phaser-vendor': ['phaser'],
                    // Spine相关
                    'spine-vendor': ['@esotericsoftware/spine-phaser-v3'],
                    // 游戏核心逻辑
                    'game-core': [
                        './src/game/logic/SudokuGame.ts',
                        './src/game/logic/GameState.ts',
                        './src/game/logic/SudokuValidator.ts'
                    ],
                    // 游戏组件
                    'game-components': [
                        './src/game/components/SudokuBoard.ts',
                        './src/game/components/NumberSprite.ts',
                        './src/game/components/UIComponents.ts'
                    ],
                    // 优化模块
                    'game-optimization': [
                        './src/game/optimization/PerformanceMonitor.ts',
                        './src/game/optimization/MemoryManager.ts',
                        './src/game/optimization/ResourceOptimizer.ts'
                    ],
                    // 测试模块（开发时）
                    'game-tests': [
                        './src/game/tests/CompatibilityTest.ts',
                        './src/game/tests/PerformanceTest.ts'
                    ]
                },
                chunkFileNames: (chunkInfo) => {
                    const facadeModuleId = chunkInfo.facadeModuleId ? 
                        chunkInfo.facadeModuleId.split('/').pop().replace(/\.\w+$/, '') : 'chunk';
                    return `assets/js/[name]-[hash].js`;
                },
                entryFileNames: 'assets/js/[name]-[hash].js',
                assetFileNames: (assetInfo) => {
                    const info = assetInfo.name.split('.');
                    const ext = info[info.length - 1];
                    if (/\.(mp3|wav|ogg|m4a|aac)$/.test(assetInfo.name)) {
                        return `assets/audio/[name]-[hash].${ext}`;
                    }
                    if (/\.(png|jpe?g|gif|svg|webp|ico|bmp|tiff)$/.test(assetInfo.name)) {
                        return `assets/images/[name]-[hash].${ext}`;
                    }
                    if (/\.(woff2?|eot|ttf|otf)$/.test(assetInfo.name)) {
                        return `assets/fonts/[name]-[hash].${ext}`;
                    }
                    return `assets/[name]-[hash].${ext}`;
                }
            },
            external: [],
            plugins: []
        },
        // 性能优化
        reportCompressedSize: true,
        chunkSizeWarningLimit: 1000,
        cssCodeSplit: true,
        // 资源内联阈值
        assetsInlineLimit: 4096,
        // 清理输出目录
        emptyOutDir: true
    },
    optimizeDeps: {
        include: [
            'react',
            'react-dom',
            'phaser',
            '@esotericsoftware/spine-phaser-v3'
        ],
        exclude: [
            // 排除开发时依赖
        ]
    },
    esbuild: {
        legalComments: 'none',
        treeShaking: true,
        minifyIdentifiers: true,
        minifySyntax: true,
        minifyWhitespace: true
    },
    assetsInclude: [
        '**/*.gltf', 
        '**/*.glb', 
        '**/*.mpeg',
        '**/*.atlas',
        '**/*.spine'
    ],
    // 实验性功能
    experimental: {
        buildAdvancedBaseOptions: true,
        renderBuiltUrl: (filename, { hostType }) => {
            if (hostType === 'js') {
                return `./assets/${filename}`;
            } else {
                return { relative: true };
            }
        }
    }
});