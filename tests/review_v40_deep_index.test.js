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
    try { return JSON.parse(execFileSync(exe, ['-c', 'import sys, json\nsys.path.insert(0, sys.argv[1])\nimport edss_calc as P\narg = json.loads(sys.argv[2])\n' + code, root, JSON.stringify(arg)], { encoding: 'utf8' })); }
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

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v40 deep review fixes (index): ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
