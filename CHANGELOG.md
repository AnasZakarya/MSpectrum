# Changelog

## v41 (2026-12-27): deep review of v40

**Scoring rules v3.6: two EDSS rules changed (JavaScript and Python together)**
- Deep sensation: position and vibration are graded separately and the higher grade counts. Before, some combinations gave a lower grade than the same finding alone. In all 65,536 combinations of the deep-sensation items, 3,470 now grade higher and none lower.
- Mood change alone is recorded as Cerebral 1. As before, it is not counted in the EDSS step (Kurtzke 1983; Sen 2018).

**Other rules**
- BVMT-R and CVLT-II: the Parmenter 2010 norms cover ages 20 to 60. Outside that range the page shows the scaled score and says why there is no z or T score; it used to carry the age formula further, where a very low BVMT-R score could look normal.
- Criteria Checker: two or more attacks with no typical lesion now read "Criteria not met: no typical lesions entered". CIS is used for a first attack only (Thompson 2018).
- PHQ-9 and GAD-7: the difficulty question of the published forms is added. It is not scored and is exported in its own column.

Every item below came from a line-by-line review against the source papers; each has a test.

**Results that could be wrong or missing**
- Visual acuity: any fraction (20/125, 6/60), decimal (0.5 or 0,5) and CF / HM / LP / NLP is read and graded by the same ranges as before. Text that cannot be read is no longer scored as normal; it is marked in red (Sheet Scanner) or the row is reported (batch scorer).
- Sheet Scanner: an assistance text that is not understood is no longer "no aid"; grades marked P or T are not counted; distances and grades outside their range are marked, and no score is shown until they are corrected.
- P / T markers are saved and loaded with the exam.
- EMR note: says "provisional" when walking was not entered and names the systems with no entry.
- CSV / REDCap export: 41 more columns at the end (16 of them scored inputs that were missing), so a row scored again by the batch scorer gives the same EDSS. JSON export now has the shape { inputs, excluded_pt_flags, result, tool_version, export_timestamp, engine_version, edss_source }.
- FSS and FSMC: no band or verdict until every item is answered. Check my MS shows the MFIS total also when the FSS is complete.
- Criteria Checker: "2024 McDonald criteria not yet met" has its explanation and amber style again; the red-flag caution also appears for ADEM onset, missing MRI and progression under 12 months; the OCT, VEP and orbital MRI boxes appear only when the test was selected in Step 2.
- Number boxes: a typed decimal comma is the decimal point (5,2 used to become 52); Arabic-Indic and Persian digits also work in Safari's engine.
- Guided exam header: the Roadmap / System switch is no longer cut off.

**New (chosen by the owner)**
- Unsaved work: the browser asks before a page with entries is left. Browser Back returns to the hub, or to the view before in AutoEDSSguide, and the entries stay.
- Open exam file: an exam exported as JSON can be opened again on any device, with its P / T markers.
- Rater agreement (converter page): two EDSS ratings per exam give exact agreement, within 0.5 and 1.0, quadratic weighted kappa with a 95% interval, and limits of agreement. The CSV export has two new last columns: start of the entry and minutes from first to last entry.
- MAGNIMS tool: also the modified Rio score (Sormani 2013) and MEDA (Prosperini 2020).
- MFIS-5, PHQ-2, GAD-2 and walking speed from answers already entered. OCT inter-eye difference helper in the Criteria Checker (informs only).
- Fixed on the way: "Reset all" now also clears the P / T markers; a marker of one exam could exclude a finding of the next.
- Dark mode: the dark strip behind neutral result sentences in the Score Hub is gone.

**Sheet Scanner**
- New digit model, trained for MSpectrum on public-domain handwriting (CC0); data, script and results are in `tools/digit-model/`. The earlier model had no training record in the repository.
- The form is found from its printed boxes as well as its labels, with perspective. On one sample photo the earlier reader read parts of page 2 one row or one column off.
- A slanted digit is now straightened; the earlier code doubled the slant. Empty boxes stay empty (paper grain could be read as a digit). Pen dots and pieces of the frame are ignored, and digits written at the edge of a box are not cut.
- Pages uploaded in the wrong order are recognised and read in the right order. Corners moved by the user are now used by the reader; before, they had no effect. A new photo no longer keeps the corners of the last one.
- Dark mode: the green, orange and red marks of the check sheet were lost, so a doubtful value looked like any other; they are shown again. Every box has a name for screen readers.
- When the place of a box is not certain, or the mark does not look like a value of that field, the value is orange. When most of a page is uncertain, a message says so.
- On the three sample sheets 295 of 297 values are read correctly (v40: 246), and no wrong value is shown as confident (v40: 20). On 12 computer-filled test sheets with handwriting the model never saw: 96.0% (v40: 68.6%), none confident and wrong (v40: 166). Every value still has to be checked.

**Wording and licences**
- The check screen uses MSpectrum's own labels in the order of a paper form, and a notice says that the person who scans a form is responsible for the licence of that form. MSpectrum supplies the calculation, not a form.
- Clinical mode options are in our own words; the thresholds are the same.
- `LICENSES-INSTRUMENTS.md`: the AGPL covers MSpectrum's code, not third-party text or tables; the EDSS row cites Kappos 2015 and Kurtzke 2015; SymptoMScreen is listed as CC BY 4.0.

**Text and sources**
- CVLT-II panel: Parmenter 2010 found fewer impaired patients with regression norms on the total score and more on delayed recall; the panel said the opposite for the total.
- T25FW: the two Goldman 2013 benchmarks are stated without the labels "typical" and "reduced" and without colours.
- Change thresholds are labelled Muller 2023. Corrections to Balcer 2007 pages, Baldassari 2018 subtitle, MFIS publisher, PDDS wording source, Kunchok 2021 cohort, ASCEND, NEDA, ARMSS cohort, pain bands (cancer pain population), and new entries for sources that were cited without a full reference.
- PHQ-9, GAD-7, PDDS, MFIS item 10, MSQOL-54 labels and MSQLI instructions follow the forms word for word.

**Security, privacy, offline**
- "Load" accepts only real exam fields with valid values, and saved data is escaped before it is shown (a value planted in browser storage could run as code).
- The service worker deletes only MSpectrum's own old caches and does not store addresses with a query.
- `PRIVACY-and-HIPAA.md` lists everything the browser keeps and the e-mail path. `tools/fetch-vendor.mjs` checks every library against the SBOM. Deploy samples corrected.

**Accessibility**
- Clinical mode and PDDS options work with the keyboard; names for the Right / Left selects; contrast fixes. axe finds no serious or critical issue in any view or tool with results filled, light and dark.

## v40 (2026-12-15): end-to-end review and design pass

The scoring-rules version stays v3.5: no EDSS rule changed.

