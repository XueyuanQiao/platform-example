import hashlib
import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from backend import app as module
from backend import artifacts

spec = importlib.util.spec_from_file_location(
    "materials_transfer",
    Path(__file__).resolve().parents[2] / "scripts/materials_transfer.py",
)
transfer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(transfer)


class ArtifactTests(unittest.TestCase):
    def test_all_bundled_artifacts_are_readable_downloadable_and_traceable(self):
        with TestClient(module.app) as client:
            data = client.get("/api/showcase").json()
            records = data["artifacts"]
            self.assertGreaterEqual(len(records), 8)
            ids = {a["id"] for a in records}
            self.assertEqual(len(ids), len(records))
            for item in records:
                with self.subTest(item=item["id"]):
                    self.assertNotIn("file", item)
                    content = client.get(item["previewUrl"])
                    self.assertEqual(content.status_code, 200, content.text[:100])
                    download = client.get(item["downloadUrl"])
                    self.assertEqual(download.status_code, 200)
                    self.assertEqual(
                        hashlib.sha256(download.content).hexdigest(),
                        item.get("originalSha256", item["sha256"]),
                    )
                    self.assertEqual(
                        hashlib.sha256(artifacts.artifact_path(artifacts.find_artifact(item["id"])).read_bytes()).hexdigest(),
                        item["sha256"],
                    )
            self.assertTrue(all(set(e.get("artifactIds", [])) <= ids for e in data["evidence"]))
            self.assertTrue(all(set(d.get("artifactIds", [])) <= ids for d in data["deliverables"]))
            arch = client.get("/api/artifacts/arch-overview/content").json()["content"]
            self.assertIn("#artifact/design-system", arch)
            filtered = client.get("/api/artifacts", params={"month": 1, "track": "核心架构"}).json()
            self.assertTrue(filtered)
            self.assertTrue(all(1 in a["months"] for a in filtered))
            self.assertEqual(client.get("/api/artifacts/missing/content").status_code, 404)

    def test_report_and_execution_views_are_well_formed(self):
        with TestClient(module.app) as client:
            report = client.get("/api/artifacts/verification-report/content").json()
            self.assertNotIn("reportDataFile", report)
            self.assertEqual(len(report["report"]["cases"]), 6)
            self.assertTrue(all(e["id"] for c in report["report"]["cases"] for e in c["localEvidence"]))

            for identity in ("run-suite", "run-pipeline", "run-sandbox"):
                item = client.get(f"/api/artifacts/{identity}/content").json()
                self.assertTrue(item["executionView"])
                parsed = json.loads(item["content"])
                self.assertIsInstance(parsed, dict)

            image = next(a for a in client.get("/api/showcase").json()["artifacts"] if a["kind"] == "image")
            response = client.get(image["downloadUrl"] + "?download=false")
            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.headers["content-type"].startswith("image/"))

    def test_bundle_path_and_digest_fail_closed(self):
        for path in ("../app.py", "/etc/passwd", "artifacts/../../app.py"):
            with self.assertRaises(ValueError):
                artifacts.artifact_path({"file": path})
        record = artifacts.find_artifact("arch-overview")
        with patch.object(artifacts, "find_artifact", return_value={**record, "sha256": "0" * 64}):
            with TestClient(module.app) as client:
                self.assertEqual(client.get("/api/artifacts/arch-overview/content").status_code, 503)

    def test_backup_restore_preserves_materials_and_rejects_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source"
            dest = Path(directory) / "restored"
            archive = Path(directory) / "backup.zip"
            with patch.object(module, "STORAGE", source), TestClient(module.app) as client:
                result = client.post(
                    "/api/materials",
                    data={"title": "阶段产物", "month": 1, "track": "核心架构"},
                    files={"file": ("case.md", b"# evidence")},
                )
                self.assertEqual(result.status_code, 201)
                file_url = result.json()["file_url"]
            self.assertEqual(transfer.export_materials(source, archive), 1)
            self.assertEqual(transfer.restore_materials(dest, archive), 1)
            with patch.object(module, "STORAGE", dest), TestClient(module.app) as client:
                self.assertEqual(client.get("/api/materials").json()[0]["title"], "阶段产物")
                self.assertEqual(client.get(file_url).content, b"# evidence")
            with self.assertRaises(ValueError):
                transfer.restore_materials(dest, archive)
            malicious = Path(directory) / "bad.zip"
            with zipfile.ZipFile(malicious, "w") as file:
                file.writestr("../outside.txt", "bad")
            with self.assertRaises(ValueError):
                transfer.restore_materials(Path(directory) / "bad-restore", malicious)
            self.assertFalse((Path(directory) / "outside.txt").exists())
