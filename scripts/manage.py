#!/usr/bin/env python3
"""通过本机私有控制套接字管理前后端热更新服务；不接管或误杀陌生进程。"""

from __future__ import annotations

import argparse
import fcntl
import hmac
import json
import os
import signal
import socket
import subprocess
import sys
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts.dev import (  # noqa: E402
    capture_output,
    health_is_ready,
    log_directory,
    private_directory,
    terminate,
)


def runtime_directory() -> Path:
    return (
        Path(os.getenv("PLATFORM_RUNTIME_DIR", str(ROOT / "runtime")))
        .expanduser()
        .resolve()
    )


def socket_path(directory: Path) -> str:
    target = directory / "control.sock"
    if len(os.fsencode(target)) >= 104:
        raise ValueError("运行目录路径过长，请通过 PLATFORM_RUNTIME_DIR 设置较短的绝对路径")
    return str(target)


def write_state(path: Path, value: dict) -> None:
    temporary = path.with_suffix(".tmp")
    fd = os.open(
        temporary,
        os.O_CREAT | os.O_TRUNC | os.O_WRONLY | getattr(os, "O_NOFOLLOW", 0),
        0o600,
    )
    with os.fdopen(fd, "w", encoding="utf-8") as stream:
        json.dump(value, stream)
    temporary.replace(path)


def read_state(directory: Path) -> dict | None:
    path = directory / "services.json"
    if not path.exists():
        return None
    if path.is_symlink():
        raise RuntimeError("运行状态文件不能是符号链接")
    value = json.loads(path.read_text(encoding="utf-8"))
    if value.get("root") != str(ROOT) or not isinstance(value.get("token"), str):
        raise RuntimeError("运行状态不属于当前工程，不接管未知进程")
    return value


@contextmanager
def control_lock(directory: Path):
    private_directory(directory)
    fd = os.open(
        directory / "manager.lock",
        os.O_CREAT | os.O_WRONLY | getattr(os, "O_NOFOLLOW", 0),
        0o600,
    )
    with os.fdopen(fd, "w", encoding="utf-8") as stream:
        fcntl.flock(stream, fcntl.LOCK_EX)
        yield


def alive(pid: int | None) -> bool:
    if not isinstance(pid, int) or pid <= 1:
        return False
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def exchange(directory: Path, state: dict, command: str) -> dict:
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
        client.settimeout(1)
        client.connect(socket_path(directory))
        client.sendall(
            json.dumps({"token": state["token"], "command": command}).encode() + b"\n"
        )
        raw = b""
        while b"\n" not in raw and len(raw) < 8192:
            block = client.recv(8192 - len(raw))
            if not block:
                break
            raw += block
    return json.loads(raw)


