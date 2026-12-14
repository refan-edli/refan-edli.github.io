# Android Screen Analysis — third-party engine notice

## Stockfish 19 lite single-threaded WebAssembly

The Android screen-analysis module includes the unmodified Stockfish.js 19
lite single-threaded engine:

- `android/app/src/main/assets/stockfish-19-lite-single.js`
- `android/app/src/main/assets/stockfish-19-lite-single.wasm`

The engine is distributed under **GNU General Public License version 3 (GPLv3)**.
The complete license text is in
[`third-party/stockfish/COPYING.txt](third-party/stockfish/COPYING.txt).

Upstream project and corresponding source/build scripts:
https://github.com/nmrugg/stockfish.js/tree/v19.0.0

Upstream Stockfish source:
https://github.com/official-stockfish/Stockfish/tree/sf_19

The Android host runs the engine in a separate Web Worker and communicates
through the UCI text protocol. The JavaScript and WebAssembly files are copied
byte-for-byte from the existing repository engine assets.

Stockfish is provided without warranty. Any distribution of an APK containing
Stockfish must preserve its GPLv3 notices and meet the GPLv3 requirements for
providing the corresponding source code and users' rights. Review those
requirements before publishing or distributing the APK.

## Fenshot chess tile classifier

The model `android/app/src/main/assets/chess-tiles-v2.onnx` is distributed
under the MIT License. Attribution and license text are in
[`THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
