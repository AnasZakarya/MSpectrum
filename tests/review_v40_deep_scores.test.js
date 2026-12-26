// Regression checks for the Score Hub fixes of the deep review of v40 (2026-12-25).
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const sc = fs.readFileSync(path.join(root, 'scores.html'), 'utf8');
const cases = [];
function ok(name, cond, info) { cases.push({ name, ok: !!cond, info: info || '' }); }
// Cut one top-level function out of the page so it can run here without the page.
function cut(src, head) { const a = src.indexOf(head); if (a < 0) return ''; let d = 0, i = src.indexOf('{', a);
  for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) return src.slice(a, i + 1); } return ''; }
const interp = (c, t) => '<div class="interp ' + c + '">' + t + '</div>';
const _num = v => (v === '' || v === null || v === undefined) ? null : (isNaN(Number(v)) ? null : Number(v));
// Visible text of the page (markup and scripts removed) for wording checks.
const text = s => s.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/\s+/g, ' ');

// FSS and FSMC printed a cut-off verdict in colour from a partly answered form (one FSS item answered 7 gave
// "clinically significant fatigue"; 14 of 20 FSMC items gave "no fatigue" in green). The FSS is the mean of all
// 9 items and the FSMC cut-offs are for the 20-item total, so the band waits for the last answer (as in PHQ-9).
{
  const mkEl = vals => { const out = { innerHTML: '' }; const els = {}; return { out, el: id => id.endsWith('_out') ? out : (els[id] || (els[id] = { value: id in vals ? String(vals[id]) : '', classList: { add() {}, remove() {}, toggle() {} } })) }; };
  const fssSrc = [cut(sc, 'function scoreFSS(items)'), cut(sc, 'function readFSS()'), cut(sc, 'function calcFSS()'), cut(sc, 'function _flagBlanks(p,a,b)'), cut(sc, 'function _clearBlanks(p,a,b)')].join(';');
  const fss = vals => { const d = mkEl(vals); new Function('el', '_num', 'interp', fssSrc + '; calcFSS();')(d.el, _num, interp); return d.out.innerHTML; };
  const all = v => Object.fromEntries(Array.from({ length: 9 }, (_, k) => ['fss_' + (k + 1), v]));
  const one = fss({ fss_1: 7 }), eight = fss(Object.assign(all(7), { fss_9: '' }));
  ok('FSS: one item answered gives no mean, no cut-off verdict and no colour', /1 of 9 items answered/.test(one) && !/clinically significant|Below the cut-off|interp (warn|good|bad)/.test(one) && /class="bigscore">&ndash;</.test(one), one.slice(0, 200));
  ok('FSS: 8 of 9 answered still waits', /8 of 9 items answered/.test(eight) && !/interp (warn|good|bad)/.test(eight));
  ok('FSS: a complete form is scored as before (mean 4.00 at the cut-off, 3.89 below)', /4\.00<small> mean/.test(fss(all(4))) && /interp warn">Mean &ge; 4/.test(fss(all(4))) && /3\.89<small> mean/.test(fss(Object.assign(all(4), { fss_1: 3 }))) && /interp good">Below the cut-off of 4/.test(fss(Object.assign(all(4), { fss_1: 3 }))));
  ok('FSS: an empty form clears the result', fss({}) === '');

  const fsmcSrc = ['const FSMC_MOTOR=[2,3,5,6,9,10,12,14,16,19]', cut(sc, 'function scoreFSMC(o)'), cut(sc, 'function readFSMC()'), cut(sc, 'function calcFSMC()')].join(';');
  const fsmc = vals => { const d = mkEl(vals); new Function('el', '_num', 'interp', fsmcSrc + '; calcFSMC();')(d.el, _num, interp); return d.out.innerHTML; };
  const n = (k, v) => Object.fromEntries(Array.from({ length: k }, (_, i) => ['fsmc_' + (i + 1), v]));
  const part = fsmc(n(14, 3)), eight5 = fsmc(n(8, 5));
  ok('FSMC: 14 of 20 answered gives no total, no band and no colour', /14 of 20 items answered/.test(part) && !/no fatigue|mild|moderate fatigue|severe fatigue|below cut-off|interp (warn|good|bad)/.test(part) && /class="bigscore">&ndash;</.test(part), part.slice(0, 260));
  ok('FSMC: 8 items answered 5 is not called "no fatigue"', /8 of 20 items answered/.test(eight5) && !/no fatigue/.test(eight5));
  ok('FSMC: complete forms keep the Penner 2009 bands (42 none, 43 mild, 53 moderate, 63 severe)',
    /42<small> \/ 100/.test(fsmc(Object.assign(n(20, 2), { fsmc_1: 3, fsmc_2: 3 }))) && /interp good">Total 42\/100 - no fatigue/.test(fsmc(Object.assign(n(20, 2), { fsmc_1: 3, fsmc_2: 3 }))) &&
    /interp warn">Total 43\/100 - mild fatigue/.test(fsmc(Object.assign(n(20, 2), { fsmc_1: 3, fsmc_2: 3, fsmc_3: 3 }))) &&
    /interp warn">Total 53\/100 - moderate fatigue/.test(fsmc(Object.assign(n(20, 3), n(7, 2)))) &&
    /interp bad">Total 63\/100 - severe fatigue/.test(fsmc(Object.assign(n(20, 3), n(3, 4)))));
  ok('FSS and FSMC: the score-position bar has no number to read on a partial form', /const v=parseFloat\(t\); if\(isNaN\(v\)\) return;/.test(sc));
}

// Check my MS: with the FSS complete, the MFIS total row and its flag were skipped ("else if"), so an MFIS of
// 38 or more with an FSS below 4 showed only a green fatigue row.
{
  const rep = cut(sc, 'function buildReport()');
  const a = rep.indexOf('let mfisScore=null;'), b = rep.indexOf('// MFIS cognitive subscale');
  const block = rep.slice(a, b);
  const run = (mfisTotal, fssVals) => { const rows = [], flags = [];
    new Function('rows', 'flags', 'readMFIS', 'scoreMFIS', 'readFSS', 'scoreFSS', block)(rows, flags,
      () => Object.fromEntries(Array.from({ length: 21 }, (_, k) => [k + 1, mfisTotal == null ? null : 0])), () => ({ total: mfisTotal, cog: 0 }),
      () => fssVals, new Function(cut(sc, 'function scoreFSS(items)') + '; return scoreFSS;')());
    return { rows, flags }; };
  const nine = v => Object.fromEntries(Array.from({ length: 9 }, (_, k) => [k + 1, v]));
  const both = run(38, nine(3)), mfisOnly = run(38, nine(null)), fssOnly = run(null, nine(5)), low = run(37, nine(5));
  ok('Check my MS: MFIS row and flag are shown when the FSS is also complete', a > 0 && b > a && both.rows.some(r => r[0] === 'Fatigue (FSS)' && r[2] === 'good') && both.rows.some(r => r[0] === 'Fatigue (MFIS)' && r[1] === '38/84' && r[2] === 'warn') && both.flags.some(f => /MFIS 38\/84/.test(f)), JSON.stringify(both.rows.map(r => r[0])));
  ok('Check my MS: MFIS alone and FSS alone are unchanged', mfisOnly.rows.length === 1 && mfisOnly.rows[0][0] === 'Fatigue (MFIS)' && fssOnly.rows.length === 1 && fssOnly.rows[0][0] === 'Fatigue (FSS)' && fssOnly.flags.length === 1);
  ok('Check my MS: MFIS 37 with FSS 5 gives a green MFIS row and one FSS flag', low.rows.some(r => r[0] === 'Fatigue (MFIS)' && r[2] === 'good') && low.flags.length === 1 && /FSS 5\.0\/7/.test(low.flags[0]));
}

// CVLT-II panel said regression norms "identify more impairment cases". Parmenter 2010 Table 6: CVLT-II total
// impaired in 50 of 395 (12.66%) with the manual norms and 12 (3.04%) with the regression norms; delayed recall
// 114 (28.86%) vs 129 (32.66%). The sentence is true for BVMT-R (120 vs 191) and stays there.
{
  const panel = id => { const a = sc.indexOf('<section class="panel" id="p_' + id + '">'); return sc.slice(a, sc.indexOf('</section>', a)); };
  const cv = panel('cvlt'), bv = panel('bvmt');
  ok('CVLT-II panel no longer says regression norms identify more impairment cases', cv.length > 2000 && !/identify more impairment/.test(cv));
  ok('CVLT-II panel gives the Table 6 direction for the total and for delayed recall', /fewer MS patients as impaired on the CVLT-II total than the manual norms \(3% vs 13%\) and more on delayed recall \(33% vs 29%\)/.test(cv) && /12 vs 50 patients, 3% vs 13%\) and more on delayed recall \(129 vs 114 patients, 33% vs 29%\)/.test(cv));
  ok('BVMT-R panel keeps the sentence (true there)', (bv.match(/identify more impairment cases/g) || []).length === 2);
}

