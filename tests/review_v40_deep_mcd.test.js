// Regression checks for the Criteria Checker and documentation fixes made in the deep review of v40 (2026-12-26).
// Unlike tests/mcdonald.test.js, this file runs the page's real updateUI and updatePrintLayout, so the
// label, the badge style and the explanation line are what the user would see.
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const { install, makeEl, loadInline } = require('./dom_stub');
install();

// A slightly richer element than the shared stub: it keeps class names, child nodes, a parent and
// its event listeners, so the result screen can be read back after calculateDiagnosis().
const els = {};
function el(id) {
  const e = makeEl(); const cls = new Set(); let html = '';
  e.id = id || ''; e.children = []; e.listeners = {};
  Object.defineProperty(e, 'className', { get() { return [...cls].join(' '); }, set(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => cls.add(c)); } });
  e.classList = { add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, contains(c) { return cls.has(c); }, toggle(c) { cls.has(c) ? cls.delete(c) : cls.add(c); } };
  Object.defineProperty(e, 'innerHTML', { get() { return html; }, set(v) { html = String(v); e.children = []; } });
  Object.defineProperty(e, 'innerText', { get() { return html; }, set(v) { html = String(v); e.children = []; } });
  e.appendChild = c => { e.children.push(c); return c; };
  e.addEventListener = (t, f) => { (e.listeners[t] = e.listeners[t] || []).push(f); };
  e.parentNode = { style: {} };
  return e;
}
document.getElementById = id => els[id] || (els[id] = el(id));
document.createElement = () => el('');
const $ = id => document.getElementById(id);
const fire = (id, type) => ($(id).listeners[type] || []).forEach(f => f({ target: $(id) }));

const html = read('mcdonald.html');
const load = loadInline(html);
const cases = [];
function ok(name, cond, info) { cases.push({ name, ok: !!cond, info: info == null ? '' : String(info) }); }
ok('mcdonald.html inline JS loads with the richer stub', load.ok, load.err);

const FIELDS = ['age', 'course', 'attacks', 'clinical_lesions', 'prog_months'];
const BOXES = ['no_better_expl', 'avail_mri', 'avail_csf', 'avail_visual', 'avail_susc', 'dis_pv', 'dis_jc', 'dis_it', 'dis_sc', 'dis_sc_2plus', 'dis_on', 'on_mri', 'on_oct', 'on_vep', 'dit_new_t2', 'dit_gd_plus', 'dit_historical', 'dit_simul', 'bio_ocb', 'bio_kflc', 'bio_cvs', 'bio_prl', 'adem_check', 'adem_satisfied', 'vasc_hypertension', 'vasc_diabetes', 'vasc_smoking', 'vasc_hyperlipidemia', 'vasc_macro', 'flag_letm', 'flag_bilateral_on', 'flag_disc_edema', 'flag_area_postrema', 'flag_encephalopathy', 'flag_atypical_csf'];
const list = id => $(id).children.map(c => c.innerHTML);
// Set the inputs, run the real engine and the real updateUI, and read the result screen and the print sheet.
function run(o) {
  FIELDS.forEach(f => { $(f).value = ''; }); BOXES.forEach(b => { $(b).checked = false; });
  for (const [k, v] of Object.entries(o)) { if (typeof v === 'boolean') $(k).checked = v; else $(k).value = v; }
  calculateDiagnosis();
  return {
    badge: $('result-cat-badge').innerText, cls: $('result-cat-badge').className,
    interp: $('result-interpretation').innerHTML, interpShown: $('result-interpretation').style.display,
    alert: $('result-alert').style.display === 'none' ? '' : $('result-alert').innerText, alertCls: $('result-alert').className,
    basis: list('result-basis').join(' | '), steps: list('result-next-steps').join(' | '),
    printBadge: $('print-result-badge').innerText, printColor: $('print-result-badge').style.color,
    printInterp: $('print-interp').style.display === 'none' ? '' : $('print-interp').innerHTML,
    printAttacks: $('print-attacks').innerText, printCourse: $('print-course').innerText,
  };
}
const rel = { age: '30', course: 'relapsing', attacks: '1', clinical_lesions: '1', no_better_expl: true, avail_mri: true };
const prog = { age: '45', course: 'progressive', prog_months: '24', no_better_expl: true, avail_mri: true };
const ris = { age: '35', course: 'ris', no_better_expl: true, avail_mri: true };
const NOT_YET = '2024 McDonald criteria not yet met';

