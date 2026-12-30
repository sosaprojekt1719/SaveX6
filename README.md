# SEVEX6 — Advanced Save Studio

Build 0.9 · iPhone-first PWA, integrating the Save Garage GPL-3.0 codebase in staged modules.

## Project direction
SEVEX6 is an independent, modular save-analysis workspace. Game-specific compatibility profiles are developed separately and remain marked as unverified until their file formats and workflows have been tested.

## Included
- Mobile-first dashboard and module navigation.
- Garage, Character, Weapons, Money, World and Progress editor interface shells.
- Vehicle Manager with a 334-model catalogue adapted from Save Garage research data, search/category filters, local garage draft, add/remove and JSON export. The draft is not written into a game save.\n- Interactive WebGL/Three.js GLB viewer in Garage: imports a user-provided GLB, orbit/zoom on touch or pointer, detects mesh nodes, toggles mesh visibility and applies a preview tint. Includes the upstream Three.js, GLTFLoader, OrbitControls and meshoptimizer reference decoder with their MIT notices.
- Local vehicle customization preview with primary/secondary paint colors, finish presets, body-part and upgrade selections; these are design-only controls and do not write to save files.
- SEVEX6 Intelligence local rule-based story guide prototype: goal selection, mission/checkpoint selection, quick choice questionnaire, source-linked consequence cards and explicit confidence/provenance labels. No external AI API or paid inference service is required for this first version.
- Community reports can be stored as unverified and are not presented as confirmed walkthrough facts.
- Optional screenshot attachment in the guide flow; the current build does not perform automatic image recognition.
- Local decision history (last 100 entries) stored in browser localStorage.
- Local file inspection with file size, declared MIME type, first 16 bytes and full SHA-256 fingerprint.
- Read-only ASAV header parsing and metadata reporting.
- ASAV structural checks for header size, supported container version, header checksum, story-save flags, slot name/index, autosave marker, logical end, file bounds, encrypted-body alignment, PKCS#7 padding range and declared decoded length.
- Detection of possible trailing bytes after the logical end, without treating them as proof of corruption (some fixed-size PS5 files can contain bytes after the logical end).
- Local JSON export of the ASAV inspection report.
- Preliminary detection of PS5 PFS image signatures. This does not decrypt the image or read its inner save.
- Byte-for-byte backup download.
- Comparison of two local files using size and full SHA-256 fingerprints.
- Node.js regression tests for the standalone ASAV validator.

## Current limitations
This is still a prototype. The Intelligence guide is an early prototype with only a small seeded example, not a complete walkthrough or autonomous AI. The mission database must be expanded and corroborated before broad recommendations can be trusted. Screenshot understanding and generative AI are not active. It does not decrypt, parse or edit the encrypted save body, verify the keyed integrity trailer, re-encrypt saves, access cloud-save services or synchronize with a console. An ASAV header passing the available structural checks does not prove that the encrypted payload is authentic or loadable by a console. The game-specific vehicle part catalogue and save writer are not connected to the GLB viewer yet. The viewer can inspect a user-provided GLB, but the upstream Save Garage repository does not include the exported game vehicle GLB asset bundle/manifest; those assets must be supplied through a compatible Save Garage asset export before game-specific parts can be previewed.

All inspection takes place locally in the browser. The app does not ask for account credentials, passwords or authentication tokens.

## Validation tests
Run the test suite with Node.js 18 or newer:

```sh
node --test tests/*.test.cjs
```

## Independence
SEVEX6 is an independent project and is not affiliated with any game publisher, platform holder, or console manufacturer.


## Save Garage integration and licensing

SEVEX6 is a modified version based on Save Garage by NotHGM. It is not the official Save Garage release and is not made, checked or supported by NotHGM.

Based on Save Garage by NotHGM (https://github.com/NotHGM/save-garage)

The upstream project is licensed under GNU GPL version 3 with additional terms in `NOTICE`. The upstream `LICENSE`, `NOTICE` and `CREDITS.md` are retained in this repository. Third-party notices and licences remain applicable to their respective components.

The original project's support page is linked here: https://savegarage.dev/support

### Integration status — build 0.8

This commit establishes the required licensing and attribution layer and updates the app identity/version. It does **not** yet mean that the complete Save Garage vehicle editor, 3D viewer, save-writing engine, PS5 transfer/decryption flow or Xbox cloud integration have been ported into this browser-only PWA. Those components depend on a substantial Python engine, desktop/local services, platform-specific workflows and game data. They must be ported and tested as separate modules before SEVEX6 can claim equivalent functionality.

Current SEVEX6 vehicle controls remain a local visual preview; they do not modify vehicle records in a game save. No platform is considered fully read/write compatible solely because its container/header can be detected.


## Two-client architecture — build 0.9

SEVEX6 now has two client targets in the same repository:

- **Web PWA:** the root project remains installable from Safari and deploys independently as the website.
- **Native iOS companion:** `native/` contains an Expo iOS shell that opens the same SEVEX6 web client, applies safe-area handling and restricts in-app navigation to the SEVEX6 origin.

The native shell is a first integration milestone, not a finished native editor. It does not yet embed the Save Garage Python engine or perform platform save writes. The 3D vehicle viewer and the full Save Garage modification tables still need to be ported with their dependencies and asset manifests; the save engine needs platform-specific adapters and validation against user-provided backups. Do not treat the iOS shell as an App Store-ready binary.


## Save Garage integration baseline (Xbox-first)

SEVEX6 now carries the upstream Save Garage engine source files needed as the starting point for the Xbox-first port:

- `upstream/save-garage/engine/xboxsave.py` — ASAV Xbox container parsing, header checks and container operations.
- `upstream/save-garage/engine/platforms.py` — platform save layout and conversion logic.
- `upstream/save-garage/engine/garage.py` — vehicle records and garage save editing.
- `upstream/save-garage/engine/encsave.py` — encrypted save handling.
- `upstream/save-garage/engine/garagedata.py` — garage data definitions.
- Existing imported garage modules: `garagemods.py`, `garagepaint.py`, and `garagepartswap.py`.

These are preserved upstream source modules, not yet a running backend in the SEVEX6 web app. The Xbox ASAV module describes the Xbox format as experimental and not console-tested by its upstream author. SEVEX6 must therefore validate the actual Xbox import/export path with a user-provided backup before claiming Xbox write support. The static PWA cannot directly run this Python engine; the next integration task is a supported backend/bridge and a safe read-only validation path before any write operation.
