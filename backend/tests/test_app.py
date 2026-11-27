import importlib
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from backend import app as module


class PlatformTemplateTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.storage = Path(self.temp.name)
        self.patch = patch.object(module, "STORAGE", self.storage)
        self.patch.start()
        self.client = TestClient(module.app)
        self.payload = {
            "title": "流水线接入记录",
            "month": "2",
            "week": "5",
            "track": "研发效能",
            "summary": "模板示例运行记录与验证口径",
            "url": "https://example.com/run/1024",
        }

    def tearDown(self):
        self.client.close()
        self.patch.stop()
        self.temp.cleanup()

    def test_showcase_structure_and_references(self):
        data = self.client.get("/api/showcase").json()
        self.assertEqual(len(data["phases"]), 3)
        self.assertEqual(len(data["weeks"]), 4)
        self.assertTrue(data["deliverables"])
        source_ids = {s["id"] for s in data["sources"]}
        evidence_ids = {e["id"] for e in data["evidence"]}
        self.assertTrue(all(e["sourceId"] in source_ids for e in data["evidence"]))
        self.assertTrue(all(not d["evidenceId"] or d["evidenceId"] in evidence_ids for d in data["deliverables"]))
        rounds = data["reference"]["sandbox"]["rounds"]
        self.assertEqual(sum(r["execution"]["passed"] for r in rounds if not r["fault"]), 24)
        self.assertTrue(all(r["exit_code"] == 1 for r in rounds if r["fault"]))

    def test_report_alignment_and_acceptance_board(self):
        data = self.client.get("/api/showcase").json()
        alignment = data["reportAlignment"]
        self.assertEqual(alignment["asOf"], data["meta"]["asOf"])
        self.assertEqual([g["id"] for g in alignment["mainGoals"]], ["architecture", "pipeline"])
        catalog = {a["id"]: a for a in data["artifacts"]}
        for row in alignment["mainGoals"] + alignment["supportingCriteria"]:
            self.assertTrue(row["boundary"])
            self.assertTrue(row["evidence"])
            for proof in row["evidence"]:
                self.assertIn(proof["id"], catalog)
                self.assertEqual(self.client.get(catalog[proof["id"]]["previewUrl"]).status_code, 200)

        board = data["acceptance"]
        self.assertEqual(len(board["groups"]), 5)
        rows = [item for group in board["groups"] for section in group["sections"] for item in section["items"]]
        self.assertTrue(rows)
        for row in rows:
            self.assertTrue({p["id"] for p in row["evidence"]} <= catalog.keys())

    def test_material_persists_across_clients_and_can_be_edited(self):
        response = self.client.post("/api/materials", data=self.payload)
        self.assertEqual(response.status_code, 201, response.text)
        material = response.json()
        with TestClient(module.app) as independent:
            self.assertEqual(independent.get("/api/materials").json()[0]["id"], material["id"])
        updated = {**self.payload, "title": "流水线接入与复验记录", "month": 2, "week": 6}
        result = self.client.patch("/api/materials/" + material["id"], json=updated)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.client.get("/api/materials").json()[0]["title"], updated["title"])

    def test_attachment_download_is_exact_and_cannot_execute_html(self):
        content = b"<html><script>alert('test')</script></html>"
        response = self.client.post(
            "/api/materials",
            data=self.payload,
            files={"file": ("../../report.html", content, "text/html")},
        )
        self.assertEqual(response.status_code, 201, response.text)
        item = response.json()
        self.assertEqual(item["file_name"], "report.html")
        result = self.client.get(item["file_url"])
        self.assertEqual(result.content, content)
        self.assertIn("attachment", result.headers["content-disposition"])
        self.assertEqual(result.headers["x-content-type-options"], "nosniff")
        self.assertEqual(self.client.get("/api/material-files/not-a-file").status_code, 404)

    def test_invalid_metadata_and_files_leave_no_orphan(self):
        for changes in (
            {"title": " "},
            {"month": "1", "week": "6"},
            {"url": "javascript:alert(1)"},
            {"url": "https://user:secret@example.com"},
        ):
            response = self.client.post("/api/materials", data={**self.payload, **changes})
            self.assertEqual(response.status_code, 422, response.text)
        for name, content in (("bad.exe", b"exe"), ("empty.pdf", b"")):
            response = self.client.post("/api/materials", data=self.payload, files={"file": (name, content)})
            self.assertEqual(response.status_code, 422)
        with patch.object(module, "MAX_UPLOAD", 10):
            result = self.client.post("/api/materials", data=self.payload, files={"file": ("large.txt", b"x" * 11)})
        self.assertEqual(result.status_code, 413)
        self.assertEqual(self.client.get("/api/materials").json(), [])

    def test_search_and_missing_evidence(self):
        items = self.client.get("/api/evidence", params={"q": "基线", "category": "核心架构"}).json()
        self.assertTrue(items)
        self.assertTrue(all(e["category"] == "核心架构" for e in items))
        self.assertEqual(self.client.get("/api/evidence/unknown").status_code, 404)
        self.assertEqual(
            self.client.patch("/api/materials/unknown", json={**self.payload, "month": 2, "week": 5}).status_code,
            404,
        )

    def test_health_and_managed_dev_root_redirect(self):
        health = self.client.get("/api/health").json()
        self.assertEqual(health["service"], "platform-example")
        with patch.dict(os.environ, {"PLATFORM_MANAGED": "1", "PLATFORM_FRONTEND_PORT": "15173"}):
            reloaded = importlib.reload(module)
            with TestClient(reloaded.app) as managed_client:
                res = managed_client.get("/", follow_redirects=False)
                self.assertEqual(res.status_code, 307)
                self.assertEqual(res.headers["location"], "http://127.0.0.1:15173/")
        importlib.reload(module)


if __name__ == "__main__":
    unittest.main()
