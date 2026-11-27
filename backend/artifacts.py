"""Versioned, bundled template artifacts. No runtime access to external repositories."""
from functools import lru_cache
from pathlib import Path, PurePosixPath
from urllib.parse import quote, unquote, urljoin, urlsplit, urlunsplit
import hashlib
import json
import re

PACKAGE = Path(__file__).resolve().parent
MANIFEST = PACKAGE / "data/artifacts.json"
LABELS = PACKAGE / "data/material-labels.json"


@lru_cache(maxsize=1)
def _labels_for_version(modified_ns):
    return json.loads(LABELS.read_text(encoding="utf-8"))


def labels():
    return _labels_for_version(LABELS.stat().st_mtime_ns) if LABELS.exists() else {}


def records():
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def find_artifact(identity):
    return next((item for item in records() if item["id"] == identity), None)


def artifact_path(item, field="file"):
    relative = PurePosixPath(item[field])
    if relative.is_absolute() or ".." in relative.parts or relative.parts[0] not in {"artifacts", "files"}:
        raise ValueError("invalid artifact path")
    path = (PACKAGE / str(relative)).resolve()
    if not path.is_relative_to((PACKAGE / relative.parts[0]).resolve()):
        raise ValueError("artifact escapes bundle")
    return path


def metadata(item):
    private = {"file", "originalFile", "reportDataFile", "reportDataSha256", "reportAssets"}
    result = {key: value for key, value in item.items() if key not in private}
    label = labels().get(item["id"])
    if label:
        result.update(title=label["title"], originalTitle=item["title"])
    result.update(previewUrl=f"/api/artifacts/{item['id']}/content", downloadUrl=f"/api/artifacts/{item['id']}/file")
    return result


def catalog():
    return [metadata(item) for item in records()]


def markdown_links(content, item):
    """Resolve relative links against bundled artifact URLs, preferring local #artifact/ links."""
    source = item.get("sourceUrl") or ""

    def normalized(url):
        parsed = urlsplit(url)
        return urlunsplit((parsed.scheme, parsed.netloc, quote(unquote(parsed.path), safe="/:@"), parsed.query, parsed.fragment))

    lookup = {normalized(a["sourceUrl"]): a["id"] for a in records() if a.get("sourceUrl")}
    lookup.update({normalized(url): a["id"] for a in records() for url in a.get("localReferenceUrls", [])})

    def replace(match):
        label, href = match.groups()
        if href.startswith(("#", "/api/", "mailto:")):
            return match.group(0)
        if href.startswith(("https://", "http://")):
            identity = lookup.get(normalized(href))
            return f"[{label}](#artifact/{identity})" if identity else match.group(0)
        if source:
            target = normalized(urljoin(source, unquote(href)))
            identity = lookup.get(target)
            if identity:
                return f"[{label}](#artifact/{identity})"
        return match.group(0)

    return re.sub(r"\[([^\]]+)\]\(([^\s)]+)\)", replace, content)


def content_record(item):
    content = artifact_path(item).read_bytes()
    if hashlib.sha256(content).hexdigest() != item["sha256"]:
        raise ValueError("artifact digest mismatch")
    text = None if item["kind"] in {"pdf", "image"} else content.decode("utf-8")
    if item["kind"] == "markdown":
        text = markdown_links(text, item)
    result = {**metadata(item), "content": text}
    if item.get("reportDataFile"):
        data = artifact_path(item, "reportDataFile").read_bytes()
        if hashlib.sha256(data).hexdigest() != item["reportDataSha256"]:
            raise ValueError("report digest mismatch")
        report = json.loads(data)
        assets = item.get("reportAssets", {})

        def evidence_link(path):
            return assets.get(path) or assets.get("evidence/" + path)

        for case in report.get("cases", []):
            case["localEvidence"] = [
                {
                    "id": evidence_link(path),
                    "name": labels().get(evidence_link(path), {}).get("title", path.rsplit("/", 1)[-1]),
                    "originalName": path.rsplit("/", 1)[-1],
                }
                for path in case.get("evidence", []) + case.get("diagnostic_evidence", [])
            ]
        result["report"] = report
        result["attachments"] = [
            {
                "id": value,
                "name": labels().get(value, {}).get("title", key.rsplit("/", 1)[-1]),
                "originalName": key.rsplit("/", 1)[-1],
            }
            for key, value in assets.items()
        ]
    return result
