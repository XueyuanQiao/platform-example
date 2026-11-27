"""门户快照与本地材料归档服务，不连接外部业务系统或触发远程执行。"""
import hashlib
import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

from . import artifacts

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "backend/data/showcase.json"
ALIGNMENT_DATA = ROOT / "backend/data/report-alignment.json"
ACCEPTANCE_DATA = ROOT / "backend/data/acceptance.json"
STORAGE = Path(os.getenv("PLATFORM_STORAGE_DIR", str(ROOT / "backend/storage"))).expanduser().resolve()
MAX_UPLOAD = 20 * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".md", ".txt", ".html", ".png", ".jpg", ".jpeg", ".webp", ".docx", ".xlsx", ".pptx"}
app = FastAPI(title="Platform Portal Template", version="1.0.0")


def read_data():
    return json.loads(DATA.read_text(encoding="utf-8"))


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "platform-example",
        "external_systems": "disconnected",
        "materials": "local",
    }


@app.get("/api/showcase")
def showcase():
    data = read_data()
    catalog = artifacts.catalog()
    names = {item["id"]: item["title"] for item in catalog}
    for source in data["sources"]:
        if source.get("artifactId") in names:
            source["title"] = names[source["artifactId"]]
    return {
        **data,
        "reportAlignment": json.loads(ALIGNMENT_DATA.read_text(encoding="utf-8")),
        "acceptance": json.loads(ACCEPTANCE_DATA.read_text(encoding="utf-8")),
        "artifacts": catalog,
    }


@app.get("/api/artifacts")
def list_artifacts(q: str = Query("", max_length=200), month: int | None = Query(None, ge=1, le=3), track: str = "all"):
    return [
        item
        for item in artifacts.catalog()
        if (month is None or month in item["months"])
        and (track == "all" or item["track"] == track)
        and q.casefold() in json.dumps(item, ensure_ascii=False).casefold()
    ]


def require_artifact(artifact_id: str):
    item = artifacts.find_artifact(artifact_id)
    if item is None:
        raise HTTPException(404, "产物不存在")
    return item


@app.get("/api/artifacts/{artifact_id}/content")
def artifact_content(artifact_id: str):
    item = require_artifact(artifact_id)
    try:
        return artifacts.content_record(item)
    except (OSError, ValueError) as error:
        raise HTTPException(503, "产物文件缺失或校验未通过，请检查发布包") from error


@app.get("/api/artifacts/{artifact_id}/file")
def artifact_file(artifact_id: str, download: bool = True):
    item = require_artifact(artifact_id)
    try:
        artifacts.content_record(item)
    except (OSError, ValueError) as error:
        raise HTTPException(503, "产物文件缺失或校验未通过，请检查发布包") from error
    path = artifacts.artifact_path(item, "originalFile" if item.get("originalFile") else "file")
    if item.get("originalFile") and hashlib.sha256(path.read_bytes()).hexdigest() != item["originalSha256"]:
        raise HTTPException(503, "原件校验未通过")
    inline_pdf = item["kind"] == "pdf" and not download
    inline_image = item["kind"] == "image" and not download
    image_type = item.get("mediaType") or {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".gif": "image/gif",
    }.get(path.suffix.lower())
    return FileResponse(
        path,
        filename=item.get("originalName", path.name),
        media_type="application/pdf" if inline_pdf else image_type if inline_image else "application/octet-stream",
        content_disposition_type="inline" if inline_pdf or inline_image else "attachment",
        headers={"X-Content-Type-Options": "nosniff"},
    )


@app.get("/api/evidence")
def evidence(q: str = Query("", max_length=200), category: str = "all"):
    items = read_data()["evidence"]
    return [
        item
        for item in items
        if (category == "all" or item["category"] == category)
        and q.casefold() in json.dumps(item, ensure_ascii=False).casefold()
    ]


@app.get("/api/evidence/{evidence_id}")
def evidence_detail(evidence_id: str):
    item = next((item for item in read_data()["evidence"] if item["id"] == evidence_id), None)
    if item is None:
        raise HTTPException(404, "未找到对应证据")
    return item


class MaterialInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    month: int = Field(ge=1, le=3)
    week: int | None = Field(default=None, ge=1, le=12)
    track: Literal["核心架构", "研发效能", "平台治理", "质量验证", "阶段复盘"]
    summary: str = Field(default="", max_length=5000)
    url: str = Field(default="", max_length=2048)

    @field_validator("title", "summary", "url", mode="before")
    @classmethod
    def strip_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("url")
    @classmethod
    def validate_url(cls, value):
        if value:
            parsed = urlsplit(value)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.hostname
                or parsed.username
                or parsed.password
                or any(c.isspace() for c in value)
            ):
                raise ValueError("来源链接必须为不含认证信息的 HTTP 或 HTTPS 链接")
        return value

    @model_validator(mode="after")
    def validate_week(self):
        if self.week is not None and (self.week - 1) // 4 + 1 != self.month:
            raise ValueError("周次与所属阶段不一致：第 1 阶段 1–4 周，第 2 阶段 5–8 周，第 3 阶段 9–12 周")
        return self


