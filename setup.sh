#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BOOTSTRAP="${PLATFORM_SETUP_PYTHON:-python3}"

command -v "$PYTHON_BOOTSTRAP" >/dev/null || {
  printf '%s\n' '请先安装 Python 3.11 或更高版本。' >&2
  exit 1
}
command -v npm >/dev/null || {
  printf '%s\n' '请先安装 Node.js 与 npm。' >&2
  exit 1
}
command -v node >/dev/null || {
  printf '%s\n' '请先安装 Node.js。' >&2
  exit 1
}

node -e 'const major = Number(process.versions.node.split(".")[0]); if (!(major === 18 || major === 20 || major >= 22)) { console.error("当前前端需要 Node.js 18.x、20.x 或 22 及以上。"); process.exit(1); }'
"$PYTHON_BOOTSTRAP" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else "需要 Python 3.11 或更高版本")'

if [[ ! -x "$ROOT_DIR/.venv/bin/python" ]]; then
  "$PYTHON_BOOTSTRAP" -m venv "$ROOT_DIR/.venv"
fi
"$ROOT_DIR/.venv/bin/python" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 11) else "已有 .venv 需要 Python 3.11 或更高版本，请使用该版本重新创建")'
"$ROOT_DIR/.venv/bin/python" -m pip install -r "$ROOT_DIR/backend/requirements.txt"
if [[ -f "$ROOT_DIR/package-lock.json" ]]; then
  (cd "$ROOT_DIR" && npm ci)
else
  (cd "$ROOT_DIR" && npm install)
fi

printf '%s\n' '依赖安装完成。使用 ./start.sh 启动前后端热更新服务。'
