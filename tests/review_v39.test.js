// Regression checks for the fixes made in the v39 end-to-end review.
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const idx = read('index.html');
const cases = [];
function ok(name, cond, info) { cases.push({ name, ok: !!cond, info: info || '' }); }
// Cut one top-level function out of a page so it can run here without the page.
function cut(src, head) { const a = src.indexOf(head); if (a < 0) return ''; let d = 0, i = src.indexOf('{', a);
  for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) return src.slice(a, i + 1); } return ''; }

// applyState: a quote or a backslash in a text field (patient ID, rater, study) used to make the
// radio selector invalid, so the view switch and "Load" stopped with an exception.
{
  const src = cut(idx, 'function applyState()');
  const seen = [];
  const run = new Function('FORM_STATE', 'document', src + '; applyState();');
  let threw = '';
  try { run({ pt_id: 'A "7" \\ x', v_scotoma_R: '1' }, { getElementById: () => null, querySelector: s => { seen.push(s); return null; } }); } catch (e) { threw = e.message; }
  ok('applyState runs with a quote and a backslash in a text value', src && !threw, threw);
  ok('applyState escapes the value inside the selector', seen[0] === '#form-root input[type=radio][name="pt_id"][value="A \\"7\\" \\\\ x"]', seen[0]);
  ok('applyState leaves ordinary values unchanged', seen[1] === '#form-root input[type=radio][name="v_scotoma_R"][value="1"]', seen[1]);
}

// PIRA paste: pasted cells went into value="..." unescaped, so pasted markup became live elements.
{
  const sc = read('scores.html');
  const src = cut(sc, 'function piraRender()');
  const tb = { innerHTML: '' }, rel = { innerHTML: '' };
  const evil = '"><img src=x onerror="window.__x=1">';
  new Function('PIRA_ROWS', 'PIRA_REL', 'el', src + '; piraRender();')([{ d: '2024-01-01', edss: evil, t25: '', hpt: '', sdmt: '' }], [evil], id => id === 'pira_rows' ? tb : rel);
  ok('piraRender escapes pasted cell values', src && !/<img/.test(tb.innerHTML) && tb.innerHTML.includes('value="&quot;&gt;&lt;img src=x'), tb.innerHTML.slice(200, 330));
  ok('piraRender escapes relapse chips', !/<img/.test(rel.innerHTML));
  ok('piraRender keeps ordinary values', tb.innerHTML.includes('value="2024-01-01"'));
}

// The ARMSS / MSSS reference tables are stored twice (AutoEDSSguide and the Score Hub).
// Nothing kept the two copies equal, so an edit to one page could change the severity score on that page only.
{
  const sc = read('scores.html');
  for (const name of ['GLOBAL_ARMSS', 'GLOBAL_MSSS_ORIG', 'GLOBAL_MSSS_UPD']) {
    const re = new RegExp('^var ' + name + '=\\{.*$', 'm');
    const a = (idx.match(re) || [''])[0], b = (sc.match(re) || [''])[0];
    ok(name + ' is the same table in index.html and scores.html', a.length > 1000 && a === b, a.length + ' vs ' + b.length + ' chars');
  }
}

