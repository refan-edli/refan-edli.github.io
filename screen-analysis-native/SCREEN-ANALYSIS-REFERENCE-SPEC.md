# Screen Analysis — Reference Video Specification

Reference: user-provided recording, 51.3 seconds, portrait phone capture.

## Required experience

This feature is a live screen-analysis companion, not an automatic player. It observes a chess game shown in another app and presents suggested moves without moving pieces in that app.

### 1. Setup and identity
- A compact dark translucent floating panel appears over the captured app.
- Header shows the selected engine/personality name (reference: "White Horse") and a collapse control.
- Show a ready/instruction status: wait for a chessboard, then analyze.
- Provide a player-strength Elo slider (reference display: Elo 2600).
- Provide a side selector (White or Black).
- Provide an "Analyze now" action.
- Provide controls: Flip, Clear, Stop, Area, and Volume.
- Area selects the screen region containing the chessboard.
- Volume controls spoken coaching/audio.
- Stop ends the capture/analysis session; Clear clears the detected board/position; Flip changes board orientation.

### 2. Live board presentation
- Detect and display the chessboard in the captured screen region.
- Keep the detected board aligned with the source board as it changes.
- Show the avatar above the board, matching the selected analysis personality.
- Render suggested move arrows on the board. The reference uses distinct colors for primary and secondary suggestions.
- Highlight relevant source and destination squares.
- Keep the board and floating controls visible while the source app continues to be used.
- Do not make moves or send input to the source app.

### 3. Coaching presentation
- The avatar presents short spoken/text coaching lines while the game progresses.
- Keep commentary synchronized with the detected position and the recommended move.
- The reference demonstrates both positive coaching and defensive explanations; commentary must be generated from the actual analyzed position, not fixed prerecorded claims.

### 4. Session behavior
- Start capture only after the operating system's explicit screen-sharing permission.
- Continue analyzing successive frames while the session is active.
- Stop must terminate capture and release resources.
- If the board cannot be detected or the position is uncertain, show a clear status and do not invent a move.
- Do not automatically alter the other chess app.

## Platform constraints and acceptance notes
- Android: MediaProjection can provide screen frames after user permission. An overlay over other apps requires a separately permissioned Android overlay window and lifecycle handling.
- iOS: ReplayKit can capture a user-started broadcast and pass frames through an App Group. ReplayKit does not grant a general interactive always-on-top overlay over arbitrary apps. Therefore the exact floating panel/avatar/board overlay shown in the reference cannot be guaranteed over other apps on iOS using a normal iOS app. A companion-app presentation can be provided, but it is not identical to the reference overlay.
- Browser/PWA: mobile Safari does not provide a dependable cross-app live screen-capture and overlay capability. A browser implementation must not pretend that it does.
- Do not mark the feature complete until board detection, piece recognition, position/FEN validation, engine recommendations, overlay, coaching, stop/cleanup, and device tests have been completed.

## Reference controls and labels
- White Horse
- Ready. Show a chess board, then tap Analyze.
- Player level: Elo 2600
- Side: White
- Analyze now
- Flip
- Clear
- Stop
- Area
- Volume
