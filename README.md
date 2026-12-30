# SEVEX6 — Advanced Save Studio

Build 0.9 · iPhone-first PWA, integrating the Save Garage GPL-3.0 codebase in staged modules.

## Project direction
SEVEX6 is an independent, modular save-analysis workspace. Game-specific compatibility profiles are developed separately and remain marked as unverified until their file formats and workflows have been tested.

## Why SEVEX6 exists

SEVEX6 nasce da un'esigenza concreta: ci sono giocatori che vorrebbero gestire e modificare i propri salvataggi, usare strumenti come quelli offerti da Save Garage e personalizzare la propria esperienza, ma possiedono soltanto una console e non hanno un PC su cui eseguire quei programmi.

Questa barriera esclude proprio chi avrebbe bisogno di uno strumento accessibile. SEVEX6 vuole abbatterla: portare queste possibilità su dispositivi che le persone hanno già, in particolare iPhone e browser, così che non sia necessario comprare o avere un computer per poter lavorare sui propri salvataggi. La console resta il dispositivo su cui si gioca; telefono o web diventano il punto da cui gestire il lavoro sui file, nei limiti consentiti dai flussi di trasferimento supportati.

L'obiettivo non è creare una semplice versione ridotta o una vetrina di Save Garage. Vogliamo riprodurne le funzionalità essenziali in un'esperienza SEVEX6 utilizzabile anche da chi non possiede un PC: importazione e gestione dei salvataggi, strumenti di modifica, esportazione e verifica. Xbox è il primo obiettivo d'integrazione. Ogni funzione deve essere implementata e testata prima di essere presentata come operativa.

SEVEX6 nasce quindi per rendere più accessibili strumenti che altrimenti richiederebbero un computer, non per sostituire la console o aggirarne le protezioni. È un progetto indipendente, senza affiliazione o approvazione da parte di produttori di giochi o piattaforme.

## Credits and acknowledgements

SEVEX6 builds on the work of **NotHGM and the Save Garage contributors**, and incorporates or adapts components and research from other open-source projects. The complete upstream attribution, contributor list, component-by-component provenance and applicable licences are preserved in [CREDITS.md](CREDITS.md), alongside the upstream licence and notices. This includes, among others, gta6-save-editor, GarlicTransfer, gta6-ps5-to-victory, SaveRift, Neon Tide, GTAVIMap, gta6-hash-database and contributors to the Save Garage forks.

The Save Garage source is distributed under GPL-3.0 with additional terms recorded in [NOTICE](NOTICE). Third-party components retain their own licences and notices. Please consult those files before redistributing or reusing code.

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
- ASAV header parsing, metadata reporting and structural checks in the browser.
- Browser-side ASAV codec port: user-supplied key-file fingerprint verification, authenticated decode, JSAV structure checks, local JSAV export, ASAV encode round-trip verification, Xbox Save Game Header generation and extraction of ASAV from SLAYER archives. Key material is not bundled or persisted.
- ASAV structural checks for header size, supported container version, header checksum, story-save flags, slot name/index, autosave marker, logical end, file bounds, encrypted-body alignment, PKCS#7 padding range and declared decoded length.
- Detection of possible trailing bytes after the logical end, without treating them as proof of corruption (some fixed-size PS5 files can contain bytes after the logical end).
- Local JSON export of the ASAV inspection report.
- Preliminary detection of PS5 PFS image signatures. This does not decrypt the image or read its inner save.
- Byte-for-byte backup download.
- Comparison of two local files using size and full SHA-256 fingerprints.
- Node.js regression tests for the standalone ASAV validator.

## Critical gap: Xbox editing without a PC

The central SEVEX6 requirement — allowing a player with only a console and a phone to manage and edit their own save — is **not yet achieved**.

The upstream Save Garage Xbox cloud workflow is documented as Windows-only: it signs in through the installed Xbox app and uses a PowerShell bridge to download and send saves. Its Xbox cloud API is tied to the computer running the local engine. The upstream ASAV codec is separately marked experimental and not tested on a retail Xbox by its author; its format-key material is not bundled and must be provided through the documented user-controlled flow. See the [upstream Xbox workflow](https://github.com/NotHGM/save-garage#xbox-cloud-saves-on-windows), [Xbox container module](https://github.com/NotHGM/save-garage/blob/main/engine/xboxsave.py) and [local API implementation](https://github.com/NotHGM/save-garage/blob/main/engine/app.py).

The current SEVEX6 iOS project is only a WebView shell around the PWA. It does not embed or run the Save Garage Python engine, and the static PWA cannot call the upstream computer-only Xbox endpoints. Copying the upstream files into this repository therefore does not create a working phone-only Xbox editor.

**Completion condition:** SEVEX6 must have a supported phone-compatible way to obtain the user's own Xbox save, a mobile-capable and isolated save-processing engine, the full editor functions, safe export/restore, and a verified round-trip on a retail Xbox. Until those steps are implemented and tested, Xbox phone-only editing must remain marked as incomplete. The project must not ask users to paste Microsoft passwords, session cookies or access tokens, nor claim to bypass console or account protections.

## Current limitations
This is still a prototype. The Intelligence guide is an early prototype with only a small seeded example, not a complete walkthrough or autonomous AI. The mission database must be expanded and corroborated before broad recommendations can be trusted. Screenshot understanding and generative AI are not active. It does not yet expose the decoded JSAV data as the full game-specific editors, apply structured edits to the JSAV, package an edited save for an end-user console workflow, access Xbox cloud-save services from iPhone or synchronize with a console. The local ASAV codec is a new port and still requires independent verification against real user-owned backups and console round-trip tests before write support can be claimed. An ASAV header passing the available structural checks does not prove that the encrypted payload is authentic or loadable by a console. The game-specific vehicle part catalogue and save writer are not connected to the GLB viewer yet. The viewer can inspect a user-provided GLB, but the upstream Save Garage repository does not include the exported game vehicle GLB asset bundle/manifest; those assets must be supplied through a compatible Save Garage asset export before game-specific parts can be previewed.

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

- **iPhone web app:** the mobile web version can be added to the iPhone Home Screen from Safari.
- **Native iOS app:** `native/` contains the initial Expo iOS shell for the dedicated iPhone app.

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


## SEVEX6 phone-to-Xbox architecture — bridge prototype

SEVEX6 is its own product; the Windows component is intended to run remotely so the player only needs a phone and console. The first transport prototype is now in `bridge/` and `worker/`:

- `bridge/` accepts an authenticated phone upload, assigns a random job ID, stores each file in its own job directory, and exposes a worker queue and output download.
- `worker/` contains a Windows worker protocol. It verifies the input SHA-256 and deliberately refuses to process a save until a tested SEVEX6 game adapter is configured.
- `docs/PHONE-TO-XBOX-ARCHITECTURE.md` defines the full data path and safety requirements.

**This is groundwork, not a working Xbox transfer.** The bridge is not deployed, no Windows VM is provisioned, the save-processing adapter is not complete, and Xbox cloud transfer/read-back verification are not implemented. The worker must use a separate Windows user/session for each customer and a supported user-authorized Xbox app workflow. Never provide Microsoft passwords, cookies or access tokens to SEVEX6.
