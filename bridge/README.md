# SEVEX6 Bridge (phone → isolated Windows worker)

This service is the transport/control plane for the SEVEX6 architecture. It is **not** an Xbox cloud uploader and does not claim that Xbox sync is working.

## Flow
1. The phone creates a job and uploads a copy of the user's save.
2. The bridge validates size, records SHA-256, and stores the file in a per-job directory.
3. An authenticated Windows worker claims one queued job and downloads the input into its isolated workspace.
4. The worker runs an explicitly configured, supported SEVEX6 save-processing adapter and uploads its output.
5. The phone can download the output and verify its SHA-256. Cloud transfer is a separate, opt-in adapter and must use the official Xbox app/user-authorized session.

## Security model
- Set a long random `SEVEX6_BRIDGE_TOKEN` outside source control. The same bearer token is used by this first single-tenant prototype for phone and worker requests. Replace with per-user identity and scoped worker credentials before public multi-user use.
- Never send Microsoft passwords, cookies, refresh tokens or access tokens to this bridge.
- Files are stored outside the web root, one directory per random job ID.
- Jobs expire after the configured retention period. Configure persistent encrypted storage and backups before production.
- The worker must run in a dedicated Windows user/session per customer. Do not share an Xbox app sign-in or workspace between customers.
- No automatic cloud overwrite. The user's explicit confirmation and a verified read-back are required in a future Xbox adapter.

## Run (Windows or Linux)
Python 3.11+:
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r bridge/requirements.txt
$env:SEVEX6_BRIDGE_TOKEN = "replace-with-a-long-random-secret"
$env:SEVEX6_DATA_DIR = "D:\SEVEX6-data"
uvicorn bridge.app:app --host 127.0.0.1 --port 8787
```
Put a TLS reverse proxy in front of the service before exposing it beyond localhost. Do not expose the worker API publicly without network restrictions.

## API
All endpoints require `Authorization: Bearer <token>`.

- `POST /v1/jobs` — create a job, JSON `{"filename":"save.dat"}`
- `PUT /v1/jobs/{id}/input` — upload raw file bytes
- `GET /v1/jobs/{id}` — status and hashes
- `GET /v1/worker/next` — worker claims the oldest queued job
- `GET /v1/worker/jobs/{id}/input` — worker downloads input
- `POST /v1/worker/jobs/{id}/output` — worker uploads processed bytes
- `GET /v1/jobs/{id}/output` — phone downloads processed output

The worker claim endpoint uses a lease; jobs can be reclaimed after lease expiry. Job IDs are random and are not authorization credentials.