// Blank exam: the header readout shows a dash until something clinical is entered.
ok('blank exam shows a dash in the header readout', /const nv = \(r\.edss_step != null && _examStarted\) \? r\.edss_step\.toFixed\(1\) : "-";/.test(idx) && /const _examStarted = examStarted\(inputs\);/.test(idx) && /function examStarted\(inputs\) \{/.test(idx));

// CSV exports: text cells that a spreadsheet would run as a formula get a leading apostrophe; numbers do not.
{
  const sc = read('scores.html');
  for (const [page, src] of [['index.html', idx], ['scores.html', sc]]) {
    const f = new Function(cut(src, 'function _csvNoFormula(v)') + '; return _csvNoFormula;')();
    ok(page + ': formula-like text is neutralised', f('=1+1') === "'=1+1" && f('@SUM(A1)') === "'@SUM(A1)" && f('+cmd') === "'+cmd" && f('-A12') === "'-A12" && f('\t=x') === "'\t=x");
    ok(page + ': numbers and ordinary text are unchanged', f('-1.5') === '-1.5' && f('+2') === '+2' && f(-3) === '-3' && f('1e-3') === '1e-3' && f('P-001') === 'P-001' && f('') === '' && f(null) === '' && f(0) === '0');
  }
  const objToCSV = new Function(cut(idx, 'function _csvNoFormula(v)') + ';' + cut(idx, 'function objToCSV(obj)') + '; return objToCSV;')();
  ok('objToCSV neutralises a formula in a free-text field', objToCSV({ record_id: '=HYPERLINK("http://x","y")', edss_final: 3.5 }).split('\n')[1] === '"\'=HYPERLINK(""http://x"",""y"")",3.5');
  ok('every CSV writer goes through _csvNoFormula', /function _csvCell\(v\) \{ const s = _csvNoFormula\(v\)/.test(idx) && /function _csvSan\(v\)\{ return _csvNoFormula\(/.test(sc) && /convDownload\(\)\{[^\n]*_csvNoFormula\(c\)/.test(sc));
}

// Score Hub: a panel with an out-of-range number shows no result.
{
  const sc = read('scores.html');
  const _oorIn = new Function(cut(sc, 'function _oorIn(panel)') + '; return _oorIn;')();
  const inp = (value, min, max) => ({ value, getAttribute: a => (a === 'min' ? min : max) });
  const panel = list => ({ querySelectorAll: () => list });
  ok('_oorIn flags a value above max or below min', _oorIn(panel([inp('99999', '0', '110')])) && _oorIn(panel([inp('5', '0', '110'), inp('-5', '0', '60')])));
  ok('_oorIn accepts in-range, boundary and empty values', !_oorIn(panel([inp('0', '0', '110'), inp('110', '0', '110'), inp('', '0', '60'), inp('7', null, null)])));
  ok('result panels are watched and replaced by the out-of-range message', /querySelectorAll\('section\.panel \[id\$="_out"\]'\)/.test(sc) && /if\(o\.innerHTML&&_oorIn\(p\)\) o\.innerHTML=_OOR_MSG;/.test(sc));
}

// Exports must score the same normalised input as the screen. buildFlatRecord() and _v31Inputs() passed raw
// DOM strings to the engine: with one normal answer entered the screen showed EDSS 0 and the CSV said 5.0.
ok('CSV / REDCap record scores readForm() input', /function buildFlatRecord\(\) \{[\s\S]{0,900}?const calcIn = readForm\(\);/.test(idx));
ok('EMR note and extras score readForm() input', /function _v31Inputs\(\) \{[\s\S]{0,400}?const calcIn = readForm\(\);/.test(idx));
ok('no export path feeds raw captureState() to the engine', !/calcIn = Object\.assign\(\{\}, inp\)/.test(idx));

// Cognitive norm functions return no score for impossible input (negative age, education or raw score).
{
  const sc = read('scores.html');
  ok('norm functions guard age, education and raw range', ['cvltNormPar', 'bvmtNormPar', 'bvmtDrT', 'ldfrT'].every(f => new RegExp('function ' + f + '\\(raw,age,sex,edu\\)\\{ if\\(raw==null\\|\\|age==null\\|\\|!sex\\|\\|edu==null\\|\\|raw<0\\|\\|raw>\\d+\\|\\|age<=0\\|\\|age>120\\|\\|edu<0\\|\\|edu>30\\) return null;').test(sc)));
  ok('oral SDMT norms: 663 adults, stratified (not regression-based)', /663 healthy adults stratified/.test(sc) && !/675 healthy adults stratified/.test(sc) && !/Strober 2020 US regression-based/.test(sc));
}

// PIRA / CDP: "more than 20%" must not fire at exactly 20% (4.1 s to 4.92 s is 20.0%, but (4.92-4.1)/4.1 > 0.20 in floating point).
{
  const sc = read('scores.html');
  ok('timed-test worsening uses a tolerance at the 20% and 10% boundaries', (sc.match(/>0\.20\+1e-9/g) || []).length >= 3 && />0\.10\+1e-9/.test(sc) && !/\)\/ref>0\.20(?!\+)/.test(sc));
  ok('exactly 20% slower is not "more than 20%"; 20.3% is', !((4.92 - 4.1) / 4.1 > 0.20 + 1e-9) && ((4.93 - 4.1) / 4.1 > 0.20 + 1e-9) && ((4.92 - 4.1) / 4.1 > 0.20));
  ok('MSFC walk z has the manual floor of -13.7', /Math\.max\(-13\.7,-\(avg-MSFC_REF\.walkM\)\/MSFC_REF\.walkSD\)/.test(sc));
}

// Load: a saved exam has no entry for an unanswered radio question, so the answers of the exam on
// screen stayed selected and were scored into the loaded exam (patient B's finding in patient A's record).
{
  const blank = cut(idx, 'function _blankFormFields()');
  const els = [{ type: 'radio', checked: true, value: '5' }, { type: 'checkbox', checked: true }, { type: 'text', value: 'B' }, { type: 'select-one', value: '3' }];
  new Function('document', blank + '; _blankFormFields();')({ querySelectorAll: () => els });
  ok('_blankFormFields unchecks radios and checkboxes and empties the other fields', blank && els[0].checked === false && els[1].checked === false && els[2].value === '' && els[3].value === '');
  const a = idx.indexOf('t.id === "btn-load"'), b = idx.indexOf('showToast("Loaded"', a);
  const load = idx.slice(a, b);
  const iParse = load.indexOf('FORM_STATE = JSON.parse(raw)'), iBlank = load.indexOf('_blankFormFields()'), iApply = load.indexOf('applyState()');
  ok('Load empties the form after reading the saved exam and before applying it', a > 0 && iParse > 0 && iParse < iBlank && iBlank < iApply, [iParse, iBlank, iApply].join(','));
  ok('Load does not remove the saved exam', !/removeItem/.test(load));
}

// Clinician summary: the BICAMS and MSFC blocks were copied as last drawn, so after a change in the SDMT
// (or walk, peg, PASAT) tool the summary showed two different results for the same test.
{
  const sc = read('scores.html');
  const src = cut(sc, 'function buildClinReport()');
  const calls = [];
  const mk = t => ({ textContent: t, innerHTML: t, style: {} });
  const els = { bicams_out: mk('old BICAMS'), msfc_out: mk(''), sdmt_out: mk('SDMT 60'), clin_out: mk(''), clin_actions: mk('') };
  new Function('TOOLS', 'el', 'calcBICAMS', 'calcMSFC', 'interp', src + '; buildClinReport();')(
    [{ id: 'sdmt', name: 'SDMT' }, { id: 'bicams', name: 'BICAMS' }, { id: 'msfc', name: 'MSFC' }], id => els[id] || null,
    () => { calls.push('bicams'); els.bicams_out.innerHTML = 'new BICAMS'; }, () => calls.push('msfc'), (c, t) => t);
  ok('Clinician summary recalculates BICAMS before it is compiled', calls.includes('bicams') && /new BICAMS/.test(els.clin_out.innerHTML) && !/old BICAMS/.test(els.clin_out.innerHTML), els.clin_out.innerHTML.slice(0, 120));
  ok('Clinician summary does not add an empty MSFC block', !calls.includes('msfc') && !/MSFC/.test(els.clin_out.innerHTML));
}

// BICAMS and MSFC read inputs that live in other tools. A value outside its valid range gave no result in
// its own tool but was still scored in the battery (SDMT 150 as z 11.63; PASAT 61 inside the MSFC composite).
{
  const sc = read('scores.html');
  const src = cut(sc, 'function calcMSFC()');
  const vals = { t25fw_1: '6', t25fw_2: '6', nhpt_d1: '20', nhpt_d2: '20', nhpt_n1: '20', nhpt_n2: '20', pasat_raw: '61' };
  const outEl = { innerHTML: '' };
  const run = bad => { new Function('el', '_num', 'scoreT25', 'scoreNHPT', 'zWalk', 'zPeg', 'zPasat', '_zStripHTML', 'interp', '_srcOor', '_SRC_OOR_TXT', src + '; calcMSFC();')(
    id => id === 'msfc_out' ? outEl : (id in vals ? { value: vals[id] } : null), v => v === '' || v == null ? null : Number(v),
    (a, b) => (a + b) / 2, (a, b, c, d) => ({ mean: (a + b + c + d) / 4, dA: (a + b) / 2, nA: (c + d) / 2 }),
    x => x == null ? null : 0.3, nh => nh.mean == null ? null : 0.6, p => p == null ? null : 1.32, () => '', (c, t) => '<p>' + t + '</p>',
    id => bad.includes(id), 'no result: value out of range'); return outEl.innerHTML; };
  const good = run([]), bad = run(['pasat_raw']);
  ok('MSFC composite is given when every component is in range', src && /MSFC z-score/.test(good));
  ok('MSFC leaves out a component whose tool has a value out of range', !/MSFC z-score/.test(bad) && /Cognition - PASAT-3<\/div><div class="rep-val">z -<\/div><div class="rep-mean">no result: value out of range/.test(bad) && /No composite/.test(bad), bad.slice(0, 200));
  ok('BICAMS checks the range of the SDMT, BVMT-R and CVLT-II tools before it scores them', /const oorS=_srcOor\("sdmt_raw"\), oorB=_srcOor\("bv1"\), oorC=_srcOor\("cv1"\);\s*const sd=oorS\?null:/.test(sc) && /if\(t\.oor\)\{ have\+\+;/.test(sc));
  ok('_srcOor uses the range check of the tool that holds the input', /function _srcOor\(id\)\{[^}]*closest\("section\.panel"\)[^}]*_oorIn\(p\)/.test(sc));
}

// Sheet Scanner review left open by Home: the full exam's Final Sheet shares the sheet boxes with the scanner,
// so it stayed empty and kept the scanned patient code and EDSS.
{
  const sync = cut(idx, 'function syncFinalSheet(inp, r)');
  ok('syncFinalSheet only yields to the scanner while the scanner view is open', /getElementById\("scanner"\)\?\.classList\.contains\("active"\) && document\.getElementById\("sc-review"\)\?\.classList\.contains\("active"\)\) return;/.test(sync));
  const src = cut(idx, 'function showApp(forceView)');
  const log = []; const cls = on => ({ classList: { remove() {}, add() {}, contains: () => on, toggle() {} }, innerHTML: 'x' });
  const run = review => { log.length = 0; new Function('document', 'window', 'scReset', 'recalc', 'buildView', 'showToast', 'refreshTipsFab', 'getActiveBuiltView', 'CURRENT_VIEW', src + '; showApp();')(
    { getElementById: id => id === 'sc-review' ? cls(review) : cls(false), querySelectorAll: () => [] }, { scrollTo() {} },
    () => log.push('scReset'), () => log.push('recalc'), () => log.push('buildView'), m => log.push('toast'), () => {}, () => 'roadmap', 'roadmap'); return log.join(','); };
  ok('opening the full exam closes an open scan review and recalculates the sheet', src && run(true) === 'scReset,recalc,toast', run(true));
  ok('opening the full exam without a scan review changes nothing', run(false) === '', run(false));
}

// Check my MS: MFIS, FSS and SymptoMScreen rows gave a total or mean from a partly answered form with no
// note, while the tools themselves warn and the PHQ-9, GAD-7 and PDQ rows say "Incomplete".
{
  const sc = read('scores.html');
  const rep = cut(sc, 'function buildReport()');
  ok('Check my MS scores MFIS only when all 21 items are answered', /if\(mfAns===21\) mfisScore=scoreMFIS\(mfisObj\);/.test(rep) && !/if\(mfAns>0\) mfisScore=/.test(rep));
  ok('Check my MS reports a partly answered MFIS as incomplete', /if\(mfAns>0 && mfAns<21\) rows\.push\(\["Fatigue \(MFIS\)", mfAns\+" of 21 answered", "neutral", "Incomplete: the total needs every item\."\]\)/.test(rep));
  ok('Check my MS scores FSS only when all 9 items are answered', /if\(fss\.answered===9\)\{/.test(rep) && /fss\.answered<9\) rows\.push\(\["Fatigue \(FSS\)", fss\.answered\+" of 9 answered"/.test(rep));
  ok('Check my MS reports a partly answered SymptoMScreen as incomplete', /if\(sm\.answered>0 && sm\.answered<12\)\{[\s\S]{0,260}sm\.answered\+" of 12 answered"/.test(rep));
}

// readForm turned every all-digit text into a number, so patient code "0042" showed as 42 on the header,
// the Final Sheet and the printed EDSS record, while the CSV kept "0042".
{
  const src = cut(idx, 'function readForm()');
  const out = new Function('FORM_STATE', 'captureState', src + '; return readForm();')({ pt_id: '0042', pt_rater: '007', pt_study: '0110', pt_exam: '2026-12-13', pt_dob: '1980', amb_distance_measured: '0250', b_dysphag: '3', v_va_od: '20/40', m_fat_excl: true }, () => ({}));
  ok('readForm keeps the patient code, rater and study as typed', src && out.pt_id === '0042' && out.pt_rater === '007' && out.pt_study === '0110' && out.pt_exam === '2026-12-13', JSON.stringify(out));
  ok('readForm still turns exam answers and years into numbers', out.b_dysphag === 3 && out.pt_dob === 1980 && out.amb_distance_measured === 250 && out.v_va_od === '20/40' && out.m_fat_excl === true);
  const eng = idx.slice(idx.indexOf('function calculateFullEDSS(inputs)'), idx.indexOf('// EDSS Calculator: EDSS from Functional System grades'));
  ok('the scoring engine reads none of the identification text fields', eng.length > 3000 && !/pt_(id|rater|study|exam)\b/.test(eng));
}

{
  ok('the batch scorer keeps record_id as typed', /!\/\^v_va_\/\.test\(id\) && !\/\^pt_\(id\|rater\|study\|exam\)\$\/\.test\(id\)\) v = Number\(v\);/.test(idx));
}

// Dates shown to the user or put in a file name used toISOString(), which is the UTC day: in Detroit after
// 19:00 the EDSS record said "Generated" tomorrow and files were named with tomorrow's date.
{
  const src = cut(idx, 'function todayLocalISO(d)');
  const f = new Function(src + '; return todayLocalISO;')();
  ok('todayLocalISO gives the local calendar day as YYYY-MM-DD', src && f(new Date(2026, 11, 13, 23, 30)) === '2026-12-13' && f(new Date(2027, 0, 1, 0, 5)) === '2027-01-01' && f(new Date(2026, 2, 5, 12)) === '2026-03-05');
  const own = idx.split('\n').filter(l => l.length < 5000).join('\n');
  const left = (own.match(/toISOString\(\)/g) || []).length;
  ok('index.html uses toISOString only for the full export timestamp', left === 1 && /export_timestamp: new Date\(\)\.toISOString\(\),/.test(own), left + ' uses');
  ok('record, file names and the default exam date use the local day', (own.match(/todayLocalISO\(\)/g) || []).length >= 10);
  ok('mcdonald.html has no UTC calendar date', !/toISOString/.test(read('mcdonald.html')));
}

// Blank exam: the header showed a dash, but the Final Sheet record and the EMR note still said EDSS 0.0 and the
// severity line gave ARMSS, MSSS and "improvement" against the baseline. All of them now use examStarted().
{
  const src = cut(idx, 'function examStarted(inputs)');
  const base = { b_dysphag: 0, pt_id: '', amb_assistance: 'none' };
  const f = new Function('window', src + '; return examStarted;')({ __formBaseline: base });
  ok('examStarted is false for the untouched form and for identification fields only', src && f({ b_dysphag: 0, amb_assistance: 'none' }) === false && f({ b_dysphag: 0, pt_id: '0042', pt_dob: 1980, pt_baseline_edss: 5.5 }) === false);
  ok('examStarted is true after one exam answer or a walking entry', f({ b_dysphag: 3 }) === true && f({ b_dysphag: 0, amb_distance_measured: 300 }) === true && f({ a_score: 0 }) === true);
  const note = cut(idx, 'function v31BuildEMRNote()');
  const mkNote = started => new Function('_v31Inputs', 'calculateFullEDSS', 'todayLocalISO', 'examStarted', '_duringRelapse', 'RELAPSE_EXAM_NOTE', 'EDSS_SOURCE', 'ENGINE_VERSION', 'AS_LABEL', '_firstVal', 'v31Severity', 'v31Change', 'PT_FLAGS', note + '; return v31BuildEMRNote();')(
    () => ({ inp: { pt_exam: '2026-12-13', pt_dob: '1980', pt_baseline_edss: '5.5' }, calcIn: {}, pts: [] }), () => ({ edss_step: 0, visual_fs: 0, visual_fs_conv: 0, brainstem_fs: 0, pyramidal_fs: 0, cerebellar_fs: 0, sensory_fs: 0, bb_fs: 0, bb_fs_conv: 0, cerebral_fs: 0, ambulation_score: 0 }),
    () => '2026-12-13', () => started, () => false, '', 'EDSS: Kurtzke', 'v', { 0: 'unrestricted walking' }, () => undefined, () => ({ armss: 0.33, msss_upd: 0.21 }), () => ({ base: 5.5, delta: -5.5, flag: 'improvement', type: '' }), {});
  const blank = mkNote(false), full = mkNote(true);
  ok('EMR note of a blank exam has a dash and no severity or change line', note && /^EDSS - \(exam 2026-12-13; no exam findings entered\)/.test(blank) && !/ARMSS|MSSS|Change vs baseline|FS:/.test(blank), blank.slice(0, 120));
  ok('EMR note of a started exam is unchanged', /^EDSS 0\.0 \(exam 2026-12-13;/.test(full) && /ARMSS 0\.33/.test(full) && /Change vs baseline EDSS 5\.5: -5\.5/.test(full));
  const rec = cut(idx, 'function buildEdssRecordHTML(r, opts)');
  ok('the EDSS record prints a dash for the step when the exam is not started', /const step = notStarted \? "-" :/.test(rec) && /const why = notStarted \? "No exam findings entered yet\." :/.test(rec));
  ok('the Final Sheet passes the same test to the record and the severity line', /buildEdssRecordHTML\(r, \{ notStarted: !examStarted\(inp\) \}\)/.test(idx) && /if \(!examStarted\(inp\)\) \{\s*el\.innerHTML = `<div class="fs-x-dim">ARMSS, MSSS and change vs baseline: shown once exam findings are entered\./.test(idx));
}

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v39 review fixes: ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
