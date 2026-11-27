import json
import os
import socket
import subprocess
import tempfile
import unittest
from pathlib import Path
from urllib.request import HTTPRedirectHandler, OpenerDirector, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[2]
START_SH = str(ROOT / "start.sh")


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


class ServiceManagerTests(unittest.TestCase):
    def test_help_and_conflicting_flags(self):
        help_res = subprocess.run(
            [START_SH, "--help"], cwd=ROOT, capture_output=True, text=True, check=False
        )
        self.assertEqual(help_res.returncode, 0, help_res.stderr)
        self.assertIn("--reload", help_res.stdout)
        self.assertIn("--frontend-port", help_res.stdout)

        for conflict in (("--background", "--foreground"), ("--reload", "--no-reload")):
            res = subprocess.run(
                [START_SH, *conflict],
                cwd=ROOT,
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(res.returncode, 2, res.stdout + res.stderr)

    def test_background_start_status_logs_and_stop(self):
        api_port = _free_port()
        frontend_port = _free_port()
        while frontend_port == api_port:
            frontend_port = _free_port()

        with tempfile.TemporaryDirectory(dir="/tmp", prefix="pt-run-") as run_dir, tempfile.TemporaryDirectory(
            dir="/tmp", prefix="pt-log-"
        ) as log_dir:
            env = os.environ.copy()
            env["PLATFORM_RUNTIME_DIR"] = run_dir
            env["PLATFORM_LOG_DIR"] = log_dir

            started = False
            try:
                start_res = subprocess.run(
                    [
                        START_SH,
                        "--api-port",
                        str(api_port),
                        "--frontend-port",
                        str(frontend_port),
                    ],
                    cwd=ROOT,
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=35,
                    check=False,
                )
                self.assertEqual(
                    start_res.returncode,
                    0,
                    f"stdout={start_res.stdout}\nstderr={start_res.stderr}",
                )
                started = True

                status_res = subprocess.run(
                    [START_SH, "status"],
                    cwd=ROOT,
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=10,
                    check=False,
                )
                self.assertEqual(status_res.returncode, 0, status_res.stderr)
                status = json.loads(status_res.stdout)
                self.assertTrue(status["ok"])
                self.assertEqual(status["phase"], "ready")
                self.assertTrue(status["reload"])
                self.assertEqual(status["api_port"], api_port)
                self.assertEqual(status["frontend_port"], frontend_port)

                opener: OpenerDirector = build_opener(ProxyHandler({}), _NoRedirect())
                with opener.open(
                    f"http://127.0.0.1:{frontend_port}/", timeout=5
                ) as home_res:
                    home_html = home_res.read().decode("utf-8")
                    self.assertEqual(home_res.status, 200)
                    self.assertIn("/@vite/client", home_html)

                with opener.open(
                    f"http://127.0.0.1:{frontend_port}/api/showcase", timeout=5
                ) as api_res:
                    self.assertEqual(api_res.status, 200)
                    payload = json.loads(api_res.read().decode("utf-8"))
                    self.assertEqual(len(payload["phases"]), 3)

                # 直接访问后端根路径应 307 重定向到 Vite 热更新入口。
                req = Request(f"http://127.0.0.1:{api_port}/")
                try:
                    opener.open(req, timeout=5)
                    self.fail("Expected 307 redirect on backend root")
                except Exception as exc:
                    self.assertEqual(getattr(exc, "code", None), 307)
                    self.assertEqual(
                        exc.headers.get("Location"),
                        f"http://127.0.0.1:{frontend_port}/",
                    )

                logs_res = subprocess.run(
                    [START_SH, "logs", "--name", "backend.log", "--limit", "20"],
                    cwd=ROOT,
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=10,
                    check=False,
                )
                self.assertEqual(logs_res.returncode, 0, logs_res.stderr)
            finally:
                if started:
                    stop_res = subprocess.run(
                        [START_SH, "stop"],
                        cwd=ROOT,
                        env=env,
                        capture_output=True,
                        text=True,
                        timeout=25,
                        check=False,
                    )
                    self.assertEqual(
                        stop_res.returncode,
                        0,
                        f"stdout={stop_res.stdout}\nstderr={stop_res.stderr}",
                    )
                    self.assertFalse((Path(run_dir) / "services.json").exists())
                    self.assertFalse((Path(run_dir) / "control.sock").exists())

            for port in (api_port, frontend_port):
                with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                    sock.bind(("127.0.0.1", port))


if __name__ == "__main__":
    unittest.main()
