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

// Citations and sourced statements (each record re-opened in PubMed or in the PDF before the text was changed).
{
  const refs = sc.slice(sc.indexOf('<div class="ref-cat">Cognition</div>'), sc.indexOf('Proprietary instruments (BVMT-R, CVLT-II, SDMT)'));
  ok('Balcer 2007 pages are 1299-304 (PMID 17438220)', (sc.match(/2007;68\(16\):1299&ndash;304/g) || []).length === 3 && !/1299&ndash;305/.test(sc));
  ok('Marrie and Goldman 2007 (Performance Scales) is no longer given as the PDDS self-report source', !/Self-report version: Marrie RA, Goldman M/.test(sc) && (sc.match(/Disease Steps \(the clinician-rated original\): Hohol MJ/g) || []).length === 2);
  ok('Check my MS credits the PDDS wording to NARCOMS, not Hohol 1995', /official PDDS wording \(NARCOMS Registry\)/.test(sc) && !/official PDDS wording \(Hohol 1995\)/.test(sc));
  ok('the -1.5 cut-off is sourced to Parmenter 2010, not to Langdon 2012 or "across MS cognitive research"', /a commonly used impairment cut-off \(for example Parmenter BA et al\./.test(sc) && !/used across MS cognitive research/.test(sc));
  ok('Kunchok 2021 cohort: "most of them" on the four DMTs; rituximab n = 5 named', /2,293 patients in MSBase, most of them on interferon-beta/.test(sc) && /very few patients on anti-CD20 or other newer DMTs were in the analysis \(5 on rituximab\)/.test(sc));
  ok('timed tests: "slower than the reference value" (Muller 2023 roving reference), in the panel and in the result note', (sc.match(/more than 20% slower than the reference value/g) || []).length === 2 && !/20% slower than baseline/.test(sc));
  ok('pain bands name the population they were derived in (Serlin 1995, cancer pain)', (sc.match(/derived in (people with )?cancer pain/g) || []).length === 4);
  ok('22.8 s is shown as arithmetic, not as a cohort mean time', /\(1 \/ 0\.0439 = 22\.8 s; the manual gives the mean of 1\/time, not a mean time\)/.test(sc) && !/equivalent to ~22\.8 sec/.test(sc));
  ok('ASCEND is cited by its trial paper (Kapoor 2018) and the registry number', /ASCEND counted an increase of 20% or more in the 9-HPT on either hand \(Kapoor R et al\. <em>Lancet Neurol<\/em> 2018;17\(5\):405&ndash;15; ClinicalTrials\.gov NCT01416181\)/.test(sc) && /ASCEND: Kapoor R, Ho PR, Campbell N et al\./.test(refs));
  const neda = sc.slice(sc.indexOf('id="p_neda"'), sc.indexOf('</section>', sc.indexOf('id="p_neda"')));
  ok('NEDA panel shows its sources (Havrdova 2009; Kappos 2016 for the 0.4% threshold)', /<b>Sources:<\/b> NEDA-3 \(disease-activity-free\): Havrdov&aacute; E et al\. <em>Lancet Neurol<\/em> 2009;8\(3\):254&ndash;60\. NEDA-4[^<]*Kappos L et al\. <em>Mult Scler<\/em> 2016;22\(10\):1297&ndash;305/.test(neda));
  ok('ARR: no unsourced "every trial" or "standard endpoint" claim', !/core efficacy measure in every/.test(sc) && !/standard efficacy endpoint/.test(sc) && /plain arithmetic: there is no instrument, table or cut-off behind it/.test(refs));
  ok('reference list holds Marrie 2021, Schwartz 2016, Erdodi 2018 and the MSFC manual', /Marrie RA, Whitehouse CE, Patel R et al\.[^<]*<em>Front Neurol<\/em> 2021;11:621010/.test(refs) && /Schwartz ES, Erdodi L, Rodriguez N et al\. <em>J Int Neuropsychol Soc<\/em> 2016;22\(8\):851&ndash;8/.test(refs) && /Erdodi LA, Abeare CA, Medoff B et al\. <em>Arch Clin Neuropsychol<\/em> 2018;33\(7\):845&ndash;60/.test(refs) && /Fischer JS, Jak AJ, Kniker JE, Rudick RA, Cutter G\. <em>Multiple Sclerosis Functional Composite \(MSFC\) Administration and Scoring Manual<\/em>\. Revised October 2001\. National Multiple Sclerosis Society/.test(refs));
  // every "Name YYYY" source named in the visible text of these four has a full entry in the list
  ok('in-text sources Marrie 2021, Schwartz 2016, Erdodi 2018 are still cited in the panels', /Marrie RA et al\. <em>Front Neurol<\/em> 2021/.test(sc) && /Schwartz ES et al\./.test(sc) && /Erdodi LA et al\./.test(sc));
  ok('Benedict 2006 is not cited without an entry', !/Benedict RHB et al\. <em>J Int Neuropsychol Soc<\/em> 2006/.test(sc));
  ok('ARMSS text names the three source countries, not "worldwide"', /26,058 patients in Sweden, Canada and the United Kingdom/.test(sc) && !/MS patients worldwide/.test(sc));
  ok('MFIS 21-item version: published by Paralyzed Veterans of America, not the National MS Society', (sc.match(/Paralyzed Veterans of America; 1998/g) || []).length === 2 && !/Clinical Practice Guidelines, 1998 \(National MS Society\)/.test(sc) && !/NMSS Clinical Practice Guidelines 1998/.test(sc));

  // MS severity tool: outside the tables it said nothing (age 80: no ARMSS and no reason; 35 years: the 30-year row, silently).
  const src = cut(sc, 'function calcEDSSage()');
  const run = (age, dur) => { const out = { innerHTML: '' }; const v = { edss_v: '3.0', edss_age: age, edss_dur: dur };
    new Function('el', '_num', 'interp', 'EDSS_MEANING', 'computeARMSS', 'computeMSSSupd', 'computeMSSSorig', '_decileHTML', src + '; calcEDSSage();')(id => id === 'edss_out' ? out : { value: v[id] }, _num, interp, {},
      (e, a) => (a == null || Math.floor(a) < 18 || Math.floor(a) > 75) ? null : 3.51, (e, d) => d == null ? null : 4.92, (e, d) => d == null ? null : 5.267, (rows, note) => '<i>' + note + '</i>');
    return out.innerHTML; };
  ok('MS severity: age 80 says why there is no ARMSS and prints no ARMSS number', src.length > 800 && /No ARMSS at this age: the published ARMSS table covers ages 18 to 75/.test(run('80', '')) && !/ARMSS \(severity by age\): /.test(run('80', '')) && /No ARMSS at this age/.test(run('17.9', '')));
  ok('MS severity: ages 18 and 75.9 give ARMSS and no range note', [run('18', ''), run('75.9', '')].every(h => /ARMSS \(severity by age\): 3\.51/.test(h) && !/No ARMSS at this age/.test(h)));
  ok('MS severity: a duration above 30 years says that the 30-year row is used', /Disease duration above 30 years: the published MSSS tables end at 30 years, so the 30-year row is used/.test(run('50', '35')) && !/30-year row/.test(run('50', '30')) && !/30-year row/.test(run('50', '10')));
  ok('MS severity chart note names the plotted score (updated MSSS, Manouchehrinia 2017)', /updated MSSS, Manouchehrinia 2017\): 5 is the middle/.test(run('50', '10')) && !/MSSS, Roxburgh 2005\): 5 is/.test(sc));
}

