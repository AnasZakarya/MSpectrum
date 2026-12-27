# Third-party notices

MSpectrum's own code is licensed under AGPL-3.0-or-later (see `LICENSE`). The files below are other people's work, bundled so the site runs offline and loads nothing from outside. Each keeps its own licence; the full licence text sits next to the files.

This list covers software libraries and fonts only. The clinical instruments (questionnaires, tests, scoring methods) are a separate matter and are listed in `LICENSES-INSTRUMENTS.md`.

## Libraries

| Library | Version | Licence | Copyright | Files | Licence text |
|---|---|---|---|---|---|
| Handwritten-digit classifier (digits 0-9, X and "not a digit"; 12 classes) | ONNX file of 656,790 bytes, trained for MSpectrum on 2026-12-27; five convolution layers and two dense layers. Training data: handwritten digits from https://github.com/kensanata/numbers (Alex Schroeder and contributors) and marks drawn by the training script. Data steps, script and test results are in `tools/digit-model/` | Model and script: AGPL-3.0-or-later, as MSpectrum. Training data: CC0 1.0 (public domain), not included here | `index.html`, constant `MODEL_B64` (SHA-256 of the decoded file: `224e5aeabd9d6ee2113ed647745e9f2ba6023273a81fb44cb8bcf4493c3824e5`) |

The licence texts were copied from the official packages at the versions above (npm for jsPDF, html2canvas, pdf.js, tesseract.js and tesseract.js-core; the projects' GitHub repositories for ONNX Runtime, OpenCV and the Tesseract data). None of these libraries is modified. File hashes are in `sbom.cdx.json`.

## Embedded model (Sheet Scanner)

| Item | What is known | Licence | Where |
|---|---|---|---|
| Handwritten-character classifier (digits 0-9, X and slash; 12 classes) | ONNX file of 833,239 bytes, exported from PyTorch 2.13.0; two convolution layers and two dense layers. Its 12 classes are the marks written on an EDSS sheet, and `CHANGELOG.md` (v29) records that the author's local file paths were removed from its metadata, so it was exported on the author's machine. The training data and the training script are not recorded in this repository | No separate licence stated; distributed with the page it is embedded in | `index.html`, constant `MODEL_B64` (SHA-256 of the decoded file: `7eac4b97adb316ce0e096d1fdc70841fa789c6b7361ffc06a1ffd8dc7f9ef246`) |

## Fonts

| Font | Licence | Files | Licence text |
|---|---|---|---|
| Fraunces | SIL Open Font License 1.1 | `fonts/fraunces-*.woff2` | `fonts/Fraunces-OFL.txt` |
| IBM Plex Sans, IBM Plex Mono | SIL Open Font License 1.1 | `fonts/ibm-plex-*.woff2` | `fonts/IBMPlex-OFL.txt` |
