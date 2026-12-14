# Screen Analysis — native implementation scaffold

This directory is isolated from the existing web/PWA application.

## Current scope
- Android: MediaProjection consent flow and foreground capture service foundation.
- iOS: not implemented. ReplayKit requires an Xcode project, Broadcast Upload Extension target, signing, and device testing; those cannot be generated or validated by this web-only repository workflow.
- Chessboard recognition, piece recognition, FEN reconstruction, Stockfish recommendation UI, floating controls, and cross-app overlay are not implemented yet.

## Important platform constraints
- Android screen capture requires explicit user consent and a foreground service.
- iOS does not permit a general interactive always-on-top overlay over arbitrary apps.
- A web page cannot provide equivalent cross-app capture on iOS Safari.

This is source scaffolding, not a release-ready app. Do not advertise it as working until it is built and tested on physical devices.