// Questionnaire wording against the published forms (PHQ-9 and GAD-7: Pfizer forms, University of Washington copies;
// PDDS: NARCOMS form; MFIS and the MSQLI scales: MSQLI manual 1997; MSQOL-54: instrument pages).
{
  ok('PHQ-9 stem as on the form', /bothered by any of the following problems\?&rdquo;/.test(sc));
  ok('GAD-7 stem as on the form', /anxiety screen\. &ldquo;Over the last 2 weeks, how often have you been bothered by the following problems\?&rdquo;/.test(sc));
  ok('PHQ-9 items 8 and 9 as on the form', /could have noticed\? Or the opposite - being so fidgety or restless/.test(sc) && /9:"Thoughts that you would be better off dead or of hurting yourself in some way"/.test(sc));
  ok('GAD-7 items 1 and 7 as on the form', /1:"Feeling nervous, anxious or on edge"/.test(sc) && /7:"Feeling afraid as if something awful might happen"/.test(sc));
  ok('PDDS shows the instruction of the form', /This scale focuses mainly on how well you walk\./.test(sc) && !/Tap the step that best describes you/.test(sc));
  ok('MFIS item 10 as in the MSQLI manual (1997)', /10:"I have had trouble maintaining physical effort for long periods\."/.test(sc));
  ok('MSQOL-54 topic labels 49, 51 and 52 name the item topic', /49:"Sexual - satisfying partner"/.test(sc) && /51:"Bowel \/ bladder and social activities"/.test(sc) && /52:"Pain and enjoyment of life"/.test(sc));
  ok('MSQOL-54 composite sentence says what the code does (one answered item per subscale)', !/subscales must be complete/.test(sc) && /Each of the 8 subscales needs at least one answered item/.test(sc) && /Each of the 5 subscales needs at least one answered item/.test(sc));
  const comp = new Function(cut(sc, 'function _msqComposite(parts)') + '; return _msqComposite;')();
  ok('MSQOL-54 composite: a missing subscale gives no composite', comp([[0.5, 80], [0.5, null]]) === null && comp([[0.5, 80], [0.5, 60]]) === 70);
  ok('PROMIS answer label "A little bit"; card description lists the four topics', /\[2,"A little bit"\]/.test(sc) && /desc:"PROMIS-4a: mental sharpness, memory, keeping track, thinking speed\."/.test(sc));
  ok('MSQLI: PES, BLCS, BWCS and IVIS keep the two closing sentences of the form', (sc.match(/Please answer every question\. If you are not sure which answer to select, please choose the one answer that comes closest to describing you\./g) || []).length >= 8 && ['interfered with that aspect of your life during the past 4 weeks', 'based on your bladder function during the past 4 weeks', 'based on your bowel function during the past 4 weeks', 'based on how your vision has been during the past 4 weeks'].every(t => sc.includes(t + '. Please answer every question.')));
  ok('HealthMeasures note names the instrument and the file limit', /choose the instrument PROMIS-29 Profile v2\.1; a file holds one instrument only and may be up to 200 KB \(about 4,000 rows\)/.test(sc));

  // PDDS result: green / amber / red by step was a self-made band (no published cut-off).
  const pd = cut(sc, 'function calcPDDS()');
  const pdds = v => { const out = { innerHTML: '' }; new Function('el', '_num', 'interp', 'PDDS_LABELS', 'pmsss', '_ord', pd + '; calcPDDS();')(id => id === 'pdds_out' ? out : { value: id === 'pdds_v' ? String(v) : '' }, _num, interp, {}, () => null, x => x); return out.innerHTML; };
  ok('PDDS result is neutral at every step', pd.length > 300 && [0, 1, 2, 4, 6, 7, 8].every(v => /interp neutral/.test(pdds(v)) && !/interp (good|warn|bad)/.test(pdds(v))), pdds(8).slice(0, 160));

  // Paste box: ABC values that are not multiples of 10 were dropped while the message said "Filled 16 answers".
  const qf = cut(sc, 'function qpasteFill(id)');
  const paste = (vals, opts) => { const set = {}; const msg = { textContent: '' };
    new Function('QPASTE', 'el', '_convRangeErr', '_convFieldErr', 'setScale', 'window', qf + '; qpasteFill("abc");')({ abc: { px: 'abc_', n: vals.length, rng: 'abc', calc: 'calcABC' } },
      id => id === 'qp_abc' ? { value: vals.join(', ') } : id === 'qpm_abc' ? msg : { tagName: 'SELECT', options: opts.map(o => ({ value: String(o) })) }, () => null, () => null, (px, i, v) => { set[i] = v; }, { calcABC() {} });
    return { msg: msg.textContent, n: Object.keys(set).length }; };
  const tens = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  const mixed = paste([80, 85, 90, 95, 88, 100], tens), clean = paste([80, 90, 100, 0, 50, 60], tens);
  ok('paste box counts only the answers it filled and names the items it skipped', mixed.n === 3 && /^Filled 3 answers\. Not filled: items 2, 4, 5 \(the value is not one of the answer options on this page\)\. Check them against the form\.$/.test(mixed.msg), mixed.msg);
  ok('paste box message is unchanged when every value is an answer option', clean.n === 6 && clean.msg === 'Filled 6 answers. Check them against the form.', clean.msg);

  // PHQ-9 item 9: the tool message is written for a clinician; the patient card and the guided patient flow showed it to the patient.
  const phqSrc = ['function _diffNote(){return "";}', cut(sc, 'function twoItem(o)'), cut(sc, 'function _twoItemNote('), cut(sc, 'function scorePHQ(items)'), cut(sc, 'function readPHQ()'), cut(sc, 'function calcPHQ()')].join(';');
  const phq = flow => { const out = { innerHTML: '' }; new Function('el', '_num', 'interp', 'document', 'PHQ9_I9_PATIENT', phqSrc + '; calcPHQ();')(id => id === 'phq9_out' ? out : { value: id === 'phq_9' ? '1' : '0', parentNode: { classList: { toggle() {} } } }, _num, interp, { body: { classList: { contains: c => flow && c === 'patient-flow' } } }, 'PATIENT TEXT'); return out.innerHTML; };
  ok('PHQ-9 item 9 in the tool: clinician wording, marked for the card', /<div class="interp bad phq9-i9"><b>Item 9 endorsed\.<\/b>[^<]*Talk with the person directly/.test(phq(false)));
  ok('PHQ-9 item 9 in the guided patient flow: patient wording', /<div class="interp bad phq9-i9">PATIENT TEXT<\/div>/.test(phq(true)) && !/Talk with the person directly/.test(phq(true)));
  ok('patient wording addresses the patient and keeps 988 and the no-monitoring sentence', /var PHQ9_I9_PATIENT="<b>You reported thoughts of being better off dead or of self-harm\.<\/b> Please reach out for support now\.[^"]*<b>988<\/b>[^"]*MSpectrum does not monitor answers or alert anyone\."/.test(sc));
  const ps = cut(sc, 'function patientSummary(toolId,name)');
  const i9 = { innerHTML: 'clinician text' }; const els = {}; const g = id => els[id] || (els[id] = { textContent: '', innerHTML: '', classList: { add() {} }, appendChild() {} });
  new Function('el', 'TOOL_INFO', 'PHQ9_I9_PATIENT', 'window', 'document', ps + '; patientSummary("phq9","PHQ-9");')(id => id === 'phq9_out' ? { textContent: 'x', cloneNode: () => ({ innerHTML: 'body', querySelectorAll: sel => sel === '.phq9-i9' ? [i9] : [] }) } : id === 'p_phq9' ? null : g(id), {}, 'PATIENT TEXT', {}, { createElement: () => ({}) });
  ok('patient summary card replaces the item 9 message with the patient wording', i9.innerHTML === 'PATIENT TEXT' && els.pc_title.textContent === 'PHQ-9: your result');
}