if (load.ok) {
  // ---- "Not yet met" results: explanation line and amber style (fixed in b69ec1d) ----
  // The label was changed to "... not yet met" in v40; the style and the explanation still looked for
  // the word "Possible" in the label, so these results were grey and had no explanation.
  const notYet = [
    ['relapsing, 2 regions, no marker', { ...rel, dis_pv: true, dis_sc: true }],
    ['relapsing, 1 region', { ...rel, avail_csf: true, dis_pv: true, bio_ocb: true }],
    ['progressive, DIS met, no marker', { ...prog, dis_pv: true, dis_jc: true }],
    ['progressive, under 12 months', { ...prog, prog_months: '6', dis_pv: true, dis_sc: true }],
  ];
  for (const [name, o] of notYet) {
    const r = run(o);
    ok(`not yet met (${name}): label`, r.badge === NOT_YET, r.badge);
    ok(`not yet met (${name}): amber badge, not grey`, /\bpossible\b/.test(r.cls) && !/\bneutral\b/.test(r.cls), r.cls);
    ok(`not yet met (${name}): explanation is shown`, r.interp.length > 40 && r.interpShown === 'block', r.interp.slice(0, 60));
    ok(`not yet met (${name}): print sheet has the same label, amber colour and explanation`, r.printBadge === NOT_YET && r.printColor === '#9a6700' && r.printInterp === r.interp, r.printColor);
  }
  {
    const r = run({ ...rel, age: '10', adem_check: true, dis_pv: true, dis_sc: true });
    ok('ADEM onset not yet satisfied: amber badge and its own sentence', r.badge === NOT_YET && /\bpossible\b/.test(r.cls) && /ADEM presentation/.test(r.interp), r.cls + ' :: ' + r.interp.slice(0, 50));
  }
  {
    const met = run({ ...rel, avail_csf: true, dis_pv: true, dis_sc: true, bio_ocb: true });
    ok('criteria met: green badge and explanation', met.badge === '2024 McDonald criteria met' && /\bconfirmed\b/.test(met.cls) && /criteria for MS are met/.test(met.interp), met.cls);
    const pend = run({ ...rel, no_better_expl: false, avail_csf: true, dis_pv: true, dis_sc: true, bio_ocb: true });
    ok('pending exclusion: amber badge and explanation', /pending exclusion/.test(pend.badge) && /\bpossible\b/.test(pend.cls) && /no better explanation/.test(pend.interp), pend.cls);
    const cis = run({ ...rel });
    ok('criteria not met: grey badge and explanation', /^Criteria not met/.test(cis.badge) && /\bneutral\b/.test(cis.cls) && /do not satisfy/.test(cis.interp), cis.cls);
    const inc = run({ ...rel, avail_mri: false });
    ok('incomplete: grey badge and explanation', /^Incomplete/.test(inc.badge) && /\bneutral\b/.test(inc.cls) && /More information is needed/.test(inc.interp), inc.cls);
  }

  // ---- Red-flag warning before the four early returns (fixed in b69ec1d) ----
  const early = [
    ['ADEM onset not yet satisfied', { ...rel, age: '10', adem_check: true, dis_pv: true, dis_sc: true }],
    ['RIS without MRI', { ...ris, avail_mri: false }],
    ['progressive without MRI', { ...prog, avail_mri: false }],
    ['progressive under 12 months', { ...prog, prog_months: '6', dis_pv: true, dis_sc: true }],
  ];
  for (const [name, o] of early) {
    const r = run({ ...o, flag_letm: true });
    ok(`red flag (${name}): warning is shown`, /Mimic red flags detected \(LETM\)/.test(r.alert) && /\b(warn|danger)\b/.test(r.alertCls), r.alert.slice(0, 60));
    ok(`red flag (${name}): antibody testing is in the next steps`, /Order cell-based assay testing for AQP4-IgG and MOG-IgG/.test(r.steps), r.steps.slice(0, 60));
    const none = run(o);
    ok(`red flag (${name}): no warning when no flag is ticked`, !/Mimic red flags/.test(none.alert) && !/AQP4-IgG/.test(none.steps));
  }
  {
    const r = run({ ...rel, dis_pv: true, dis_sc: true, flag_area_postrema: true });
    ok('red flag: still shown in the ordinary branches', /Mimic red flags detected \(Area postrema syndrome\)/.test(r.alert));
  }

  // ---- Optic nerve evidence boxes follow Step 2 (fixed in b69ec1d) ----
  // A box that is shown but not counted dropped the optic nerve region without a message.
  const vis = (mri, visual) => { BOXES.forEach(b => { $(b).checked = false; }); $('age').value = '30'; $('avail_mri').checked = mri; $('avail_visual').checked = visual; updateStepVisibilities();
    return ['on_mri', 'on_oct', 'on_vep'].map(id => $(id).parentNode.style.display === 'none' ? 'hidden' : 'shown').join(','); };
  ok('optic nerve boxes: MRI only shows the orbital MRI box only', vis(true, false) === 'shown,hidden,hidden', vis(true, false));
  ok('optic nerve boxes: visual tests only shows OCT and VEP only', vis(false, true) === 'hidden,shown,shown', vis(false, true));
  ok('optic nerve boxes: both tests show all three', vis(true, true) === 'shown,shown,shown', vis(true, true));
  {
    const a = run({ ...rel, avail_csf: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true });
    const b = run({ ...rel, avail_csf: true, avail_visual: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true });
    ok('optic nerve by OCT counts only when visual tests were selected (engine unchanged)', a.badge === NOT_YET && b.badge === '2024 McDonald criteria met', a.badge + ' / ' + b.badge);
  }
}