**Home button, About, Questions, tool list (2026-12-20, fourth round, Nour's review of the live site)**
- One Home button on every page and view: the word "Home", chevron, white with the field border, 40 px (44 px on phones). The mode picker had a blue "MSpectrum home" and the Score Hub, Criteria Checker and 404 said "MSpectrum home", which crowded the page name on phones.
- About opens straight on its toggles (the summary paragraph repeated the hero and How it works).
- Divider between Your data and Questions, so every home section is separated the same way; the space above and below each divider is equal (60 px, 36 px on phones).
- Questions fade in on scroll; an opened answer slides in; one answer open at a time (opening one closes the other); on hover the row gets a light blue tint and the question turns blue (the first version used a navy almost the same as the text, so the change could not be seen; dark mode had filled boxes from the global dark details rule). Off with reduce motion.
- Moving tool list: built right after its markup (it was filled at the end of the page, so it appeared late) and moves twice as fast (60 s and 70 s per loop).

**Same size for every control, new home sections (2026-12-20, third round, from the owner's mockup review)**
- Fields are 16 px text and 44 px tall in the Score Hub, AutoEDSSguide patient details and the Criteria Checker (16 px also stops iPhones zooming in). AutoEDSSguide exam grids keep their compact selects.
- Date fields and text boxes (PIRA dates, paste boxes, the converter) take the same border, corner and colour as the other fields; the converter box stays monospace so columns line up.
- Small buttons (timers, "How was this scored?") are 32 px in the body font; field labels 600 weight; "How it works" and other toggles 14 px; notes 13 px; icon buttons share the field border colour.
- Fields in one row line up even when one label wraps to two lines (SDMT, MS severity, BICAMS, Hauser, CDP, MAGNIMS, NEDA).
- PIRA and the converter: "Back to Score Hub" sits on its own line, as in the other tools, instead of floating over the title.
- 404 page title in the same style as the other page titles.
- Home: new "Your data stays with you" section (4 cards in one row from 1025 px, 2 x 2 on narrower screens, one column on phones: no account and nothing uploaded, nothing kept by default, offline and installable, your exports). The How it works privacy card moved there; "Published rules, norms & checks" is now two cards, so the band keeps 9.
- Home: short "Questions" list (6 items, closed, two columns) before About.
- Score Hub header showed "Score &amp; norm converter"; it now shows "&".

**One design language (2026-12-20, after the owner looked at the live site)**
- Text fills its box or column on every page: tool introductions, How it works / Scoring and sources boxes, notes, disclaimers, About and the Criteria Checker details no longer stop at a fixed reading width (68 characters) partway across their box.
- Every tool page title (SDMT, MFIS and the rest) carries the tool's icon with the same gentle motion as the page titles, in the same title style (size, cut, short rule). The Criteria Checker title now matches the other page titles.
- Page titles sit the same distance under the header on every page; the header logo lines up with the page column (mode picker, tool pages).
- The result column has a "Results" label; before there is a result it shows one dashed box, "Results will appear here as you enter values.", the same on every tool (SDMT and five other tools showed nothing; others showed a dash and grey bars). Once a result appears the label gets a small down arrow.
- One box colour on all three pages: the warm paper tint (the Score Hub used a cool grey, a light blue and white boxes).

**Design additions (2026-12-20; owner chose them from before/after mockups of 2026-12-19, after looking at other open-source project sites)**
- **Paper grain** over the static colour wash on the home page, the Score Hub and the Criteria Checker. It is blended with soft-light, so the average tone stays the same (measured: under 1 brightness level of 255) and the page does not get darker. Kept light on request (texture spread about 2 to 3 levels of 255); lighter still in dark mode.
- **Lane pictures**: each of the four home lanes shows a small drawing of what the tool does (EDSS steps, the curve of matched healthy people, the criteria steps, the self-report rows). No example values. On wider screens every lane uses the same rows, so names, pictures, text and links line up across the band.
- **How it works** sits on a full-width navy band with the spectrum colours along both edges (icons unchanged).
- **Tool list under the hero**: two slow rows of the Score Hub tools, moving in opposite directions; a chip opens that tool (`scores.html#tool=<id>`). It stops on hover, with its pause button, and with "reduce motion". It is a shortcut only, hidden from screen readers; the Score Hub lane stays the way in.
- **Justified text** on paragraphs that run over several lines across the site: home lanes and sections, About, tool introductions, How it works / How to read boxes, notes and result explanations, disclaimers, Criteria Checker details. Tool introductions had been meant to justify since the 2026-12-16 evening deploy but a stronger `.panel .lead {text-align:left}` rule kept them left; fixed. Lists of tool names, references, questionnaire items and answer options stay left.
- **Section dividers** draw outward from the ribbon when they come into view (still with "reduce motion").

**After the v40 deploy (2026-12-16, evening; owner feedback on the live site)**
- **Number boxes accept Arabic-Indic and Persian digits.** Browsers reject those digits in number fields, so on an Arabic or Persian keyboard nothing could be typed in any number box. They are now converted to 0-9 as they are typed or pasted (all three pages). This was also the case in v39.
- **Header stays in view** while the page scrolls on every page and view. On the home page and the mode picker it scrolled away (a `position: relative` added in the v40 design pass had switched the sticky header off); Clinical mode, the Calculator, Quick Check and Train now have it too. The header gets a soft shadow once the page has scrolled.
- **Scroll reveal is back** (it was in v39 and was removed in the first v40 design pass): Score Hub cards, and the home page sections and cards, rise in as they enter the view. Nothing is hidden without JavaScript or with "reduce motion".
- **Hero scroll hint is back** (v39): a small drawn chevron under the privacy line that bounces gently, scrolls to the tools when pressed and fades once the page has scrolled.
- **Moving background removed.** A drifting wash with sliding fibre lines was live for a few hours on 2026-12-16; the owner found it got in the way of the content. The static colour wash stays.
- **Justified text** in the longer paragraphs ("How it works", tool introductions, notes, result explanations) with automatic hyphenation. Not in the narrow hub cards or the four home lanes on desktop, where it opens gaps between words; those are justified on phones, where they are full width.

**Third pass (2026-12-16; owner feedback)**
- **Icons are back:** the tool cards, the four home lanes, the "How it works" list and the page titles carry their icons again (hidden from screen readers), with a small move on hover.
- **Navigation arrows are drawn** instead of typed; labels are in sentence case; card sub-lines use commas.
- **Logo:** the moving signal stays on the ribbon to its end and fades out, so it no longer leaves the mark.
- **Timed-test countdown button** is readable while it runs (was 2.7:1).
- **MSQOL-54 topic labels** at items 34, 40, 41, 43, 44 and 45 now describe the item at that number (43 and 44 were swapped). No score changed.
- **Patient summary card:** the explanation column has room in the saved image and the PDF.
- **Licences:** full licence texts for every bundled library and a separate `THIRD_PARTY_NOTICES.md`; the instruments table is at version 40, holds instruments only, and has a BICAMS row; the 404 page carries the not-official sentence.
- **Exports checked in a browser:** every "Researcher: CSV", patient summary (print and image), the 35 converter downloads, the PIRA and HealthMeasures files, the EDSS record (JSON, REDCap CSV, data dictionary, batch), the calculator, Quick Check and Clinical images, and the Criteria Checker print and copy.

**Content pass (2026-12-16; open points from the review, closed)**
- **Clinical mode walking:** one aid 50 m or more = 6.0, less than 50 m = 6.5; two aids 120 m or more = 6.0, about 5 to 119 m = 6.5. Same cut-offs as the full exam and the Calculator (it used "about 100 m" and always 6.5 with two aids).
- **Export of an exam that was not started:** EDSS, FS grades, ambulation, ARMSS, MSSS and change are empty in CSV, REDCap and JSON (they were 0.0, 0.33 and 0.21).
- **Criteria Checker wording:** result label "2024 McDonald criteria not yet met" instead of "Possible MS" (not a term of the 2024 paper); "no scenario is missed" removed; the DIT option reads "one or more gadolinium-enhancing lesions together with non-enhancing lesions"; the k-FLC 6.1 cut-off is credited to the Hegen 2023 meta-analysis, not called a consensus value. No rule changed.
- **ABC:** the result note says all 16 items are needed (it said 12); the converter range check says the same.
- **FES-I converter:** accepts up to 4 items written as NA and prorates them, like the single tool.
- **FSS:** the sources box names the 4.6 cut-off of Flachenecker 2002 beside the 4.0 used here.
- **Cognitive z-scores:** the result box turns amber at z -0.5, where the text and the curve say borderline (it stayed green to -1).
- **BICAMS panel:** shows the extrapolation note when age or education is outside the Parmenter control range, and a clear message when the oral SDMT norms do not cover the age.
- **MSQOL-54 item 54:** label and end anchors describe the item, not a ladder.
- **MHI-18:** when fewer than 9 items are answered the total is not computed (as before), but the subscales that can be computed are shown.
- **RAND-36:** the health change item is also given on the 0 to 100 scale of RAND Table 1 (tool and converter).
- **Score Hub "New patient" button** (in the "This patient" bar): asks once, then clears every value on the page. Before, the values of the last patient stayed until a reload.
- **Screen readers:** the home cards, the mode cards and the exam tabs are named by their visible text (WCAG 2.5.3); the home page has a main landmark; the PIRA "remove" column has a header. axe now reports no serious or critical finding in any view.
- **T25FW:** the tool shows the mean with two decimals, like the converter.
- **Bundled libraries:** `npm audit` on the pinned versions on 2026-12-16: no known vulnerability in jsPDF 4.2.1, html2canvas 1.4.1, tesseract.js 5.1.0 or onnxruntime-web 1.19.2. pdf.js 3.11.174 carries the known advisory GHSA-wgrm-67xf-hhpq (CVE-2024-4367, fixed in 4.2.67); the scanner already opens PDFs with `isEvalSupported: false`, which is the published workaround. An upgrade of pdf.js is a major version step and is left as a decision. OpenCV.js is not an npm package and was not covered.
- **Checked, no change needed:** Sleep Condition Indicator (16 or less; 89% against ISI of 15 or more), PHQ-9 (88% / 88%), GAD-7 (89% / 82%), MSWS-12 change (about 10 points), MSIS-29 physical change (7 and 8 points) against their papers. Sheet Scanner run on the three real sample pairs (same results as v39; both exports work); "Email sheet" builds the 2-page PDF and opens the mail draft.

**Design, second pass (2026-12-15; owner-approved mockups)**
- **Home page:** the v39 hero is back (wordmark, colour wash, axon pulses, section dividers, two actions). The four tools now sit in one band, each lane with its own hue from the spectrum; the hue bars draw once when the band comes into view.
- **EDSS scale as a nerve fibre:** ten myelin segments, one per EDSS point, with the existing severity colours running along the fibre (no new cut-offs). It replaces the thin bar under the header EDSS number and appears in the scoring breakdown, the sEDSS result, the EDSS Calculator result and, as a shaded range, the Quick Check result. A short signal runs to the marked step when a result appears.
- **Score Hub results:** SDMT, BVMT-R and CVLT-II show the score on the curve of matched healthy people, with z, T and percentile under it (read from the rendered result; no calculation changed). The tint fades toward the low tail without a hard edge; the dashed lines are the Parmenter 2010 limits already used in the text. Wider result panel, larger number, short motion when a result changes; hub cards answer the pointer.
- **Criteria Checker:** each step and the result arrive with one short move.
- **One visual language across the pages:** the AutoEDSSguide mode picker uses the same band as the home page; "How it works" is an index of nine statements instead of nine boxes; page titles inside the tools use the light display cut of the home page, with plain intro text; the Score Hub and the Criteria Checker carry a faint version of the home colour wash.
- **Score Hub, more:** the range bar of the questionnaires uses the same rounded segments and ring marker as the EDSS fibre, and the marker glides from its last position (segment widths unchanged); an empty result shows a ghost of the number and bar; each hub category carries one hue of the spectrum; Check my MS ticks a newly finished questionnaire once and its progress bar grows.
- **Exam:** the progress line under the tabs carries the spectrum and fills smoothly; each view arrives with one short move.
- **Criteria Checker, more:** the five steps are shown as one path before the start, built from the step titles.
- Moving between the three pages cross-fades where the browser supports it.
- Contrast fixes: Sheet Scanner lane green, EDSS Calculator number in the orange band on phones (4.48:1 before), mode-picker header on 390 px phones (14 px overflow before).
- All motion stops with the "reduce motion" setting. Spectrum rule back under the page headers.
- Tests: new suite `v40_design.test.js` (38 checks); `v39_home.test.js` restored from v39 (its version check moved to the v40 suite).

**Criteria Checker (checked against Montalban 2025, the NMSS algorithms and Saidha 2025)**
- **No diagnosis without MRI lesions:** two attacks with objective evidence of two lesions no longer gives "criteria met" without an MRI or with a normal MRI, and exam signs no longer count as dissemination in space. No MRI now gives "Incomplete". The Quick Calculate shortcut is removed.
- **RIS:** an earlier clinical relapse no longer counts as dissemination in time; the older-onset and vascular-risk caution now also shows for RIS.
- **Under 18:** the optic nerve needs an MRI lesion (OCT or VEP alone is not counted); MOG-IgG advice shows on every result; the CVS label states the paediatric rule.
- **Wording:** vascular caution applies at age 50 or with any risk factor (new "Known macrovascular disease" box); DIT lines name the evidence entered; progressive disease with two cord lesions is reported as DIS met; no empty "Consider: ." line.

**AutoEDSSguide**
- **Exports score the same input as the screen:** the CSV, REDCap record and EMR note scored raw form text, so a nearly blank exam exported EDSS 5.0 while the screen showed 0.
- **Load** clears the current answers first (unanswered groups from the previous patient used to stay selected).
- **Blank exam:** header, Final Sheet record and EMR note show a dash, not 0.0.
- **Patient code** keeps leading zeros; a quote or backslash in a text field no longer stops view switching; dates and file names use the local day; the guided Final Sheet no longer shows a scan left open in the Sheet Scanner.
- **Text:** step 8.5 and 3.5 descriptions, urgency grade 2 label, Train cases 9, 13 and 19 corrected to their sources (answer keys unchanged).

**Score Hub**
- **No result while a value is out of range** (single tools, BICAMS and MSFC components, cognitive norm functions).
- **PIRA / CDP:** exactly 20% slower is no longer "more than 20%"; the relapse-window text matches the rule; pasted rows are escaped.
- **Clinician summary** recalculates BICAMS and MSFC before compiling; Check my MS marks partial MFIS, FSS and SymptoMScreen as incomplete; MSFC walk z has the manual floor of -13.7.
- **Text:** oral SDMT norms are 663 adults, stratified; MAGNIMS cohort description.

**Security**
- CSV exports neutralise cells that start with = + - @; sample header CSPs no longer list unused CDN hosts.

**Design (all three pages and the 404 page; palette, fonts and logo unchanged)**
- First pass (2026-12-14): scroll-reveal removed; shared surfaces and spacing. Its flat home page (no wash, no pulses, no dividers) was reverted in the second pass above.
- One button system; radius, type scale (12 px floor) and tabular numerals on shared tokens; full borders instead of one-sided colour bars.
- Dark theme from tokens: no white surfaces, native controls follow the theme, primary buttons readable.
- Theme toggle in the header; nothing floats over the form.
- Phones: answer scales are full-width rows; the result sheet starts as a 56 px bar; Train case fits the screen; hub cards are real buttons.
- 404 page: site fonts, dark theme, links work at any path depth.

**Code**
- 223 unused CSS rules removed (22 kB); `tests/batch.test.js` retired with its valid checks moved to `convert.test.js`; `.gitkeep` removed.
- Tests: new suite `review_v39.test.js`; Criteria Checker 2 to 80 checks.

## v39 (2026-12-03): home page look and install hint

No score or wording changes in any tool.

- **Colour wash:** the home page colour no longer stops at the bottom of the top section. One fixed wash (blue top left, orange bottom right) sits behind the whole page, light and dark, with no animation (the moving hero "aura" is gone).
- **Top section:** now fills the first screen on every screen size, with the content centred. The axon lines and their moving pulses stay; the lines fade out at the bottom instead of ending at a hard edge. The pulses pause when the top section is scrolled out of view, and stay still for people who set "reduce motion" on their device.
- **Section dividers:** two short fading lines with the ribbon mark between the top section, "Explore MSpectrum", "How it works" and "About MSpectrum".
- **Install hint:** Safari never offers the browser install prompt, so Safari now shows a one-line how-to (Mac, Safari 17 or later: File › Add to Dock; iPhone and iPad: Share › Add to Home Screen). Chrome and Edge keep the Install button. Closing the hint now hides it for 30 days instead of for good, and it never shows once MSpectrum is installed. The hint text is slightly larger (12 px).

## v38.1 (2026-12-01): accessibility pass

No score, wording or layout changes. Checked with axe-core (WCAG 2 A/AA) on every Score Hub tool, every AutoEDSSguide view and every Criteria Checker step, in light and dark mode: no failures left.

- **Field names for screen readers:** every Score Hub field label is now linked to its box (53 fixed in the page source; the rest at load and when a tool opens), and each questionnaire answer box is named with its question text.
- **Contrast:** AutoEDSSguide brand mark "EDSS" in the Clinical and Calculator views slightly darker orange in light mode (#c24e00); Sheet Scanner "or" and file-hint text darker grey; dark-mode fixes in the Sheet Scanner (FS table text was black on a dark background; slot hints, the orange-box hint, the record button and a status line); the stopwatch and countdown buttons in the Score Hub no longer show white text on a white button in dark mode.

## v38 (2026-12-01): three new tools and composite CDP

No EDSS or FS result changes. Every number in the new tools comes from the cited paper.

- **Hauser Ambulation Index** (Score Hub, walking group): grades 0 to 9 from the support needed and the time to walk 25 feet (Hauser SL et al. N Engl J Med 1983;308:173-80, Appendix 2). Grade labels are MSpectrum's own wording. Walking 25 feet without an aid in more than 20 seconds has no grade in the index, and the tool says so.
- **MAGNIMS score** (Score Hub, disease activity group): 0 to 2 from relapses and new T2 lesions over about 12 months on a DMT. The output quotes the 3-year risks of Sormani 2016 (interferon-beta) and the MSBase hazard ratios of Kunchok 2021 (score 2 higher risk; score 1 not), with a neutral display.
- **sNfL Z-score band** (Score Hub, disease activity group; also in the bulk converter): places a Simoa serum NfL value between two Z-scores of the reference table of Benkert 2022 (Supplementary Table 3; nearest age and BMI row; ages 18 to 77, BMI 17.5 to 32.4). EDTA plasma is converted with the paper's formula. All 288 table values were checked against the PDF with two extractions. The exact Z-score needs the authors' online calculator; the tool says so.
- **Composite CDP** (inside the CDP tool): optional baseline and follow-up T25FW and 9-HPT (mean of both hands). Progression on any one component: EDSS with the existing Müller 2023 thresholds, or T25FW / 9-HPT more than 20% slower (same rule as the PIRA / RAW tool). The text explains how MUSETTE / GAVOTTE and ASCEND differ. EDSS-only results are unchanged.
- **Counts and docs:** Score Hub 43 to 46 tools (home page badge and summary); converter 34 to 35 instruments; README, LICENSES-INSTRUMENTS (four new rows; MSNQ and sGFAP listed under "Not included"), references in both pages.
- **Tests:** new suite `v38_newtools.test.js` (42 checks).

## v37.2 (2026-12-01): source audit and text sweep

Every number and every sentence that explains a score was checked against the original paper or manual. No EDSS or FS result changes. Calculation changes are listed first.

- **ABC:** the score needs all 16 items (mean of the 16 items, Powell and Myers 1995). The "at least 12 of 16" rule had no source and is removed from the tool and the bulk converter. Result wording uses the Myers 1998 physical-functioning groups.
- **Cognitive z-scores:** the plain-language bands follow Parmenter 2010: impaired = more than 1.5 SD below, borderline = 0.5 to 1.5 SD below, otherwise within the normal range (the old "borderline" was 1 to 1.5 SD below).
- **ARMSS lookup:** age is taken in completed years (age 45.9 uses the age-45 row), as in the authors' ms.sev R package (`global_armss()`); it was rounded before.
- **Check my MS report:** EDSS, ARMSS, MSSS and PDDS rows are shown without colour (no published cut-offs) and use the Kurtzke step wording, the percentile meaning of ARMSS/MSSS and the official PDDS labels. FES-I is prorated with up to 4 blank items, as in the FES-I instructions.
- **PROMIS-29:** new button that writes the upload file for the free HealthMeasures Scoring Service (official T-scores and SE); the bulk converter makes the same file for many patients. Social-roles option "Often" corrected to "Usually" (form wording).
- **Neutral displays:** no coloured EDSS bar; no z bar or impairment band for the PASAT (MS reference cohort, not healthy norms); T25FW and 9-HPT z lines neutral; MAS shown with its grade definitions only.
- **References and wording:** Strober 2020 author list and normative N (663); Strober 2022 confidence levels; FSS validation means (MS 4.8, controls 2.3; Krupp 1989 Table 3); MSIS-29 change thresholds by EDSS group; Parmenter norm age range (20 to 60) shown for BVMT-R, CVLT-II and BICAMS; BVMT-R figure scoring 0 to 2; CVLT-II forced choice attributed to Schwartz 2016 and Erdodi 2018; global MSSS attributed to Manouchehrinia 2017; MSQOL-54 weights to the scoring manual; pain intensity to Cella 2019; unsourced statements removed (BICAMS "97 countries", "implausibly fast" 9-HPT number, "warrants clinical review" for pain).
- **AutoEDSSguide:** sensory FS descriptions match the definitions ("and/or", the missing grade 3 clause); ambulation 1 reads "500 m or more"; Train cases name the Sen 2018 Table 3 rows; the Sheet Scanner X note keeps the grade written with the X (for example 2X).
- **Docs and tests:** README (seven modes; v31 extras under AutoEDSSguide), LICENSES-INSTRUMENTS (version 37.2; Enright 1998 for the 6MWT). New paper-based audit suite (93 checks), engine monotonicity test, JS/Python parity 5000/5000.

## v37.1 (2026-11-30): full code review fixes

- **Sheet transfer (bug):** the guided exam's walking levels "in bed much of the day", "helpless bed patient" and "cannot communicate or eat" (AS 13 to 15, EDSS 8.5 to 9.5) were read back from the EDSS record / Sheet Scanner as bed or chair-bound (AS 12) or as no aid. "Unrestricted" walking was also lost when a distance was entered. One mapper (`_scAssistFromText`) now reads the sheet text; a random check of 600 guided exams now gives the same FS grades, AS and EDSS before and after the transfer.
- **Walking aid:** in the Sheet Scanner, "brace" no longer counts as a one-sided aid (an ankle-foot orthosis alone counts as no aid, as in the guided exam). The numeric codes 0/1/2 written on paper sheets are now read as the comment said.
- **Score Hub EDSS meaning:** the step text now uses the same Kurtzke step wording as the EDSS page (2.5 was "moderate disability"; 4.5 was "walking limited"). No colour bands, as there are no published cut-offs.
- **MFIS:** with blank items and a partial total under 38, no verdict is shown until all 21 items are answered (it used to say "below the cut-off").
- **Security:** `scores.html` no longer loads html2pdf.js, which was never called; its CSP drops `'unsafe-eval'`. The vendored html2pdf bundle is removed (SBOM, vendor README, DEVELOPER and SECURITY notes updated).
- **Cleanup:** `scAmbSync` (live update of the scanner sheet's walking fields) now uses the shared mapper. A test now checks that every inline event handler on the three pages points to a defined function.
- **BVMT-R Total Learning (bug):** the raw-to-scaled table was shifted one step from raw 20 upward (for example raw 20 to 22 gave 8, not 7). It now matches Parmenter 2010 (MACFIMS) Table 1 for every raw score; the Score Hub and the bulk converter share the one function. CVLT-II, CVLT-II delayed recall and BVMT-R delayed recall tables and all Table 4 regressions re-checked against the paper: unchanged.
- **SDMT:** the raw-score bands ("typical adult range", "low-average", "low") had no published source and are removed. Without age, sex and education the page shows the raw score only and asks for them.
- **ABC:** band wording follows Myers 1998 (above 80% high, 50% to 80% moderate, below 50% the range seen in homebound older adults) and no longer calls each band a fall-risk level; the below-67% fall note (Lajoie 2004) is unchanged.
- **FES-I:** blank items now follow the official scoring instructions (University of Manchester): up to 4 blank, the total is prorated (sum / answered x 16, rounded up); 5 or more blank, no score. The bulk converter used to count blank items as 0. Band note added (16-19 low, 20-27 moderate, 28-64 high; Delbaere 2010).
- **Colour:** the faint grey text (`--ink-faint` and the same grey in the EDSS record, chart labels and images) changes from #8a8f9d (3.2:1 on white) to #5f6573 (5.8:1), passing WCAG AA on all three pages. In dark mode the Light/Dark toggle and the MS Criteria Checker start button now use dark text on their light background (were white, 2.3:1 and 2.6:1). An axe-core scan (WCAG 2 AA) of the three pages in light and dark mode now shows no contrast failures.
- **Security:** the Sheet Scanner and the email-PDF export now load their libraries only from the site itself (OpenCV.js, Tesseract.js with core and English data, onnxruntime-web, pdf.js, html2canvas, jsPDF). The CDN fallbacks (cdnjs, jsDelivr, unpkg, docs.opencv.org, one of them an unpinned build) and those hosts in the index.html CSP are removed. Tested: a two-page sample sheet read with every external request blocked gives the same 171 fields as v37.
- **Literature re-check online (no change needed):** Goldman 2013 T25FW benchmarks, Kragt 2006 20% change, Strober 2022 SDMT reliable change, Kalron 2017 TUG mean, Nilsagard 2007 TUG smallest real difference, Lajoie 2004 ABC 67%, Delbaere 2010 FES-I bands, PHQ-9 and GAD-7 bands.
- **Literature re-check (no change needed):** P-MSSS table (Kister 2013, all 46 x 9 cells), ARMSS and both MSSS matrices (every cell against the ms.sev reference tables), RAND-36 recoding, scales and reference means, MSQOL-54 recodes, subscales and both composite weights, MSQLI scales (PES, BLCS, BWCS, IVIS, SSS, PDQ, MHI-18, Modified Social Support Survey), SymptoMScreen, MFIS, SDMT oral norms (Strober 2020), MSFC reference values.
- sw.js cache mspectrum-v37.1; tool version MSpectrum-v37.1. Tests: v37 checks extended (sheet mapper, Score Hub fixes, literature pass); norms tests cover the full BVMT-R and CVLT-II Table 1.

## v37 (2026-11-30): IP wording (WSU OTC), licence wording, EDSS rule review

- Copyright line changed to Wayne State University (per WSU OTC); Kurtzke attribution wording; norm-source labels on SDMT, BVMT-R and CVLT-II.
- **Copyright:** page footers (index, Score Hub, MS Criteria Checker, 404), README and LICENSE now read "(c) 2026 Wayne State University". README: "Developed by Anas Z. Nourelden"; separate licensing through the WSU Office for Technology Commercialization (ttoinfo@wayne.edu). JSON-LD gains `copyrightHolder` (Wayne State University) and `copyrightYear`; author and publisher unchanged. Licence unchanged (AGPL-3.0). The "not an official product" sentence is kept.
- **Kurtzke attribution:** the unverified "US Government work in the public domain" claim is removed (About, README, LICENSES-INSTRUMENTS.md); plain attribution Kurtzke JF. Neurology 1983;33:1444-52. Every EDSS result, record and export now carries "EDSS: Kurtzke JF. Neurology 1983;33:1444-52": full-exam explanation panel and record footer, Final Sheet stamp, Clinical (sEDSS) result, Quick Check result, Sheet Scanner export, EDSS Calculator (result, copy, image, PDF, CSV), EMR note, CSV/JSON export (`edss_source` column) and Batch CSV scorer.
- **Norm-source labels:** SDMT (oral, Strober 2020; written, Fellows 2020), BVMT-R and CVLT-II (Parmenter 2010) results, BICAMS summary and bulk converter state that the norms come from the published papers, not from the test manuals. Exports and the clinician summary carry the same wording.
- **Licence and status wording (instrument re-check):** PHQ-9 and GAD-7 "Copyright Pfizer Inc.; no permission required to reproduce, translate, display or distribute" (was "Public domain"); MFIS "Free; distributed in the National MS Society MSQLI manual (1997)"; PDDS "Free to use; NARCOMS credit line"; SymptoMScreen "Free to use (symptomscreen.org), with attribution"; Sen 2018 and Piri Cinar 2018 "Free-to-read articles (copyright Turkish Neuropsychiatric Society)"; RAND-36, MHI-18, MOS-SSS and PES "free for non-commercial use (RAND)". SRDSS unchanged (CC BY-NC-ND 4.0). The tools themselves do not change.
- EDSS: Romberg unstable with eyes open = Cerebellar FS 3; moderate superficial loss in all limbs and the trunk = Sensory FS 5; BMRC 2 or less in several groups of one limb = Pyramidal FS 3 (severe monoparesis; was 4); rule-note wording; optional 'Exam during a relapse' field; note for systems with no entries; worked examples from Fouad 2023 added as tests.
- **Pyramidal detail:** the severe-monoparesis change keeps marked hemiparesis at FS 4 (BMRC 2 or less in several groups of one limb plus BMRC 3 or less in the other limb on the same side; forum training case RLE 2 + RUE 3 = 4; decided by Nour 2026-11-30). Rule notes no longer use "exceed one level"; the guided-exam tip "If you exceed one level, pick the next one up" is removed.
- **Exam during a relapse (optional):** checkbox in the guided exam (Identification), Sheet Scanner header and EDSS Calculator. When ticked, an information note appears with the result and the record, EMR note and CSV/JSON (`during_relapse` 1/0, in the REDCap dictionary) say "During relapse: yes". Score, FS grades and the PIRA tool are unchanged.
- **Systems with no entries:** in the full exam and the Sheet Scanner, a system with no entries while others have entries gets an information note ("No entries for ...; it is counted as normal (FS 0). Enter 0 if it was examined and normal."). Never changes the score.
- Engine string v3.5 (JS and edss_calc.py). Tests: new tests/v37.test.js (131 checks), Python TestV37, new tests/fs_parity_check.py (random JS-Python check of the Pyramidal, Sensory, Cerebellar, Brainstem and Ambulation functions, 3000 cases each); updated monoparesis and rule-note tests. About "How the EDSS engine is checked" mentions the Fouad 2023 worked examples.
- PIRA: confirmation at least 3 months (90 days), roving reference without a post-relapse exclusion, 'sustained' label (Müller 2023); relapse note without a day count. The sustained label (sustained / not sustained / too early to judge) is shown next to each confirmed PIRA and exported as `pira_sustained` (yes / no / too_early); it does not change classification or counts. The CDP tool keeps its 12/24/48-week options. Dark mode: plain Score Hub chips (for example "New reference" and the new label) are readable.
- Housekeeping: sw.js cache mspectrum-v37; SBOM version 37 with copyright; CITATION.cff version 37; 404 page title without an em dash.

## v36.6 (2026-11-18): EDSS step table and wording review

- **FS combinations follow the standardized step table for every case.** Changes (all other combinations unchanged): six or seven FS at grade 2 = 4.0 (was 3.5); three or four FS at grade 3 = 4.0 also when an FS 2 is present (was 4.5); five FS at grade 3 = 4.5 and six or seven = 5.0 (was 4.0 or 4.5); one FS 4 with lower grades of 2 or 3 = 4.5 (was 5.0 when two or more other systems were 2 or higher), 5.0 once six or more systems are 3 or higher; an FS grade 5 or 6 alone = 5.0 (a grade 6 gave 6.0): steps above 5.0 are set by walking alone. The EDSS now never falls when a single grade rises. All ten worked examples of Sen 2018 (Table 3) are now engine tests (row 9, pyramidal 4 with cerebellar 3 and sensory 3, is 4.5; the previous rule gave 5.0).
- **Walking cut-offs:** 50 m or more with one aid = Ambulation Score 6 (EDSS 6.0), less than 50 m = 8 (6.5); 120 m or more with two aids = 7 (6.0), about 5 to 119 m = 9 (6.5). Exactly 50 m and exactly 120 m now give 6.0 (were 6.5). Same change in edss_calc.py; JS-Python parity 2000/2000.
- **Brainstem eye movements:** signs-only and mild EOM impairment = Brainstem FS 1, moderate = FS 2, marked = FS 3 (were 1, 2, 3 and 4), matching the FS definitions already shown on the site.
- **Pyramidal muscle groups are counted per side** (right and left deltoid are two groups) for the "one or two groups" and "more than two groups" rules. Example: BMRC 4 in both hip flexors and the right knee flexors = three groups = FS 3 (was FS 2).
- **Sensory:** marked loss of position sense in three or four limbs = FS 4 (was 5), as in the FS 4 definition; FS 5 from deep sensation now needs position and vibration both lost in all four limbs.
- **Cerebral:** depression or euphoria alone is recorded but no longer shown as Cerebral FS 1; it never counted in the step (EDSS unchanged).
- **Walking:** with one or two aids, a typed distance under 5 m now gives Ambulation Score 10 (EDSS 7.0; was 6.5), as "unable to walk 5 m even with aid".
- **Rule notes next to the score.** Where the published definitions leave a gap, the exam check list (and the EDSS Calculator for step-table gaps) shows an information note naming the rule used; the score itself is unchanged. Covered: the three step-table gaps (FS 4 with grade-2 systems only; FS 4 with three or more grade-3 systems; FS 3 with three or more grade-2 systems), Pyramidal (more than one group at BMRC 2 or less in one limb; a limb counted weak from one muscle group; BMRC 3 in more than two groups in fewer than three limbs; severe spasticity), Sensory (marked position-sense loss in one to two and in three to four limbs; FS 5 from deep sensation; superficial 4 with deep 4; moderate vibration alone in more than two limbs), Brainstem (mild eye movements), Visual (field signs only), Cerebellar (FS 5; severe Romberg; head tremor), Bowel/Bladder (constant catheterisation) and walking under 5 m with aid.
- All the above mirrored in edss_calc.py; JS-Python parity checked on 3000 random exams for the Pyramidal, Sensory, Brainstem and Ambulation functions.
- Step legend corrected: 2.5 (two FS grade 2), 4.0, 4.5 and 5.0 (FS combinations), 6.0 and 6.5 (now the 50 m and 120 m rules, were "100 m" and "20 m"), 7.5 ("more than a few steps"), 8.0 ("many self-care functions"). Bowel and bladder grade 2 no longer says "severe constipation" (moderate bowel problem: pads or lifestyle change); grade 3 says intermittent self-catheterisation.

- One shared description of each EDSS step (`edssStepPhrase`), used by the Clinical result, the EDSS Calculator and the plain-language explanation. When the Ambulation Score is known, the walking part describes what was entered: 6.0 from "less than 100 m without aid" is no longer described as needing a walking aid, 5.5 now reads 100 to 199 m (was "about 200 m"), and 4.5 to 6.0 reached from the functional systems while walking is unrestricted is described as such.
- The full-exam explanation now carries the same note as the Calculator when 4.0 or 4.5 comes from a combination of lower grades.
- Walking thresholds written the same way everywhere: "500 m or more" for Ambulation Score 1 (the engine already used 500 m or more); with two aids "about 5 to 120 m"; the summary list now includes Ambulation Scores 13 to 15.
- Quick Check: "3.5 or lower" now says "you walk 500 m or more without an aid"; "7.0 or higher" says "a few metres".
- EDSS Calculator: Functional Systems in the usual paper-form order after walking (Visual, Brainstem, Pyramidal, Cerebellar, Sensory, Bowel & bladder, Cerebral); the header shows the same EDSS readout as Roadmap and System view (colour band, scale marker, "How was this scored?").
- Dark mode: the "How was this scored?" button is readable (was light text on a white button).
- Plain-language driver list reads "pyramidal, cerebellar and sensory" for three or more systems.

## v36.5 (2026-11-18): EDSS Calculator upgrade and walking definitions

- **EDSS Calculator:** a system can be marked "Not assessed"; systems not entered or not assessed give an EDSS range (lowest and highest step they allow) instead of being counted as 0. New "What would change this step" list (one grade down or up in a system, or the next walking level). A note when 4.0 or 4.5 comes from a combination of lower grades, where the published definitions have no exact limits. The plain-language meaning of the step is shown under the result. Save options: copy summary, image, PDF / print and a CSV row for research.
- **Same plausibility rule as the full exam:** restricted walking (Ambulation Score 1 to 4) without a Pyramidal or Cerebellar grade of 2 or more is flagged; walking-set steps (6.0 and above) with Pyramidal and Cerebellar 0 or 1 are flagged.
- **Walking definitions (all modes):** an ankle-foot orthosis alone counts as no aid; help from another person counts as bilateral aid; with two aids, the lower limit is about 5 m (below that, wheelchair), as in Sen 2018 and Kurtzke 1983 step 7.0. The 50 m and 120 m cut-offs are unchanged ("more than 50 m" and "more than 120 m", Sen 2018).
- **Quick Check:** a short "How to read the EDSS" note on the result.
- **About:** "How the EDSS engine is checked" (public test suite, independent Python implementation, 2000-case parity).
- AutoEDSSguide card on the home page: 7 modes.
- Tests: tests/fscalc.test.js 34 checks.

## v36.4 (2026-11-17): EDSS Calculator

- New AutoEDSSguide mode, **EDSS Calculator**, for Functional System grades that are already known. Walking comes first: the help used (none, one-sided aid, two-sided aid, wheelchair, bed or chair), then the distance or level that fits it. Each FS grade is chosen from MSpectrum's own short description; a chosen grade folds to one line and can be changed.
- Same engine as the full exam: Visual and Bowel/Bladder raw grades are converted, Cerebral grade 1 from mood change alone can be marked as not counted, and the Cerebellar X is recorded. The result shows the EDSS, the rule behind it and the FS used; an EDSS pill in the header follows the result (useful on phones).
- Flags for results that need a second look: walking not entered (provisional FS pattern), FS not entered, limited walking with Pyramidal, Cerebellar and Sensory 0 to 1, Pyramidal or Cerebellar 4 or more with normal walking, an FS pattern of 5.0 or more with 500 m or more of walking, and FS pattern and walking far apart.
- "Copy summary" copies a one-line text summary; the message appears only after the browser confirms the copy.
- Tests: tests/fscalc.test.js (25 checks, including 2000 random cases identical to the engine step function and the walking choices matching the Ambulation Score rules).

## v36.3 (2026-11-10): EDSS record details and second wording pass

- **EDSS record:** the Cerebellar FS shows the X marker ("1 X") in the FS bars, the findings card, the transcription list and the summary line. Findings marked P / T (not due to MS) show "(not due to MS; not scored)" on page 1 and keep the P / T suffix on page 2. A "Severity and change" line (ARMSS, MSSS, change vs baseline, with sources) is printed when those values exist; it is left out of the Sheet Scanner export, which has no such inputs.
- **Wording, second pass:** about 25 short phrases close to a proprietary scoring booklet were rewritten in MSpectrum's own words with the same meaning (cerebellar FS grades 2 to 4 now use Kurtzke 1983 wording; mentation, bladder, swallowing, speech, facial palsy, nystagmus, facial sensation, sensory grades, position sense, Romberg and truncal ataxia labels).
- The legacy paper-form output code was removed from the public file (kept locally by the author, not deployed).
- **Sources:** Kurtzke 2015 ("On the origin of EDSS" and "Further to the origin of EDSS") added. The About and README note now says plainly that Kurtzke 1983 defines the scale and that the later standardized trial rules (Visual and Bowel/Bladder conversion, disc pallor as grade 1, walking-distance cut-offs) are not part of his scale, per Kurtzke 2015, and that the authors of those rules claim no rights on the EDSS or its FS, only on their training and documentation tools (Kappos et al. 2015). Scanner button renamed "EDSS record". The Sheet Scanner check screen now states that it follows the scanned sheet only for comparison, that only the numbers are used, and that downloads are the MSpectrum record and summary table ("4 steps" heading fixed).
- edss_calc.py docstring now says "scoring rules v3.4", matching the JS engine. Scores unchanged (2000/2000 parity).

## v36.2 (2026-11-10): EDSS record, own wording and sources, saving results

### EDSS record (Final Sheet)
- The Final Sheet no longer copies the paper-form layout. It is now an **MSpectrum EDSS record**: page 1 summary (EDSS step and how it was reached, walking first, the 7 Functional Systems in Kurtzke 1983 order with bars, abnormal findings only, signature); page 2 transcription list (every value box of the sheet, numbered, in the sequence of common paper forms, with MSpectrum's own labels and no form boxes or header). Print, PDF and email use it; the Sheet Scanner export uses the same record. The separate export-only interpretation page is folded into page 1.
- Sheet header fields "Centre Nr/Country" and "Name of EDSS rater" renamed "Site" and "Rater".

### Wording and sources
- About 20 definition labels that matched a proprietary scoring booklet were rewritten in MSpectrum's own words with the same meaning (mentation, hearing, facial weakness, position sense, spasticity, gait spasticity, limb ataxia, nystagmus, ataxic gait, drift / heel-toe walking options, single-leg raise, other cerebellar signs).
- EDSS sources are now one combined list that complement each other: Kurtzke 1983 and 1989; Kappos et al. 2015; Sen 2018; Piri Çınar 2018; Fouad et al. 2023; the open-source edss library (MIT). Where they differ, MSpectrum follows Kurtzke 1983. The citation of an unpublished definitions booklet (v04/10.2) was removed.
- The rating-system name now appears only in the trademark / non-affiliation sentence in About, in README / LICENSES, and in the titles of cited papers. Code comments cite the published sources instead. Engine label: "MSpectrum scoring rules v3.4 (Kurtzke EDSS; published standardized rules)"; scores are unchanged (2000/2000 parity).
- New tests: tests/edss_record.test.js.

### Saving results
- "Save patient summary" (image or PDF) added to the four Score Hub tools that lacked it: MS severity (ARMSS/MSSS), ARR, CDP and NEDA, with a CSV button like the other tools. The PIRA button now has the same label.
- The "summary saved" / "report saved" message no longer appears when the summary preview opens (nothing is saved at that point). A message now appears only after a file is actually produced: "Image saved: <file>.png" or "Downloaded <file>.csv". "Save PDF / print" opens the browser's print dialog, so no message is shown there.

## v36.1 (2026-11-09): one disclaimer box and a short footer

- **"Use and limitations" box** (was "Not a diagnosis") only on the main pages: the AutoEDSSguide mode picker, the Score Hub home, the Check my MS start page and the Criteria Checker. Same layout everywhere: one sentence written for that page, one point for that page (Training; Questionnaires and norms; If you feel unsafe, with the 988 line), then the same 3 shared points in the same order (Not a medical device, Privacy, Independence), and a last line with copyright, About, Full disclaimer, Cite and Contact.
- Removed: the box on the home page, the box inside each AutoEDSSguide mode and Score Hub tool, the Sheet Scanner yellow bar, the Neurostatus line in the footer, and the repeated "the diagnosis stays with the treating neurologist" in the Criteria Checker header. Neurostatus is named once in the AutoEDSSguide box; the full trademark notice stays in About, which now also names the instrument owners.
- **Sub-pages** (each mode and tool) end with a 2-line footer: "Supports, but does not replace, clinical judgment. Not an official product of, or endorsed by, any university, hospital or government agency." and copyright with the links. The Disclaimer link opens "Disclaimer & terms of use" in About from any page.
- Less empty space below the box (Score Hub bottom padding 80 to 24 px on desktop; mobile keeps room for the floating buttons).
- One spelling: "judgment". Mobile: the Clinical EDSS header no longer scrolls sideways at 390 px.
- Dead CSS removed (disclaimer bar, warning card, old box footer). New test: tests/disclaimer.test.js.
- Print and PDF disclaimers and tool-specific notes (Quick Check, sEDSS, PHQ-9/GAD-7, PIRA) are unchanged.

### Check my MS: 13 questionnaires
- Added to the guided flow, all with item wording that may be shown: PDQ (everyday thinking and memory), BLCS (bladder), BWCS (bowel), SCI (sleep) and RAND-36 (general health and quality of life). The report shows each with its range; only SCI has a published cut-off (16 or less, probable insomnia disorder, Espie 2014), so only SCI can raise a flag.
- Removed leftover checklist entries for steps no longer in the flow (MSWS-12, PROMIS Cognitive 4a, MSIS-29, MSQOL-54).
- New test: tests/checkmyms.test.js.

### Gemini round 7 (checked against the code; 8 of 10 points fixed)
- PIRA chart and PIRA / RAW badges now follow dark mode (theme colours instead of fixed dark colours).
- The norms caveat "(Marrie 2021)" now gives the full citation: Marrie RA et al. Front Neurol 2021;11:621010 (checked in PubMed). The Marrie norms themselves stay removed.
- Kappos 2020 added to the AutoEDSSguide reference list (it is cited on the final sheet).
- Score Hub: PROMIS-29 card no longer says "with severity bands"; MSFC group subtitle says "NMSS Task Force reference".
- README: Marrie removed from the norms line; Train mode added (six modes); privacy line mentions "Save to browser"; Check my MS lists its 13 questionnaires.
- Not adopted: the ".viz-t endpoint labels" point (no such class or function exists in the code); the "Assessment 2021" journal for Marrie (that text is not in the files; the old citation was already Front Neurol).

## v36 (2026-11-09): RAND-36, SCI, P-MSSS, PIRA/RAW module, harmonized worsening thresholds, Gemini review fixes

### MS Score Hub
- **RAND-36** (RAND 36-Item Health Survey 1.0): items from Hays 1993 (Appendix), scored with the RAND instructions (Table 1 recoding, Table 2 scales; blank items left out of the mean). 8 scales, 0-100, with the MOS reference means (Table 3) for context; item 2 (health change) shown on its own. RAND credit line and "electronic format, wording unchanged" note. Added to the converter.
- **Sleep Condition Indicator (SCI)**: 8 items and answer options from Espie 2014 (Appendix), total 0-32, 0-10 format, items at threshold (scores 0-2) and the 16-or-less probable insomnia screen. © Sleepio Limited, CC BY-NC 4.0 notice. Added to the converter.
- **P-MSSS** in the PDDS tool: optional "years since first MS symptoms" gives the disease-duration-adjusted PDDS rank from Kister 2013 (Figure 2, 0-45 years). Values transcribed and checked twice against the figure; the table itself is not displayed. Converter entry added.
- **SymptoMScreen** now matches Figure 1 of Green 2016 exactly: domain names (Walking/Mobility, Bodily Pain, Sensory symptoms), the short descriptor under each domain, the full answer options (for example "moderate limitation/ I reduced my daily activities") and the instruction. Licence stated as CC BY 4.0.
- **Parmenter 2010 range note**: its controls were aged 20-60 with 12-18 years of education; outside that range the BVMT-R/CVLT-II Parmenter z/T is flagged as an extrapolation (tool pages and converter).
- **CDP tool**: thresholds follow the harmonized definition (Müller 2023): +1.5 from 0, +1.0 from 1.0-5.0, +0.5 from 5.5 or more; 48-week confirmation option; relapse window 30 days before to 90 days after a relapse onset.

### AutoEDSSguide
- Change vs baseline uses the same Müller 2023 thresholds (baseline 5.5 now needs +0.5) and says the confirming visit should be at least 3 months later (preferably 6 or 12).

### New tool
- **PIRA / RAW across visits** (Disease activity & progression): enter dated visits (EDSS, optional T25FW, 9-HPT, SDMT) and relapse onsets; each confirmed worsening is classed as PIRA or RAW with the harmonized definition (Müller 2023): roving reference, EDSS thresholds by reference score, T25FW/9-HPT > 20%, SDMT ≥ 4 points or > 10%, confirmation ≥ 3 months, relapse window 30 days before to 90 days after. Chart with the roving reference, event table, paste from a spreadsheet, CSV. Built from the approved mockup.

### Fixes from the Gemini round-4 review (each checked against the code and the sources)
- **McDonald**: an optic nerve lesion on orbital MRI was wiped when "Visual tests" was not ticked; now MRI, OCT and VEP are cleared only when their own test is unavailable. Progressive course without MRI now says "brain MRI required". The single-region progressive branch now shows the age ≥ 50 / vascular-risk caution (as the multi-region branch did). The unused "CNS sites on examination" field was removed from the progressive inputs. Companion references corrected to the exact PubMed titles and authors (Saidha 2025, Barkhof 2025); the unverifiable "Fluid biomarkers 2025" item was replaced by Hegen 2023 and Reiber 2019. Toast now fires on "Save as PDF".
- **sEDSS**: fine finger movements become required when strength is normal ("required if UE strength 5/5", Appendix 1). Correlation text corrected to Spearman rho 0.99 (pilot, n=102) and 0.93 (CombiRx, n=968).
- **Converter**: answers outside each tool's range are rejected (for example 99 on the PHQ-9), blank items are no longer counted as 0, ABC needs 12 answers; MSQOL-54 now returns all 12 subscales and both composites to one decimal; the written SDMT example has 4 values.
- **Text**: the "Who can use each tool" card no longer says full item text is shown for copyrighted questionnaires; the BICAMS sources name Strober 2020, Fellows 2020 and Parmenter 2010 (not Marrie 2021); index references name Parmenter 2010 as the primary BVMT-R/CVLT-II norm; Visual grade 3 label says "or worse-eye VA".
- **Code**: dead `promisBand` (old PROMIS raw cut-offs) and an unused sensory variable removed; exports stamp `MSpectrum-v36`; `edss_calc.py` header and Fouad citation updated; README now says CDN copies are only a fallback.

### Citation and claim audit (every citation checked in PubMed; every number checked against its source)
- **Removed** statements with no source: LCVA "typical ranges" (35-50 / 20-40 letters) and the ≥ 5-letter asymmetry flag (the inter-eye difference is now shown without a judgement); MSWS-12 "typical cohort range"; MSIS-29 "> 50 = substantial impact"; MSQOL-54 "< 50 = below average"; MFIS "cut-offs vary 34-43"; ARR activity bands and untreated-rate range; 6MWT % predicted grades; 9-HPT healthy range; PDDS "≥ 1 step is meaningful" (not in Learmonth 2013).
- **Corrected sources**: LCVA 7-letter change now cites Balcer 2017 (Mult Scler 23(5):734-47; the 2007 trials used 10 letters); PHQ-9 cut-point 11 in MS now cites Patten 2015 (was a review that does not state it); GAD-7 4-point change now cites Toussaint 2020 (the earlier "Rubin 2016" could not be found in PubMed); ABC bands now cite Myers 1998; RIS 5-year risk cites Okuda 2014 (34%) and 10-year risk Lebrun-Frénay 2020 (51%); Flachenecker 2002 now has volume and pages.
- **Repository**: the unused Wayne State logo file is removed (no institutional logo on the site).
- **Added published values**: 6MWT and 2MWT meaningful change in MS (Baert 2014: about 22 m and 10 m from the patient's view).

### Organization
- Score Hub groups: new **Vision** group (LCVA, IVIS; LCVA was under walking); "Walking, balance & motor function" (MSWS-12, ABC and FES-I named as self-report); PROMIS pain intensity moved to Symptom burden; Disease activity subtitle now names PIRA / RAW. MSFC subtitle on patient summaries now says "Walking, hand and cognitive function".
- README instrument table now lists every Score Hub tool with its source.

### Gemini round-5 fixes (each checked against the code)
- **Ambulation**: bilateral aid with no distance now defaults to AS 7 (EDSS 6.0), the same conservative choice as the unilateral default (was AS 8, EDSS 6.5), in JS and Python; a new check asks for the distance walked with the aid.
- **Quick Check**: the SRDSS question wording is unchanged (CC BY-NC-ND); the "Yes" answer now says "For example a cane or a rollator".
- **Check my MS**: the EDSS step now says to skip it when only a Quick Check range is known (severity scores need an exact EDSS); it no longer suggests picking a value inside the range.
- **Score Hub**: quick-fill buttons hidden in the patient flow for PROMIS Cognitive 4a, ABC and FES-I; scale answer labels enlarged from 7.5 px to 9.5 px; the 0-10 MSQLI items no longer repeat the number under each button; 6MWT explains in the result box why no % predicted is shown outside ages 40-80; image-export message no longer says internet is needed (the renderer is bundled).
- **Mobile result box**: on screens under 1000 px the sticky result box has a "Minimize result" button that folds it to the main score line, so the questions and sources can be read; "Show full result" opens it again. Hidden on desktop and in the patient flow.
- MFIS result text now names Flachenecker 2002 for the 38 cut-off.

### Institutional neutrality and home page
- The Wayne State University shield and name block were removed from the home footer; the university is named only as the author's affiliation. The page metadata (JSON-LD) now names the author, not the university, as publisher; "Developed at Wayne State University" and the university as citation publisher were removed (README, Cite us); the no-warranty clause no longer speaks for the university.
- New sentence on every page and in the README: "MSpectrum is not an official product of, and is not endorsed by, any university, hospital or government agency."
- Home footer: disclaimer in two balanced lines, then the copyright; the Neurostatus trademark line moved to the AutoEDSSguide footer and to About > Disclaimer ("Independence and trademarks").
- Home content: AutoEDSSguide "6 modes" (Train mode counted); unsourced "7-10 min" for sEDSS removed; feature cards list the current tools (PDDS no longer under quality of life); "full question text" now says copyrighted questionnaires take answers from the official form; "Validated" card renamed "Published rules, norms & checks"; plain-language card says peer comparison applies where norms exist; About lists the new Vision group; MRI consensus reference has authors and pages; RIS reference adds Okuda 2014.
- "Not a diagnosis" boxes (AutoEDSSguide, Score Hub, Criteria Checker): the long legal paragraph is now four short points (Not a medical device; Training and licences; Privacy; Independence); duplicated sentences removed; the AutoEDSSguide footer now shows only the copyright. Home page: less empty space under About and the footer.

### Gemini round-6 review (each point checked against the code and, for PIRA, against the Müller 2023 PDF)
- **PIRA / RAW**: (1) the roving reference skipped the visit that confirmed an improvement, so a second step down (for example 3.0 -> 2.5 -> 1.5) was missed and a later PIRA could be missed; the reference now resets at every confirmed lower score ("confirmed at the following visit", Müller 2023). (2) A confirmation visit inside a relapse window no longer confirms the event or raises the reference; the next visit at least 3 months later and outside every relapse window is used ("should not happen 30 days before and 90 days after the onset of a relapse"). The >20% threshold for T25FW and 9-HPT was kept: Müller 2023 says ">20%" (Gemini's ">=20%" was not adopted). (3) "Researcher: CSV" now exports one row per visit with each event, reference, change, confirming visit and the relapse dates (it exported almost nothing). (4) Paste accepts MM/DD/YYYY and reports skipped lines.
- **Sheet Scanner**: the seven FS score boxes called a missing function (`updateConvertedScores`) or were overwritten on the next keystroke. They are now read-only and computed from the sheet items, the single source used for the synopsis, table and EDSS. The cerebral "FS = 0" hint no longer states a wrong rule ("2 items needed").
- **Converter**: MSQOL-54 answers are checked item by item (item 53 = 99 was scored as 990); SDMT, BVMT-R, CVLT-II, T25FW, 9-HPT, ARMSS and MSSS fields are range-checked (EDSS in 0.5 steps).
- **Text**: PASAT "practice effect" line removed (it cited Rao 1991, which does not report it); README says CSV export (Score Hub has no JSON export); OCR debug text names the current button; AutoEDSSguide privacy text now mentions the optional "Save to browser".
- **Code clean-up**: unused functions removed (refreshChipDetails, qcCheckEarlyExit, scUpdateEdssLive, snapZones and its 4 helpers, normBlock, _Tsc, exportJSON, _sdmtBulkZ, pcDownloadPDF, lpToggle), plus unused variables, a dead JSON-import handler and a dead synopsis builder. 6MWT has its Clear button. ARMSS colour readable in dark mode.
- **Not adopted (Gemini wrong after checking)**: WSU shield "still on the landing page" (no such element); "no Content-Security-Policy" (all three pages have one); "AS 16 = death" (EDSS 10 is not an ambulation grade); Fellows written-SDMT equation and sign (Gemini quoted an equation that is not in the code); McDonald copy summary "missing what would complete the criteria" (already included); adding an id to the scanner synopsis grid (would have replaced the working grid); several table rows describing fields that do not exist (binocular LCLA, 6MWT minute splits, TUG and ABC cut-offs from Sebastião or Cattaneo); Müller PMID 37782491 (correct PMID 37782515).
- Tests: v36 suite now 37 checks (PIRA stepwise reference, exact 20%, relapse-window confirmation, converter ranges).

### Final source pass and Nour's decisions (2026-11-09)
- **Marrie 2021 (Canadian) norms removed** from BVMT-R, CVLT-II, BICAMS and the converter, with the race fields; Parmenter 2010 (US) is the only BVMT-R/CVLT-II norm. Marrie 2021 stays cited only for its finding that published norms can misclassify impairment when applied to a different population.
- **Self-made bands removed**: MSWS-12, MSIS-29, MSQOL-54, SymptoMScreen total and MFIS cognitive items had site-made severity bands in the tool pages and the Check my MS report; they are now shown without a severity colour, with a sourced meaningful-change value where one exists (MSWS-12 Baert 2014, MSIS-29 physical Costelloe 2007). FSS "5 or more = severe" removed (only the cut-off of 4 is sourced). MFIS 38 is described as "clinically significant fatigue impact" (Flachenecker 2002), not "severe". FES-I and pain bands name their sources; a pain score of 0 now reads "No pain".
- **Unsourced numbers removed** in AutoEDSSguide: "1 city block = 200 m" and "observe 130 m with assistance" (replaced by the Neurostatus distance thresholds).
- **References list completed** (Score Hub): Modified Ashworth (Bohannon 1987), PIRA / RAW (Müller 2023; Kappos 2020), MFIS cut-off (Flachenecker 2002), PHQ-9 cut-point in MS (Patten 2015), GAD-7 change (Toussaint 2020), 2MWT change (Baert 2014).
- **Paste answers**: FSS, MSWS-12, MSIS-29, FSMC, ABC, MSQOL-54, PROMIS-29 and PROMIS Cognitive 4a can be filled from one pasted line, with the converter's range checks (hidden in the patient pathway).

### Checked against the original papers (Nour's PDFs)
- FES-I cut-points 16-19 / 20-27 / 28-64 match Delbaere 2010 exactly; the text now says they come from adults aged 70-90 and that the authors call them preliminary.
- FSMC cut-offs match Penner 2009 Table 7 (total 43/53/63, cognitive 22/28/34, motor 22/27/32); the motor and cognitive subscales are now graded too (only the total was).
- ABC 67% matches Lajoie 2004 (sensitivity 84.4%, specificity 87.5%, older adults); the unsourced "MS-specific cut-offs vary" sentence was replaced.

### Result charts (neutral colours; a line only where a published cut-off exists)
- **BICAMS**: the three z-scores on one axis with a dashed line at z = -1.5 (impaired range shaded). **MSFC**: the three component z-scores on one axis (no cut-off; 0 = Task Force MS reference mean).
- **SDMT**: the change since the last visit, drawn against the Strober 2022 reliable-change bands (70%, 80%, 90%).
- **ARMSS / MSSS**: position on the 0-10 scale (5 = middle of people with MS of the same age or disease duration). The ARMSS number is no longer coloured green/amber/red (those bands had no source).
- **RAND-36**: the 8 scales as bars with the MOS reference mean (RAND Table 3) as a tick. **MSQOL-54**: the subscale profile as bars (no cut-offs).

### Site
- Home page: 43 tools; About and References list RAND-36, SCI, P-MSSS and Müller 2023. Converter: 34 instruments in eight groups.
- New `tests/v36_scorehub.test.js` (29 hand-computed checks).

## v35 (2026-11-08): new tools wired into every part of the site

- **Score & norm converter**: the eight MSQLI scales were added (new group "MSQLI scales"; 31 instruments in six groups). Same rules as the tool pages; out-of-range answers are flagged; MHI-18 accepts NA for skipped items.
- **New tools in the shared features**: MSQLI, TUG and 2MWT pages now have "Save patient summary" and "Researcher: CSV"; every tool has a subtitle on the patient summary; the Clinician summary now compiles every Score Hub tool (it listed only 21).
- The MSQLI social support survey is shown as **MOS-SSS** so it is not confused with the MS Severity Score (MSSS); its page explains the manual's name.
- **Home page**: Score Hub badge 30 → 40 tools, updated tool list and description; AutoEDSSguide card names the sEDSS and the SRDSS + PDDS Quick Check; About lists all 40 Score Hub tools by domain; References add MSQLI, TUG/2MWT, a pointer to the Score Hub list and the κ-FLC sources (Hegen 2023; Reiber 2019).
- No em dashes left in user-visible text (patient summary title, EDSS e-mail subject and body, two PDF messages).
- Page keywords updated (MSQLI, MHI-18, TUG, 2MWT, sEDSS, SRDSS, κ-FLC).

## v34 (2026-11-08): more MSQLI scales, SDMT reliable change, clean-up

### MS Score Hub
- **New MSQLI scales** (NMSS MSQLI User's Manual, 1997; items and scoring as in the manual): Mental Health Inventory (MHI-18: total and Anxiety, Depression, Behavioral Control and Positive Affect subscales, 0-100, with the manual's missing-item rules), Perceived Deficits Questionnaire (PDQ-20 with 4 subscales and PDQ-5), MOS Modified Social Support Survey (4 subscales, total and MSSS-5, 0-100) and Sexual Satisfaction Scale (4-24, skipped when there is no primary partner).
- **SDMT change between visits**: optional previous oral SDMT and interval (about 6 months or 1 year); the change is compared with the reliable-change indices of Strober 2022 (7/8/10 points at 6 months, 8/10/12 points at 1 year for 70/80/90% confidence). Written SDMT age field now allows 91.
- Percentile labels now use correct ordinals (1st, 2nd, 3rd instead of 1th, 2th, 3th).
- References list: MSQLI, TUG and 2MWT added; the PROMIS-29 and PROMIS Cognitive 4a entries no longer mention T-score tables (missed in v33).

### AutoEDSSguide
- Removed the last two mentions of the members-only Neurostatus Forum (an ambulation note shown to users and a code comment). The 50 m rule note now cites the published rule (Kappos 2011); the restricted-ambulation check is described as a plausibility check.

### Repository
- New `tests/v34_scorehub.test.js` (hand-computed MHI-18, PDQ, MSSS and SSS cases; SDMT reliable change).
- `LICENSES-INSTRUMENTS.md` and README updated for the new scales.

## v33 (2026-11-08): copyright clean-up and new tools

### AutoEDSSguide
- **Clinical mode rebuilt as the sEDSS** (streamlined EDSS; Baldassari LE et al. Mult Scler 2018;24(10):1347-55, Supplementary Appendix 1): each FS is the highest subscore, no Visual or Bowel/Bladder conversion, no separate ambulation score, Kurtzke step rules, and ambulation from the patient-reported walking time and pace. Same scoring as the paper; the question wording and order are MSpectrum's own.
- **Quick Check rebuilt from published instruments only**: the 3-question SRDSS decision tree (Kaufmann M et al. Mult Scler Relat Disord 2020;42:102148, CC BY-NC-ND 4.0) gives an EDSS range (3.5 or lower, 4.0-6.5, 7.0 or higher), shown with the PDDS step (NARCOMS). MSpectrum's own early-exit rules and invented questions were removed.
- **Visual FS fix**: the one-grade bump now follows Kurtzke 1983 exactly: it needs the ACUITY of the better (less affected) eye to be 20/60 or worse. Field or scotoma findings in the better eye no longer trigger it. Grade 6 label corrected. Engine version is now v3.3 (JS and Python identical on 2000 random cases).
- Checker messages cite "the published scoring conventions (Kappos 2011)"; the Pyramidal examples were rewritten as typical patient reports; the Fouad 2023 citation was corrected; Şen 2018 and Piri Çınar 2018 were added to the references.
- Non-affiliation notice now names Neurostatus-UHB AG, NMSS, WPS, PAR and Pearson, and states that users are responsible for licences and rater certification; the sheet adds that clinical trials need their own Neurostatus licence.

### MS Score Hub
- **PROMIS**: T-score and SE tables removed (HealthMeasures claims copyright in them). PROMIS-29, PROMIS Cognitive Function 4a and the converter now give raw sums only. The PROMIS lookup CSV download was removed.
- **Written SDMT norms** now use the regression equations of Fellows RP, Schmitter-Edgecombe M (Arch Clin Neuropsychol 2020;35(1):105-15; 536 healthy US adults, ages 18-91), checked against the authors' calculator. The Centofanti 1975 table was removed.
- Marrie 2021 CVLT-II / BVMT-R norms are given only for ages 18-65, the range of that sample.
- **FES-I**: official 16 items, order and instructions. **SymptoMScreen**: official domain names, instruction and anchor labels.
- PDDS shows the NARCOMS credit line. Non-affiliation lines added for WPS (SDMT), PAR (BVMT-R), Pearson (CVLT-II) and NMSS (MFIS, MSFC, MSQLI).
- **New tools**: MSQLI Pain Effects Scale, Bladder Control Scale, Bowel Control Scale and Impact of Visual Impairment Scale (NMSS MSQLI manual, 1997), Timed Up and Go (with MS reference values from Kalron 2017 and Nilsagård 2007) and 2-Minute Walk Test (Scalzitti 2018).
- ARMSS citation corrected to Mult Scler 2017;23(14) and its source files and licence named.

### MS Criteria Checker
- **κ-FLC index helper** under the CSF item: (CSF/serum κ-FLC) / (CSF/serum albumin), compared with an editable cut-off (default 6.1; Hegen H et al. Mult Scler 2023;29:169-81), with the Reiber hyperbolic limit and intrathecal fraction (Clin Chim Acta 2019;497:153-62). It informs only and does not tick the criterion.

### Repository
- New `LICENSES-INSTRUMENTS.md`: one row per instrument with owner, status, how MSpectrum uses it and the notice shown.
- No links to external tools inside MSpectrum.
- Tests: new `v33_scorehub.test.js`; Visual FS, PROMIS raw-only, Fellows norms and dynamic panel checks updated. Python test for bilateral field defects corrected to the Kurtzke rule.

## v32 (2026-11-06)

- Removed the "Scoring profile" option added in v31. The 50 m rule with one aid follows the Neurostatus manual ("more than 50 m"), as before v31.

## v31 (2026-11-06): new features

- **Copy EMR note** (Final sheet toolbar): one click copies a paste-ready EDSS summary (EDSS, 7 FS, ambulation, P/T exclusions, severity, change vs baseline, engine version).
- **ARMSS and MSSS in the EDSS result**: new optional "Year of first MS symptoms" field; ARMSS needs year of birth. Shown under the Final sheet toolbar and added to exports.
- **Visual acuity labels** show the 6 m and decimal equivalents (for example 20/40 (6/12 · 0.5)). Stored values are unchanged.
- **Self-hosted OCR libraries** (`vendor/ocr/`): pdf.js, tesseract.js (core + English data), onnxruntime-web and OpenCV.js load from MSpectrum itself first, so the scanner works offline and behind hospital firewalls; CDNs are only a fallback. Also fixes the v28 OpenCV pin (docs.opencv.org has no 4.10.0 build): the self-hosted file is the validated 4.x build (4.13.0).
- **Batch CSV scorer** (Final sheet toolbar): score many patients from a CSV on this device, with consistency flags, ARMSS/MSSS and change vs baseline; template download included.
- **REDCap dictionary with choices**: item fields are dropdowns with the form's own coding (BMRC 0-5 for strength); every cell is CSV-quoted (labels with commas no longer break the file).
- **Change vs baseline (CDP/PIRA screen)**: optional "Baseline / previous EDSS" and "Relapse in the last 90 days". Flags when the worsening threshold is met (+1.5 from 0.0, +1.0 from 1.0-5.5, +0.5 from 6.0) as possible RAW or possible PIRA; one visit cannot confirm progression.

## v30 (2026-11-06): Neurostatus naming

- "Neurostatus" is no longer used as a name for MSpectrum's own output, layout or exam: wording now says "standardized EDSS exam", "EDSS sheet" and "classic FS layout used on research and clinical-trial EDSS forms". Removed from page keywords and internal comments that described the sheet as a copy.
- Kept on purpose: citations of Kappos 2011, the phrase "published Neurostatus conventions" (what the scoring follows), rule citations in messages and code, and the trademark and non-affiliation notices.

## v29 (2026-11-06): bug fixes, privacy and engine parity

### Fixes
- CSV and REDCap export now score with the same P/T exclusions as the screen, so the exported EDSS matches. New columns at the end: `study_centre`, `p_gait_spasticity`, `m_fatigue_excluded`, `excluded_pt_flags`. Bowel/Bladder raw range in the dictionary corrected to 0-6.
- Gait spasticity entered in the guided form (`p_gait_spast`) now reaches the Pyramidal FS (the engine only read the scanner's R/L fields).
- Consistency rule 7 (position sense with ataxia) counted normal limbs; it now counts position sense grade 2 or worse.
- Clinical EDSS mode: systems skipped with "Get EDSS now" show N/C instead of 0 (screen and saved image).
- Quick Check: "Continue anyway" now works and keeps the early-exit banner closed until the check restarts.
- Final sheet: the bilateral rebound test now appears (worst of the four values).
- Sheet scanner: walking 500 m or more with the Assistance box empty now raises a review flag (AS 0 or AS 1).
- Train mode: 20 cases, as the interface says (added "Walks 200 to 299 m").
- Year-of-birth limit follows the current year; duplicate CSS rule merged; unused legacy OCR zone table removed.

### Privacy
- The embedded OCR model no longer contains local file paths (PyTorch stack traces with the author's user name and folder names were stripped from the ONNX metadata). Model output is identical (max difference 0.0).

### Python engine
- `edss_calc.py` re-synchronised with the JS engine (plegia rule, reflexes/Babinski/spasticity/gait spasticity, sensory rules, fatigue exclusion, ambulation score, cerebellar X). New `tests/parity_check.py`: 5,000 random cases identical between JS and Python. One old Python test expectation corrected (hip/knee flexors 2/5 = marked paraparesis, FS 4, not paraplegia).

## v28 (2026-11-06): IP, security and wording hardening

No change to any EDSS, FS or outcome-measure scoring result, except the BVMT-R Delayed Recall norm (now Parmenter 2010) and the BVMT-R Learning Index (now shown raw). The full regression suite passes (96 EDSS cases, Score Hub, converter, PROMIS tables, norms, McDonald).

### Security
- pdf.js: `getDocument` now runs with `isEvalSupported: false` (CVE-2024-4367 mitigation).
- jsPDF 2.5.1 -> 4.2.1 and html2pdf.js 0.10.1 -> 0.14.0 (vendored; CVE-2025-29907 and later jsPDF advisories).
- OpenCV.js pinned to 4.10.0, with the 4.x build as a fallback.
- Added `sbom.cdx.json` (CycloneDX 1.5 software bill of materials).

### EDSS sheet and Neurostatus
- Printed sheet renamed "EDSS Examination Record"; same fields and order; MSpectrum navy design (light section bars with a navy edge) instead of the green Neurostatus-style bars.
- Removed the reproduced Neurostatus copyright line and title text from the sheet footer; notes rewritten in MSpectrum's own words.
- Definition texts that matched the Neurostatus booklet word for word were rewritten in MSpectrum's own words. Wording that comes from Kurtzke 1983 (public domain) is kept.
- Non-affiliation and trademark notice for Neurostatus-UHB AG added to the sheet, every page footer and the README.

### MS Score Hub
- FSS, MSQOL-54, ABC, MSWS-12, MSIS-29, PROMIS-29 and PROMIS Cognitive Function 4a are now number-entry with short topic labels; their item wording is no longer in the code.
- Removed the downloadable PROMIS raw-to-T lookup table. PROMIS T-scores are still computed, with source and trademark notes.
- BVMT-R manual (PAR) sub-score tables removed. Delayed Recall T now uses Parmenter 2010 (MACFIMS Table 1 and Table 4).
- SDMT: Strober 2020 described correctly (675 healthy US adults, stratified norms); reliable change of 7 to 10 points at 6 months and 8 to 12 at 1 year added (Strober 2022).
- Norms caveat (Marrie 2021) added to SDMT, CVLT-II, BVMT-R and BICAMS.
- Attribution lines for PHQ-9, GAD-7, MFIS, PDDS, SymptoMScreen and FES-I.
- Check my MS guided flow now uses only instruments whose wording may be shown: EDSS and age, PDDS, FES-I, MFIS, SymptoMScreen, PHQ-9, GAD-7 and a 0-10 pain rating.

### Ownership, affiliation and notices
- Single author (Anas Z. Nourelden) in LICENSE, README, CITATION.cff, page metadata, footer and citation text.
- Removed VA affiliation lines from the footer and CITATION.cff (MSpectrum was not developed with VA resources).
- Global notice on every page: research and education tool, not FDA reviewed, provided as is, on-device privacy, views are the authors' own, instrument copyrights belong to their owners.

### Tests
- Full test suite added to `tests/` (`node tests/run.js`). SDMT test updated for education in years; Benedict tests replaced with Parmenter Delayed Recall tests.

The previous version is tagged `v27-pre-ip`.
