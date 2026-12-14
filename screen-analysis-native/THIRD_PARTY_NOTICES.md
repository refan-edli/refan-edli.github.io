# Third-party notices

## Fenshot chess tile classifier

The Android screen-analysis module includes the model
`android/app/src/main/assets/chess-tiles-v2.onnx` from
[scoriiu/fenshot](https://github.com/scoriiu/fenshot), distributed under the
MIT License.

The model was trained for 2D chess screenshots and diagrams across many piece
sets and board themes. Its published input contract is 64 grayscale tiles of
32×32 pixels, flattened to float32 values in [0, 1], with output probabilities
for 13 classes. This Android implementation uses the documented contract and
requires a minimum per-square confidence of 0.70 before treating a read as
reliable.

Copyright (c) 2026 Danubian Research AG (kibitzo.com).

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
