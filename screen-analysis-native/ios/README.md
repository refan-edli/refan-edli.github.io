# iOS ReplayKit source scaffold

This source is intended for an iOS app target plus a ReplayKit Broadcast Upload Extension target created in Xcode.

Required Xcode setup:
1. Create an iOS application target and a Broadcast Upload Extension target.
2. Add the same App Group entitlement to both targets: `group.com.refan.chess.screenanalysis`.
3. Set the extension's principal class to `SampleHandler`.
4. Add `BroadcastPickerView.swift` to the app target and `SampleHandler.swift` to the broadcast extension target.
5. Build, sign, install, and test on a physical iPhone.

The extension writes a throttled JPEG preview frame to the shared App Group container. The app can read that file while the broadcast is active. This is only a frame-transfer foundation; it does not recognize chessboards or pieces, generate FEN, run Stockfish, or draw an overlay over another app.

iOS ReplayKit broadcast UI is system-controlled. It does not provide a general interactive always-on-top overlay over arbitrary apps. This source is not a complete Xcode project and is not a verified build.
