// Regression checks for the fixes made after the v40 deep review (index.html and edss_calc.py).
const fs = require('fs'); const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const idx = read('index.html');
const { loadEngine } = require('./load_engine');
const E = loadEngine();
const cases = [];
function ok(name, cond, info) { cases.push({ name, ok: !!cond, info: info == null ? '' : String(info) }); }
// Cut one top-level function (or a { } / [ ] literal that follows `head`) out of the page.
function cut(src, head, open, close) { open = open || '{'; close = close || '}'; const a = src.indexOf(head); if (a < 0) return ''; let d = 0, i = src.indexOf(open, a + head.length - 1);
  for (; i < src.length; i++) { if (src[i] === open) d++; else if (src[i] === close && --d === 0) return src.slice(a, i + 1); } return ''; }
// Run the Python twin on a JSON value; returns null when python is not installed.
function py(code, arg) {
  for (const exe of ['python3', 'python']) {
    try { return JSON.parse(execFileSync(exe, ['-c', 'import sys, json\nsys.path.insert(0, sys.argv[1])\nimport edss_calc as P\narg = json.loads(sys.stdin.read())\n' + code, root], { encoding: 'utf8', input: JSON.stringify(arg), maxBuffer: 64 * 1024 * 1024 })); }
    catch (e) { if (e.code === 'ENOENT') continue; throw e; }
  }
  return null;
}
// The guided form definitions and the helpers that read them (no page needed).
const CARDS_SRC = idx.slice(idx.indexOf('const SNELLEN_OPTS = '), idx.indexOf('const CARDS = {')) + cut(idx, 'const CARDS = {') + ';';
const FIELD_HELPERS = CARDS_SRC + cut(idx, 'function v31FieldOptions()') + ';' + cut(idx, 'function _ptLabel(id)') + ';' + cut(idx, 'function edssInputProblems(inp)') + ';';

// ---------------------------------------------------------------------------------------------
// 1. Visual acuity: one reader for the engine, the Sheet Scanner and the Batch scorer.
// An entry outside the 15 listed values (20/125, 6/60, 0,5, cf) used to be scored as normal.
// ---------------------------------------------------------------------------------------------
{
  const listed = { '20/20': 0, '20/25': 1, '20/30': 2, '20/40': 2, '20/50': 2, '20/60': 3, '20/70': 3, '20/80': 3, '20/100': 4, '20/200': 4, '20/400': 5, CF: 5, HM: 5, LP: 5, NLP: 5 };
  ok('acuity: the 15 listed values keep their grade', Object.keys(listed).every(k => E.snellenToScore(k) === listed[k]));
  const more = { '20/32': 2, '20/63': 3, '20/125': 4, '20/160': 4, '20/800': 5, '20/ 200': 4, '20 / 40': 2, '20/29': 1, '20/59': 2, '20/99': 3, '20/201': 5, '20/15': 0,
    '6/6': 0, '6/7.5': 1, '6/7,5': 1, '6/9': 2, '6/12': 2, '6/18': 3, '6/24': 3, '6/36': 4, '6/60': 4, '3/60': 5,
    '1.0': 0, '1': 0, '0.8': 1, '0,8': 1, '0.67': 2, '0.5': 2, '0,5': 2, '0.33': 3, '0.2': 4, '0.1': 4, '0,1': 4, '0.05': 5, '.5': 2,
    cf: 5, hm: 5, lp: 5, nlp: 5, ' Cf ': 5 };
  const wrong = Object.keys(more).filter(k => E.snellenToScore(k) !== more[k]);
  ok('acuity: fractions (20 ft, 6 m), decimals (point or comma) and letter codes are graded by range', wrong.length === 0, wrong.map(k => k + '=' + E.snellenToScore(k)).join(' '));
  const unread = ['20/4?', '20/?', 'FC', 'abc', '0', '20', '20/0', '0/20', '/40', '20/', '2040', '-0.5', '20/40-1', 'true'];
  ok('acuity: text that cannot be read gives null, never 0', unread.every(k => E.snellenToScore(k) === null), unread.filter(k => E.snellenToScore(k) !== null).join(' '));
  ok('acuity: nothing entered is 0', [null, undefined, '', '  ', '-'].every(k => E.snellenToScore(k) === 0));
  const r = E.calculateFullEDSS({ v_va_od: '20/125', v_va_os: '20/20' });
  ok('engine: worse eye 20/125 is Visual FS 4 (converted 3), EDSS 3.0', r.visual_fs === 4 && r.visual_fs_conv === 3 && r.edss_step === 3 && r.visual_acuity_unread.length === 0, JSON.stringify([r.visual_fs, r.edss_step]));
  const u = E.calculateFullEDSS({ v_va_od: 'FC', v_va_os: '0.5' });
  ok('engine: an unreadable acuity is reported in visual_acuity_unread', JSON.stringify(u.visual_acuity_unread) === '["v_va_od"]' && u.visual_fs === 2);
  // Python twin: same grade for every entry above, and the same report.
  const all = Object.keys(listed).concat(Object.keys(more), unread, ['', '-', '  ']);
  const p = py('print(json.dumps([[P.snellen_to_score(a) for a in arg], P.calculate_full_edss({"v_va_od": "FC", "v_va_os": "0.5"})["visual_acuity_unread"], P.calculate_full_edss({"v_va_od": "20/125"})["edss_step"]]))', all);
  if (p) {
    const diff = all.filter((a, i) => p[0][i] !== E.snellenToScore(a));
    ok('acuity: edss_calc.py gives the same grade as the page for every entry', diff.length === 0, diff.join(' '));
    ok('acuity: edss_calc.py reports the unreadable entry and scores 20/125 as EDSS 3.0', JSON.stringify(p[1]) === '["v_va_od"]' && p[2] === 3);
  }
  // Consistency check reports it.
  const chk = new Function('escHtml', '_ptLabel', '_duringRelapse', 'RELAPSE_EXAM_NOTE', cut(idx, 'function runConsistencyCheck(inp, r)') + '; return runConsistencyCheck;')(s => String(s).replace(/</g, '&lt;'), id => id, E._duringRelapse, E.RELAPSE_EXAM_NOTE);
  const inp = { v_va_od: '20/4?' }, iss = chk(inp, E.calculateFullEDSS(inp));
  ok('consistency check: an unreadable acuity is an error', iss.some(x => x.sev === 'error' && x.tab === 'visual' && /could not be read and is not scored/.test(x.msg)));
  ok('consistency check: a readable acuity gives no such error', !chk({ v_va_od: '6/60' }, E.calculateFullEDSS({ v_va_od: '6/60' })).some(x => /could not be read/.test(x.msg)));
}

// ---------------------------------------------------------------------------------------------
// Batch scorer: unreadable acuity, out-of-range grades and unknown walking aids are reported per row.
// ---------------------------------------------------------------------------------------------
const BATCH = new Function('calculateFullEDSS', 'snellenToScore', 'runConsistencyCheck', 'v31Severity', 'v31Change', 'ENGINE_VERSION', 'EDSS_SOURCE', '_csvNoFormula',
  FIELD_HELPERS + cut(idx, 'function buildFlatRecord()') + ';' + cut(idx, 'function v31ExportAliasMap()') + ';' + cut(idx, 'function _csvCell(v)') + ';' + cut(idx, 'function _v31ParseCSV(text)') + ';'
  + cut(idx, 'const V31_BATCH_EXTRA = {') + ';' + cut(idx, 'function v31ScoreBatch(text)') + '; return { v31ScoreBatch, _v31ParseCSV, v31BatchTemplate: typeof v31BatchTemplate === "function" ? v31BatchTemplate : null, buildFlatRecord, v31ExportAliasMap };')(
  E.calculateFullEDSS, E.snellenToScore, () => [], () => ({}), () => null, 'v', 'src', v => String(v == null ? '' : v));
