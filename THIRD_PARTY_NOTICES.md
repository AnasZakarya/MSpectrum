# Third-party notices

MSpectrum's own code is licensed under AGPL-3.0-or-later (see `LICENSE`). The files below are other people's work, bundled so the site runs offline and loads nothing from outside. Each keeps its own licence; the full licence text sits next to the files.

This list covers software libraries and fonts only. The clinical instruments (questionnaires, tests, scoring methods) are a separate matter and are listed in `LICENSES-INSTRUMENTS.md`.

## Libraries

| Library | Version | Licence | Copyright | Files | Licence text |
|---|---|---|---|---|---|
| jsPDF | 4.2.1 | MIT | (c) 2010-2025 James Hall; (c) 2015-2025 yWorks GmbH | `vendor/jspdf.umd.min.js` | `vendor/LICENSE-jspdf.txt` |
| html2canvas | 1.4.1 | MIT | (c) 2012 Niklas von Hertzen | `vendor/html2canvas.min.js` | `vendor/LICENSE-html2canvas.txt` |
| pdf.js (pdfjs-dist) | 3.11.174 | Apache-2.0 | Mozilla Foundation | `vendor/ocr/pdfjs/` | `vendor/ocr/pdfjs/LICENSE` |
| tesseract.js | 5.1.0 | Apache-2.0 | tesseract.js contributors (Project Naptha) | `vendor/ocr/tesseract/` | `vendor/ocr/tesseract/LICENSE.md` |
| tesseract.js-core | 5.1.0 | Apache-2.0 | tesseract.js-core contributors; Tesseract OCR authors | `vendor/ocr/tesseract-core/` | `vendor/ocr/tesseract-core/LICENSE` |
| Tesseract English data (tessdata_best, integer build) | 4.0.0, packaged as `@tesseract.js-data/eng` 1.0.0 | Apache-2.0 (data); the npm wrapper is MIT | Tesseract OCR authors | `vendor/ocr/tessdata/` | `vendor/ocr/tessdata/LICENSE` |
| ONNX Runtime Web | 1.19.2 | MIT | (c) Microsoft Corporation | `vendor/ocr/ort/` | `vendor/ocr/ort/LICENSE` |
| OpenCV.js | 4.13.0 | Apache-2.0 | OpenCV team and contributors | `vendor/ocr/opencv/` | `vendor/ocr/opencv/LICENSE` |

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