// ---- Wording corrections (deep review, mcdonald.md minor 2 to 5, 7 to 9) ----
if (load.ok) {
  ok('k-FLC: tooltip and calculator both say "at or above" the cut-off', /Index at or above your local laboratory cut-off \(cut-off 6\.1;/.test(html) && !/Index above your local/.test(html));
  // Adults with RIS skip Step 3, where the RIS note used to be, so they never saw it.
  $('age').value = '35'; $('course').value = 'ris'; BOXES.forEach(b => { $(b).checked = false; });
  ok('RIS note: adults with RIS have no Step 3', getActiveSteps().indexOf(3) < 0, getActiveSteps().join());
  ok('RIS note sits in Step 1', html.indexOf('id="clin-ris-inputs"') > html.indexOf('id="step-1"') && html.indexOf('id="clin-ris-inputs"') < html.indexOf('id="step-2"'));
  fire('course', 'change');
  ok('RIS note is shown when the RIS course is chosen', $('clin-ris-inputs').style.display === 'block', $('clin-ris-inputs').style.display);
  $('course').value = 'relapsing'; fire('course', 'change');
  ok('RIS note is hidden for the other courses', $('clin-ris-inputs').style.display === 'none');
  ok('under 18: susceptibility hint and helper title do not state select-6 for every age', !/CVS needs &ge; 6 lesions/.test(html) && !/CVS select-6 calculator/.test(html) && /<span id="cvs-modal-title">CVS helper calculator<\/span>/.test(html));
  ok('under 18: the select-6 help mark belongs to the adult label only', /<span id="cvs-label-adult">[^\n]*Select-6 rule: positive when[^\n]*\?<\/span><\/span><span id="cvs-label-ped"/.test(html) && !/<\/span> <span class="help-icon" data-tooltip="Select-6 rule/.test(html));
  ok('the page names a result or category, not a diagnosis', !/Diagnostic result|Calculate diagnostic result|Diagnostic Verification|Diagnostic Tool|the diagnosis, the reasons/.test(html) && /id="result-heading">Result</.test(html));
  {
    const r = run({ ...ris, dis_sc: true });
    ok('RIS arm, one region: label does not call ticked typical lesions non-specific', r.badge === 'Criteria not met: typical lesions in fewer than 2 regions' && /\bneutral\b/.test(r.cls) && /do not satisfy/.test(r.interp), r.badge);
    ok('RIS arm, one region: basis does not say "brain" lesions (the cord may be the region)', /^The lesions entered do not meet DIS criteria/.test(r.basis) && !/Incidental brain T2/.test(r.basis), r.basis.slice(0, 60));
    const d = run({ ...ris, dis_pv: true, dis_jc: true });
    ok('RIS result: no "not MS yet" and no "to confirm MS"', d.badge === 'Radiologically Isolated Syndrome (RIS)' && /the 2024 criteria for MS are not met/.test(d.interp) && !/not MS yet/.test(d.interp) && !/Awaiting|to confirm MS/.test(d.basis), d.basis.slice(-80));
  }
  ok('Step 1 red-flag hint matches the engine (advice in every category)', /<b>Effect:<\/b> whatever the result category, the tool recommends testing AQP4-IgG/.test(html) && !/if MS is otherwise met/.test(html));
}

// ---- Small engine and print corrections (mcdonald.md minor 12, 13, 15, 20; code-quality.md minor 21) ----
if (load.ok) {
  // Saidha 2025, Panel (p 887): VEP against the centre's own normal values; OCT inter-eye difference
  // validated 3 months or more after unilateral optic neuritis, not for bilateral involvement.
  ok('VEP and OCT reading note is on the page', /id="on-tests-note"[^>]*>VEP delay is judged against the testing centre's own normal values\. The OCT inter-eye difference is validated 3 months or more after optic neuritis in one eye, and not for involvement of both optic nerves \(Saidha 2025\)\./.test(html));
  const note = (mri, visual) => { $('avail_mri').checked = mri; $('avail_visual').checked = visual; updateStepVisibilities(); return $('on-tests-note').style.display; };
  ok('VEP and OCT reading note follows the visual tests box', note(true, false) === 'none' && note(true, true) === '' && note(false, true) === '', note(true, false) + '/' + note(true, true));
  ok('print sheet: "1 attack"', run({ ...rel, dis_pv: true, dis_sc: true }).printAttacks === '1 attack', run({ ...rel, dis_pv: true, dis_sc: true }).printAttacks);
  ok('print sheet: "2 or more attacks" for the option of 2 or more', run({ ...rel, attacks: '2', dis_pv: true, dis_sc: true }).printAttacks === '2 or more attacks');
  ok('print sheet: no attack count outside the relapsing course', run({ ...prog, dis_pv: true, dis_jc: true }).printAttacks === 'N/A');
  {
    // Montalban 2025 p 857: the diagnostic value of PRL in paediatric-onset MS is not yet established.
    const ped = run({ ...rel, age: '15', avail_susc: true, dis_pv: true, dit_new_t2: true, bio_prl: true });
    ok('under 18 with PRL: result unchanged, basis carries the note', ped.badge === '2024 McDonald criteria met' && /Under 18, the diagnostic value of paramagnetic rim lesions is not yet established \(2024 criteria, p 857\)/.test(ped.basis), ped.basis.slice(-110));
    const adult = run({ ...rel, age: '30', avail_susc: true, dis_pv: true, dit_new_t2: true, bio_prl: true });
    ok('adult with PRL: no paediatric PRL note', adult.badge === '2024 McDonald criteria met' && !/paramagnetic rim lesions is not yet established/.test(adult.basis));
    // Saidha 2025 p 886: the added benefit of OCT or VEP in vague presentations is unknown.
    const r1 = run({ ...ris, avail_visual: true, avail_csf: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true });
    ok('RIS arm, optic nerve by OCT only: result unchanged, basis carries the note', r1.badge === '2024 McDonald criteria met' && /The optic nerve was counted from OCT or VEP\..*not yet known \(Saidha 2025, p 886\)/.test(r1.basis), r1.basis.slice(-120));
    const r2 = run({ ...ris, avail_visual: true, avail_csf: true, dis_pv: true, dis_on: true, on_mri: true, on_oct: true, bio_ocb: true });
    ok('RIS arm, optic nerve with an MRI lesion: no OCT/VEP note', r2.badge === '2024 McDonald criteria met' && !/counted from OCT or VEP/.test(r2.basis));
    const r3 = run({ ...rel, avail_visual: true, avail_csf: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true });
    ok('relapsing arm, optic nerve by OCT: no OCT/VEP note', r3.badge === '2024 McDonald criteria met' && !/counted from OCT or VEP/.test(r3.basis));
  }
  {
    // An empty duration used to pass "progMonths < 12" (NaN) and the result read "criteria met" with "NaN months".
    const e = run({ ...prog, prog_months: '', avail_csf: true, dis_pv: true, dis_jc: true, bio_ocb: true });
    ok('progressive, duration empty: not "criteria met", no NaN on screen', e.badge === NOT_YET && /duration was not entered/.test(e.basis) && !/NaN/.test(e.basis + $('result-complete-text').innerHTML), e.badge + ' :: ' + e.basis.slice(0, 70));
    const s = run({ ...prog, prog_months: '6', dis_pv: true, dis_sc: true });
    ok('progressive, 6 months: wording unchanged', /progression duration is under 12 months/.test(s.basis) && /\(6 so far\)/.test($('result-complete-text').innerHTML), $('result-complete-text').innerHTML.slice(0, 60));
    const m = run({ ...prog, prog_months: '12', avail_csf: true, dis_pv: true, dis_jc: true, bio_ocb: true });
    ok('progressive, 12 months with DIS and CSF: criteria met', m.badge === '2024 McDonald criteria met');
  }
  {
    const k = (csf, ser, calb, salb, cut) => { $('kflc_csf').value = csf; $('kflc_ser').value = ser; $('kflc_calb').value = calb; $('kflc_salb').value = salb; $('kflc_cut').value = cut; kflcCalc(); return $('kflc_out').innerHTML; };
    // index = (CSF k-FLC / serum k-FLC) / (CSF albumin / serum albumin); albumin 250 mg/L over 50 g/L gives Q = 0.005
    ok('k-FLC helper: index 6.10 with cut-off 6.1 reads "at or above"', /k-FLC index 6\.10<\/b> \(at or above the cut-off of 6\.1\)/.test(k('0.305', '10', '250', '50', '6.1')), k('0.305', '10', '250', '50', '6.1').slice(0, 70));
    ok('k-FLC helper: index 6.00 reads "below"', /k-FLC index 6\.00<\/b> \(below the cut-off of 6\.1\)/.test(k('0.3', '10', '250', '50', '6.1')));
    ok('k-FLC helper: a negative CSF value gives no result', k('-0.3', '10', '250', '50', '6.1') === '');
  }
}

// ---- References (mcdonald.md minor 14, 16, 17; citations.md minor 12, 18). Each record was opened in PubMed. ----
{
  const refs = html.slice(html.indexOf('id="references-sec"'), html.indexOf('<!-- CVS Calculator Modal -->'));
  ok('Solomon 2023 has issue, full pages and DOI (PMID 37479377)', /Solomon AJ, Arrambide G, Brownlee WJ et al\.[^<]*<em>The Lancet Neurology<\/em> 2023;22\(8\):750-768\. doi:10\.1016\/S1474-4422\(23\)00148-5\./.test(refs) && !/2023;22:750/.test(refs));
  ok('Montalban 2025 and Saidha 2025 name their published correction (PMID 41005340, 40976251)', (refs.match(/Correction: <em>The Lancet Neurology<\/em> 2025;24\(11\):e13\./g) || []).length === 2);
  ok('CSF companion paper is listed (Deisenhammer 2025, PMID 40967951): source of the band number and of "6.1 or more"', /Deisenhammer F, Hegen H, Arrambide G et al\. Positive cerebrospinal fluid in the 2024 McDonald criteria for multiple sclerosis\. <em>EBioMedicine<\/em> 2025;120:105905\. doi:10\.1016\/j\.ebiom\.2025\.105905/.test(refs));
  ok('2017 criteria are listed for the definition of a clinical attack (Thompson 2018, PMID 29275977)', /Thompson AJ, Banwell BL, Barkhof F et al\. Diagnosis of multiple sclerosis: 2017 revisions of the McDonald criteria\. <em>The Lancet Neurology<\/em> 2018;17\(2\):162-173\. doi:10\.1016\/S1474-4422\(17\)30470-2/.test(refs));
  ok('About text names only sources that are in the list', !/companion consensus papers/.test(html) && /companion papers on MRI, the visual system, and cerebrospinal fluid\./.test(html) && /Barkhof 2025/.test(refs) && /Saidha 2025/.test(refs));
  ok('k-FLC helper note uses the same page ranges as the list', /2023;29\(2\):169&ndash;181, meta-analysis/.test(html) && /2019;497:153&ndash;162\)/.test(html) && /2023;29\(2\):169-181/.test(refs) && /2019;497:153-162/.test(refs));
}

// ---- Documents (citations.md, copyright.md m4, m5, m7, m8, m11; code-quality.md minor 12) ----
{
  const rd = read('README.md'), lic = read('LICENSES-INSTRUMENTS.md'), tp = read('THIRD_PARTY_NOTICES.md');
  ok('README: the Criteria Checker reports a category, it does not "reach an MS diagnosis"', !/to reach an MS diagnosis/.test(rd) && /reports which criteria category the entered findings fulfil/.test(rd));
  ok('README: offline sentence matches the service worker (OCR libraries kept only after first use; a file copy has no offline cache)', !/Works fully offline once loaded/.test(rd) && /kept only after the scanner has been used once online/.test(rd) && /served from a local web server/.test(rd));
  // sw.js precaches the pages and export libraries but none of the OCR files: the README sentence rests on this.
  const sw = read('sw.js'); const core = (sw.match(/const CORE = \[[\s\S]*?\];/) || [''])[0];
  ok('sw.js precache list holds the three pages and no OCR file', /mcdonald\.html/.test(core) && /scores\.html/.test(core) && /jspdf/.test(core) && !/vendor\/ocr/.test(core));
  ok('README: Criteria Checker sources as verified in PubMed', /Lancet Neurol 2025;24\(10\):850-865 \(MS Criteria Checker\)/.test(rd) && /Deisenhammer F et al\. EBioMedicine 2025;120:105905/.test(rd) && /Solomon AJ et al\. Lancet Neurol 2023;22\(8\):750-768/.test(rd) && !/companion consensus papers/.test(rd));
  ok('README: the pain rating is number entry, as its panel says', !/and the 0-10 pain rating/.test(rd) && /PROMIS pain intensity \(0-10\), plus the licensed/.test(rd) && /item wording is not reproduced/.test(read('scores.html').split('id="p_promispain"')[1].slice(0, 600)));
  // LICENSE (appendix) and package.json say version 3 or any later version.
  const spdx = JSON.parse(read('package.json')).license;
  ok('licence name is the same in LICENSE, package.json, CITATION.cff, the SBOM and the documents', spdx === 'AGPL-3.0-or-later' && /either version 3 of the License, or\s+\(at your option\) any later version/.test(read('LICENSE')) && /license: AGPL-3\.0-or-later/.test(read('CITATION.cff')) && /\(AGPL-3\.0-or-later\)/.test(rd) && !/AGPL-3\.0(?!-or-later)/.test(rd + lic + tp), (rd + lic + tp).match(/.{30}AGPL-3\.0(?!-or-later).{10}/));
  ok('LICENSES: MSSS row names both embedded matrices and their sources', /\| MSSS \| Original matrix: Roxburgh RH et al\. Neurology 2005;64\(7\):1144-51; updated global matrix: Manouchehrinia A et al\. Mult Scler 2017;23\(14\):1938-46\. Both as distributed in the R package ms\.sev 1\.0\.4/.test(lic) && /GLOBAL_MSSS_ORIG/.test(read('scores.html')));
  ok('LICENSES: RAND terms claimed only for the two scales RAND lists (MHI, Social Support Survey)', /\| Free NMSS manual; MHI-18 and MOS-SSS also free for non-commercial use \(RAND\)/.test(lic) && !/PES, MHI-18 and MOS-SSS also free/.test(lic));
  ok('LICENSES: Criteria Checker rows carry the listed sources', /Deisenhammer F et al\. EBioMedicine 2025;120:105905/.test(lic) && /Hegen H et al\. Mult Scler 2023;29\(2\):169-181 \(cut-off 6\.1; CC BY-NC 4\.0\)/.test(lic));
  // The scanner's embedded model: listed with what is known, and the hash matches the page.
  const m = (read('index.html').match(/MODEL_B64\s*=\s*["']([A-Za-z0-9+/=]+)["']/) || [])[1] || '';
  const bytes = Buffer.from(m, 'base64'); const sha = require('crypto').createHash('sha256').update(bytes).digest('hex');
  const sbom = JSON.parse(read('sbom.cdx.json')); const mc = sbom.components.find(c => c.type === 'machine-learning-model');
  ok('embedded scanner model is listed in THIRD_PARTY_NOTICES.md with its size and hash', bytes.length > 0 && tp.includes(sha) && tp.includes(bytes.length.toLocaleString('en-US') + ' bytes') && /kensanata\/numbers/.test(tp) && /CC0 1\.0/.test(tp) && fs.existsSync(path.join(__dirname, '..', 'tools/digit-model/train_digit_model.py')), sha.slice(0, 12) + ' ' + bytes.length);
  ok('embedded scanner model is an SBOM component with the same hash', mc && mc.hashes[0].content === sha && /CC0 1\.0/.test(mc.description) && sbom.metadata.component.licenses[0].license.id === spdx);
}

// ---- Developer notes (code-quality.md minor 13, 14): statements that no longer matched the repository ----
{
  const dev = read('DEVELOPER.md'), tr = read('tests/README.md');
  const listed = (dev.match(/```\n([\s\S]*?)```/) || ['', ''])[1].split('\n').filter(l => /^\S/.test(l)).map(l => l.split(/\s{2,}/)[0]).join(', ').split(/,\s*/).filter(Boolean);
  const missing = listed.filter(n => !fs.existsSync(path.join(root, n.replace(/\/$/, ''))));
  ok('DEVELOPER.md: every file in the file list exists', listed.length >= 15 && missing.length === 0, missing.join(', '));
  ok('DEVELOPER.md: no ocr2.js file entry, no Codes/ folder, lists the notice files', !/^ocr2\.js\s/m.test(dev) && !/Codes\//.test(dev) && /^404\.html\s/m.test(dev) && /THIRD_PARTY_NOTICES\.md/.test(dev) && /LICENSES-INSTRUMENTS\.md/.test(dev) && /sbom\.cdx\.json/.test(dev));
  ok('DEVELOPER.md: Criteria Checker labels as on the page', /typical lesions in fewer than 2 regions/.test(dev) && !/non-specific incidental lesions"/.test(dev) && html.includes('"Criteria not met: typical lesions in fewer than 2 regions"'));
  const V40_SUITES = ['engine', 'v29', 'scorehub', 'convert', 'promis', 'norms', 'v33_scorehub', 'v34_scorehub', 'v36_scorehub', 'mcdonald', 'disclaimer', 'checkmyms', 'edss_record', 'fscalc', 'v37', 'v37_2_audit', 'v37_2_engine_monotone', 'v38_newtools', 'v39_home', 'v40_design', 'review_v39', 'review_v40_deep_mcd'].map(n => n + '.test.js');
  ok('tests/README.md: no stale counts or folder; the v40 suites and this file are described', !/64-case|all 29 tools|Codes\//.test(tr) && V40_SUITES.every(n => tr.includes(n) && fs.existsSync(path.join(__dirname, n))), V40_SUITES.filter(n => !tr.includes(n)).join(' '));
}

// ---- 404 page (code-quality.md minor 20): same content security policy as the Criteria Checker ----
{
  const nf = read('404.html');
  const csp = s => (s.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/) || [])[1] || '';
  ok('404.html has a CSP meta tag, placed before its first script', csp(nf).length > 0 && nf.indexOf('Content-Security-Policy') < nf.indexOf('<script'), csp(nf).slice(0, 40));
  ok('404.html CSP is the Criteria Checker policy (no remote origin, no eval)', csp(nf) === csp(html) && /base-uri 'self'/.test(csp(nf)) && !/https?:|unsafe-eval/.test(csp(nf)));
}

{
  const lic = read('LICENSES-INSTRUMENTS.md');
  ok('LICENSES: the PROMIS row carries the trademark line it names (copyright.md m8)', /\| PROMIS-29 v2\.1, PROMIS Cognitive Function 4a, PROMIS pain intensity \| HealthMeasures \/ PROMIS Health Organization\. PROMIS is a registered trademark of the U\.S\. Department of Health and Human Services \|/.test(lic));
}

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) console.log(`  ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.ok || !c.info ? '' : '  [' + c.info + ']'}`);
  const f = cases.filter(c => !c.ok).length;
  console.log(`\nDeep review v40 (Criteria Checker and documents): ${cases.length - f}/${cases.length} checks passed`);
  process.exit(f ? 1 : 0);
}
