# MSpectrum test tool

Zero-dependency regression tests. Run from the repository root:

```
npm test          # or: node tests/run.js
```

## What it checks
- **engine.test.js** — loads the EDSS engine straight out of `index.html`
  (via the `module.exports` hook) and runs a battery (139 checks at v40) covering every
  Functional System, the visual/BB conversions, the FS-combination table, and
  the ambulation-score → EDSS mapping. Expected values follow Kurtzke 1983
  and the standardized rules published in Sen 2018 and Fouad 2023.
- **scorehub.test.js** — loads every inline script of `scores.html` under a DOM
  stub. Catches the "stray `,,`" class of crash that passes `node --check` but
  breaks the hub at runtime. Also verifies that every tool in `TOOLS` (47 at v40) has a panel and that
  every `calc*()` runs on empty input without throwing.
- **mcdonald.test.js** — same load-without-throw check for `mcdonald.html`, then
  pathway checks (80 at v40) that drive `calculateDiagnosis()` and read the internal
  status it hands to `updateUI` (which the test replaces).
- **review_v40_deep_mcd.test.js**: runs the real `updateUI` and `updatePrintLayout`
  of `mcdonald.html`, so the label, badge style, explanation, basis, next steps and
  print sheet are checked as the user sees them; also the k-FLC helper, the
  reference list and the licence and notice documents.

## Other suites

- **convert.test.js**: Score & norm converter (`runConvert()` output).
- **promis.test.js**: no PROMIS T-score or SE table ships; raw domain sums work.
- **norms.test.js**: oral SDMT norms (Strober 2020) locked to the published values.
- **v29.test.js**: v29 and v31 engine regressions (gait spasticity from the guided form).
- **v33_scorehub.test.js**: written SDMT norms (Fellows 2020), FES-I and SymptoMScreen wording.
- **v34_scorehub.test.js**: MSQLI scales scored as in the 1997 manual; SDMT reliable change (Strober 2022).
- **v36_scorehub.test.js**: RAND-36, Sleep Condition Indicator, P-MSSS, CDP thresholds (Müller 2023).
- **disclaimer.test.js**: the "Use and limitations" box and the footers on every page.
- **checkmyms.test.js**: every Check my MS step has checklist text, a panel and a report row.
- **edss_record.test.js**: the EDSS record carries every sheet value and reproduces no paper form.
- **fscalc.test.js**: the EDSS Calculator uses the same engine rules.
- **review_v39.test.js**: fixes from the v39 end-to-end review.

## After editing app code
Run `npm test` before deploying. Green = safe to upload. If you add a Score Hub
tool, the structural check will confirm it has a panel; add an engine assertion
when you change any FS rule.

## JS-Python parity

`python3 tests/parity_check.py [n]` scores random EDSS inputs (fixed seed) with the JS engine in `index.html` and with `edss_calc.py` and fails on any difference. `node tests/run.js` runs it too (2,000 cases) when python3 is installed.

## v37 checks

- **v37.test.js**: the v37 engine changes (Romberg 3, Sensory FS 5 with trunk, severe monoparesis FS 3 with marked hemiparesis kept at 4), the worked examples from Fouad 2023 and the MOD II workshop that agree with the standardized rules, the "Exam during a relapse" field, the "No entries" notes, the Kurtzke attribution on results and exports, the Wayne State University copyright line, the norm-source labels and the licence wording.
- **fs_parity_check.py**: `python3 tests/fs_parity_check.py [n]` feeds dense random inputs straight into the Pyramidal, Sensory, Cerebellar, Brainstem and Ambulation functions of both engines (3,000 cases each in `node tests/run.js`).

## v37.2, v38 and v39 checks

- **v37_2_audit.test.js**: lookup tables and worked examples checked against the source papers (Parmenter 2010, Strober 2020/2022, Fellows 2020, ARMSS/MSSS, P-MSSS, RAND-36, MSQOL-54) and the v37.2 text-sweep fixes.
- **v37_2_engine_monotone.test.js**: the EDSS engine never goes down when a single input gets worse.
- **v38_newtools.test.js**: the v38 tools. Hauser Ambulation Index (every grade and the 10 s / 20 s boundaries, Hauser 1983 Appendix 2); MAGNIMS score (full truth table; Sormani 2016 risks and Kunchok 2021 hazard ratios in the output); sNfL Z-score band (shape, 12 spot cells and the checksum of all 288 values of Benkert 2022 Supplementary Table 3, the paper's worked example, nearest-row rules, range limits, plasma conversion, converter); composite CDP (more than 20% for T25FW and 9-HPT, EDSS-only output unchanged); tool count 46 in the hub and on the home page.
- **v39_home.test.js**: the v39 home page. The moving hero aura is gone; one fixed colour wash sits behind the landing page (light and dark); the hero fills the first screen; the axon canvas fades at the bottom; three section dividers before Explore, How it works and About, hidden from screen readers and in print; install hint at 12 px, dismissal for 30 days, never shown once installed, Safari how-to text built with text nodes; axon pulses kept, still with reduced motion and paused off screen; version v39.
- **v40_design.test.js**: the v40 design. The four home cards form one band and keep their ids, links and labels; the EDSS nerve-fibre scale marks a step at step x 10%, shades a range for the Quick Check, has a text label and uses the existing severity colours; the Score Hub curve puts the marker at the z position, repeats z, T and percentile from the rendered result and has dashed lines only at -1.5 and -0.5; motion stops with reduced motion; version v40.
