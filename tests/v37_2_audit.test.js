// v37.2 source audit: lookup tables and worked examples, with expected values taken from the papers
// (never from MSpectrum's own output). Each block names the paper and the table or page.
const fs = require('fs'); const path = require('path');
const { install } = require('./dom_stub');
install();
const html = fs.readFileSync(path.join(__dirname, '..', 'scores.html'), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;\n');
try { (0, eval)(code + '\n;globalThis.__A = { PMSSS, SDMT_NORM, FELLOWS_W_CUTS, SDMT_RCI, MSFC_REF, RAND36_SCALES, MSQOL_SUBS, CONV };'); } catch (e) {}
const A = global.__A || {};
const G = (n) => { try { return (0, eval)(n); } catch (e) { return undefined; } };

const cases = [];
function ok(name, cond) { cases.push({ name, ok: !!cond }); }
const near = (a, b, tol) => a != null && Math.abs(a - b) <= tol;

// Expand a published raw-range table into raw -> scaled. rows: [scaled, lo, hi]
function expand(rows) { const m = {}; for (const [sc, lo, hi] of rows) for (let r = lo; r <= hi; r++) m[r] = sc; return m; }
// A lookup must never go down as the raw score goes up, and may skip a step only where the source has no row for it.
function monotoneWithGaps(name, fn, lo, hi, allowedGaps) {
  let prev = null, down = [], gaps = [];
  for (let r = lo; r <= hi; r++) {
    const v = fn(r);
    if (prev != null && v < prev) down.push(r);
    if (prev != null && v > prev + 1) for (let s = prev + 1; s < v; s++) gaps.push(s);
    prev = v;
  }
  ok(`${name}: never decreases as raw rises`, down.length === 0);
  ok(`${name}: skipped scaled scores = gaps in the source (${allowedGaps.join(',') || 'none'})`, gaps.join(',') === allowedGaps.join(','));
}

// ---------- Parmenter 2010 (MACFIMS) Table 1, raw to scaled, typed from the table image ----------
const CVLT_TL = expand([[2,0,31],[4,32,35],[5,36,43],[6,44,46],[7,47,48],[8,49,51],[9,52,53],[10,54,57],[11,58,60],[12,61,63],[13,64,66],[14,67,70],[15,71,73],[16,74,74],[18,75,80]]);
const CVLT_DR = expand([[3,0,5],[4,6,6],[5,7,8],[6,9,9],[7,10,10],[8,11,11],[9,12,12],[10,13,13],[12,14,14],[13,15,15],[16,16,16]]);
const BVMT_TL = expand([[2,0,12],[3,13,13],[4,14,15],[5,16,16],[6,17,19],[7,20,22],[8,23,24],[9,25,26],[10,27,28],[11,29,30],[12,31,31],[13,32,32],[14,33,33],[15,34,35],[18,36,36]]);
const BVMT_DR = expand([[3,0,5],[5,6,7],[6,8,8],[8,9,9],[9,10,10],[10,11,11],[13,12,12]]);
for (const [name, fnName, tab, lo, hi, gaps] of [
  ['CVLT-II Total Learning', 'cvltScaledPar', CVLT_TL, 0, 80, [3, 17]],
  ['CVLT-II Delayed Recall', '_ldfrScaled', CVLT_DR, 0, 16, [11, 14, 15]],
  ['BVMT-R Total Learning', 'bvmtScaledPar', BVMT_TL, 0, 36, [16, 17]],
  ['BVMT-R Delayed Recall', '_bvmtDrScaled', BVMT_DR, 0, 12, [4, 7, 11, 12]],
]) {
  const fn = G(fnName);
  const miss = []; for (let r = lo; r <= hi; r++) if (!fn || fn(r) !== tab[r]) miss.push(r);
  ok(`Parmenter 2010 Table 1 ${name}: every raw ${lo}-${hi} matches the paper`, miss.length === 0);
  if (fn) monotoneWithGaps(`Parmenter 2010 Table 1 ${name}`, fn, lo, hi, gaps);
}
// Table 4 regressions and Table 2 residual SDs, values typed from the paper (sex: male = 1, female = 2)
{
  const pred = (c, a, a2, sx, ed, age, sex, edu) => c + a * age + a2 * age * age + sx * sex + ed * edu;
  const n1 = G('cvltNormPar')(50, 40, 2, 16);   // raw 50 -> scaled 8
  ok('Parmenter Table 4 CVLT-II TL: z = (8 - pred) / 2.8248', n1 && near(n1.z, (8 - pred(5.533, -0.038, 0, 2.451, 0.093, 40, 2, 16)) / 2.8248, 1e-9));
  const n2 = G('bvmtNormPar')(25, 35, 1, 12);   // raw 25 -> scaled 9
  ok('Parmenter Table 4 BVMT-R TL: z = (9 - pred) / 2.70744', n2 && near(n2.z, (9 - pred(-3.216, 0.437, -0.006, 0.844, 0.391, 35, 1, 12)) / 2.70744, 1e-9));
  const t3 = G('bvmtDrT')(10, 45, 2, 14);       // raw 10 -> scaled 9
  ok('Parmenter Table 4 BVMT-R DR: T = 50 + 10 (9 - pred) / 2.37938', near(t3, 50 + 10 * (9 - pred(5.333, 0.279, -0.004, 0.458, 0.01, 45, 2, 14)) / 2.37938, 1e-9));
  const t4 = G('ldfrT')(13, 50, 1, 16);         // raw 13 -> scaled 10
  ok('Parmenter Table 4 CVLT-II DR: T = 50 + 10 (10 - pred) / 2.93344', near(t4, 50 + 10 * (10 - pred(1.648, 0.245, -0.003, 1.661, 0.073, 50, 1, 16)) / 2.93344, 1e-9));
}

// ---------- Fellows 2020 written SDMT scaled table: upper bounds must rise, one scaled step each ----------
{
  const c = A.FELLOWS_W_CUTS || [];
  ok('Fellows 2020 written SDMT cut-offs strictly increase', c.length === 17 && c.every((v, i) => i === 0 || v > c[i - 1]));
  const fn = G('sdmtWrittenScaled');
  if (fn) monotoneWithGaps('Fellows 2020 written SDMT raw to scaled', fn, 0, 110, []);
}

// ---------- Strober 2020 worked example (Discussion): woman, 30, 16 years of education, oral raw 66 -> standard score 90 ----------
{
  const ms = A.SDMT_NORM && A.SDMT_NORM.hi && A.SDMT_NORM.hi.F && A.SDMT_NORM.hi.F[G('_ageBand')(30)];
  ok('Strober 2020 Table 5: female, education >= 16, age 25-34 = 70.41 (7.23)', ms && ms[0] === 70.41 && ms[1] === 7.23);
  const ss = ms && 100 + 15 * (66 - ms[0]) / ms[1];
  ok('Strober 2020 worked example: raw 66 gives a standard score of about 90', ss != null && ss >= 90 && ss < 91);
}
// Strober 2022: reliable change grows with confidence and with interval (abstract: 7/8/10 at 6 months, 8/10/12 at 1 year)
ok('Strober 2022 reliable change values', JSON.stringify(A.SDMT_RCI) === JSON.stringify({ 6: [7, 8, 10], 12: [8, 10, 12] }));

// ---------- Kister 2013 P-MSSS (Figure 2) ----------
{
  const P = A.PMSSS || [];
  ok('Kister 2013 P-MSSS: 46 rows (years 0-45) x 9 columns (PDDS 0-8)', P.length === 46 && P.every(r => r.length === 9));
  let up = true; P.forEach(r => r.forEach((v, j) => { if (j && v <= r[j - 1]) up = false; }));
  ok('Kister 2013 P-MSSS: within each year the rank rises with PDDS', up);
  // Cells typed from the Figure 2 image
  const cells = [[0, 0, 2.19], [0, 8, 9.97], [5, 1, 3.63], [10, 4, 6.73], [20, 6, 7.87], [33, 3, 2.52], [45, 0, 0.20], [45, 7, 8.10]];
  ok('Kister 2013 Figure 2 cells (8 typed from the figure)', cells.every(([y, p, v]) => P[y] && P[y][p] === v));
  // Figure 1 legend worked example: PDDS 1 after 5 years spans 32% to 44% of registrants; P-MSSS is the segment midpoint
  ok('Kister 2013 Figure 1 example: year 5, PDDS 1 lies in the 32%-44% segment (3.2-4.4)', P[5] && P[5][1] > 3.2 && P[5][1] < 4.4);
}

// ---------- MSFC Administration and Scoring Manual (revised 2001) worked examples ----------
{
  const z = G('_z');
  // Table 4: T25FW 20..40 s, mean 30, SD 7.906 -> z -1.27 ... 1.27; walk is sign-flipped so slower = negative (p. 37)
  const t4 = [[20, -1.27], [25, -0.63], [30, 0], [35, 0.63], [40, 1.27]];
  ok('MSFC manual Table 4 z-scores, as printed to 2 decimals (and sign flip for the walk)', t4.every(([t, want]) => near((t - 30) / 7.906, want, 0.006) && near(z(t, 30, 7.906, false), -want, 0.006)));
  // Table 7: 9-HPT reciprocal, mean .03538, SD .009917 -> 1.47, 0.47, -0.21, -0.69, -1.05
  const t7 = [[20, 1.47], [25, 0.47], [30, -0.21], [35, -0.69], [40, -1.05]];
  ok('MSFC manual Table 7 reciprocal 9-HPT z-scores', t7.every(([t, want]) => near(z(1 / t, 0.03538, 0.009917, true), want, 0.006)));
  // p. 39: both hands unable (777 s) against the Task Force reference -> -4.2191
  ok('MSFC manual p. 39: 9-HPT 777 s in both hands gives z arm = -4.2191', near(G('zPeg')({ dA: 777, nA: 777 }), -4.2191, 0.0005));
  // p. 39: right hand mean 25 s, left hand unable (777) -> (1/25 + 1/777) / 2 = 0.0206
  ok('MSFC manual p. 39: arm reciprocal (1/25 + 1/777) / 2 = 0.0206', near(G('_armRecip')({ dA: 25, nA: 777 }), 0.0206, 0.00005));
  const R = A.MSFC_REF || {};
  ok('MSFC manual Table 3 reference values', R.pegM === 0.0439 && R.pegSD === 0.0101 && R.walkM === 9.5353 && R.walkSD === 11.4058 && R.pasatM === 45.0311 && R.pasatSD === 12.0771);
}

// ---------- RAND-36 scoring instructions: worked example (social functioning, items 20 and 32) ----------
{
  const sc = G('rand36Scores');
  const v = Array(36).fill(null); v[19] = 1;          // item 20 = 1 -> 100; item 32 blank
  const sf = sc && sc(v).find(x => x.name === 'Social functioning');
  ok('RAND-36 example: item 32 missing, social functioning = item 20 alone (100)', sf && sf.score === 100);
  v[31] = 1;                                           // item 32 = 1 -> 0
  const sf2 = sc && sc(v).find(x => x.name === 'Social functioning');
  ok('RAND-36 example: items 20 (1 -> 100) and 32 (1 -> 0) average to 50', sf2 && sf2.score === 50);
}

// ---------- MSQOL-54 scoring form, Table 2 note: Health Distress with item 38 blank is divided by 3 ----------
{
  const s = G('scoreMSQOL');
  const items = {}; items[39] = 1; items[40] = 2; items[41] = 3;   // n6 recode: 1 -> 0, 2 -> 20, 3 -> 40
  const r = s && s(items);
  ok('MSQOL-54 form note: Health Distress with item 38 blank = (0 + 20 + 40) / 3 = 20', r && near(r.HealthDistress, 20, 1e-9));
  const all = {}; for (let i = 1; i <= 54; i++) all[i] = null;
  // Table 3 weights: every subscale 50 -> each composite = 50 x sum of weights (PHC weights sum 1.00, MHC 1.00)
  const fake = { PF: 50, HP: 50, Energy: 50, RoleP: 50, Pain: 50, Sexual: 50, Social: 50, HealthDistress: 50, OverallQoL: 50, Emotional: 50, RoleE: 50, Cognitive: 50 };
  const phcW = [0.17, 0.17, 0.12, 0.12, 0.11, 0.08, 0.12, 0.11], mhcW = [0.14, 0.18, 0.29, 0.24, 0.15];
  ok('MSQOL-54 Table 3 weights each sum to 1.00', near(phcW.reduce((a, b) => a + b, 0), 1, 1e-9) && near(mhcW.reduce((a, b) => a + b, 0), 1, 1e-9));
  ok('MSQOL-54 composites use the Table 3 weights', html.includes('[[0.17,s.PF],[0.17,s.HP],[0.12,s.Energy],[0.12,s.RoleP],[0.11,s.Pain],[0.08,s.Sexual],[0.12,s.Social],[0.11,s.HealthDistress]]') && html.includes('[[0.14,s.HealthDistress],[0.18,s.OverallQoL],[0.29,s.Emotional],[0.24,s.RoleE],[0.15,s.Cognitive]]'));
}

// ---------- MSQLI manual (1997): Modified Social Support Survey transforms ----------
{
  // Manual: TAN = (raw - 4)/16 x 100; all answers 5 -> every subscale 100; all answers 1 -> 0
  const top = G('_msqliConv') && G('_msqliConv')('mosss', Array(18).fill('5'));
  const bot = G('_msqliConv') && G('_msqliConv')('mosss', Array(18).fill('1'));
  ok('MSQLI manual MOS-SSS: all 5 -> 100 and all 1 -> 0 on every scale', top && bot && ['Total (0-100)', 'Tangible', 'Emotional/Informational', 'Affectionate', 'Positive Social Interaction', '5-item version'].every(k => top[k] === 100 && bot[k] === 0));
  // MHI-18 manual: total = (mean - 1) x 100 / 5 after recoding items 1,3,5,7,8,10,13,15
  const mh = G('_msqliConv') && G('_msqliConv')('mhi', Array(18).fill('6'));
  ok('MSQLI manual MHI-18: all answers 6 -> recoded items 1, others 6 -> mean (8x1 + 10x6)/18 -> total 55.6', mh && near(mh['Total (0-100)'], Math.round(((8 * 1 + 10 * 6) / 18 - 1) * 20 * 10) / 10, 1e-9));
}

// ---------- ARMSS and MSSS matrices (Manouchehrinia 2017; Roxburgh 2005), checked against the authors' R package ms.sev ----------
{
  const M = { ARMSS: G('GLOBAL_ARMSS'), UPD: G('GLOBAL_MSSS_UPD'), ORIG: G('GLOBAL_MSSS_ORIG') };
  // Cells typed from ms.sev 1.0.4 data files (globalArmss, globalMsss, oldMsss)
  ok('ARMSS cells (ms.sev globalArmss): age 18 EDSS 0 = 1.5; age 20 EDSS 1.0 = 3.85', M.ARMSS && M.ARMSS['0.0']['18'] === 1.5 && M.ARMSS['1.0']['20'] === 3.85);
  ok('Updated MSSS cells (ms.sev globalMsss): dd1 EDSS 0 = 0.91; dd30 EDSS 0 = 0.07; dd1 EDSS 1.0 = 2.83', M.UPD && M.UPD['0.0']['1'] === 0.91 && M.UPD['0.0']['30'] === 0.07 && M.UPD['1.0']['1'] === 2.83);
  ok('Original MSSS cells (ms.sev oldMsss): dd0 EDSS 0 = 0.823; dd1 EDSS 1.0 = 2.436', M.ORIG && M.ORIG['0.0']['0'] === 0.823 && M.ORIG['1.0']['1'] === 2.436);
  // Within each age / duration row the score rises with EDSS. The source itself has two exceptions in the original
  // MSSS (years 0 and 1: EDSS 8.5 = 9.984, EDSS 9.0 = 9.983); they are kept as published.
  const down = [];
  for (const [n, T] of Object.entries(M)) { if (!T) continue; const E = Object.keys(T).sort((a, b) => a - b);
    for (const r of Object.keys(T[E[0]])) for (let i = 1; i < E.length; i++) if (T[E[i]][r] < T[E[i - 1]][r]) down.push(n + ':' + r + ':' + E[i]); }
  // Worked example in Manouchehrinia 2017 (Application section): EDSS 3.0 at age 53 -> global ARMSS 3.51
  ok('Manouchehrinia 2017 worked example: EDSS 3.0 at age 53 -> ARMSS 3.51', G('computeARMSS') && G('computeARMSS')(3.0, 53) === 3.51);
  // Authors' online calculator (aliman.shinyapps.io/ARMSS, checked 2026-11-30): age 40, duration 10, EDSS 3 ->
  // ARMSS 5.78, updated MSSS 4.92, original MSSS 3.789
  ok("Authors' online calculator: age 40, duration 10 y, EDSS 3 -> 5.78 / 4.92 / 3.789", G('computeARMSS')(3, 40) === 5.78 && G('computeMSSSupd')(3, 10) === 4.92 && G('computeMSSSorig')(3, 10) === 3.789);
  ok('ARMSS / MSSS rise with EDSS in every row, except the 2 published original-MSSS cells', down.join(',') === 'ORIG:0:9.0,ORIG:1:9.0');
}

// ---------- Fellows 2020 (Arch Clin Neuropsychol 35:105-115) Table 2 written column and Appendix equation ----------
{
  // Table 2, written column: [scaled, lo, hi] typed from the PDF (p. 109); <=25 -> 1, >=84 -> 18
  const W = expand([[1,0,25],[2,26,27],[3,28,30],[4,31,34],[5,35,37],[6,38,40],[7,41,44],[8,45,47],[9,48,50],[10,51,53],[11,54,57],[12,58,60],[13,61,66],[14,67,69],[15,70,74],[16,75,80],[17,81,83],[18,84,110]]);
  const fn = G('sdmtWrittenScaled');
  const bad = fn ? Object.keys(W).filter(r => fn(+r) !== W[r]) : ['missing'];
  ok('Fellows 2020 Table 2 written: every raw 0-110 maps to the published scaled score', bad.length === 0);
  // Appendix: T = 50 + 10*[SS - (9.194523 - 0.105976*agec - 0.001265*agec^2 + 0.125023*edu - 0.471566*sex)]/2.22686,
  // agec = age - 52.509328, sex 1 = female, 2 = male. Expected z computed by hand from the paper's constants:
  // raw 45 -> SS 8; age 52.509328 (agec 0), 16 y education, female: pred 10.723325, z = -1.222944.
  // raw 60 -> SS 12; age 70 (agec 17.490672), 12 y, male: pred 9.194523-1.853607-0.386996+1.500276-0.943132 = 7.511082, z = 2.015806.
  const fw = G('sdmtWrittenFellows');
  const a = fw && fw(45, 52.509328, 'F', 16), b = fw && fw(60, 70, 'M', 12);
  ok('Fellows 2020 Appendix equation: female, mean age, 16 y, raw 45 gives z -1.2229', a && near(a.z, -1.222944, 0.0005));
  ok('Fellows 2020 Appendix equation: male, age 70, 12 y, raw 60 gives z 2.0158', b && near(b.z, 2.015806, 0.0005));
}

// ---------- v37.2 decisions settled by the sources ----------
{
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const mcd = fs.readFileSync(path.join(__dirname, '..', 'mcdonald.html'), 'utf8');
  // ms.sev 1.0.4 global_armss(): row = floor(age - 17), so age 45.9 uses the age-45 row (EDSS 3.0, age 45 = 4.11 in globalArmss.txt)
  const ca = G('computeARMSS');
  ok('ARMSS uses completed years (ms.sev floor): EDSS 3.0 at age 45.9 = age-45 cell', ca && ca(3.0, 45.9) === ca(3.0, 45) && ca(3.0, 45.9) !== ca(3.0, 46));
  ok('ARMSS: age 17.9 gives no value (matrix starts at 18)', ca && ca(3.0, 17.9) == null);
  ok('index.html ARMSS lookup also uses floor', /let a=Math\.floor\(age\); if\(a<18\|\|a>75\)/.test(idx));
  // Krupp 1989 Table 3: MS 4.8 +/- 1.3, SLE 4.7 +/- 1.5, controls 2.3 +/- 0.7
  ok('FSS: MS mean shown as 4.8 (Krupp 1989 Table 3), not 4.7', /people with MS 4\.8/.test(html) && !/MS patients &asymp; 4\.7|MS about 4\.7/.test(html));
  // Costelloe 2007 Table 1: minimally important MSIS-29 physical change 7 (EDSS 0-5) and 8 (EDSS 5.5-8.5)
  ok('MSIS-29: change of 7 (EDSS 0 to 5) and 8 (EDSS 5.5 to 8.5) (Costelloe 2007 Table 1)', /7 points at EDSS 0 to 5, 8 points at EDSS 5\.5 to 8\.5/.test(html));
  ok('Pain NRS: no unsourced "warrants clinical review"', !/[Ww]arrants clinical review/.test(html));
  ok('PASAT: neutral display (MS reference cohort, no published impairment band)', /const z=zPasat\(p\); const cls="neutral";/.test(html));
  ok('MAS: neutral display with Bohannon & Smith grade definitions', /var cls="neutral";\s*var MAS_DEF=/.test(html));
  ok('CVLT-II FC: cut-off attributed to Schwartz 2016 and Erdodi 2018, not the manual', /Schwartz ES et al\./.test(html) && /Erdodi LA et al\./.test(html) && !/CVLT-II Manual validity cut-off/.test(html) && !/or &le;13/.test(html));
  ok('BICAMS: impairment definition attributed to Parmenter 2010', /Parmenter 2010 definition: more than 1\.5 SD below the control mean/.test(html));
  ok('McDonald: k-FLC tooltip gives the 6.1 cut-off only (meta-analysis, not called a consensus value)', /\(cut-off 6\.1; Hegen H et al\. 2023 meta-analysis\)/.test(mcd) && !/consensus cut-off/.test(mcd) && !/5\.8&ndash;6\.1/.test(mcd));
  ok('McDonald: 2 attacks + 2 exam sites without MRI is not met; diagnosis without MRI is for exceptional circumstances (Panel 1)', /The 2024 revision asks for paraclinical confirmation \(MRI first\); a diagnosis without it is for exceptional circumstances/.test(mcd) && !/Met clinically:/.test(mcd));
  // Baldassari 2018 Appendix 1: pace 100 / 50 / 30 m/min; nystagmus 2 = "at 30 degrees but not primary gaze"
  ok('sEDSS: walking pace 100/50/30 m/min (Baldassari 2018 Appendix 1)', /<option value="100">Brisk pace \(100 m\/min\)<\/option><option value="50" selected>Leisurely pace \(50 m\/min\)<\/option><option value="30">/.test(idx));
  ok('sEDSS: nystagmus grade 2 wording follows Appendix 1 (no "sustained")', /"Present at 30° of gaze but not looking straight ahead"/.test(idx) && !/Sustained nystagmus on 30/.test(idx));
  ok('sEDSS: indwelling catheter = bladder subscore 4 (Appendix 1)', /"Severe: uses intermittent catheterization",\s*"Indwelling catheter",/.test(idx));
}

// ---------- v37.2 text sweep (claude/MSpectrum_v37.2_text_sweep_issues.md) ----------
{
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const rd = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  const lic = fs.readFileSync(path.join(__dirname, '..', 'LICENSES-INSTRUMENTS.md'), 'utf8');
  ok('#1 Strober 2020 authors as on the paper', /Strober LB, Bruce JM, Arnett PA, Alschuler KN, Lebkuecher A, Di Benedetto M, Cozart J, Thelen J, Guty E, Roman C/.test(html) && !/DeLuca J, Benedict RHB, Jacobs A/.test(html));
  ok('#2 Strober 2020 normative N = 663 (675 enrolled)', /663 healthy US adults/.test(html) && !/675 healthy US adults|N=675/.test(html));
  ok('#3 Strober 2022 confidence levels stated', (html.match(/70% to 90% confidence/g) || []).length >= 2);
  ok('#4/#16 BVMT-R, CVLT-II and BICAMS age hints show the Parmenter 20-60 range', /id="bvmt_age"/.test(html) && /norms 20&ndash;60<\/span><\/label><input type="number" id="bvmt_age"/.test(html) && /norms 20&ndash;60<\/span><\/label><input type="number" id="cvlt_age"/.test(html) && /CVLT-II\/BVMT-R 20&ndash;60<\/span><\/label><input type="number" id="bic_age"/.test(html));
  ok('#5 BVMT-R figure scoring 0-2', /each of the 6 figures is scored 0&ndash;2 per trial/.test(html));
  ok('#6 PROMIS social roles option "Usually" (form wording)', /\["Usually",2\]/.test(html) && !/\["Often",2\],\["Always",1\]/.test(html));
  ok('#7 no "Hobart/Thompson" copyright line', !/Hobart\/Thompson/.test(html));
  ok('#8 pain intensity cited to Cella 2019, not the pain interference bank', /Value Health<\/em> 2019;22\(5\):537/.test(html) && !/Amtmann D et al\. <em>Pain<\/em> 2010;150\(1\):173&ndash;82 \(Global07/.test(html));
  ok('#9 MSQOL-54 weights attributed to the MSQOL-54 manual', /Composite weights: MSQOL-54 scoring manual/.test(html));
  ok('#10 global MSSS attributed to Manouchehrinia 2017', /global matrix of Manouchehrinia A et al/.test(html));
  const br = (html.match(/function buildReport\(\)[\s\S]*?\n}\n/) || [''])[0];
  ok('#11-13 Check my MS: EDSS, ARMSS, MSSS, PDDS rows neutral, no PDDS flag', /"neutral", edssDesc\]/.test(br) && !/ed<=2\?"good"/.test(br) && !/sev>=7\?"bad"/.test(br) && !/mu>=7\?"bad"/.test(br) && !/n<=1\?"good"/.test(br) && !/Disability self-rating \(PDDS "\+n/.test(br));
  ok('#14 Check my MS: FES-I prorated with up to 4 blanks', /if\(fAns>=12\)\{ const raw=/.test(br) && /Math\.ceil\(raw\/fAns\*16\)/.test(br));
  ok('#15 BICAMS: no "97 countries" claim', !/97 countries/.test(html));
  ok('#17 BICAMS: impaired-patient rule sentence without an unsourced claim', !/Most BICAMS validation studies/.test(html));
  ok('#18 PASAT panel: no impairment band', !/z &le; &minus;1\.5 = below expected range/.test(html));
  const ca = (A.CONV || {}).abc;
  ok('#19 ABC: 12-of-16 rule removed; all 16 needed (mean of 16 items)', !/At least 12 of 16/.test(html) && ca && !!ca.score(Array(15).fill('50'))._err && ca.score(Array(16).fill('50'))['Mean %'] === '50.0');
  ok('#20 ABC result uses the Myers 1998 physical-functioning groups', /the range Myers 1998 found in older adults with a high level/.test(html));
  ok('#21 no z bar for PASAT', !/pasat_out:\{z:true\}/.test(html));
  const zp = G('_zPlain');
  ok('#22 borderline = 0.5 to 1.5 SD below (Parmenter 2010)', /\[-0\.5,"Borderline","w"\]/.test(html) && zp && /borderline/.test(zp(-0.7)) && /normal range/.test(zp(-0.4)) && /impaired/.test(zp(-1.6)));
  ok('#23 no coloured EDSS bar', !/edss_out:\{min:0,max:10,bands/.test(html));
  ok('#24 T25FW and 9-HPT z lines neutral', !/interp\(zw>=0\?"good"/.test(html) && !/interp\(zp>=0\?"good"/.test(html));
  ok('#25 9-HPT entry check without an unsourced number', !/implausibly fast/.test(html));
  ok('#26 converter PROMIS-29 format says "as printed on the form"', /each 1-5 as printed on the form/.test(html));
  ok('#27/#28 Sensory FS descriptions use "and/or" as in the definitions', /moderate touch\/pain and\/or marked proprioceptive loss in >2 limbs/.test(idx) && /and\/or loss of proprioception for most of the body below the head/.test(idx) && /moderate loss in all proprioceptive tests in >2 limbs/.test(idx) && !/touch\/pain \+ marked proprioception/.test(idx));
  ok('#29 ambulation list "500 m or more"', !/>500m and not normal/.test(idx));
  ok('#30 Train cases name Sen 2018 Table 3 rows', /Sen 2018 Table 3, row 8/.test(idx) && !/Sen 2018, example/.test(idx));
  ok('#31 Scanner X flag keeps the grade', /Write the grade with the X/.test(idx) && !/not scored for cerebellar FS/.test(idx));
  ok('#33/#34 README: seven modes; v31 extras under AutoEDSSguide', /seven ways to use it/.test(rd) && rd.indexOf('AutoEDSSguide extras (v31)') < rd.indexOf('## MS Score Hub'));
  ok('#35/#36 LICENSES: version 37.2 or later; Enright 1998 in the 6MWT row', /version (37\.2|38\.[0-9]|39|[4-9][0-9])\b/.test(lic) && /6MWT % predicted: Enright PL, Sherrill DL/.test(lic));
  const H = G('promisHMcsv');
  ok('PROMIS HealthMeasures upload file: header and row', H && H([{ pin: 'A1', resp: [5, 5, 5, 5, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 2, 2, 2, 2, 2, 1, 5, 5, 5, 5, 1, 1, 1, null] }]) === 'PIN,Assmnt,pfa11,pfa21,pfa23,pfa53,edanx01,edanx40,edanx41,edanx53,eddep04,eddep06,eddep29,eddep41,hi7,an3,fatexp41,fatexp40,sleep109,sleep116,sleep20,sleep44,srpper11_caps,srpper18_caps,srpper23_caps,srpper46_caps,painin9,painin22,painin31,painin34\r\nA1,1,5,5,5,5,1,1,2,2,1,1,1,1,2,1,2,2,2,2,2,1,5,5,5,5,1,1,1,\r\n');
}

// ---------- FES-I scoring instructions (University of Manchester): missing items ----------
{
  const fz = (A.CONV || {}).fesi;
  ok('FES-I: 4 blank is scored (prorated, rounded up); 5 blank is not', fz && fz.score(Array(12).fill('3').concat(['', '', '', '']))['Total (16-64)'] === 48 && !!fz.score(Array(11).fill('3').concat(['', '', '', '', '']))._err);
}

module.exports = { cases };
if (require.main === module) {
  const f = cases.filter(c => !c.ok);
  for (const c of f) console.log('  FAIL ' + c.name);
  console.log(`v37.2 source audit: ${cases.length - f.length}/${cases.length} passed`);
  process.exit(f.length ? 1 : 0);
}
