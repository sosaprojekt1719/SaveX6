# SEVEX6 — Advanced Save Studio

Build 0.5 · iPhone-first PWA prototype.

## Project direction
SEVEX6 is an independent, modular save-analysis workspace. Game-specific compatibility profiles will be developed separately and marked as unverified until their file formats and workflows have been tested.

## Included
- Mobile-first dashboard and module navigation.
- Garage, Character, Weapons, Money, World and Progress editor interface shells.
- Local file inspection with file size, declared MIME type, first 16 bytes and full SHA-256 fingerprint.
- Read-only ASAV header detection: platform/version, save kind, slot, title, completion percentage, timestamp, declared lengths and header checksum.
- Preliminary detection of PS5 PFS image signatures. This does not decrypt the image or read its inner save.
- Byte-for-byte backup download.
- Comparison of two local files using size and full SHA-256 fingerprints.

## Current limitations
This is still a prototype. It does not yet decode, parse, edit, decrypt or re-encrypt any game save format. It does not access cloud-save services or synchronize with a console. The editor modules are interface shells until a documented and verified save format and safe read/write workflow are available.

The project is independent and is not affiliated with any game publisher, platform holder, or console manufacturer. Never enter account credentials, passwords, or authentication tokens into this prototype.
