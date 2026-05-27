import { defineConfig } from 'vite';
import { viteSingleFile } from "vite-plugin-singlefile"
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from "url";
import { enhancedAutoAssetsPlugin } from "./enhanced-auto-assets-plugin.js";
import { configEmbedPlugin } from "./config-embed-plugin.js";

const phasermsg = () => {
    return {
        name: 'phasermsg',
        buildStart() {
            process.stdout.write(`Building for production...\n`);
        },
        buildEnd() {
            const line = "---------------------------------------------------------";
            const msg = `❤️❤️❤️ Tell us about your game! - games@phaser.io ❤️❤️❤️`;
            process.stdout.write(`${line}\n${msg}\n${line}\n`);

            process.stdout.write(`✨ Done ✨\n`);
        }
    }
}

export default defineConfig({
    base: './',
    plugins: [
        react(),
        phasermsg(),
        viteSingleFile(),
        enhancedAutoAssetsPlugin({
            assetsDir: 'src/assets',
            fileTypes: '**/*.{png,jpg,jpeg,gif,webp,mp3,wav,ogg,json,atlas,txt}',
            excludePatterns: ['**/spine/**', '**/temp/**', '**/cache/**'],
            verbose: true,
            enableOptimization: true,
            audioProcessing: {
                enabled: true,
                preferredFormat: 'mp3',
                fallbackFormats: ['ogg', 'wav']
            }
        }),
        configEmbedPlugin({
            configFiles: ['src/game/config/output-config.json'],
            embedKey: 'EMBEDDED_CONFIG',
            verbose: true
        })
    ],
    resolve: {
        alias: [
            {find: '@', replacement: fileURLToPath(new URL('../src', import.meta.url))}
        ]
    },
    logLevel: 'warning',
    build: {
        minify: 'terser',
        terserOptions: {
            compress: {
                passes: 2,
                                drop_console: true,
                drop_debugger: true
            },
            mangle: true,
            format: {
                comments: false
            }
        }
    },
    assetsInclude: ['**/*.gltf', '**/*.glb', "**/*.mpeg"]
});
