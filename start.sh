#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="${PLATFORM_PYTHON:-$ROOT_DIR/.venv/bin/python}"

# 运行管理子命令直接交给 manage.py，不混入启动参数解析。
case "${1:-}" in
  logs|stop|status)
    COMMAND="$1"
    shift
    if [[ ! -x "$PYTHON_BIN" ]]; then
      printf '%s\n' '未找到项目 Python 环境，请先执行 ./setup.sh。' >&2
      exit 1
    fi
    exec "$PYTHON_BIN" "$ROOT_DIR/scripts/manage.py" "$COMMAND" "$@"
    ;;
  start) shift ;;
esac

MODE=background
EXPLICIT_MODE=""
RELOAD=true
EXPLICIT_RELOAD=""
ARGS=()
for arg in "$@"; do
  case "$arg" in
    --background|--foreground)
      if [[ -n "$EXPLICIT_MODE" && "$EXPLICIT_MODE" != "${arg#--}" ]]; then
        printf '%s\n' '--background 与 --foreground 不能同时使用。' >&2
        exit 2
      fi
      EXPLICIT_MODE="${arg#--}"
      MODE="$EXPLICIT_MODE"
      ;;
    --reload|--no-reload)
      if [[ -n "$EXPLICIT_RELOAD" && "$EXPLICIT_RELOAD" != "$arg" ]]; then
        printf '%s\n' '--reload 与 --no-reload 不能同时使用。' >&2
        exit 2
      fi
      EXPLICIT_RELOAD="$arg"
      [[ "$arg" == --reload ]] && RELOAD=true || RELOAD=false
      ;;
    -h|--help)
      cat <<'HELP'
用法：./start.sh [--foreground | --background] [--reload | --no-reload] [--api-port PORT] [--frontend-port PORT]
      ./start.sh stop | status
      ./start.sh logs [--name LOG_FILE] [--limit 1..500]

默认在后台启动 FastAPI 与 Vite，开启前后端热更新（含后端 Python / showcase.json 自动重载），就绪后返回终端，日志写入 logs/。
  --foreground         显式在前台运行，占用当前终端；按 Ctrl+C 停止
  --background         显式在后台运行（默认）；使用 ./start.sh stop 停止
  --reload             后端源码修改后自动重启（默认开启）
  --no-reload          关闭后端自动重载，仅保留前端 Vite 热更新
  --api-port PORT      后端端口（默认 PLATFORM_API_PORT 或 8100）
  --frontend-port PORT 前端端口（默认 PLATFORM_FRONTEND_PORT 或 5173）
  -h, --help           显示本说明

查看后台状态：./start.sh status
查看日志：./start.sh logs --name backend.log --limit 100
切换重载模式：先执行 ./start.sh stop，再用所需参数启动。
HELP
      exit 0
      ;;
    *) ARGS+=("$arg") ;;
  esac
done

if [[ "$RELOAD" == true ]]; then
  ARGS+=("--reload")
fi

if [[ ! -x "$PYTHON_BIN" ]]; then
  printf '%s\n' '未找到项目 Python 环境，请先执行 ./setup.sh。' >&2
  exit 1
fi
if [[ "$MODE" == background ]]; then
  exec "$PYTHON_BIN" "$ROOT_DIR/scripts/manage.py" start ${ARGS[@]+"${ARGS[@]}"}
fi
exec "$PYTHON_BIN" "$ROOT_DIR/scripts/dev.py" ${ARGS[@]+"${ARGS[@]}"}
