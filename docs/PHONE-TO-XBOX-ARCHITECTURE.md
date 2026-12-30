# SEVEX6 phone-to-Xbox architecture

## Product rule
SEVEX6 is its own product. The phone is the user's primary interface; the Windows machine is an isolated remote worker, not a prerequisite the user must own or operate.

## Data path
1. **Phone / PWA / iOS:** select a local save file. Preserve the original and its local backup. Upload only a working copy after user action.
2. **SEVEX6 bridge:** authenticate the request, create a random job ID, validate upload size, calculate SHA-256 and store the copy in an isolated job directory.
3. **Windows worker VM:** claim one job, download the file, verify the input hash, run the SEVEX6 save adapter and return the processed file. Each customer needs a separate Windows user/session and workspace.
4. **Phone:** download the processed copy, verify its hash and present a review/backup/confirmation step.
5. **Xbox cloud transfer:** the bridge now has an explicit `cloud-send-back` request, a Windows-worker queue, and a result endpoint. The worker currently fails closed because the Save Garage native Xbox broker/controller is not yet wired into the worker runtime. No cloud write is performed by this protocol alone. A real adapter must use the upstream Windows Xbox-app broker in a dedicated customer session, make a pre-upload backup, require explicit confirmation before replacement, and verify cloud read-back.
6. **Xbox console:** receives the updated save through the platform's normal cloud synchronization.

## Non-negotiable safeguards
- Never ask the user to paste Microsoft credentials, cookies or access tokens into SEVEX6.
- Never share a logged-in Xbox app session between customers.
- Never overwrite cloud data automatically.
- Preserve the original phone file and a server-side rollback copy.
- Validate game, account, save slot, file structure and hashes before any transfer.
- Keep cloud transfer marked unavailable until a real retail-console round-trip is demonstrated.

## Current implementation boundary
`bridge/` implements a first single-token transport prototype, per-job file isolation, and a gated send-back request/result protocol. `worker/` verifies input hashes and fails closed for cloud send-back until the native Save Garage Xbox broker/controller is integrated. The bridge is not deployed, the worker is not provisioned, and no retail Xbox cloud round-trip has been demonstrated. This is not a completed phone-to-Xbox workflow.