def start(args: argparse.Namespace) -> int:
    directory = runtime_directory()
    with control_lock(directory):
        previous = read_state(directory)
        if previous:
            try:
                response = exchange(directory, previous, "status")
                if not response.get("ok"):
                    raise RuntimeError("管理接口拒绝请求；不会替换现有管理进程。")
                if bool(response.get("reload", False)) != args.reload:
                    raise RuntimeError(
                        "已有服务的自动重载模式与本次请求不同；请先执行 ./start.sh stop，再用所需参数执行 ./start.sh。"
                    )
                if any(
                    response.get(key, getattr(args, key)) != getattr(args, key)
                    for key in ("api_port", "frontend_port")
                ):
                    raise RuntimeError(
                        "已有服务端口与本次请求不同；请先执行 ./start.sh stop，再以所需端口启动。"
                    )
                print("服务已由本脚本管理：" + str(response.get("phase", "unknown")))
                return 0
            except (OSError, ValueError):
                if alive(previous.get("pid")):
                    raise RuntimeError(
                        "已有管理进程失联；不会按 PID 猜测停止。请检查原终端和日志。"
                    )
        socket_path(directory)
        for name in ("control.sock", "ready.json"):
            (directory / name).unlink(missing_ok=True)
        instance = uuid4().hex
        state = {
            "root": str(ROOT),
            "instance_id": instance,
            "token": os.urandom(32).hex(),
            "pid": None,
            "api_port": args.api_port,
            "frontend_port": args.frontend_port,
            "reload": args.reload,
            "started_at": time.time(),
        }
        write_state(directory / "services.json", state)
        child = subprocess.Popen(
            [
                sys.executable,
                str(Path(__file__).resolve()),
                "_serve",
                "--instance-id",
                instance,
                "--api-port",
                str(args.api_port),
                "--frontend-port",
                str(args.frontend_port),
            ]
            + (["--reload"] if args.reload else []),
            cwd=ROOT,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        state["pid"] = child.pid
        write_state(directory / "services.json", state)

    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        if child.poll() is not None:
            raise RuntimeError(
                f'启动未完成，请查看 {log_directory() / "service.log"}，或执行 ./start.sh logs --name service.log'
            )
        try:
            response = exchange(directory, state, "status")
            if response.get("phase") == "ready":
                print(
                    f"门户模板服务已启动：http://127.0.0.1:{args.frontend_port}/",
                    flush=True,
                )
                print(
                    "前后端热更新："
                    + (
                        "开启（前端 Vite HMR + 后端 Python / showcase.json 自动重载）"
                        if args.reload
                        else "关闭后端重载（仅保留前端 Vite HMR）"
                    ),
                    flush=True,
                )
                print(f"日志：{log_directory()}；停止：./start.sh stop", flush=True)
                return 0
        except (OSError, ValueError):
            pass
        time.sleep(0.2)

    print(
        "服务仍在启动，请使用 ./start.sh status 和 ./start.sh logs 核对。",
        file=sys.stderr,
    )
    return 1


def serve(args: argparse.Namespace) -> int:
    directory = runtime_directory()
    with control_lock(directory):
        state = read_state(directory)
        if not state or state["instance_id"] != args.instance_id:
            return 1
        state["pid"] = os.getpid()
        write_state(directory / "services.json", state)

    stopped = threading.Event()
    signal.signal(signal.SIGTERM, lambda *_: stopped.set())
    signal.signal(signal.SIGINT, lambda *_: stopped.set())

    control = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    control.bind(socket_path(directory))
    os.chmod(directory / "control.sock", 0o600)
    control.listen(4)
    control.settimeout(0.25)

    child: subprocess.Popen[bytes] | None = None
    reader: threading.Thread | None = None
    try:
        child = subprocess.Popen(
            [
                sys.executable,
                str(ROOT / "scripts" / "dev.py"),
                "--api-port",
                str(args.api_port),
                "--frontend-port",
                str(args.frontend_port),
                "--ready-file",
                str(directory / "ready.json"),
                "--instance-id",
                args.instance_id,
            ]
            + (["--reload"] if args.reload else []),
            cwd=ROOT,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        reader = capture_output(child, "service")
        while not stopped.is_set() and child.poll() is None:
            try:
                connection, _ = control.accept()
            except socket.timeout:
                continue
            with connection:
                connection.settimeout(1)
                try:
                    raw = connection.recv(2048)
                    request = json.loads(raw)
                    if not hmac.compare_digest(
                        str(request.get("token", "")), state["token"]
                    ):
                        response = {"ok": False, "error": "unauthorized"}
                    else:
                        ready = directory / "ready.json"
                        payload = (
                            json.loads(ready.read_text(encoding="utf-8"))
                            if ready.exists()
                            else {}
                        )
                        phase = (
                            "ready"
                            if payload.get("instance_id") == args.instance_id
                            else "starting"
                        )
                        if request.get("command") == "status" and phase == "ready":
                            if not all(
                                health_is_ready("127.0.0.1", port, timeout=0.25)
                                for port in (args.api_port, args.frontend_port)
                            ):
                                phase = "unavailable"
                        response = {
                            "ok": True,
                            "phase": phase,
                            "api_port": args.api_port,
                            "frontend_port": args.frontend_port,
                            "reload": args.reload,
                            "started_at": state["started_at"],
                            "logging_directory": str(log_directory()),
                        }
                        if request.get("command") == "stop":
                            response["phase"] = "stopping"
                            stopped.set()
                        elif request.get("command") != "status":
                            response = {"ok": False, "error": "unknown_command"}
                    connection.sendall(json.dumps(response).encode() + b"\n")
                except (OSError, ValueError):
                    continue
        return 0 if stopped.is_set() else 1
    finally:
        control.close()
        terminate(child, timeout=15)
        if reader:
            reader.join(timeout=1)
        with control_lock(directory):
            current = read_state(directory)
            if current and current["instance_id"] == args.instance_id:
                for name in ("services.json", "control.sock", "ready.json"):
                    (directory / name).unlink(missing_ok=True)


def status_or_stop(command: str) -> int:
    directory = runtime_directory()
    state = read_state(directory)
    if not state:
        print("当前没有由本脚本管理的服务；手动启动的服务不在此范围。")
        return 0
    try:
        response = exchange(directory, state, command)
    except (OSError, ValueError):
        if alive(state.get("pid")):
            raise RuntimeError(
                "管理进程失联；不按 PID 直接停止，避免误停其他程序。"
            ) from None
        print("服务已退出，状态文件将在下次启动时清理。")
        return 0
    if not response.get("ok"):
        raise RuntimeError("管理接口拒绝请求")
    if command == "status":
        print(json.dumps(response, ensure_ascii=False, indent=2))
        return 0
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        if not (directory / "services.json").exists():
            print("本次管理的前后端服务已停止。")
            return 0
        time.sleep(0.25)
    print("已发出停止请求，请查看状态及运行日志。")
    return 1


def read_log_lines(path: Path, limit: int) -> tuple[list[str], bool]:
    max_window = 512 * 1024
    size = path.stat().st_size
    with path.open("rb") as stream:
        if size > max_window:
            stream.seek(-max_window, os.SEEK_END)
            stream.readline()
            truncated = True
        else:
            truncated = False
        lines = stream.read().decode("utf-8", errors="replace").splitlines()
    if len(lines) > limit:
        return lines[-limit:], True
    return lines, truncated


def show_logs(args: argparse.Namespace) -> int:
    path = log_directory() / args.name
    if not path.is_file() or path.is_symlink():
        print("暂无该日志。")
        return 0
    rows, truncated = read_log_lines(path, args.limit)
    for row in rows:
        print(row)
    if truncated:
        print("[仅显示日志尾部，较早记录请查看日志文件]")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("start", "_serve"):
        child = commands.add_parser(name)
        child.add_argument(
            "--api-port", type=int, default=int(os.getenv("PLATFORM_API_PORT", "8100"))
        )
        child.add_argument(
            "--frontend-port",
            type=int,
            default=int(os.getenv("PLATFORM_FRONTEND_PORT", "5173")),
        )
        child.add_argument(
            "--reload", action="store_true", help="开发模式：后端 Python 源码修改后自动重启"
        )
        child.add_argument("--instance-id", default="")
    commands.add_parser("stop")
    commands.add_parser("status")
    logs = commands.add_parser("logs")
    logs.add_argument(
        "--name",
        choices=["backend.log", "frontend.log", "service.log"],
        default="service.log",
    )
    logs.add_argument(
        "--limit", type=int, choices=range(1, 501), default=100, metavar="1..500"
    )
    args = parser.parse_args()
    if args.command in {"start", "_serve"} and (
        not 1 <= args.api_port <= 65535
        or not 1 <= args.frontend_port <= 65535
        or args.api_port == args.frontend_port
    ):
        parser.error("前后端端口必须为 1 到 65535 之间的不同数字")
    try:
        if args.command == "start":
            return start(args)
        if args.command == "_serve":
            return serve(args)
        if args.command == "logs":
            return show_logs(args)
        return status_or_stop(args.command)
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"操作未完成：{exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
