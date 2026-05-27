import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from "url";
import { enhancedAutoAssetsPlugin } from "./enhanced-auto-assets-plugin.js";


// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
        enhancedAutoAssetsPlugin({
            assetsDir: 'src/assets',
            fileTypes: '**/*.{png,jpg,jpeg,gif,webp,mp3,wav,ogg,json,atlas,txt}',
            excludePatterns: ['**/spine/**', '**/temp/**', '**/cache/**'],
            verbose: true,
            enableOptimization: false, // 开发环境不优化
        }),
    ],
    resolve: {
        alias: [
            {find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url))}
        ]
    },
    server: {
        port: 8080,
        host: true
    }
})
