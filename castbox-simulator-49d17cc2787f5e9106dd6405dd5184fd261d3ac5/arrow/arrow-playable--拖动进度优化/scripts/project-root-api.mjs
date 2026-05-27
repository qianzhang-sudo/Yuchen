/**
 * 项目根路径 API - 独立脚本，供 constants-api-plugin 等 dev 工具调用
 * 不包含任何游戏业务逻辑，仅提供项目根目录的绝对路径
 */
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * 获取当前游戏项目的根目录绝对路径
 * 脚本位于 scripts/ 下，故项目根为 __dirname 的父目录
 * @returns {string} 项目根目录的绝对路径
 */
export function getProjectRoot() {
  return path.resolve(__dirname, '..');
}
