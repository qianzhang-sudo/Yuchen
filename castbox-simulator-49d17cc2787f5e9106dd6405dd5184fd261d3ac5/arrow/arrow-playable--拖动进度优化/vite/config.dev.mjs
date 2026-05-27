import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from "url";
import { autoAssetsPlugin } from "./auto-assets-plugin.js";
import { constantsApiPlugin } from "./constants-api-plugin.mjs";
import { screenshotCapturePlugin } from "./screenshot-capture-plugin.mjs";


// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
        constantsApiPlugin(),
        screenshotCapturePlugin(),
        autoAssetsPlugin({
            assetsDir: 'src/assets',
            verbose: true
        }),
    ],
    resolve: {
        alias: [
            {find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url))}
        ]
    },
    server: {
        port: 8082,  // ballsort 用 8081，arrow 用 8082，避免冲突
        host: true,   // 监听 0.0.0.0，手机可通过局域网 IP 访问
        strictPort: false,
        watch: {
            ignored: ['**/output-config.json'],
        },
    }
})
