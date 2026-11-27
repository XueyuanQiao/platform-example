#!/usr/bin/env python3
"""Back up supplemental materials consistently; restore only into empty storage."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import hashlib
import json
import os
import re
import sqlite3
import zipfile

DEFAULT_STORAGE = Path(os.getenv("PLATFORM_STORAGE_DIR", str(Path(__file__).resolve().parents[1] / "backend/storage")))
VALID_MEMBER = re.compile(r"materials\.sqlite3|uploads/[a-f0-9]{32}")
MAX_TOTAL = 1024 * 1024 * 1024


def export_materials(storage: Path, output: Path):
    if output.exists():
        raise ValueError("备份文件已存在，请更换输出名称")
    database = storage / "materials.sqlite3"
    if not database.is_file():
        raise ValueError("未找到材料数据库")
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        snapshot = Path(temp) / "materials.sqlite3"
        with closing(sqlite3.connect(database)) as source, closing(sqlite3.connect(snapshot)) as dest:
            source.backup(dest)
        with closing(sqlite3.connect(snapshot)) as db:
            ids = [row[0] for row in db.execute("SELECT file_id FROM materials WHERE file_id IS NOT NULL")]
        files = {"materials.sqlite3": snapshot}
        for identity in ids:
            if not re.fullmatch(r"[a-f0-9]{32}", identity):
                raise ValueError("附件标识无效")
            file = storage / "uploads" / identity
            if not file.is_file():
                raise ValueError("数据库引用的附件缺失，备份未生成")
            files["uploads/" + identity] = file
        manifest = {"format": "platform-materials/v1", "files": {name: hashlib.sha256(file.read_bytes()).hexdigest() for name, file in files.items()}}
        # Complete the archive before publishing its output name.
        with TemporaryDirectory(dir=output.parent) as staging:
            archive_path = Path(staging) / "bundle.zip"
            with zipfile.ZipFile(archive_path, "w", zipfile.ZIP_DEFLATED) as archive:
                for name, file in files.items():
                    archive.write(file, name)
                archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
            os.replace(archive_path, output)
    return len(ids)


def restore_materials(storage: Path, input_file: Path):
    if storage.exists() and any(storage.iterdir()):
        raise ValueError("目标存储目录必须为空；不会覆盖已有材料")
    with zipfile.ZipFile(input_file) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or any(name != "manifest.json" and not VALID_MEMBER.fullmatch(name) for name in names):
            raise ValueError("备份包含无效路径或重复成员")
        if sum(info.file_size for info in archive.infolist()) > MAX_TOTAL:
            raise ValueError("备份超过允许大小")
        manifest = json.loads(archive.read("manifest.json"))
        if manifest.get("format") != "platform-materials/v1" or set(manifest.get("files", {})) != set(names) - {"manifest.json"} or "materials.sqlite3" not in names:
            raise ValueError("备份清单不完整")
        storage.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=storage) as staging:
            stage = Path(staging)
            for name, digest in manifest["files"].items():
                content = archive.read(name)
                if hashlib.sha256(content).hexdigest() != digest:
                    raise ValueError("备份校验失败，未写入材料库")
                target = stage / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(content)
            with closing(sqlite3.connect(stage / "materials.sqlite3")) as db:
                if db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise ValueError("数据库完整性校验失败")
                ids = [row[0] for row in db.execute("SELECT file_id FROM materials WHERE file_id IS NOT NULL")]
                if set(names) - {"materials.sqlite3", "manifest.json"} != {"uploads/" + str(identity) for identity in ids}:
                    raise ValueError("数据库与附件清单不一致")
            if (stage / "uploads").exists():
                os.replace(stage / "uploads", storage / "uploads")
            os.replace(stage / "materials.sqlite3", storage / "materials.sqlite3")
    return len(ids)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=["export", "restore"])
    parser.add_argument("--storage", type=Path, default=DEFAULT_STORAGE)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--input", type=Path)
    args = parser.parse_args()
    try:
        if args.operation == "export":
            if not args.output:
                parser.error("export 需要 --output")
            count = export_materials(args.storage, args.output)
        else:
            if not args.input:
                parser.error("restore 需要 --input")
            count = restore_materials(args.storage, args.input)
    except (ValueError, OSError, sqlite3.Error, zipfile.BadZipFile, KeyError) as error:
        parser.exit(1, f"操作未完成：{error}\n")
    print(f"{args.operation} 完成，附件 {count} 份")


if __name__ == "__main__":
    main()
