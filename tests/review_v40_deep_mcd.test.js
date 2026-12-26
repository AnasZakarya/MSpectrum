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

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) console.log(`  ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.ok || !c.info ? '' : '  [' + c.info + ']'}`);
  const f = cases.filter(c => !c.ok).length;
  console.log(`\nDeep review v40 (Criteria Checker and documents): ${cases.length - f}/${cases.length} checks passed`);
  process.exit(f ? 1 : 0);
}
