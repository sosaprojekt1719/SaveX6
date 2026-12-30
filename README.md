# SEVEX6 — Advanced Save Studio

Build 0.7 · iPhone-first PWA prototype.

## Project direction
SEVEX6 is an independent, modular save-analysis workspace. Game-specific compatibility profiles are developed separately and remain marked as unverified until their file formats and workflows have been tested.

## Included
- Mobile-first dashboard and module navigation.
- Garage, Character, Weapons, Money, World and Progress editor interface shells.
- Local vehicle customization preview with primary/secondary paint colors, finish presets, body-part and upgrade selections; these are design-only controls and do not write to save files.
- SEVEX6 Intelligence local rule-based story guide prototype: goal selection, mission/checkpoint selection, quick choice questionnaire, source-linked consequence cards and explicit confidence/provenance labels. No external AI API or paid inference service is required for this first version.\n- Community reports can be stored as unverified and are not presented as confirmed walkthrough facts.\n- Optional screenshot attachment in the guide flow; the current build does not perform automatic image recognition.\n- Local decision history (last 100 entries) stored in browser localStorage.\n- Local file inspection with file size, declared MIME type, first 16 bytes and full SHA-256 fingerprint.
- Read-only ASAV header parsing and metadata reporting.
- ASAV structural checks for header size, supported container version, header checksum, story-save flags, slot name/index, autosave marker, logical end, file bounds, encrypted-body alignment, PKCS#7 padding range and declared decoded length.
- Detection of possible trailing bytes after the logical end, without treating them as proof of corruption (some fixed-size PS5 files can contain bytes after the logical end).
- Local JSON export of the ASAV inspection report.
- Preliminary detection of PS5 PFS image signatures. This does not decrypt the image or read its inner save.
- Byte-for-byte backup download.
- Comparison of two local files using size and full SHA-256 fingerprints.
- Node.js regression tests for the standalone ASAV validator.

## Current limitations
This is still a prototype. The Intelligence guide is an early prototype with only a small seeded example, not a complete walkthrough or autonomous AI. The mission database must be expanded and corroborated before broad recommendations can be trusted. Screenshot understanding and generative AI are not active. It does not decrypt, parse or edit the encrypted save body, verify the keyed integrity trailer, re-encrypt saves, access cloud-save services or synchronize with a console. An ASAV header passing the available structural checks does not prove that the encrypted payload is authentic or loadable by a console. The editor modules are interface shells until a documented and verified save format and safe read/write workflow are available.

All inspection takes place locally in the browser. The app does not ask for account credentials, passwords or authentication tokens.

## Validation tests
Run the test suite with Node.js 18 or newer:

```sh
node --test tests/*.test.cjs
```

## Independence
SEVEX6 is an independent project and is not affiliated with any game publisher, platform holder, or console manufacturer.
