import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from "url";
import { autoAssetsPlugin } from "./auto-assets-plugin.js";
import { constantsApiPlugin } from "./constants-api-plugin.mjs";


// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
        constantsApiPlugin(),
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
        port: 8082,
        watch: {
            ignored: ['**/output-config.json'],
        },
    }
})