const batchRows = csv => { const res = BATCH.v31ScoreBatch(csv); const lines = BATCH._v31ParseCSV(res.csv); return { res, lines, row: i => { const o = {}; lines[0].forEach((h, j) => o[h] = lines[i][j]); return o; } }; };
{
  const b = batchRows('record_id,v_va_od,v_va_os,b_nys,m_ment,amb_assistance_type,amb_distance_reported\nA,20/125,20/20,,,,\nB,6/60,0.1,,,,\nC,cf,hm,,,,\nD,FC,,,,,\nE,,,9,,,\nF,,,,9,,\nG,,,,,rollator,100\nH,,,,,none,-100\nI,,,,,none,300 m\nJ,,,3,5,unilateral,40');
  ok('batch: 20/125 with a normal second eye is Visual FS 4, EDSS 3.0', b.row(1).fs_visual_raw === '4' && b.row(1).edss === '3.0', JSON.stringify(b.lines[1].slice(0, 4)));
  ok('batch: 6/60 and 0.1 are Visual FS 4 in both eyes (raw 5 with the better-eye rule)', b.row(2).fs_visual_raw === '5', b.row(2).fs_visual_raw);
  ok('batch: lower-case cf / hm are read', b.row(3).fs_visual_raw === '6');
  ok('batch: an unreadable acuity gives an ERROR row with the text', /^ERROR: not scored\. Visual acuity OD "FC" could not be read/.test(b.lines[4][1]), b.lines[4][1]);
  ok('batch: a grade outside its range gives an ERROR row', /^ERROR: not scored\. Brainstem nys = 9 is not a valid value \(allowed: 0 to 3\)/.test(b.lines[5][1]) && /^ERROR: not scored\. Cerebral ment = 9/.test(b.lines[6][1]), b.lines[5][1]);
  ok('batch: an unknown walking aid, a negative distance and a distance with text are not scored', /^ERROR: not scored\. amb_assistance = rollator/.test(b.lines[7][1]) && /^ERROR: not scored\. Walking distance "-100"/.test(b.lines[8][1]) && /^ERROR: not scored\. Walking distance "300 m"/.test(b.lines[9][1]), [b.lines[7][1], b.lines[8][1], b.lines[9][1]].join(' / '));
  ok('batch: a valid row is scored as before and the rejected rows are counted', b.row(10).edss === '6.5' && b.row(10).fs_brainstem === '3' && b.res.rejected === 6 && b.res.n === 10, b.row(10).edss + ' ' + b.res.rejected);
}

