"""Minimal Windows worker loop for SEVEX6.

No-op by default. A real editor adapter must be explicitly installed; the worker
never treats copying the input as a successful edit.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE_URL = os.environ.get("SEVEX6_BRIDGE_URL", "").rstrip("/")
TOKEN = os.environ.get("SEVEX6_BRIDGE_TOKEN", "")
POLL_SECONDS = int(os.environ.get("SEVEX6_WORKER_POLL_SECONDS", "10"))
WORK_ROOT = Path(os.environ.get("SEVEX6_WORK_ROOT", tempfile.gettempdir())) / "sevex6-worker"


def request(path: str, method: str = "GET", data: bytes | None = None):
    req = urllib.request.Request(
        BASE_URL + path,
        data=data,
        method=method,
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/octet-stream"},
    )
    with urllib.request.urlopen(req, timeout=90) as response:
        return response.read()


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def process_save(input_path: Path, output_path: Path) -> None:
    """Replace with a tested SEVEX6 game-specific adapter.

    Deliberately raises instead of copying bytes: unmodified input must never be
    presented as an edited save.
    """
    raise RuntimeError("Nessun adapter di modifica SEVEX6 configurato: job lasciato non elaborato")


def report_cloud_unavailable(job_id: str) -> None:
    """Fail closed until the upstream Xbox broker is wired to an isolated Xbox-app session."""
    body = json.dumps({
        "status": "failed",
        "error": "Xbox Send back non eseguibile: manca l'adapter Windows collegato al broker Xbox App di Save Garage."
    }).encode("utf-8")
    req = urllib.request.Request(
        BASE_URL + f"/v1/worker/jobs/{job_id}/cloud-result",
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=90) as response:
        response.read()


def process_cloud_queue() -> None:
    payload = json.loads(request("/v1/worker/cloud-next"))
    job = payload.get("job")
    if not job:
        return
    # Do not fake a successful cloud upload. The Save Garage controller requires its full app runtime,
    # an authenticated Xbox-app broker and cloud read-back verification.
    report_cloud_unavailable(job["job_id"])


def main() -> None:
    if not BASE_URL.startswith("https://") or not TOKEN:
        raise SystemExit("Configura SEVEX6_BRIDGE_URL (HTTPS) e SEVEX6_BRIDGE_TOKEN")
    WORK_ROOT.mkdir(parents=True, exist_ok=True)
    print("SEVEX6 worker avviato; cloud transfer non configurato.")
    while True:
        try:
            process_cloud_queue()
            payload = json.loads(request("/v1/worker/next"))
            job = payload.get("job")
            if not job:
                time.sleep(POLL_SECONDS)
                continue
            job_id = job["id"]
            workspace = WORK_ROOT / job_id
            workspace.mkdir(parents=True, exist_ok=False)
            try:
                input_path = workspace / "input.save"
                output_path = workspace / "output.save"
                input_path.write_bytes(request(f"/v1/worker/jobs/{job_id}/input"))
                if sha256(input_path) != job["input_sha256"]:
                    raise RuntimeError("SHA-256 input non corrispondente")
                process_save(input_path, output_path)
                if not output_path.is_file() or output_path.stat().st_size == 0:
                    raise RuntimeError("Adapter non ha prodotto un output valido")
                request(f"/v1/worker/jobs/{job_id}/output", method="POST", data=output_path.read_bytes())
            except Exception as exc:
                print(f"Job {job_id} non completato: {exc}")
            finally:
                shutil.rmtree(workspace, ignore_errors=True)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            print(f"Bridge non raggiungibile: {exc}")
            time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()