// Number boxes: a typed decimal comma was dropped by the browser, so "5,2" became 52 (T25FW 52.00 s).
{
  const a = sc.indexOf('// Number boxes reject Arabic-Indic and Persian digits'), block = sc.slice(a, sc.indexOf('</script>', a));
  let handler = null; const ins = [];
  const doc = { addEventListener: (ev, fn) => { if (ev === 'beforeinput') handler = fn; }, execCommand: (c, u, txt) => { ins.push(txt); return true; } };
  new Function('document', 'Event', block)(doc, function () {});
  const type = (data, value, type) => { ins.length = 0; let stopped = false; handler({ target: { tagName: 'INPUT', type: type || 'number', value: value, dispatchEvent() {} }, data, preventDefault() { stopped = true; } }); return (stopped ? 'stopped:' : 'default:') + ins.join('|'); };
  ok('a typed comma in a number box is entered as the decimal point', a > 0 && typeof handler === 'function' && type(',', '5') === 'stopped:.' && type('\u060C', '5') === 'stopped:.');
  ok('a second decimal mark is not added', type(',', '5.2') === 'stopped:');
  ok('text boxes and ordinary digits are left to the browser', type(',', '5', 'text') === 'default:' && type('7', '5') === 'default:' && type('.', '5') === 'default:');
  ok('Arabic-Indic and Persian digits and the Arabic decimal mark still convert', type('\u0665', '') === 'stopped:5' && type('\u06F5\u066B\u06F2', '') === 'stopped:5.2');
}