// T25FW: "under 6 s typical; 6 to 8 s reduced" and the green / amber / red result were the site's own labels.
// Goldman 2013 (PMID 24174581) gives two benchmarks, 6 to 7.99 s and 8 s or more, and none below 6 s.
{
  const src = [cut(sc, 'function scoreT25(t1,t2)'), cut(sc, 'function calcT25FW()')].join(';');
  const run = (a, b) => { const out = { innerHTML: '' }; new Function('el', '_num', 'interp', 'zWalk', '_flagIds', src + '; calcT25FW();')(id => id === 't25fw_out' ? out : { value: id === 't25fw_1' ? String(a) : String(b) }, _num, interp, () => 0.3, () => {}); return out.innerHTML; };
  const r = [run(5.99, 5.99), run(6, 6), run(7.99, 7.99), run(8, 8)];
  ok('T25FW result has no good / warn / bad colour at any time', src.length > 400 && r.every(h => /class="bigscore">\d/.test(h) && !/interp (good|warn|bad)/.test(h)), r[3].slice(0, 200));
  ok('T25FW result has no "typical" or "reduced" label', r.every(h => !/typical|reduced/i.test(h)));
  ok('T25FW states the two Goldman 2013 benchmarks and where the time sits', r.every(h => /Goldman 2013[^.]*two[^.]*benchmarks: 6 to 7\.99 s[^.]*and 8 s or more/.test(h)) && /This time is below both benchmarks\./.test(r[0]) && /This time is in the 6 to 7\.99 s range\./.test(r[1]) && /This time is in the 6 to 7\.99 s range\./.test(r[2]) && /This time is at 8 s or more\./.test(r[3]), r[1].slice(100, 500));
  const bar = (sc.match(/t25fw_out:\{[^\n]*?unit:"s",dp:2\}/) || [''])[0];
  ok('T25FW bar: benchmark labels, one neutral colour', /\[6,"Below 6 s","n"\],\[8,"6 to 7\.99 s","n"\],\[15,"8 s or more","n"\]/.test(bar) && /\.sb-n\{background:/.test(sc), bar);
  ok('T25FW panel cites Goldman 2013 for the benchmarks', /<b>Benchmarks:<\/b>[^\n]*Goldman MD et al\. <em>Neurology<\/em> 2013;81\(21\):1856&ndash;63/.test(sc));
}

// BICAMS called every z above -1.5 "Within normal range"; the SDMT, BVMT-R and CVLT-II tools call a z between
// -1.5 and -0.5 "borderline" (Parmenter 2010 bands). Same z, same word, same colour. The impaired count is unchanged.
{
  const src = cut(sc, 'function calcBICAMS()');
  const run = (zs) => { const out = { innerHTML: '' }; const vals = { sdmt_raw: '50', bv1: '5', bv2: '5', bv3: '5', cv1: '9', cv2: '9', cv3: '9', cv4: '9', cv5: '9', bic_age: '40', bic_sex: 'F', bic_edu: '14', sdmt_ver: 'written' };
    new Function('el', '_num', 'interp', '_srcOor', '_SRC_OOR_TXT', 'sdmtWrittenFellows', 'SDMT_NORM', '_ageBand', 'cvltNormPar', 'bvmtNormPar', '_zStripHTML', '_parNote', src + '; calcBICAMS();')(
      id => id === 'bicams_out' ? out : (id in vals ? { value: vals[id] } : null), _num, interp, () => false, 'oor', () => ({ z: zs[0] }), {}, () => 0, () => ({ z: zs[1] }), () => ({ z: zs[2] }), () => '', () => '');
    return [...out.innerHTML.matchAll(/<div class="rep-row ?(\w*)">[\s\S]*?<div class="rep-mean">([^<]*)<\/div>/g)].map(m => m[1] + '|' + m[2]).concat([out.innerHTML]); };
  const r = run([-0.95, -1.5, -0.49]), edge = run([-0.5, -1.49, 0.8]);
  ok('BICAMS row: z -0.95 is borderline (amber), as in the SDMT tool', src.length > 1500 && r[0] === 'warn|Borderline (z between -1.5 and -0.5)', r.slice(0, 3).join(' ; '));
  ok('BICAMS row: z -1.5 is impaired, z -0.49 is within the normal range', r[1] === 'bad|Impaired (z &le; -1.5)' && r[2] === 'good|Within normal range');
  ok('BICAMS row: boundaries equal those of _zPlain (-0.5 and -1.49 borderline)', edge[0].startsWith('warn|Borderline') && edge[1].startsWith('warn|Borderline') && edge[2] === 'good|Within normal range');
  ok('BICAMS impaired count is unchanged (1 of 3)', /1 of 3 cognitive domain\(s\) impaired \(z &le; -1\.5\)/.test(r[3]) && /0 of 3 cognitive domain\(s\) impaired/.test(edge[3]));
  const zp = new Function(cut(sc, 'function _zPlain(z)') + '; return _zPlain;')();
  ok('single tools use the same three ranges', /borderline/.test(zp(-0.95)) && /borderline/.test(zp(-0.5)) && /impaired range/.test(zp(-1.5)) && /normal range/.test(zp(-0.49)));
  // T is printed as a whole number, so z -1.46 printed "T = 35" as borderline beside a note "T<=35 ~ impaired".
  ok('the T note no longer gives a cut-off on the rounded T', !/T&le;35 ~ impaired/.test(sc) && (sc.match(/T = 50 \+ 10&times;z \(mean=50, SD=10\), shown rounded\. The range is decided on the z-score \(impaired at z &le; -1\.5\), not on the rounded T\./g) || []).length === 2);
}

// Exports. (1) The CSV "Result" cell held the chart labels with no separator ("70 correctImpairedBorderlineNormal-30+3z = ..."),
// so a search for "Impaired" matched every row. (2) The converter refused 777 for the 9-HPT, the MSFC manual code for a hand
// that cannot complete, which the 9-HPT tool accepts. (3) Original MSSS printed with 3 decimals in the converter and 2 in the tool.
// (4) PIRA paste kept the impossible date 2025-02-30 (read as 2 March).
{
  const rt = new Function('el', cut(sc, 'function _resultText(toolId)') + '; return _resultText;');
  const mkOut = () => { const parts = [['scoreline', '70 correct'], ['scorebar', 'ImpairedBorderlineNormal-30+3z = 0.69'], ['interp', 'Norm-based: z = 0.69.'], ['viz', '-3 0 +3'], ['note', 'Norms: Strober 2020.']].map(p => ({ cls: p[0], t: p[1] }));
    const node = { querySelectorAll: sel => sel.split(',').some(x => x.trim()[0] !== '.') ? parts.filter(p => !p.gone).map(p => ({ append: x => { p.t += x; } })) : parts.filter(p => sel.split(',').map(x => x.trim().slice(1)).includes(p.cls)).map(p => ({ remove: () => { p.gone = true; } })),
      get textContent() { return parts.filter(p => !p.gone).map(p => p.t).join(''); } };
    return { cloneNode: () => node, get textContent() { return parts.map(p => p.t).join(''); } }; };
  const txt = rt(() => mkOut())('sdmt');
  ok('CSV result text leaves out the chart labels', txt.length > 10 && !/Impaired|Borderline|Normal-3|-3 0 \+3/.test(txt), txt);
  ok('CSV result text keeps the score, the interpretation and the note, separated', txt === '70 correct Norm-based: z = 0.69. Norms: Strober 2020.', txt);
  ok('CSV result text of a missing panel is empty', rt(() => null)('x') === '');

  const fe = new Function('CONV_FIELDS', '_msqRec', cut(sc, 'function _convFieldErr(id,vals)') + '; return _convFieldErr;')({ nhpt: [[0.1, 300], [0.1, 300], [0.1, 300], [0.1, 300]], t25fw: [[0.1, 300], [0.1, 300]] }, () => null);
  ok('converter accepts 777 for a 9-HPT hand that cannot complete', fe('nhpt', ['777', '777', '25', '25']) === null && fe('nhpt', ['20.5', '21', '22', '23']) === null);
  ok('converter still refuses other 9-HPT times above 300 s and any T25FW 777', /outside 0\.1-300/.test(fe('nhpt', ['776', '20', '20', '20']) || '') && /outside 0\.1-300/.test(fe('nhpt', ['301', '20', '20', '20']) || '') && /outside 0\.1-300/.test(fe('t25fw', ['777', '6']) || ''));
  ok('converter 9-HPT format line explains 777', /nhpt:\{label:"9-HPT - hand dexterity", n:4, fmt:"[^"]*777[^"]*MSFC manual[^"]*"/.test(sc));
  const zp = new Function('MSFC_REF', cut(sc, 'function _armRecip(nh)') + ';' + cut(sc, 'function zPeg(nh)') + ';' + cut(sc, 'function scoreNHPT(d1,d2,n1,n2)') + '; return v=>zPeg(scoreNHPT(v[0],v[1],v[2],v[3]));')({ pegM: 0.0439, pegSD: 0.0101 });
  ok('9-HPT 777 in both hands scores z -4.22 (MSFC manual example)', Math.abs(zp([777, 777, 777, 777]) + 4.2191) < 0.0005);

  ok('MS severity tool and converter print the same decimals (ARMSS 2, updated MSSS 2, original MSSS 3)', /Original MSSS <b>'\+mo\.toFixed\(3\)\+'<\/b>/.test(sc) && /updated\) <b>'\+mu\.toFixed\(2\)\+'<\/b>/.test(sc) && /"MSSS \(updated\)":_fx\(u,2\), "MSSS \(original\)":_fx\(o,3\)/.test(sc) && /return \{ARMSS:_fx\(r,2\)\};/.test(sc));
  const fx = new Function(cut(sc, 'function _fx(x,d)') + '; return _fx;')();
  ok('_fx keeps trailing zeros and gives an empty cell for no value', fx(5.2, 3) === '5.200' && fx(6.3, 2) === '6.30' && fx(null, 2) === '' && fx(5.267, 3) === '5.267');

  const iso = new Function(cut(sc, 'function _pd(s)') + ';' + cut(sc, 'function _piraIso(s)') + '; return _piraIso;')();
  ok('PIRA paste refuses impossible ISO dates', iso('2025-02-30') === null && iso('2025-04-31') === null && iso('2023-02-29') === null && iso('2025-13-01') === null && iso('2025-00-10') === null);
  ok('PIRA paste keeps real dates in both formats', iso('2024-02-29') === '2024-02-29' && iso('2025-12-31') === '2025-12-31' && iso('2/29/2024') === '2024-02-29' && iso('02/30/2025') === null && iso(' 2025-01-05 ') === '2025-01-05');
}

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v40 deep review, Score Hub: ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
