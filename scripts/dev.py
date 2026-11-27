#!/usr/bin/env python3
"""Run the local FastAPI and Vite hot-reload development services as one foreground job."""

from __future__ import annotations

import argparse
import errno
import importlib.util
import json
import logging
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from logging.handlers import RotatingFileHandler
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
LOCAL_HTTP = build_opener(ProxyHandler({}))


def private_directory(directory: Path) -> Path:
    if directory.is_symlink():
        raise RuntimeError(f"运行目录不能是符号链接：{directory}")
    directory.mkdir(parents=True, exist_ok=True)
    if directory.is_symlink():
        raise RuntimeError(f"运行目录不能是符号链接：{directory}")
    os.chmod(directory, 0o700)
    return directory


def log_directory() -> Path:
    return Path(os.getenv("PLATFORM_LOG_DIR", str(ROOT / "logs"))).expanduser().resolve()


class PrivateRotatingFileHandler(RotatingFileHandler):
    """Ensure rotated log files keep private 0600 permissions."""

    def _open(self):
        stream = super()._open()
        try:
            os.chmod(self.baseFilename, 0o600)
        except OSError:
            pass
        return stream


def child_environment(api_port: int, frontend_port: int) -> dict[str, str]:
    env = os.environ.copy()
    env.update(
        {
            "PLATFORM_MANAGED": "1",
            "PLATFORM_LOCAL_HOST": "127.0.0.1",
            "PLATFORM_API_PORT": str(api_port),
            "PLATFORM_FRONTEND_PORT": str(frontend_port),
        }
    )
    return env


def port_is_free(host: str, port: int) -> bool:
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind((host, port))
        return True
    except OSError as exc:
        if exc.errno == errno.EADDRINUSE:
            return False
        raise SystemExit(
            f"无法检查本地端口 {host}:{port}，请确认当前环境允许本机监听。"
        ) from None
    finally:
        sock.close()


def health_is_ready(host: str, port: int, *, timeout: float = 0.5) -> bool:
    url = f"http://{host}:{port}/api/health"
    try:
        with LOCAL_HTTP.open(url, timeout=timeout) as response:
            payload = json.load(response)
            return (
                response.status == 200
                and isinstance(payload, dict)
                and payload.get("service") == "platform-example"
            )
    except (OSError, URLError, ValueError):
        return False


def wait_for_health(
    host: str, port: int, process: subprocess.Popen[bytes], label: str
) -> None:
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"{label} 进程在健康检查前退出")
        if health_is_ready(host, port):
            return
        time.sleep(0.25)
    raise RuntimeError(f"{label} 未在 15 秒内通过健康检查")


def terminate(process: subprocess.Popen[bytes] | None, timeout: float = 5) -> None:
    if process is None:
        return
    # 重载器退出后，子进程仍可能占用端口；清理本次创建的整个进程组。
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        process.poll()
        return
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        process.poll()
        try:
            os.killpg(process.pid, 0)
        except ProcessLookupError:
            return
        time.sleep(0.05)
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    try:
        process.wait(timeout=2)
    except subprocess.TimeoutExpired:
        pass


