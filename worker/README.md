# SEVEX6 Windows worker

This is the Windows-side execution boundary for the phone-first architecture. It is intentionally not an Xbox cloud uploader yet.

## Responsibilities
- Claim a queued job from the bridge.
- Download the user's input into a job-specific workspace.
- Verify its SHA-256 against the bridge metadata.
- Invoke a configured SEVEX6 processing adapter.
- Verify the output exists and upload it back to the same job.
- Delete the local workspace after a successful upload or retention expiry.

## Required before use
1. Deploy the bridge behind HTTPS and restrict worker access at the firewall/VPN.
2. Set `SEVEX6_BRIDGE_URL` and `SEVEX6_BRIDGE_TOKEN`.
3. Implement and configure a game-specific adapter. The default worker refuses to modify files.
4. Run each customer's Xbox app session in a dedicated isolated Windows user/VM. Never share Microsoft account sessions.
5. Implement a separate, user-confirmed cloud-transfer adapter using supported Xbox app workflows. This repository does not yet include it.

## Run
```powershell
py worker\worker.py
```
