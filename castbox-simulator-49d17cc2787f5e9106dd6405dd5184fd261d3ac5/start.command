#!/bin/bash
# 双击启动 Simulator + arrow-playable--拖动进度优化
# macOS：.command 文件会在 Terminal 中运行

DIR="$(cd "$(dirname "$0")" && pwd)"
SIMULATOR_DIR="$DIR/simulator"
ARROW_DIR="$DIR/arrow/arrow-playable--拖动进度优化"
SIM_PORT=8080
ARROW_PORT=8082

echo "==============================="
echo "  Playables 启动器"
echo "==============================="
echo ""

# ── 检测并安装依赖 ─────────────────────────────────────────
install_if_needed() {
  local label="$1"
  local dir="$2"
  if [ ! -d "$dir/node_modules" ]; then
    echo "📦 $label：正在 npm install..."
    (cd "$dir" && npm install)
    if [ $? -ne 0 ]; then
      echo "❌ $label：npm install 失败"
      exit 1
    fi
    echo "✅ $label：安装完成"
  else
    echo "✅ $label：依赖已就绪"
  fi
}

install_if_needed "simulator" "$SIMULATOR_DIR"
install_if_needed "arrow-playable--拖动进度优化" "$ARROW_DIR"

echo ""

# ── 启动 arrow dev server ──────────────────────────────────
echo "🎮 启动 arrow-playable--拖动进度优化（端口 $ARROW_PORT）..."
(cd "$ARROW_DIR" && npm run dev) &
ARROW_PID=$!

# ── 启动 simulator dev server ─────────────────────────────
echo "🖥️  启动 simulator（端口 $SIM_PORT）..."
(cd "$SIMULATOR_DIR" && npm run dev) &
SIM_PID=$!

# ── 等待 simulator 就绪 ───────────────────────────────────
echo "⏳ 等待 simulator 就绪..."
MAX_WAIT=60
ELAPSED=0
ACTUAL_SIM_PORT=""
while [ $ELAPSED -lt $MAX_WAIT ]; do
  for P in 8080 8081 8082 8083 8084 8085; do
    if curl -s -o /dev/null "http://localhost:$P"; then
      # 确认是 simulator（不是 arrow）
      if [ "$P" != "$ARROW_PORT" ]; then
        ACTUAL_SIM_PORT="$P"
        break 2
      fi
    fi
  done
  sleep 1
  ELAPSED=$((ELAPSED + 1))
done

# ── 等待 arrow 就绪 ───────────────────────────────────────
echo "⏳ 等待 arrow dev server 就绪..."
ELAPSED=0
ACTUAL_ARROW_PORT=""
while [ $ELAPSED -lt $MAX_WAIT ]; do
  if curl -s -o /dev/null "http://localhost:$ARROW_PORT"; then
    ACTUAL_ARROW_PORT="$ARROW_PORT"
    break
  fi
  # arrow 可能因端口冲突换了端口
  for P in 8082 8083 8084 8085 8086; do
    if [ "$P" != "$ACTUAL_SIM_PORT" ] && curl -s -o /dev/null "http://localhost:$P" 2>/dev/null; then
      ACTUAL_ARROW_PORT="$P"
      break 2
    fi
  done
  sleep 1
  ELAPSED=$((ELAPSED + 1))
done

if [ -z "$ACTUAL_SIM_PORT" ]; then
  echo "⚠️  Simulator 未就绪，使用默认端口 $SIM_PORT"
  ACTUAL_SIM_PORT="$SIM_PORT"
fi
if [ -z "$ACTUAL_ARROW_PORT" ]; then
  echo "⚠️  Arrow dev server 未就绪，使用默认端口 $ARROW_PORT"
  ACTUAL_ARROW_PORT="$ARROW_PORT"
fi

# ── 打开浏览器（Simulator 加载 Arrow）────────────────────
URL="http://localhost:${ACTUAL_SIM_PORT}/?simPort=${ACTUAL_ARROW_PORT}"
echo ""
echo "🌐 打开浏览器：$URL"
open "$URL"
echo ""
printf '\e]8;;%s\e\\👉 %s\e]8;;\e\\\n' "$URL" "$URL"
echo ""
echo "Simulator PID: $SIM_PID（端口 $ACTUAL_SIM_PORT）"
echo "Arrow PID:     $ARROW_PID（端口 $ACTUAL_ARROW_PORT）"
echo "关闭此窗口将停止所有 dev server"
echo ""

# 保持窗口打开，任意一个进程退出时提示
wait