def capture_output(
    process: subprocess.Popen[bytes], name: str, *, echo: bool = False
) -> threading.Thread:
    directory = private_directory(log_directory())
    logger = logging.getLogger(f"platform.process.{name}.{process.pid}")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    max_bytes = int(os.getenv("PLATFORM_LOG_MAX_BYTES", "10485760"))
    backup_count = int(os.getenv("PLATFORM_LOG_BACKUP_COUNT", "5"))
    handler = PrivateRotatingFileHandler(
        directory / f"{name}.log",
        maxBytes=max_bytes,
        backupCount=backup_count,
        encoding="utf-8",
    )
    handler.setFormatter(logging.Formatter("%(asctime)s %(message)s"))
    logger.addHandler(handler)

    def read() -> None:
        try:
            if process.stdout:
                for raw in iter(lambda: process.stdout.readline(8192), b""):
                    line = raw.decode("utf-8", errors="replace").rstrip("\r\n")
                    logger.info("%s", line)
                    if echo and line:
                        print(f"[{name}] {line}", flush=True)
        finally:
            if process.stdout:
                process.stdout.close()
            handler.close()
            logger.removeHandler(handler)

    worker = threading.Thread(target=read, name=f"{name}-log", daemon=True)
    worker.start()
    return worker


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default=os.getenv("PLATFORM_LOCAL_HOST", "127.0.0.1"))
    parser.add_argument(
        "--api-port", type=int, default=int(os.getenv("PLATFORM_API_PORT", "8100"))
    )
    parser.add_argument(
        "--frontend-port",
        type=int,
        default=int(os.getenv("PLATFORM_FRONTEND_PORT", "5173")),
    )
    parser.add_argument(
        "--reload",
        action="store_true",
        help="开发模式：后端 Python 源码修改后自动重启",
    )
    parser.add_argument("--ready-file", help=argparse.SUPPRESS)
    parser.add_argument("--instance-id", default="", help=argparse.SUPPRESS)
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.host != "127.0.0.1":
        raise SystemExit("本地脚本只允许监听 127.0.0.1。")
    if not 1 <= args.api_port <= 65535 or not 1 <= args.frontend_port <= 65535:
        raise SystemExit("端口必须在 1 到 65535 之间。")
    if args.api_port == args.frontend_port:
        raise SystemExit("FastAPI 与 Vite 必须使用不同端口。")

    python = Path(os.getenv("PLATFORM_PYTHON", str(ROOT / ".venv" / "bin" / "python")))
    if not python.is_file():
        raise SystemExit(f"未找到 Python 环境：{python}；请先执行 ./setup.sh。")
    node = shutil.which("node")
    vite = ROOT / "node_modules" / "vite" / "bin" / "vite.js"
    if node is None:
        raise SystemExit("未找到 Node.js；请先安装 Node.js 与 npm。")
    if not vite.is_file():
        raise SystemExit("未找到 Vite；请先执行 ./setup.sh。")

    for label, port in (("FastAPI", args.api_port), ("Vite", args.frontend_port)):
        if not port_is_free(args.host, port):
            raise SystemExit(
                f"{label} 端口 {args.host}:{port} 已被占用；若旧前台服务仍在运行请先停止，再执行 ./start.sh。"
            )

    env = child_environment(args.api_port, args.frontend_port)
    echo_logs = args.ready_file is None
    backend: subprocess.Popen[bytes] | None = None
    frontend: subprocess.Popen[bytes] | None = None
    readers: list[threading.Thread] = []

    def stop_children(_signum: int, _frame: object) -> None:
        raise KeyboardInterrupt

    signal.signal(signal.SIGINT, stop_children)
    signal.signal(signal.SIGTERM, stop_children)
    try:
        backend_command = [
            str(python),
            "-m",
            "uvicorn",
            "backend.app:app",
            "--host",
            args.host,
            "--port",
            str(args.api_port),
            "--no-access-log",
        ]
        if args.reload:
            backend_command.extend(
                [
                    "--reload",
                    "--reload-dir",
                    str(ROOT / "backend"),
                ]
            )
            if importlib.util.find_spec("watchfiles") is not None:
                backend_command.extend(
                    [
                        "--reload-exclude",
                        "storage/*",
                        "--reload-exclude",
                        "tests/*",
                    ]
                )
        backend = subprocess.Popen(
            backend_command,
            cwd=ROOT,
            env=env,
            start_new_session=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )
        readers.append(capture_output(backend, "backend", echo=echo_logs))
        wait_for_health(args.host, args.api_port, backend, "FastAPI")
        print(
            f"FastAPI 已就绪：http://{args.host}:{args.api_port}/api/health",
            flush=True,
        )
        print(
            "后端自动重载："
            + (
                "开启（监听 backend/ 源码变更自动重启，修改 showcase.json 同步刷新前端数据）"
                if args.reload
                else "关闭"
            ),
            flush=True,
        )

        frontend = subprocess.Popen(
            [
                node,
                str(vite),
                "--host",
                args.host,
                "--port",
                str(args.frontend_port),
                "--strictPort",
            ],
            cwd=ROOT,
            env=env,
            start_new_session=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )
        readers.append(capture_output(frontend, "frontend", echo=echo_logs))
        wait_for_health(args.host, args.frontend_port, frontend, "Vite 同源代理")
        print(
            f"Vite 热更新已就绪：http://{args.host}:{args.frontend_port}/",
            flush=True,
        )

        if args.ready_file:
            descriptor = os.open(
                args.ready_file,
                os.O_WRONLY | os.O_CREAT | os.O_TRUNC | getattr(os, "O_NOFOLLOW", 0),
                0o600,
            )
            with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
                json.dump(
                    {
                        "instance_id": args.instance_id,
                        "backend_pid": backend.pid,
                        "frontend_pid": frontend.pid,
                    },
                    stream,
                )

        print(f"运行日志：{log_directory()}", flush=True)
        print("按 Ctrl+C 同时停止本次启动的前后端服务。", flush=True)
        while True:
            backend_code = backend.poll()
            frontend_code = frontend.poll()
            if backend_code is not None or frontend_code is not None:
                if backend_code is not None:
                    print(
                        f"FastAPI 已退出（状态码 {backend_code}）。",
                        file=sys.stderr,
                        flush=True,
                    )
                if frontend_code is not None:
                    print(
                        f"Vite 已退出（状态码 {frontend_code}）。",
                        file=sys.stderr,
                        flush=True,
                    )
                return 1
            time.sleep(0.25)
    except KeyboardInterrupt:
        print("\n正在停止本次启动的前后端服务…", flush=True)
        return 0
    except (OSError, RuntimeError) as exc:
        print(f"启动失败：{exc}", file=sys.stderr)
        return 1
    finally:
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        terminate(frontend)
        terminate(backend)
        for reader in readers:
            reader.join(timeout=1)
        if args.ready_file:
            Path(args.ready_file).unlink(missing_ok=True)


if __name__ == "__main__":
    raise SystemExit(main())
