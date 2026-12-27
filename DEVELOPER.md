# MSpectrum: Developer Notes

Internal reference for architecture, deployment, and updates.

---

## Repository

- Source: https://github.com/AnasZakarya/MSpectrum
- Live: https://anaszakarya.github.io/MSpectrum/
- GitHub Pages serves from the **repo root**. The GitHub repository is the source
  of truth: work in a clone and deploy by committing the changed files to `main`.

---

## File structure

```
index.html            EDSS app (HTML + CSS + JS + inlined OCR engine and model, ~1.9 MB)
scores.html           MS Score Hub (instruments, norms, "Check my MS")
mcdonald.html         2024 McDonald criteria checker
404.html              "Page not found" page (sets its own <base> so links work at any address)
edss_calc.py          Python reference port of the scoring engine
test_edss_calc.py     Python parity/UI tests
tests/                Node test harness (zero-dep): `node tests/run.js`
fonts/                self-hosted woff2 + OFL licenses (replaces Google Fonts)
vendor/               self-hosted html2canvas / jsPDF (MIT) and the OCR libraries (vendor/ocr)
tools/digit-model/     how the scanner's digit model was trained and tested
tools/fetch-vendor.mjs  downloads the export libraries at their pinned versions (its OCR
                      section is still commented out; the OCR libraries are already in vendor/ocr)
deploy/               nginx + apache security-header samples
_headers              Netlify / Cloudflare Pages header rules
sw.js                 service worker (network-first PWA cache)
manifest.webmanifest  PWA manifest + icons, og-image.png
robots.txt, sitemap.xml  search-engine files
SECURITY.md           security model + vuln reporting
PRIVACY-and-HIPAA.md  privacy / HIPAA-conscious usage guide
LICENSES-INSTRUMENTS.md  one row per clinical instrument: owner, terms, how it is used
THIRD_PARTY_NOTICES.md   bundled libraries, fonts and the embedded scanner model
sbom.cdx.json         CycloneDX list of the bundled components with file hashes
CITATION.cff          how to cite MSpectrum (GitHub "Cite this repository")
CHANGELOG.md          release notes
```

> The app is one file per page; `index.html` is large because the OCR2 engine
> and its assets are inlined. This is intentional (single-file, offline-capable).
> There is no separate `ocr2.js`: the inlined copy in `index.html` is the only
> source of the OCR engine.

---

## Scoring engine (do not break)

- `calculateFullEDSS(inputs)` in `index.html` is the **single scoring engine**.
  All paths (System view, Roadmap, OCR scanner) build their own input dict and
  funnel through it. Per-FS functions (`calcVisualFS`, `calcPyramidalFS`, ...)
  are pure and node-testable.
- References: Kurtzke 1983 (Functional Systems and EDSS steps) and the
  standardized rules published in Sen 2018 and Fouad 2023. Checked again in
  December 2026 against an independent version written from these papers
  (8,297,856 combinations of grades and walking, no difference).
- `calcEDSSStepTrace(fs, AS)` returns the EDSS step **and** the branch it took
  (`fs_pattern`, `as_floor`, `as_fixed`) with a plain-language reason. The
  "How was this scored?" panel, `edssWhatWouldChange` (one grade up or down) and
  `edssProvisional` (missing fields, range) all read that trace, so the number
  and its explanation cannot drift apart. Clinical mode calls the same engine
  through `clinCalcEDSS`. `ENGINE_VERSION` is stamped on the Final Sheet, the
  exports and the "Scoring conventions" panel in About; bump it when a rule
  changes. `edss_calc.py` mirrors the engine (131 unittest cases; `tests/parity_check.py` locks JS-Python parity).
- FS combination table (`_fsOnlyStep`, mirrored in `edss_calc._fs_only_step`):
  the FS pattern alone never exceeds 5.0 (steps 5.5 to 8.0 depend on
  ambulation alone, per the published standardized rules)
  and a FS grade of 5 or 6 gives 5.0, as in the step table, also when the
  Ambulation Score is 4 or lower (AS 4 then sets 5.5). Engine 3.2 fixed this
  (3.1 returned 5.5/6.0 from FS alone). Verified against the Sen 2018 worked examples.
- Ambulation Score 0 to 15 (`AS_FIXED_EDSS`, `AS_FLOOR_EDSS`, `AS_LABEL`);
  AS 13 to 15 map to 8.5, 9.0 and 9.5. Cerebral FS = max(mentation, fatigue);
  depression or euphoria alone give Cerebral FS 1 on the sheet but not in the step.
- The engine's pure region ends at an `if (false) { module.exports = {...} }`
  hook (the harness flips it to `true`); the test harness (`tests/load_engine.js`) slices from the first bare
  `<script>` to that hook and requires it. **Do not add a bare `<script>` block
  before the engine block, and keep the export hook intact**, or the harness
  breaks. New inline scripts should carry an attribute or sit after the engine.

## Tests (must stay green)

```
node tests/run.js     # or: npm test
```
Runs the engine battery + Score Hub / PROMIS / norms / McDonald checks in
isolated child processes. Also sanity-check that every inline `<script>` block
parses after any edit to the HTML (a naive regex splitter reports two false
positives for template strings containing `<\/script>`; a headless-browser
load with no page errors is the real check).