// ---------------------------------------------------------------------------------------------
// 2. Sheet Scanner: typed values. The review sheet is read through scSheetToEngineInputs().
// Text that is not understood is flagged and nothing is scored until it is corrected.
// ---------------------------------------------------------------------------------------------
function sheet(values) {
  const els = {};
  const mk = id => els[id] || (els[id] = { id, value: values[id] == null ? '' : String(values[id]), textContent: '', innerHTML: '', style: {}, checked: false, attrs: {}, cls: new Set(),
    classList: { add(c) { els[id].cls.add(c); }, remove() { for (const c of arguments) els[id].cls.delete(c); }, contains(c) { return els[id].cls.has(c); } },
    setAttribute(k, v) { els[id].attrs[k] = v; }, removeAttribute(k) { delete els[id].attrs[k]; } });
  const document = { getElementById: mk, querySelectorAll: () => Object.values(els).filter(e => e.cls.has('sc-entry-invalid')), querySelector: () => null };
  const src = idx.slice(idx.indexOf('function _scAssistFromText'), idx.indexOf('function calculateEDSS()'));
  const api = new Function('document', 'calculateFullEDSS', 'calcAmbulationScore', 'snellenToScore', 'escHtml', FIELD_HELPERS + src + ';' + cut(idx, 'function scRunFlags(fs, edss, ambScore)')
    + '; return { inputs: scSheetToEngineInputs, issues: () => SC_SHEET_ISSUES, calc: calculateSectionScores, amb: scAmbSync, assist: _scAssistFromText, normal: _scAssistIsNormal, flags: scRunFlags };')(
    document, E.calculateFullEDSS, E.calcAmbulationScore, E.snellenToScore, v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'));
  return { api, els, el: mk };
}
const scan = values => { const s = sheet(values); const inp = s.api.inputs(); return { inp, issues: s.api.issues(), r: E.calculateFullEDSS(inp) }; };
{
  // Acuity boxes
  for (const [t, fs] of [['20/125', 4], ['20/160', 4], ['20/800', 5], ['6/60', 4], ['20/32', 2], ['20/63', 3], ['20/ 200', 4], ['0,1', 4], ['0,5', 2], ['0.8', 1], ['0,8', 1], ['cf', 5]]) {
    const s = scan({ 'v-acuity-od': t });
    ok('scanner acuity "' + t + '" is Visual FS ' + fs, s.issues.length === 0 && s.r.visual_fs === fs, s.r.visual_fs + ' ' + JSON.stringify(s.issues));
  }
  for (const t of ['FC', '0', '20/?', '2040']) {
    const s = scan({ 'v-acuity-os': t });
    ok('scanner acuity "' + t + '" is flagged on its box and not scored', s.issues.length === 1 && s.issues[0].id === 'v-acuity-os' && /could not be read/.test(s.issues[0].msg), JSON.stringify(s.issues));
  }
  // Assistance text
  const A = sheet({}).api;
  const want = { rollator: 'bilateral', stick: 'unilateral', 'one stick': 'unilateral', '2 sticks': 'bilateral', 'walking frame': 'bilateral', 'another person': 'bilateral', 'wheel chair': 'wheelchair_indep',
    crutches: 'bilateral', 'two crutches': 'bilateral', crutch: 'unilateral', cane: 'unilateral', none: 'none', 'no aid': 'none', unaided: 'none', 'none - unaided but restricted (distance sets the score)': 'none',
    'none - unrestricted (normal)': 'none', unrestricted: 'none', normal: 'none', 'unilateral (cane/crutch)': 'unilateral', 'bilateral (walker/two canes)': 'bilateral', 'wheelchair (independent)': 'wheelchair_indep',
    'wheelchair (with help)': 'wheelchair_help', bedbound: 'bedbound', scooter: null, '3': null, 'abnormal gait': null, 'not normal': null, 'no wheelchair': null, xyz: null };
  const badA = Object.keys(want).filter(k => A.assist(k) !== want[k]);
  ok('scanner assistance: aids are mapped, unknown text gives null (not "no aid")', badA.length === 0, badA.map(k => k + '=' + A.assist(k)).join(' | '));
  ok('scanner assistance: "normal" / "unrestricted" count only as the whole answer', A.normal('normal') && A.normal('Unrestricted') && A.normal('None - unrestricted (normal)') && !A.normal('abnormal gait') && !A.normal('not normal') && !A.normal('normal with cane') && !A.normal('unrestricted with stick'));
  const roll = scan({ 'amb-assistance-text': 'scooter', 'amb-meters-reported': '100' });
  ok('scanner: assistance that is not understood is flagged and not sent to the engine as "none"', roll.issues.length === 1 && roll.issues[0].id === 'amb-assistance-text' && roll.inp.amb_assistance === undefined, JSON.stringify(roll.issues));
  const rol2 = scan({ 'amb-assistance-text': 'rollator', 'amb-meters-reported': '100' });
  ok('scanner: rollator for 100 m is Ambulation Score 9 (EDSS 6.5), not 4 (5.5)', rol2.issues.length === 0 && rol2.r.ambulation_score === 9 && rol2.r.edss_step === 6.5, rol2.r.ambulation_score);
  const abn = scan({ 'amb-assistance-text': 'abnormal gait', 'amb-meters-reported': '100' });
  ok('scanner: "abnormal gait" is not "walks fully normally"', abn.inp.amb_is_normal === false && abn.issues.length === 1);
  // Distances
  for (const [t, as] of [['300', 2], ['300 m', 2], ['300m', 2], ['120 metres', 4], ['99.5', 5]]) {
    const s = scan({ 'amb-meters-reported': t });
    ok('scanner distance "' + t + '" is read as a number (AS ' + as + ')', s.issues.length === 0 && s.r.ambulation_score === as && typeof s.inp.amb_distance_reported === 'number', s.r.ambulation_score + ' ' + JSON.stringify(s.issues));
  }
  for (const t of ['-100', '>500', '~200', 'far', '1,000']) {
    const s = scan({ 'amb-meters-actual': t });
    ok('scanner distance "' + t + '" is flagged, not scored', s.issues.length === 1 && s.issues[0].id === 'amb-meters-actual' && s.inp.amb_distance_measured === undefined, JSON.stringify(s.issues));
  }
  // The small Ambulation Score box and the engine read the same number.
  { const s = sheet({ 'amb-meters-reported': '300 m' }); s.api.amb(); s.api.calc(); ok('scanner: the Ambulation Score box and the engine agree for "300 m"', String(s.els['sc-amb-score-display'].value) === '2' && String(s.els['syn-ambulation'].value) === '2', s.els['sc-amb-score-display'].value + ' / ' + s.els['syn-ambulation'].value); }
  { const s = sheet({ 'amb-meters-reported': '>500' }); s.api.amb(); s.api.calc(); ok('scanner: no Ambulation Score while the distance cannot be read', s.els['sc-amb-score-display'].value === '-' && s.els['syn-ambulation'].value === ''); }
  // Grades outside the range of the item
  for (const [id, t, re] of [['cb-mentation', '9', /Cerebral ment = 9/], ['b-eom', '7', /Brainstem eom = 7/], ['bb-hesitancy', '44', /hes = 44/], ['s-sup-ue-r', '9', /sup ue R = 9/], ['b-nystagmus', '8', /nys = 8/], ['p-str-biceps-l', '6', /Strength biceps L = 6/], ['c-romberg', '2.5', /not a grade/], ['b-facial', 'abc', /not a grade/], ['p-ref-cut-l', '5', /cutaneous = 5/]]) {
    const s = scan({ [id]: t });
    ok('scanner: ' + id + ' "' + t + '" is flagged on its box', s.issues.length === 1 && s.issues[0].id === id && re.test(s.issues[0].msg), JSON.stringify(s.issues));
  }
  ok('scanner: valid top grades are accepted (dysarthria 5, superficial sensation 5, mentation 5, strength 0)', scan({ 'b-dysarthria': '5', 's-sup-le-l': '5', 'cb-mentation': '5', 'p-str-dorsi-r': '0' }).issues.length === 0);
  // P / T: recorded, not counted (sheet footnote). X keeps the grade.
  const pt = scan({ 'p-str-hipflex-r': '3P', 'b-facial': '3T', 'c-tremor-ue-r': '2X', 'c-gait-ataxia': 'X', 's-vib-le-r': '2 p' });
  ok('scanner: a value with P or T is not counted; a grade with X is', pt.issues.length === 0 && pt.inp.p_str_hipflex_R === undefined && pt.inp.b_face === undefined && pt.inp.s_vib_le_R === undefined && pt.inp.c_tremor_ue_R === 2 && pt.inp.c_gait_ataxia === undefined
    && pt.r.pyramidal_fs === 0 && pt.r.brainstem_fs === 0 && pt.r.cerebellar_fs === 2, JSON.stringify([pt.inp, pt.issues]));
  ok('scanner: the same values without P / T are counted', (() => { const s = scan({ 'p-str-hipflex-r': '3', 'b-facial': '3' }); return s.r.pyramidal_fs === 3 && s.r.brainstem_fs === 3 && s.r.edss_step === 3.5; })());
  // No FS and no EDSS on the sheet while an entry cannot be read; scores come back when it is corrected.
  {
    const s = sheet({ 'b-facial': '3', 'cb-mentation': '9' });
    s.api.calc();
    ok('scanner: with an invalid entry the sheet shows no FS and no EDSS, and the box is marked', s.els['fs-brainstem'].value === '' && s.els['edss-step-val'].value === '' && s.els['sc-res-edss'].textContent === '-' && s.els['cb-mentation'].cls.has('sc-entry-invalid') && s.els['cb-mentation'].attrs['aria-invalid'] === 'true'
      && /No score yet/.test(s.els['sc-entry-issues'].innerHTML) && s.els['sc-entry-issues'].style.display === '', JSON.stringify([s.els['fs-brainstem'].value, s.els['sc-res-edss'].textContent]));
    ok('scanner: the problem is listed with a jump to its box', s.api.flags([0, 0, 0, 0, 0, 0, 0], '-', 0).some(f => f.targetId === 'cb-mentation' && /Entry not scored/.test(f.title)));
    s.els['cb-mentation'].value = '2'; s.api.calc();
    ok('scanner: after the correction the scores are shown and the mark is gone', String(s.els['fs-brainstem'].value) === '3' && s.els['sc-res-edss'].textContent === '3.5' && !s.els['cb-mentation'].cls.has('sc-entry-invalid') && s.els['sc-entry-issues'].style.display === 'none' && s.els['sc-entry-issues'].innerHTML === '', s.els['sc-res-edss'].textContent);
  }
  { const s = sheet({ 'v-acuity-od': '<img src=x onerror=1>' }); s.api.calc(); ok('scanner: the typed text is escaped in the message', !/<img/.test(s.els['sc-entry-issues'].innerHTML) && /&lt;img/.test(s.els['sc-entry-issues'].innerHTML)); }
  ok('scanner: the export stops while entries cannot be read', /function scExportSheet\(\)\{[\s\S]{0,400}if\(SC_SHEET_ISSUES\.length\)\{ alert\(/.test(idx));
  ok('scanner: scCalculate shows no score while entries cannot be read', /if \(SC_SHEET_ISSUES\.length\) _r = null;/.test(idx));
}

// The reader's value list per box: dysarthria, dysphagia and superficial sensation go to 5, so a 5 on paper must be readable.
{
  const ruleFor = new Function(cut(idx, 'function ruleFor(z)') + '; return ruleFor;')();
  ok('OCR value lists: dysarthria, dysphagia and superficial sensation accept 5', ['b_dysarth', 'b_dysphag', 's_sup_ue_R', 's_sup_trunk_L', 's_sup_le_R'].every(id => ruleFor({ id }).wl === '012345'));
  ok('OCR value lists: the other brainstem and sensory boxes are unchanged', ['b_eom', 'b_nys', 'b_face', 's_vib_ue_R', 's_pos_le_L'].every(id => ruleFor({ id }).wl === '01234'));
}

// ---------------------------------------------------------------------------------------------
// 3. P / T markers ("not due to MS") are saved, loaded and written to the JSON export.
// ---------------------------------------------------------------------------------------------
// A guided exam in memory: FORM_STATE holds what the form holds (strings and booleans), PT_FLAGS the markers.
function page(form, pt) {
  return new Function('calculateFullEDSS', 'snellenToScore', 'ENGINE_VERSION', 'EDSS_SOURCE', 'todayLocalISO', 'v31Severity', 'v31Change', 'window', 'AS_LABEL', '_firstVal', '_duringRelapse', 'RELAPSE_EXAM_NOTE', 'edssNoEntryNotes', 'runConsistencyCheck',
    'var FORM_STATE = ' + JSON.stringify(form || {}) + ', PT_FLAGS = ' + JSON.stringify(pt || {}) + '; function captureState() { return {}; }'
    + FIELD_HELPERS + ['function examStarted(inputs)', 'function readForm()', 'function buildFlatRecord()', 'function _packSavedExam(form, pt)', 'function _unpackSavedExam(raw)', 'function _examFieldTypes()', 'function _cleanSavedForm(form, inForm)', 'function buildExportJSON()',
      'function _csvNoFormula(v)', 'function objToCSV(obj)', 'function v31ExportAliasMap()', 'function _csvCell(v)', 'function _v31ParseCSV(text)', 'function v31ScoreBatch(text)', 'function v31BatchTemplate()', 'function _v31Inputs()', 'function v31BuildEMRNote()'].map(h => cut(idx, h)).join(';')
    + ';' + cut(idx, 'const V31_BATCH_EXTRA = {') + '; return { buildFlatRecord, buildExportJSON, objToCSV, v31ScoreBatch, v31BatchTemplate, v31ExportAliasMap, _v31ParseCSV, _packSavedExam, _unpackSavedExam, _cleanSavedForm, _examFieldTypes, v31BuildEMRNote, readForm, v31FieldOptions };')(
    E.calculateFullEDSS, E.snellenToScore, E.ENGINE_VERSION, E.EDSS_SOURCE, () => '2026-12-26', () => ({}), () => null, {}, E.AS_LABEL, (...v) => v.find(x => x !== undefined && x !== null && x !== ''), E._duringRelapse, E.RELAPSE_EXAM_NOTE, E.edssNoEntryNotes, () => []);
}
{
  const P = page();
  const form = { p_str_hipflex_R: '3', b_face: '3', pt_id: 'A1' }, pt = { p_str_hipflex_R: 'P', b_face: 'T' };
  const saved = JSON.parse(JSON.stringify(P._packSavedExam(form, pt)));
  ok('save: the stored exam holds the answers and the P / T markers', JSON.stringify(saved) === JSON.stringify({ form, pt }));
  const back = P._unpackSavedExam(saved);
  ok('load: answers and markers come back', JSON.stringify(back) === JSON.stringify({ form, pt }));
  const score = u => { const c = Object.assign({}, u.form); Object.keys(u.pt).forEach(k => delete c[k]); Object.keys(c).forEach(k => { if (/^\d+$/.test(c[k])) c[k] = Number(c[k]); }); return E.calculateFullEDSS(c).edss_step; };
  ok('load: the reloaded exam scores as it was saved (excluded findings stay excluded)', score(back) === 0 && score({ form, pt: {} }) === 3.5);
  const old = P._unpackSavedExam({ p_str_hipflex_R: '3', pt_id: 'A1' });
  ok('load: an exam saved by an earlier version (answers only) still loads, with no markers', JSON.stringify(old) === JSON.stringify({ form: { p_str_hipflex_R: '3', pt_id: 'A1' }, pt: {} }));
  ok('load: markers for a field that is not in the exam, or with another value than P / T, are dropped', JSON.stringify(P._unpackSavedExam({ form: { b_face: '2' }, pt: { b_face: 'X', b_nys: 'P', c_head: '<b>' } }).pt) === '{}');
  ok('load: a broken stored value gives an empty exam, not an exception', JSON.stringify([P._unpackSavedExam(null), P._unpackSavedExam('x'), P._unpackSavedExam([1])]) === JSON.stringify([{ form: {}, pt: {} }, { form: {}, pt: {} }, { form: {}, pt: {} }]));
  ok('Save and Load use the two functions', /localStorage\.setItem\(STORAGE_KEY, JSON\.stringify\(_packSavedExam\(FORM_STATE, /.test(idx) && /let _saved = _unpackSavedExam\(FORM_STATE\);[\s\S]{0,400}?FORM_STATE = _saved\.form;/.test(idx) && /PT_FLAGS = _saved\.pt;/.test(idx));
  // JSON export
  const J = page({ p_str_hipflex_R: '3', b_face: '3', p_plantar_L: '1', amb_assistance: 'none', amb_distance_reported: '600', pt_id: 'A1' }, { b_face: 'T' }).buildExportJSON();
  ok('JSON export: inputs, P / T list, result, engine version and source line', J.inputs.p_str_hipflex_R === '3' && JSON.stringify(J.excluded_pt_flags) === '{"b_face":"T"}' && J.result.edss_final === '3.0' && J.result.fs_pyramidal === 3 && J.result.fs_brainstem === 0
    && J.result.ambulation_score === 1 && J.result.ambulation_source === 'auto' && J.engine_version === E.ENGINE_VERSION && J.edss_source === E.EDSS_SOURCE && /^MSpectrum-v/.test(J.tool_version) && !!J.export_timestamp, JSON.stringify(J.result));
  ok('JSON export button writes that object', /const data = JSON\.stringify\(buildExportJSON\(\), null, 2\);/.test(idx));
}

// ---------------------------------------------------------------------------------------------
// 4. EMR note: provisional wording when walking was not entered; systems with no entry are named.
// ---------------------------------------------------------------------------------------------
{
  const noWalk = page({ p_str_hipflex_R: '3', p_str_hipflex_L: '5' }).v31BuildEMRNote();
  ok('EMR note: walking not entered gives a provisional EDSS and no "AS 0 (unrestricted walking)"', /^EDSS 3\.0 provisional, walking not entered \(exam /.test(noWalk) && /\nAmbulation: not entered\. The step assumes unrestricted walking \(AS 0\) and is provisional/.test(noWalk) && !/Ambulation: AS 0/.test(noWalk), noWalk.slice(0, 200));
  ok('EMR note: systems with no entry are named', /\nNot entered, counted as normal \(FS 0\): Visual, Brainstem, Cerebellar, Sensory, Bowel\/Bladder, Cerebral\./.test(noWalk), noWalk);
  const walk = page({ p_str_hipflex_R: '3', p_str_hipflex_L: '5', amb_assistance: 'none', amb_distance_reported: '600' }).v31BuildEMRNote();
  ok('EMR note: with walking entered the first line and the ambulation line are as before', /^EDSS 3\.0 \(exam [^;]+; Kurtzke EDSS with published standardized scoring rules\)\n/.test(walk) && /\nAmbulation: AS 1 \(.+\); 600 m\.\n/.test(walk), walk.slice(0, 260));
  const full = { v_va_od: '20/20', b_eom: '0', p_str_hipflex_R: '3', c_head: '0', s_lhermitte: '0', bb_hes: '0', m_ment: '0', a_score: '0' };
  ok('EMR note: no "not entered" line when every system has an entry', !/Not entered/.test(page(full).v31BuildEMRNote()) && /Ambulation: AS 0 \(/.test(page(full).v31BuildEMRNote()));
}

// ---------------------------------------------------------------------------------------------
// 5. CSV export: every scored input is a column, so the site's own Batch scorer reproduces the EDSS.
// ---------------------------------------------------------------------------------------------
{
  const roundTrip = (form, pt) => { const P = page(form, pt); const rec = P.buildFlatRecord(); const out = P._v31ParseCSV(P.v31ScoreBatch(P.objToCSV(rec)).csv); const row = {}; out[0].forEach((h, j) => row[h] = out[1][j]); return { rec, row }; };
  const pl = roundTrip({ p_plantar_R: '2', a_score: '0' });
  ok('CSV: an exam with only an extensor plantar response exports the plantar column (Pyramidal 1, EDSS 1.0)', pl.rec.p_plantar_r === '2' && pl.rec.fs_pyramidal === 1 && pl.rec.edss_final === '1.0');
  ok('CSV: that row re-scored by the Batch scorer gives Pyramidal 1, EDSS 1.0 (was 0 and 0.0)', pl.row.fs_pyramidal === '1' && pl.row.edss === '1.0', JSON.stringify(pl.row).slice(0, 160));
  for (const [name, form, col] of [['disc pallor', { v_pallor_os: '1', a_score: '0' }, 'v_pallor_os'], ['a brisk reflex', { p_refl_knee_L: '4', a_score: '0' }, 'p_refl_knee_l'], ['absent abdominal reflex', { p_cutaneous: '2', a_score: '0' }, 'p_cutaneous']]) {
    const t = roundTrip(form);
    ok('CSV: ' + name + ' alone is exported and re-scored to the same EDSS', t.rec[col] !== '' && t.rec.edss_final === '1.0' && t.row.edss === '1.0', t.rec.edss_final + ' / ' + t.row.edss);
  }
  const nrm = roundTrip({ amb_is_normal: true, amb_distance_reported: '600', b_nys: '1' });
  ok('CSV: "walks fully normally" is exported', nrm.rec.amb_is_normal === true && nrm.rec.ambulation_score === 0 && nrm.row.edss === nrm.rec.edss_final);
  // Random guided exams: the exported row, scored by the Batch scorer, gives the same EDSS and FS.
  const P0 = page(); const opts = P0.v31FieldOptions();
  let seed = 20261226; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const scoredIds = Object.keys(opts).filter(k => /^(v_|b_|p_|c_|s_|bb_|m_)/.test(k));
  let bad = [], n = 0;
  for (let i = 0; i < 400; i++) {
    const form = {}, pt = {};
    for (const id of scoredIds) if (rnd() < 0.25) form[id] = String(pick(opts[id]).v);
    for (const m of E.MUSCLE_KEYS) for (const sd of ['R', 'L']) if (rnd() < 0.3) form['p_str_' + m + '_' + sd] = String(pick([5, 5, 4, 3, 2, 1, 0]));
    if (rnd() < 0.15) form.m_fat_excl = true;
    if (rnd() < 0.1) form.c_x_marker = true;
    const w = rnd();
    if (w < 0.2) form.a_score = String(Math.floor(rnd() * 16));
    else if (w < 0.9) { if (rnd() < 0.8) form.amb_assistance = pick(opts.amb_assistance).v; if (rnd() < 0.7) form.amb_distance_reported = String(pick([3, 20, 49, 50, 100, 119, 120, 250, 300, 499, 500, 800])); if (rnd() < 0.2) form.amb_distance_measured = String(pick([40, 150, 600])); if (rnd() < 0.2) form.amb_is_normal = true; }
    for (const id of Object.keys(form)) if (/^(v_|b_|p_|c_|s_|bb_|m_)/.test(id) && typeof form[id] === 'string' && form[id] !== '0' && rnd() < 0.08) pt[id] = pick(['P', 'T']);
    const t = roundTrip(form, pt); n++;
    if (t.rec.edss_final !== t.row.edss || String(t.rec.fs_pyramidal) !== t.row.fs_pyramidal || String(t.rec.fs_visual_raw) !== t.row.fs_visual_raw || String(t.rec.fs_sensory) !== t.row.fs_sensory
      || String(t.rec.fs_brainstem) !== t.row.fs_brainstem || String(t.rec.fs_cerebellar) !== t.row.fs_cerebellar || String(t.rec.fs_bowelbladder_raw) !== t.row.fs_bowelbladder_raw || String(t.rec.fs_cerebral) !== t.row.fs_cerebral) bad.push(JSON.stringify([form, pt, t.rec.edss_final, t.row.edss]));
  }
  ok('CSV: 400 random guided exams (with P / T markers) give the same EDSS and FS after export and batch re-scoring', n === 400 && bad.length === 0, bad.length + ' differ; first: ' + (bad[0] || '').slice(0, 400));
  // Every form field has a column, and the old columns keep their place.
  const rec = P0.buildFlatRecord(), keys = Object.keys(rec), alias = P0.v31ExportAliasMap();
  const exported = new Set(Object.values(alias).concat(['m_fat_excl', 'pt_relapse_exam', 'pt_relapse90', 'a_score']));
  const formIds = Object.keys(opts).concat(E.MUSCLE_KEYS.flatMap(m => ['p_str_' + m + '_R', 'p_str_' + m + '_L']), ['amb_is_normal', 'amb_time_reported', 'v_cc', 'amb_distance_reported', 'amb_distance_measured', 'c_x_marker']);
  ok('CSV: every exam field of the guided form has a column', formIds.filter(id => !exported.has(id)).length === 0, formIds.filter(id => !exported.has(id)).join(','));
  ok('CSV: the earlier columns keep their order; the new ones come after edss_source', keys.indexOf('record_id') === 0 && keys.indexOf('edss_source') === keys.indexOf('engine_version') + 1 && keys.indexOf('v_pallor_od') === keys.indexOf('edss_source') + 1 && keys[keys.length - 1] === 'exam_entry_minutes', keys.indexOf('edss_source') + ' ' + keys.length);
  const tpl = P0.v31BatchTemplate().split('\n')[0].split(',');
  ok('batch template lists the new scored columns', ['v_pallor_od', 'p_refl_biceps_r', 'p_plantar_l', 'p_cutaneous', 'amb_is_normal'].every(c => tpl.includes(c)), tpl.length);
  ok('REDCap dictionary has labels for the three new columns without a choice list', /amb_is_normal:\s+\["text","Walks fully normally/.test(idx) && /amb_time_reported:\s+\["text","Time walked/.test(idx) && /v_cc:\s+\["text","Acuity tested with correction/.test(idx));
}

// ---------------------------------------------------------------------------------------------
// 6. Change thresholds (1.5 from 0, 1.0 from 1.0 to 5.0, 0.5 from 5.5) are Muller 2023, not Kappos 2020.
// ---------------------------------------------------------------------------------------------
{
  const v31Change = new Function('_numOrNull', cut(idx, 'function v31Change(inp, edss)') + '; return v31Change;')(v => { const n = parseFloat(v); return isNaN(n) ? null : n; });
  ok('change thresholds in the code are the Muller 2023 ones', v31Change({ pt_baseline_edss: 0 }, 1.5).flag === 'worsening' && v31Change({ pt_baseline_edss: 0 }, 1.0).flag === 'no_change' && v31Change({ pt_baseline_edss: 5.0 }, 5.5).flag === 'no_change' && v31Change({ pt_baseline_edss: 5.5 }, 6.0).flag === 'worsening');
  ok('screen and record name Muller 2023 for the thresholds', /Change thresholds: Müller 2023; RAW \/ PIRA terms: Kappos 2020\./.test(idx) && /"change thresholds: Müller 2023/.test(idx) && !/[Cc]hange thresholds: Kappos 2020/.test(idx));
  ok('a decrease is described as a decrease, with no unsourced "improvement" threshold', /`decrease of at least \$\{ch\.thr\.toFixed\(1\)\} \(the size of the worsening threshold\)\.`/.test(idx) && !/improvement of at least/.test(idx));
}

// ---------------------------------------------------------------------------------------------
// Security (security.md M1, m1): a saved exam comes from browser storage, which other pages of the same
// address can write. Load keeps only real form fields with values the form can hold, and the four
// places that print state as HTML escape it.
// ---------------------------------------------------------------------------------------------
{
  const P = page();
  const evil = '<img src=x onerror="window.__pwn=1">';
  const cleaned = P._cleanSavedForm({ a_score: evil, ['p_str_' + evil]: 9, 'x"y': '1', b_nys: evil, p_str_biceps_R: '9', amb_distance_reported: evil, pt_exam: evil, pt_dob: '19<b>', m_fat_excl: evil, c_x_marker: 'true', __proto__x: '1', constructor: '1',
    pt_id: 'A-17 "x"', pt_rater: 'y'.repeat(201), b_face: { toString: 1 }, c_head: ['1'], s_lhermitte: null }, () => false);
  ok('Load: a script payload in a value or in a key is dropped', JSON.stringify(cleaned) === JSON.stringify({ pt_id: 'A-17 "x"' }), JSON.stringify(cleaned));
  ok('Load: loading {a_score: "<img ... onerror>"} leaves nothing to render', JSON.stringify(P._cleanSavedForm({ a_score: evil }, () => true)) === '{}');
  const good = { pt_id: '0042', pt_exam: '2026-12-26', pt_dob: '1980', pt_sex: 'F', pt_baseline_edss: '1.5', pt_relapse_exam: true, v_va_od: '20/40', v_va_os: 'CF', v_vf_od: '2', b_dysarth: '5', p_str_hipflex_R: '3', p_str_hipflex_L: '', p_refl_knee_L: '4',
    c_x_marker: true, c_tremor_ue_R: '2', s_sup_le_L: '5', bb_cath: '1', m_fat: '2', m_fat_excl: false, amb_assistance: 'unilateral', amb_distance_reported: '40', amb_distance_measured: '35.5', amb_is_normal: false, a_score: '', p_gait_spast: '1', c_rebound_arm_R: '1' };
  const kept = P._cleanSavedForm(good, () => false);
  ok('Load: a normal saved exam is kept whole', JSON.stringify(kept) === JSON.stringify(good), Object.keys(good).filter(k => !(k in kept)).join(','));
  const sc = f => { const c = {}; for (const k in f) { if (f[k] === '' || f[k] === false) continue; c[k] = /^-?\d+(\.\d+)?$/.test(f[k]) && !/^(pt_|v_va)/.test(k) ? Number(f[k]) : f[k]; } return E.calculateFullEDSS(c).edss_step; };
  ok('Load: and it scores to the same EDSS as before it was saved', sc(kept) === sc(good) && sc(good) === 6.5, sc(good));
  ok('Load: a field that exists in the page but is not in the definitions is kept when the page confirms it', JSON.stringify(P._cleanSavedForm({ extra_field: 'abc' }, k => k === 'extra_field')) === '{"extra_field":"abc"}' && JSON.stringify(P._cleanSavedForm({ extra_field: 'abc' }, () => false)) === '{}');
  ok('Load uses the filter before the form is filled', /_saved = _unpackSavedExam\(\{ form: _cleanSavedForm\(_saved\.form, k => \{[^\n]*_root\.contains\(el\)[^\n]*\n\s*FORM_STATE = _saved\.form;/.test(idx));
  // The four HTML sinks
  const tgt = { innerHTML: '' };
  new Function('document', 'escHtml', 'FORM_STATE', cut(idx, 'function renderASDisplay(r)') + '; renderASDisplay({ ambulation_source: "manual", ambulation_score: ' + JSON.stringify(evil) + ' });')({ getElementById: () => tgt }, E_esc(), {});
  ok('Ambulation Score display escapes its value', !/<img/.test(tgt.innerHTML) && /&lt;img src=x/.test(tgt.innerHTML), tgt.innerHTML.slice(0, 200));
  ok('P / T panel escapes field ids, labels and values', /'<option value="'\+escHtml\(a\.id\)\+'">'\+escHtml\(_ptLabel\(a\.id\)\)\+' \('\+escHtml\(a\.v\)\+'\)<\/option>'/.test(idx) && /data-ptrm="'\+escHtml\(a\.id\)\+'"/.test(idx) && !/'\+a\.(id|v)\+'/.test(cut(idx, 'function renderPTPanel()')));
  ok('consistency list escapes the message (guided exam and scanner)', /<span class="incon-msg">\$\{escHtml\(iss\.msg\)\}<\/span>/.test(idx) && /escHtml\(it\.msg\) \+ '<\/div><\/div>'/.test(idx) && !/\$\{iss\.msg\}/.test(idx));
  ok('explain panel escapes names and values', /<span class="fs-name">\$\{escHtml\(k\)\}<\/span><span class="fs-val">\$\{escHtml\(v\)\}<\/span>/.test(idx));
  ok('EDSS record: the exam date in the page-2 header is escaped', /\(exam \? " · " \+ E\(exam\) : ""\)/.test(idx));
  ok('scanner page images have no empty src attribute', !/<img id="sc-img-[01]" src=""/.test(idx) && /<img id="sc-img-0" alt="Page 1"/.test(idx) && /if \(img\) img\.removeAttribute\("src"\);/.test(idx));
}
function E_esc() { return new Function(cut(idx, 'function escHtml(v)') + '; return escHtml;')(); }

// ---------------------------------------------------------------------------------------------
// Engine input normalisation (edss-engine Minor 1): numbers given as text, and empty text, are read by
// the page engine as edss_calc.py reads them.
// ---------------------------------------------------------------------------------------------
{
  ok('engine: "3" in a strength field is BMRC 3, and "" is "not entered" (was grade 0)', E.calculateFullEDSS({ p_str_hipflex_R: '3', p_str_hipflex_L: '' }).pyramidal_fs === E.calculateFullEDSS({ p_str_hipflex_R: 3 }).pyramidal_fs && E.calculateFullEDSS({ p_str_hipflex_R: '', p_str_hipflex_L: '' }).pyramidal_fs === 0);
  ok('engine: text numbers score like numbers', JSON.stringify(E.calculateFullEDSS({ b_nys: '2', c_gait_ataxia: ' 3 ', s_pos_le_R: '2', bb_urg: '3', m_ment: '2', a_score: '4', m_fat_excl: '1' })) === JSON.stringify(E.calculateFullEDSS({ b_nys: 2, c_gait_ataxia: 3, s_pos_le_R: 2, bb_urg: 3, m_ment: 2, a_score: 4, m_fat_excl: 1 })));
  ok('engine: empty or blank a_score is not a manual Ambulation Score', E.calculateFullEDSS({ a_score: '', amb_distance_reported: '250' }).ambulation_source === 'auto' && E.calculateFullEDSS({ a_score: '  ', amb_distance_reported: '250' }).ambulation_score === 3);
  ok('_num leaves other text alone', E._num('20/40') === '20/40' && E._num('none') === 'none' && E._num('1_000') === '1_000' && E._num('inf') === 'inf' && E._num(true) === true && E._num(null) === null && E._num('') === undefined && E._num('.5') === 0.5 && E._num('-2') === -2);
  // Random exams written as text (as a CSV or a form gives them), with blanks: page engine = Python engine on every output.
  let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const pick = a => a[Math.floor(rnd() * a.length)];
  const opts = page().v31FieldOptions(); const ids = Object.keys(opts).filter(k => /^(v_|b_|p_|c_|s_|bb_|m_)/.test(k));
  const txt = v => { const r = rnd(); return r < 0.08 ? '' : r < 0.12 ? '  ' : r < 0.2 ? ' ' + v + ' ' : r < 0.3 ? Number(v) === Number(v) && !/\//.test(v) ? v + '.0' : String(v) : String(v); };
  const exams = [];
  for (let i = 0; i < 1500; i++) {
    const c = {};
    for (const id of ids) if (rnd() < 0.3) c[id] = txt(pick(opts[id]).v);
    for (const m of E.MUSCLE_KEYS) for (const sd of ['R', 'L']) if (rnd() < 0.35) c['p_str_' + m + '_' + sd] = txt(pick([5, 5, 4, 3, 2, 1, 0]));
    if (rnd() < 0.2) c.m_fat_excl = pick(['1', 'true', true, '0', '']);
    if (rnd() < 0.2) c.c_x_marker = pick(['1', 'true', true, '']);
    if (rnd() < 0.3) c.a_score = txt(Math.floor(rnd() * 16));
    if (rnd() < 0.6) c.amb_assistance = pick(opts.amb_assistance).v;
    if (rnd() < 0.6) c.amb_distance_reported = txt(pick([3, 20, 49, 50, 100, 119, 120, 250, 300, 499, 500, 800]));
    if (rnd() < 0.2) c.amb_distance_measured = txt(pick([40, 150, 600, '300 m']));
    if (rnd() < 0.2) c.amb_is_normal = pick([true, 'true', '1', 1, 'false']);
    exams.push(c);
  }
  const keys = ['visual_fs', 'visual_fs_conv', 'visual_acuity_unread', 'brainstem_fs', 'pyramidal_fs', 'cerebellar_fs', 'cerebellar_x', 'cerebellar_x_suggested', 'cerebellar_x_manual', 'sensory_fs', 'bb_fs', 'bb_fs_conv', 'cerebral_fs', 'cerebral_fs_step', 'cerebral_mood_only', 'ambulation_score', 'ambulation_source', 'edss_step'];
  const pyOut = py('print(json.dumps([P.calculate_full_edss(c) for c in arg]))', exams);
  if (pyOut) {
    const diff = exams.map((c, i) => { const j = E.calculateFullEDSS(c); const d = keys.filter(k => JSON.stringify(j[k]) !== JSON.stringify(pyOut[i][k])); return d.length ? JSON.stringify([c, d.map(k => k + ':' + j[k] + '/' + pyOut[i][k])]) : null; }).filter(Boolean);
    ok('engine: 1500 random exams given as text (with blanks and spaces) give identical results in the page and in edss_calc.py', diff.length === 0, diff.length + ' differ; first: ' + (diff[0] || '').slice(0, 500));
  }
}

// ---------------------------------------------------------------------------------------------
// 7. Text corrections (each checked against the engine or the source named in the findings).
// ---------------------------------------------------------------------------------------------
{
  const opts = page().v31FieldOptions();
  ok('palmomental reflex: absent (0) or present (1)', JSON.stringify(opts.p_palmomental) === JSON.stringify([{ v: 0, t: 'Absent' }, { v: 1, t: 'Present' }]), JSON.stringify(opts.p_palmomental));
  ok('abdominal reflex keeps its three choices', JSON.stringify(opts.p_cutaneous.map(o => o.v)) === '[0,1,2]');
  ok('Visual FS 1 text: worse than 20/20 but better than 20/30 (20/30 is grade 2 in the engine)', E.snellenToScore('20/30') === 2 && E.snellenToScore('20/25') === 1 && !/VA 20\/20–20\/30/.test(idx) && (idx.match(/VA worse than 20\/20 but better than 20\/30/g) || []).length === 2);
  ok('Cerebellar FS 4 text names the gait or truncal condition the engine requires', E.calcCerebellarFS({ tremor_ue_R: 4, tremor_ue_L: 4, tremor_le_R: 4, tremor_le_L: 4, gait_ataxia: 3, truncal_ataxia: 3 }) === 3 && E.calcCerebellarFS({ tremor_ue_R: 4, tremor_ue_L: 4, tremor_le_R: 4, gait_ataxia: 4 }) === 4
    && (idx.match(/Severe ataxia in 3–4 limbs with severe gait or truncal ataxia/g) || []).length === 2 && !/"Severe ataxia in 3–4 limbs"/.test(idx));
  ok('Sensory FS 1 has one wording in both lists', (idx.match(/Mild vibration\/figure-writing\/temp decrease in 1–2 limbs only/g) || []).length === 2 && !/"Mild vibration in 1–2 limbs only"/.test(idx));
  const st = (v) => E.calcEDSSStep({ visual: v[0], brainstem: v[1], pyramidal: v[2], cerebellar: v[3], sensory: v[4], bb: v[5], cerebral: v[6] }, 0);
  ok('"All EDSS steps" list follows the engine: 4.0, 4.5 and 5.0 patterns', st([3, 2, 2, 2, 0, 0, 0]) === 4.0 && st([4, 2, 0, 0, 0, 0, 0]) === 4.5 && st([4, 3, 3, 3, 3, 0, 0]) === 4.5 && st([4, 3, 3, 3, 3, 3, 0]) === 5.0
    && /1 FS grade 3 plus 3 or more grade 2, or 6–7 FS grade 2\./.test(idx) && /Walks 300 to 499 m without aid \(AS = 2\); or 5 FS grade 3, or 1 FS grade 4 with any grade 2 or with 1–4 FS grade 3\./.test(idx)
    && /Walks 200 to 299 m without aid \(AS = 3\); or 6–7 FS grade 3, 1 FS grade 4 with 5 or more FS grade 3, 2 or more FS grade 4/.test(idx) && !/Walks (300|200) m or more without aid/.test(idx));
  const notes = E.edssRuleNotes({ s_pos_le_R: 3 }, E.calculateFullEDSS({ s_pos_le_R: 3 }));
  ok('rule note: marked loss of position sense in one or two limbs is grade 4 (Kurtzke 1983)', E.calculateFullEDSS({ s_pos_le_R: 3 }).sensory_fs === 4 && notes.some(n => n.msg.includes('Sensory FS 4: marked loss of position sense in one or two limbs is grade 4 (Kurtzke 1983).')) && !/not placed by the FS definitions/.test(idx), JSON.stringify(notes));
  ok('About: Baldassari 2018 subtitle, MFIS publisher, no "peer-reviewed" overstatement', /development and cross-sectional comparison to EDSS\. <em>Mult Scler<\/em> 2018;24\(10\):1347/.test(idx) && /Fatigue and Multiple Sclerosis\. Washington, DC: Paralyzed Veterans of America; 1998\./.test(idx)
    && !/cross-sectional validation/.test(idx) && !/Guidelines, 1998 \(National MS Society\)/.test(idx) && /Every score implements a published scoring rule\./.test(idx) && !/published, peer-reviewed scoring rule/.test(idx));
  ok('home text names Train mode; scanner banner names the EDSS record', /practice cases for raters \(Train mode\), or a plain-language self-check/.test(idx) && /then download the EDSS record or Summary table below\./.test(idx) && !/Full sheet or Summary table/.test(idx));
  ok('Train notes fit the grades shown, and the source tag follows what set the step', /note: "Moderate nystagmus and moderate vibration loss in two limbs\."/.test(idx) && /note: "Severe nystagmus, every other system normal, walking unrestricted\."/.test(idx)
    && /tr\.branch === "fs_pattern" \? "\[Kurtzke 1983; published FS combination rules\]" : tr\.branch === "as_fixed" \? "\[ambulation rules: Sen 2018; Fouad 2023\]"/.test(idx));
  ok('Quick Check: PDDS instruction as on the form, full NARCOMS credit on the result, measured correlation', /help: "Please read the choices listed below and choose the one that best describes your own situation\. This scale focuses mainly on how well you walk\./.test(idx)
    && /PDDS - Hohol MJ et al\. <em>Neurology<\/em> 1995\. The PDDS is provided for use by the NARCOMS Registry \(www\.narcoms\.org\/pdds\)\. NARCOMS is supported in part by the Consortium of Multiple Sclerosis Centers \(CMSC\) and the CMSC Foundation\.<\/p>/.test(idx)
    && /correlates with the EDSS \(&rho; = 0\.78; Learmonth 2013\)/.test(idx) && !/correlates closely with the EDSS/.test(idx));
  const img = cut(idx, 'function qcSaveAsImage(edssText, meaningText)');
  ok('Quick Check image carries the Kurtzke source line and the PDDS credit', /ctx\.fillText\(`\$\{EDSS_SOURCE\}\. SRDSS: Kaufmann M et al\./.test(img) && /The PDDS is provided for use by the NARCOMS Registry/.test(img) && /CMSC Foundation/.test(img));
  ok('scanner Summary table print carries the Kurtzke source line', /\$\{tableWrap\.outerHTML\}\s*<div class="sub" style="margin-top:12px">\$\{escHtml\(EDSS_SOURCE\)\}\.<\/div>/.test(cut(idx, 'function scExportTableImage()')));
}

// Clinical mode: the answer options could not be reached or chosen with the keyboard (code-quality Major 2).
{
  const tpl = [...idx.matchAll(/<div class="clinical-opt\$\{[^`]*?onclick="clinSelect(?:Sub)?\(/g)].map(m => m[0]);
  ok('Clinical mode: the three option templates are focusable buttons with Enter / Space', tpl.length === 3 && tpl.every(t => /role="button" tabindex="0" aria-pressed="\$\{/.test(t) && /onkeydown="if\(event\.key==='Enter'\|\|event\.key===' '\)\{event\.preventDefault\(\);this\.click\(\);\}"/.test(t)), tpl.length);
  ok('every clinical-opt template in the page has a role and a tabindex', [...idx.matchAll(/<div class="clinical-opt\$\{/g)].length === [...idx.matchAll(/<div class="clinical-opt\$\{[^>]*?role="button" tabindex="0"/g)].length);
}

// Small corrections (edss-modes Minor 2, 14c, 16, 18).
{
  const opts = page().v31FieldOptions();
  ok('sexual dysfunction (recorded only) has grades 0 to 4', JSON.stringify(opts.bb_sexual.map(o => o.v)) === '[0,1,2,3,4]' && /\$\(3, "3 - Severe"\),\s*\$\(4, "4 - Loss of function"\)/.test(idx));
  ok('severity line: with a year of birth outside the table it no longer asks for the year of birth', /sev\.age != null \? `<span class="fs-x-dim">ARMSS: no value for age \$\{sev\.age\} \(the reference table covers ages 18 to 75\)\.<\/span>`/.test(idx));
  ok('"Clear saved data" names what it erases', /confirm\("Erase the exam saved in this browser on this device\? This cannot be undone\."\)/.test(idx) && !/Erase ALL MSpectrum data/.test(idx));
  const withDur = new Function('calculateFullEDSS', 'ENGINE_VERSION', 'EDSS_SOURCE', 'todayLocalISO', 'v31Severity', 'v31Change', 'examStarted', 'readForm', 'captureState', 'FORM_STATE', 'PT_FLAGS', cut(idx, 'function buildFlatRecord()') + '; return buildFlatRecord();')(
    E.calculateFullEDSS, 'v', 's', () => '2026-12-26', () => ({ duration: 12, armss: 3.21 }), () => null, () => true, () => ({ b_nys: 1, a_score: 0 }), () => ({}), { b_nys: '1', a_score: '0', pt_onset: '2014' }, {});
  ok('CSV: disease_duration_yr carries the duration used on the severity line (was always empty)', withDur.disease_duration_yr === 12 && page({ b_nys: '1' }).buildFlatRecord().disease_duration_yr === '' && /ms_type:\s+\["text","MS type \(RRMS\/SPMS\/PPMS\); not collected by the form, left empty"/.test(idx), withDur.disease_duration_yr);
}

// Accessible names for the Right / Left selects of the guided exam (code-quality Minor 4), and no stale numbers after a failed calculation (Minor 18).
{
  const R = new Function('escHtml', cut(idx, 'function _ariaText(label)') + ';' + cut(idx, 'function renderBilateral(bl)') + ';' + cut(idx, 'function renderBMRC(rows)') + '; return { renderBilateral, renderBMRC };')(E_esc());
  const bl = R.renderBilateral({ rows: [['c_rebound_arm', 'Arm rebound *']], options: [[0, 'None'], [1, 'Mild']] }), bm = R.renderBMRC([['biceps', 'Biceps (elbow flex)']]);
  ok('guided exam: Right / Left selects have an accessible name', /id="c_rebound_arm_R" name="c_rebound_arm_R" aria-label="Arm rebound, right"/.test(bl) && /id="c_rebound_arm_L"[^>]*aria-label="Arm rebound, left"/.test(bl) && /id="p_str_biceps_R"[^>]*aria-label="Biceps \(elbow flex\), strength right"/.test(bm) && /id="p_str_biceps_L"[^>]*aria-label="Biceps \(elbow flex\), strength left"/.test(bm), bl.slice(0, 300));
  const s = sheet({ 'b-facial': '3' }); s.api.calc();
  const before = s.els['sc-res-edss'].textContent;
  const src = idx.slice(idx.indexOf('function _scAssistFromText'), idx.indexOf('function calculateEDSS()'));
  const els = s.els, doc = { getElementById: id => s.el(id), querySelectorAll: () => [], querySelector: () => null };
  const calc = new Function('document', 'calculateFullEDSS', 'calcAmbulationScore', 'snellenToScore', 'escHtml', 'console', FIELD_HELPERS + src + '; return calculateSectionScores;')(doc, () => { throw new Error('boom'); }, E.calcAmbulationScore, E.snellenToScore, E_esc(), { warn() {} });
  calc();
  ok('scanner: when the calculation fails the sheet does not keep the previous FS and EDSS', before === '3.0' && els['sc-res-edss'].textContent === '-' && els['fs-brainstem'].value === '', before + ' -> ' + els['sc-res-edss'].textContent);
  ok('guided exam: a failed severity line is cleared, not left from the previous entries', /catch \(e\) \{ try \{ console\.warn\("\[severity line\] not shown", e\); const _fx = document\.getElementById\("fs-extras"\); if \(_fx\) _fx\.innerHTML = "";/.test(idx));
}

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v40 deep review fixes (index): ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
