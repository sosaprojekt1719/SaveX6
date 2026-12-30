"""SEVEX6 phone-to-worker bridge.

Transport only: no game-specific parsing, cloud authentication or Xbox writes.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import time
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

DATA_DIR = Path(os.environ.get("SEVEX6_DATA_DIR", "./.sevex6-data")).resolve()
TOKEN = os.environ.get("SEVEX6_BRIDGE_TOKEN", "")
MAX_BYTES = int(os.environ.get("SEVEX6_MAX_UPLOAD_BYTES", str(128 * 1024 * 1024)))
RETENTION_SECONDS = int(os.environ.get("SEVEX6_RETENTION_SECONDS", str(24 * 60 * 60)))
LEASE_SECONDS = int(os.environ.get("SEVEX6_WORKER_LEASE_SECONDS", "300"))
JOB_ID_RE = re.compile(r"^[a-f0-9]{32}$")

app = FastAPI(title="SEVEX6 Bridge", version="0.1.0")


class CreateJob(BaseModel):
    filename: str = Field(min_length=1, max_length=180)


def now() -> int:
    return int(time.time())


def job_dir(job_id: str) -> Path:
    if not JOB_ID_RE.fullmatch(job_id):
        raise HTTPException(404, "Job non trovato")
    return DATA_DIR / job_id


def read_meta(path: Path) -> dict[str, Any]:
    try:
        return json.loads((path / "job.json").read_text("utf-8"))
    except FileNotFoundError:
        raise HTTPException(404, "Job non trovato")


def write_meta(path: Path, meta: dict[str, Any]) -> None:
    temp = path / "job.json.tmp"
    temp.write_text(json.dumps(meta, ensure_ascii=False, indent=2), "utf-8")
    temp.replace(path / "job.json")


def authorize(authorization: str | None) -> None:
    if not TOKEN:
        raise HTTPException(503, "Bridge non configurato: manca SEVEX6_BRIDGE_TOKEN")
    supplied = authorization or ""
    expected = f"Bearer {TOKEN}"
    if not secrets.compare_digest(supplied, expected):
        raise HTTPException(401, "Autenticazione non valida")


@app.middleware("http")
async def require_auth(request: Request, call_next):
    if request.url.path == "/health":
        return await call_next(request)
    try:
        authorize(request.headers.get("authorization"))
    except HTTPException as exc:
        return Response(content=json.dumps({"detail": exc.detail}), status_code=exc.status_code, media_type="application/json")
    return await call_next(request)


@app.get("/health")
def health():
    return {"service": "sevex6-bridge", "status": "ok", "cloud_transfer": "not_configured"}


@app.post("/v1/jobs")
def create_job(payload: CreateJob):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    job_id = secrets.token_hex(16)
    path = job_dir(job_id)
    path.mkdir(mode=0o700)
    # Keep only a display filename; never use user input as a filesystem path.
    filename = Path(payload.filename.replace("\\", "/")).name[:180] or "save.bin"
    meta = {
        "id": job_id,
        "filename": filename,
        "status": "awaiting_upload",
        "created_at": now(),
        "expires_at": now() + RETENTION_SECONDS,
        "input_sha256": None,
        "output_sha256": None,
        "lease_until": 0,
        "worker_claimed": False,
        "cloud_transfer": "not_configured",
    }
    write_meta(path, meta)
    return meta


@app.put("/v1/jobs/{job_id}/input")
async def upload_input(job_id: str, request: Request):
    path = job_dir(job_id)
    meta = read_meta(path)
    if meta["status"] != "awaiting_upload":
        raise HTTPException(409, "Il file di input è già stato caricato o il job è avanzato")
    target = path / "input.save"
    digest = hashlib.sha256()
    total = 0
    with target.open("wb") as stream:
        async for chunk in request.stream():
            total += len(chunk)
            if total > MAX_BYTES:
                stream.close()
                target.unlink(missing_ok=True)
                raise HTTPException(413, "File oltre il limite consentito")
            digest.update(chunk)
            stream.write(chunk)
    if total == 0:
        target.unlink(missing_ok=True)
        raise HTTPException(400, "File vuoto")
    digest_hex = digest.hexdigest()
    meta.update({"status": "queued", "input_sha256": digest_hex, "input_bytes": total})
    write_meta(path, meta)
    return {"id": job_id, "status": meta["status"], "sha256": digest_hex, "bytes": total}


@app.get("/v1/jobs/{job_id}")
def get_job(job_id: str):
    meta = read_meta(job_dir(job_id))
    return {k: v for k, v in meta.items() if k not in {"lease_until", "worker_claimed"}}


@app.get("/v1/worker/next")
def worker_next():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    candidates = []
    for path in DATA_DIR.iterdir():
        if not path.is_dir() or not JOB_ID_RE.fullmatch(path.name):
            continue
        try:
            meta = read_meta(path)
        except HTTPException:
            continue
        if meta.get("expires_at", 0) <= now():
            continue
        if meta.get("status") == "queued" or (
            meta.get("status") == "processing" and meta.get("lease_until", 0) < now()
        ):
            candidates.append((meta.get("created_at", 0), path, meta))
    if not candidates:
        return {"job": None}
    _, path, meta = sorted(candidates, key=lambda item: item[0])[0]
    meta.update({"status": "processing", "lease_until": now() + LEASE_SECONDS, "worker_claimed": True})
    write_meta(path, meta)
    return {"job": {"id": meta["id"], "filename": meta["filename"], "input_sha256": meta["input_sha256"], "lease_until": meta["lease_until"]}}


@app.get("/v1/worker/jobs/{job_id}/input")
def worker_input(job_id: str):
    path = job_dir(job_id)
    meta = read_meta(path)
    if meta["status"] != "processing":
        raise HTTPException(409, "Job non assegnato al worker")
    return FileResponse(path / "input.save", filename=meta["filename"], media_type="application/octet-stream")


@app.post("/v1/worker/jobs/{job_id}/output")
async def worker_output(job_id: str, request: Request):
    path = job_dir(job_id)
    meta = read_meta(path)
    if meta["status"] != "processing" or meta.get("lease_until", 0) < now():
        raise HTTPException(409, "Lease worker non valida o scaduta")
    target = path / "output.save"
    digest = hashlib.sha256()
    total = 0
    with target.open("wb") as stream:
        async for chunk in request.stream():
            total += len(chunk)
            if total > MAX_BYTES:
                stream.close()
                target.unlink(missing_ok=True)
                raise HTTPException(413, "Output oltre il limite consentito")
            digest.update(chunk)
            stream.write(chunk)
    if total == 0:
        target.unlink(missing_ok=True)
        raise HTTPException(400, "Output vuoto")
    digest_hex = digest.hexdigest()
    meta.update({"status": "ready_for_review", "output_sha256": digest_hex, "output_bytes": total, "lease_until": 0})
    write_meta(path, meta)
    return {"id": job_id, "status": meta["status"], "sha256": digest_hex, "bytes": total, "cloud_transfer": "not_configured"}


@app.get("/v1/jobs/{job_id}/output")
def download_output(job_id: str):
    path = job_dir(job_id)
    meta = read_meta(path)
    if meta["status"] != "ready_for_review":
        raise HTTPException(409, "Output non ancora disponibile")
    return FileResponse(path / "output.save", filename=f"sevex6-{job_id}-edited.save", media_type="application/octet-stream")
