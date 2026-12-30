# SEVEX6 iOS companion

This is the native iOS companion workspace. The existing root project remains the installable web PWA; both clients use the same hosted SEVEX6 web interface while native capabilities are added behind an explicit bridge.

## Run locally

1. Install Node.js 20+ and Expo tooling on a Mac.
2. From this directory run `npm install`.
3. Run `npx expo start` and open the project in Expo Go or an iOS simulator.

## Current native scope

- Native iOS shell with safe-area handling and a WebView.
- Loads the public SEVEX6 web client.
- Restricts navigation to the SEVEX6 origin; external links open in the system browser.
- Provides a clear offline/error state.

## Not yet implemented

This shell is not an App Store build and does not yet embed the Save Garage Python engine, PS5 PFS tooling, Xbox save writer, local file-provider integration or native 3D renderer. Those require dedicated native modules, platform-specific tests and real sample saves. The web PWA remains available independently.