def connect_db():
    STORAGE.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(STORAGE / "materials.sqlite3", timeout=15)
    connection.row_factory = sqlite3.Row
    connection.execute(
        """CREATE TABLE IF NOT EXISTS materials (
        id TEXT PRIMARY KEY, title TEXT NOT NULL, month INTEGER NOT NULL, week INTEGER,
        track TEXT NOT NULL, summary TEXT NOT NULL, url TEXT NOT NULL,
        file_id TEXT, file_name TEXT, created_at TEXT NOT NULL
    )"""
    )
    return connection


def public_material(row):
    item = dict(row)
    file_id = item.pop("file_id")
    item["file_url"] = f"/api/material-files/{file_id}" if file_id else None
    return item


@app.get("/api/materials")
def list_materials():
    with closing(connect_db()) as db:
        return [public_material(row) for row in db.execute("SELECT * FROM materials ORDER BY created_at DESC, id DESC")]


@app.post("/api/materials", status_code=201)
async def create_material(
    title: str = Form(...),
    month: int = Form(...),
    week: int | None = Form(None),
    track: str = Form(...),
    summary: str = Form(""),
    url: str = Form(""),
    file: UploadFile | None = File(None),
):
    try:
        payload = MaterialInput(title=title, month=month, week=week, track=track, summary=summary, url=url)
    except ValidationError as error:
        if file:
            await file.close()
        raise HTTPException(422, str(error.errors()[0]["msg"])) from error
    file_id = None
    file_name = None
    target = None
    try:
        if file:
            file_name = Path((file.filename or "").replace("\\", "/")).name
            suffix = Path(file_name).suffix.lower()
            if suffix not in ALLOWED_EXTENSIONS:
                raise HTTPException(422, "不支持的附件类型，请上传 PDF、文档、图片或 HTML")
            file_id = uuid4().hex
            upload_root = STORAGE / "uploads"
            upload_root.mkdir(parents=True, exist_ok=True)
            target = upload_root / file_id
            size = 0
            with target.open("wb") as stream:
                while chunk := await file.read(1024 * 1024):
                    size += len(chunk)
                    if size > MAX_UPLOAD:
                        raise HTTPException(413, "附件不能超过 20 MB")
                    stream.write(chunk)
            if size == 0:
                raise HTTPException(422, "附件不能为空")
        identity = uuid4().hex
        with closing(connect_db()) as db, db:
            db.execute(
                "INSERT INTO materials VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    identity,
                    payload.title,
                    payload.month,
                    payload.week,
                    payload.track,
                    payload.summary,
                    payload.url,
                    file_id,
                    file_name,
                    datetime.now(timezone.utc).isoformat(),
                ),
            )
            row = db.execute("SELECT * FROM materials WHERE id=?", (identity,)).fetchone()
            return public_material(row)
    except Exception:
        if target:
            target.unlink(missing_ok=True)
        raise
    finally:
        if file:
            await file.close()


@app.patch("/api/materials/{material_id}")
def update_material(material_id: str, payload: MaterialInput):
    with closing(connect_db()) as db, db:
        if not db.execute("SELECT id FROM materials WHERE id=?", (material_id,)).fetchone():
            raise HTTPException(404, "材料不存在")
        db.execute(
            "UPDATE materials SET title=?,month=?,week=?,track=?,summary=?,url=? WHERE id=?",
            (payload.title, payload.month, payload.week, payload.track, payload.summary, payload.url, material_id),
        )
        return public_material(db.execute("SELECT * FROM materials WHERE id=?", (material_id,)).fetchone())


@app.get("/api/material-files/{file_id}")
def material_file(file_id: str):
    # 只按数据库中的随机标识寻址，不接受客户端文件路径。
    with closing(connect_db()) as db:
        row = db.execute("SELECT file_name FROM materials WHERE file_id=?", (file_id,)).fetchone()
    if row is None or not (STORAGE / "uploads" / file_id).is_file():
        raise HTTPException(404, "附件不存在")
    # HTML 等附件以下载方式提供，避免用户上传的内容在本站同源执行。
    return FileResponse(
        STORAGE / "uploads" / file_id,
        filename=row["file_name"],
        media_type="application/octet-stream",
        headers={"X-Content-Type-Options": "nosniff"},
    )


# 开发热更新模式下由 Vite 提供前端并代理 /api，不挂载静态 dist，访问后端根路径自动跳转前端。
if os.getenv("PLATFORM_MANAGED") == "1":
    @app.get("/", include_in_schema=False)
    def dev_root_redirect():
        frontend_port = int(os.getenv("PLATFORM_FRONTEND_PORT", "5173"))
        return RedirectResponse(f"http://127.0.0.1:{frontend_port}/", status_code=307)
elif (ROOT / "dist").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="web")