// Keyboard and accessible names. The nine PDDS steps were divs with a click handler only: Tab skipped them and a
// screen reader did not announce them as choices. The PIRA paste box had no accessible name.
{
  const opts = sc.match(/<div class="item pdds-opt"[^>]*>/g) || [];
  ok('each of the 9 PDDS steps is a focusable radio choice', opts.length === 9 && opts.every((o, i) => o.includes('role="radio"') && o.includes('tabindex="0"') && o.includes('aria-checked="false"') && o.includes('data-v="' + i + '"') && o.includes('onclick="setPdds(' + i + ')"')) && /role="radiogroup" aria-label="PDDS step, 0 to 8"/.test(sc));
  const a = sc.indexOf('function setPdds(n)'), src = sc.slice(a, sc.indexOf('\n', sc.indexOf('document.addEventListener("keydown"', a)));
  let key = null; const calls = []; const els = [0, 1, 2].map(v => ({ v, cls: {}, attr: {}, classList: { toggle(c, on) { els[v].cls[c] = on; }, contains: c => c === 'pdds-opt' }, getAttribute: () => String(v), setAttribute(k, x) { els[v].attr[k] = x; } }));
  const hidden = { value: '' };
  new Function('el', 'document', 'calcPDDS', src)(() => hidden, { querySelectorAll: () => els, addEventListener: (ev, fn) => { if (ev === 'keydown') key = fn; } }, () => calls.push(hidden.value));
  const press = (k, target) => { let stopped = false; key({ key: k, target, preventDefault() { stopped = true; } }); return stopped; };
  ok('Enter and Space select the focused PDDS step', typeof key === 'function' && press('Enter', els[2]) && hidden.value === 2 && press(' ', els[1]) && hidden.value === 1 && calls.length === 2);
  ok('the selected step is announced (aria-checked) and the others are not', els[1].attr['aria-checked'] === 'true' && els[0].attr['aria-checked'] === 'false' && els[2].attr['aria-checked'] === 'false' && els[1].cls.sel === true && els[2].cls.sel === false);
  ok('other keys and other elements are left alone', !press('a', els[0]) && !press('Enter', { classList: { contains: () => false } }) && !press('Tab', els[0]) && hidden.value === 1);
  ok('the keyboard focus on a PDDS step is visible', /\.pdds-opt:focus-visible\{outline:2px solid #1e4a6e;outline-offset:2px\}/.test(sc));
  ok('the PIRA paste box has an accessible name', /<textarea id="pira_paste"[^>]*aria-label="Visits to paste, one per line"/.test(sc));
}

// Small corrections.
{
  ok('FSS option 4 has no anchor word (Krupp 1989 anchors 1 and 7 only)', /4:"4",5:"5"/.test(sc) && !/4 - Neutral/.test(sc) && /1:"1 - Strongly disagree"/.test(sc) && /7:"7 - Strongly agree"/.test(sc));
  ok('FSS: the 5% and 91% figures are placed in the Results text, the means in Table 3', /1989: means in Table 3, percentages in the Results text\)/.test(sc));
  // MSIS-29 converter refused a line with one blank; the tool page scores the subscale that is complete.
  const rng = new Function('CONV_RNG', cut(sc, 'function _convRangeErr(id,vals)') + '; return _convRangeErr;')(JSON.parse((sc.match(/const CONV_RNG=(\{[^;]*\});/) || ['', '{}'])[1].replace(/(\w+):/g, '"$1":')));
  const a = sc.indexOf(' msis:{label:"MSIS-29 - MS impact"'), entry = sc.slice(a + 6, sc.indexOf('\n mfis:', a) > 0 ? sc.indexOf('\n mfis:', a) : sc.indexOf('}},\n', sc.indexOf('return {"Physical (0-100)"', a)) + 2);
  const score = new Function('MSIS_PHYS', 'MSIS_PSY', '_fx', '_mkO', cut(sc, 'function scoreMSIS(items)') + '; return (' + entry.replace(/,\s*$/, '') + ').score;')(
    Array.from({ length: 20 }, (_, k) => k + 1), Array.from({ length: 9 }, (_, k) => k + 21), (x, d) => (x == null || x === '' || isNaN(x)) ? '' : Number(x).toFixed(d), (v, n) => { const o = {}; for (let i = 0; i < n; i++) { const t = String(v[i]).trim(); o[i + 1] = (t === '' || /^na$/i.test(t) || isNaN(Number(t))) ? null : Number(t); } return o; });
  const full = Array(29).fill('3'), blank29 = full.slice(0, 28).concat(['NA']), blank1 = ['NA'].concat(full.slice(1));
  ok('MSIS-29 converter: item 29 blank still gives the physical score', rng('msis', blank29) === null && score(blank29)['Physical (0-100)'] === '50.0' && score(blank29)['Psychological (0-100)'] === '');
  ok('MSIS-29 converter: item 1 blank still gives the psychological score', score(blank1)['Physical (0-100)'] === '' && score(blank1)['Psychological (0-100)'] === '50.0');
  ok('MSIS-29 converter: complete line unchanged; no complete subscale gives a message', score(full)['Physical (0-100)'] === '50.0' && score(full)['Psychological (0-100)'] === '50.0' && /no complete subscale/.test(score(['NA'].concat(full.slice(1, 28)).concat(['NA']))._err || '') && /at least 9 answers are needed/.test(rng('msis', Array(29).fill('NA')) || ''));
  ok('Check my MS: a row that cannot be built is reported in the console', (cut(sc, 'function buildReport()').match(/\}catch\(e\)\{ _repRowErr\(e\); \}/g) || []).length === 3 && /function _repRowErr\(e\)\{ try\{ console\.warn\(/.test(sc));
}

// Reduced motion: scripted scrolling still animated (owner rule: every motion stops).
{
  const mk = reduce => new Function('window', cut(sc, 'function _scrollBeh()') + '; return _scrollBeh();')({ matchMedia: q => ({ matches: reduce && /prefers-reduced-motion: reduce/.test(q) }) });
  ok('scripted scrolling is instant with reduced motion and smooth without', mk(true) === 'auto' && mk(false) === 'smooth' && new Function('window', cut(sc, 'function _scrollBeh()') + '; return _scrollBeh();')({}) === 'smooth');
  ok('no scripted scroll in the Score Hub is always smooth', !/behavior:\s*\\?["']smooth/.test(sc) && (sc.match(/behavior:_scrollBeh\(\)/g) || []).length === 5);
}

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v40 deep review, Score Hub: ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