## UI conventions (2026-09)

- Every hub page opens with one `info-rail` (Who / How / Disclaimer) instead of
  stacked notice boxes; the full disclaimer lives in the footer or About.
- Score Hub tool cards are split at load into `.panel-main` (form) and
  `aside.panel-side` (result, patient-bar note, Save/CSV buttons); on screens
  1000 px and wider the side panel is sticky on the right, on phones it sticks
  to the bottom (static inside the patient flow). "How it works" and "Scoring
  and sources" start closed; the page-bottom references card opens from the
  footer "Sources" link. Calc functions still write to the same `*_out` ids.
  The "This patient" bar on the hub (`pb_*` inputs, `pbApply()`) feeds the
  demographic fields of SDMT, BVMT-R, CVLT-II, BICAMS, 6MWT and ARMSS/MSSS.
  Test-fill rows (`.actions.fill-row`) are hidden while `body.patient-flow` is
  set (Check my MS). The Check my MS checklist is generated from `GFLOW` +
  `GFLOW_META` (time estimates, done checks); edit those, never the HTML.
- AutoEDSSguide: list questions render as radio rows (the user preferred them).
  The chip layout is still in the code behind `CHIPS_ENABLED = false`
  (`_chipShorts`, `.score-chip` CSS); flip the flag to try it. Cards whose
  title starts with "Optional" render as a closed `<details>` (opened
  automatically before print). Roadmap tabs are numbered 1 to 4 + Σ. The
  per-tab disclaimer bar is gone; the disclaimer sits once in the app footer
  and on the Final Sheet.
- Train mode (`#train`, `TRAIN_CASES`, `showTrain`): 20 reference cases, four
  of them the published worked examples in Sen S, Arch Neuropsychiatry
  2018;55(Suppl 1):S80-3; the answer key is `calcEDSSStepTrace` on the case's
  FS grades and AS, so it can never disagree with the engine. Add cases to
  `TRAIN_CASES` only (fields: title, fs, as, note, optional src).
- Landing keeps the original nine feature cards and the original About
  toggles; "Cite us" has a Copy button (`#cite-text`). The three notices on
  each hub page are `.info-cards` (icon, title, full text).
- McDonald: `calculateDiagnosis()` still sets the internal scenario strings
  ("Possible Multiple Sclerosis (Single Location)", "... (RIS-onset)", etc.);
  `RESULT_LABELS` in `updateUI()` maps them to the seven displayed categories
  ("2024 McDonald criteria met", "... (pending exclusion of alternatives)",
  "2024 McDonald criteria not yet met", "Radiologically Isolated Syndrome (RIS)",
  "Criteria not met: clinically isolated syndrome", "Criteria not met:
  typical lesions in fewer than 2 regions", "Incomplete: brain MRI required"). The
  "not yet met" style and explanation are chosen from the internal status (it
  starts with "Possible"), before the label replaces it; the other badge and
  print logic keys on the substrings "pending exclusion", "criteria met",
  "not yet met", "not met", "Incomplete". `tests/mcdonald.test.js` stubs `updateUI`
  (it checks the internal status); `tests/review_v40_deep_mcd.test.js` runs the
  real `updateUI` and reads the result screen. Every branch that is not "criteria met"
  sets `complete` (the "What would complete the criteria" line, `#result-complete`
  and `#print-complete`). The specific-marker caution uses `needsSpecific`
  (age >= 50 or any vascular risk factor). Print sheet says "Not assessed" for
  modalities not ticked.

---

## Fonts and libraries (self-hosted)

- Fonts: `fonts/` (Fraunces + IBM Plex, latin subset, OFL). No Google Fonts.
  `@font-face` is inlined per page in `<style id="mspectrum-fonts">`.
- Export libs: `vendor/` (html2canvas, jsPDF). `scores.html` loads only the local
  html2canvas; `index.html` loads only the local files (v37.1: cdnjs fallback removed). html2pdf.js was
  removed in v37.1 (it was loaded on the Score Hub but never called).
- OCR libs (OpenCV.js, Tesseract.js, onnxruntime-web, pdf.js) are self-hosted in
  `vendor/ocr/` and load only from there (v37.1: the CDN fallbacks and the CDN hosts in
  the CSP are removed).
- Refresh vendored assets with the `npm pack` commands in `fonts/README.md` and
  `vendor/README.md`.

---

## Updating the app

1. Edit files in a clone of the GitHub repository.
2. Run `node tests/run.js` (green) and confirm inline JS parses.
3. Commit and push to `main` (or upload the changed files to the repo root on
   GitHub). Pages redeploys in ~30 s.
4. **`fonts/` and `vendor/` must be in the repo root too**, or self-hosted fonts
   and `scores.html` PDF export will 404.

---

## Deployment security

GitHub Pages cannot set HTTP headers, so the in-page `<meta>` CSP is the ceiling
there. On a headers-capable host, add the transport headers:
`_headers` (Netlify/Cloudflare Pages), `deploy/nginx-security.conf`,
`deploy/apache.htaccess`. Always serve over HTTPS. See `SECURITY.md`.

Other static hosts: Netlify (drag the folder), Cloudflare Pages (upload assets).
Local (no internet): serve the folder from a local web server; the OCR libraries
are vendored, so no internet is needed.
