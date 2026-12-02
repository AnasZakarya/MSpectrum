// v38 new tools: Hauser Ambulation Index, MAGNIMS score, sNfL Z-score band, composite CDP.
// Expected values come from the papers (Hauser 1983 Appendix 2; Sormani 2016; Kunchok 2021;
// Benkert 2022 Supplementary Table 3; Muller 2023), never from MSpectrum's own output.
const fs = require('fs'); const path = require('path');
const { install } = require('./dom_stub');
install();
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'scores.html'), 'utf8');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;\n');
try { (0, eval)(code + '\n;globalThis.__B = { TOOLS, GROUPS, CONV, SNFL_TAB, SNFL_Z, TOOL_INFO };'); } catch (e) {}
const B = global.__B || {};
const G = (n) => { try { return (0, eval)(n); } catch (e) { return undefined; } };
const $ = (id) => global.document.getElementById(id);
const set = (vals) => { for (const k in vals) $(k).value = vals[k]; };
const out = (id) => $(id + '_out').innerHTML;

const cases = [];
function ok(name, cond) { cases.push({ name, ok: !!cond }); }

// ---------- Hub registration ----------
{
  const ids = (B.TOOLS || []).map(t => t.id);
  ok('TOOLS has hauserai, magnims, snfl', ['hauserai', 'magnims', 'snfl'].every(i => ids.includes(i)));
  ok('Hub count = 46 tools (TOOLS minus the converter)', ids.filter(i => i !== 'batch').length === 46);
  const gid = (B.GROUPS || []).flatMap(g => g.ids);
  ok('every tool sits in exactly one group', ids.every(i => gid.filter(x => x === i).length === 1));
  ok('each new tool has a panel, an output box and a TOOL_INFO line', ['hauserai', 'magnims', 'snfl'].every(i => html.includes('id="p_' + i + '"') && html.includes('id="' + i + '_out"') && B.TOOL_INFO && B.TOOL_INFO[i]));
  ok('index.html badge and summary say 46 tools', /46 tools<\/span>/.test(idx) && /46 stateless calculators/.test(idx) && !/43 tools|43 stateless/.test(idx));
}

// ---------- Hauser Ambulation Index (Hauser SL et al. NEJM 1983;308:173-80, Appendix 2) ----------
{
  const H = G('hauserGrade');
  const g = (a, t, s, n) => { const r = H(a, t, s == null ? '' : s, n == null ? '' : n); return r && r.grade; };
  ok('AI 0/1/2: no aid, 25 ft in 10 s or less, by symptom', g('none', 8, '0') === 0 && g('none', 8, '1') === 1 && g('none', 10, '2') === 2);
  ok('AI 3: no aid, 10.1-20 s', g('none', 10.1, '2') === 3 && g('none', 20) === 3);
  ok('AI: no aid and more than 20 s has no grade', H('none', 20.1, '', '').undef && g('none', 25) == null);
  ok('AI 4/5: one-sided support, 20 s or less / more than 20 s', g('one', 20) === 4 && g('one', 20.1) === 5);
  ok('AI 5/6: two-sided support, 20 s or less / more than 20 s', g('two', 20) === 5 && g('two', 20.1) === 6);
  ok('AI 7/8/9: cannot walk 25 ft', g('cannot', null, '', '7') === 7 && g('cannot', null, '', '8') === 8 && g('cannot', null, '', '9') === 9);
  ok('AI asks for the missing answer', H('none', 9, '', '').need === 'sym' && H('one', null, '', '').need === 'time' && H('cannot', null, '', '').need === 'nw');
  set({ hai_aid: 'two', hai_time: '25', hai_sym: '', hai_nw: '' }); G('calcHauserAI')();
  ok('AI panel: grade 6 shown with the wheelchair footnote', /6<small> \/ 9/.test(out('hauserai')) && /not how much a wheelchair is used/.test(out('hauserai')));
  ok('AI wording is MSpectrum wording, not the NEJM text', !/Requires bilateral support/.test(html) && !/Asymptomatic; fully active/.test(html));
}

// ---------- MAGNIMS score (Sormani 2016; Kunchok 2021) ----------
{
  const M = G('magnimsScore');
  const truth = [[0, 0, 0], [0, 2, 0], [0, 3, 1], [0, 10, 1], [1, 0, 1], [1, 2, 1], [1, 3, 2], [2, 0, 2], [3, 0, 2], [2, 5, 2]];
  ok('MAGNIMS truth table (0 / 1 / 2)', truth.every(([r, t, e]) => M(r, t) === e));
  ok('MAGNIMS: missing or negative input gives no score', M(null, 1) == null && M(1, null) == null && M(0, -1) == null);
  set({ magnims_rel: '1', magnims_t2: '4' }); G('calcMAGNIMS')();
  ok('MAGNIMS panel: score 2 with Sormani 48%/29% and Kunchok HR 1.72', /2<small> \/ 2/.test(out('magnims')) && /48% treatment failure and 29% EDSS worsening/.test(out('magnims')) && /HR 1\.72/.test(out('magnims')));
  set({ magnims_rel: '0', magnims_t2: '3' }); G('calcMAGNIMS')();
  ok('MAGNIMS panel: score 1 says no higher risk than score 0 in MSBase (HR 0.95)', /no higher risk than score 0 \(HR 0\.95/.test(out('magnims')));
  set({ magnims_rel: '0', magnims_t2: '2.5' }); G('calcMAGNIMS')();
  ok('MAGNIMS panel: fractional lesion count rejected', /whole number/.test(out('magnims')));
}

// ---------- sNfL Z-score band (Benkert 2022, Supplementary Table 3) ----------
{
  const T = B.SNFL_TAB || {};
  const ages = Object.keys(T).map(Number);
  ok('sNfL table: ages 20-75 in 5-year steps, BMI 20/25/30, 8 values each (288)', ages.join() === '20,25,30,35,40,45,50,55,60,65,70,75' && ages.every(a => [20, 25, 30].every(b => T[a][b].length === 8)));
  let up = true, ageUp = true, bmiDown = true;
  for (const a of ages) for (const b of [20, 25, 30]) { const r = T[a][b]; for (let k = 1; k < 8; k++) if (!(r[k] > r[k - 1])) up = false; }
  for (let i = 1; i < ages.length; i++) for (const b of [20, 25, 30]) for (let k = 0; k < 8; k++) if (!(T[ages[i]][b][k] >= T[ages[i - 1]][b][k])) ageUp = false;
  for (const a of ages) for (let k = 0; k < 8; k++) if (!(T[a][20][k] >= T[a][25][k] && T[a][25][k] >= T[a][30][k])) bmiDown = false;
  ok('sNfL table: rises with Z, rises with age, falls with BMI', up && ageUp && bmiDown);
  // Cells typed from the PDF (Supplementary Table 3, page 9), one per Z column across the table.
  const spot = [[20, 20, 0, 2.6], [20, 30, 7, 15.9], [40, 25, 3, 9.1], [45, 20, 4, 13.8], [55, 25, 5, 20.7], [60, 30, 2, 10.2], [70, 20, 6, 46.1], [75, 30, 7, 77.0], [75, 25, 1, 12.0], [35, 30, 4, 8.6], [65, 20, 3, 18.5], [50, 30, 0, 4.1]];
  ok('sNfL table: 12 spot cells match the PDF', spot.every(([a, b, k, v]) => T[a] && T[a][b][k] === v));
  const sum = ages.reduce((t, a) => t + [20, 25, 30].reduce((u, b) => u + T[a][b].reduce((x, y) => x + y, 0), 0), 0);
  ok('sNfL table: sum of all 288 values = 4961.5 (checksum of the PDF extraction)', Math.abs(sum - 4961.5) < 1e-6);
  const F = G('snflBand');
  const ex = F(9.1, 40, 25);
  ok('sNfL: paper example (40 y, BMI 25, 9.1 pg/mL) = Z 1, 84th percentile', ex && /about Z 1$/.test(ex.txt) && /about percentile 84\.1/.test(ex.pct));
  ok('sNfL: 10 pg/mL at 40 y, BMI 25 = between Z 1 and 1.5', /between Z 1 and 1\.5/.test(F(10, 40, 25).txt));
  ok('sNfL: below the Z -2 value and above the Z 3 value', /below Z &minus;2/.test(F(3.0, 40, 25).txt) && /above Z 3/.test(F(40, 40, 25).txt));
  ok('sNfL: negative Z band shown with minus signs', F(5.0, 40, 25).txt === 'between Z &minus;1 and 0');
  ok('sNfL: nearest row (age 42 -> 40, 43 -> 45; BMI 22.4 -> 20, 22.5 -> 25, 27.5 -> 30)', F(9, 42, 25).row.join() === '40,25' && F(9, 43, 25).row.join() === '45,25' && F(9, 40, 22.4).row[1] === 20 && F(9, 40, 22.5).row[1] === 25 && F(9, 40, 27.5).row[1] === 30);
  ok('sNfL: out of range age and BMI give no band', !!F(9, 17, 25).err && !!F(9, 78, 25).err && !!F(9, 40, 17).err && !!F(9, 40, 33).err && !F(9, 77, 25).err);
  ok('sNfL: plasma to serum (-0.33 + 1.11 x pNfL)', Math.abs(G('snflPlasmaToSerum')(10) - 10.77) < 1e-9);
  set({ snfl_val: '9.1', snfl_type: 'serum', snfl_age: '40', snfl_bmi: '25' }); G('calcSNFL')();
  ok('sNfL panel: band, table row, OR 3.15 and Simoa note', /about Z 1/.test(out('snfl')) && /age 40, BMI 25/.test(out('snfl')) && /OR 3\.15/.test(out("snfl")) && /applies to the Simoa assay/.test(out("snfl")));
  const c = (B.CONV || {}).snfl;
  ok('converter sNfL: band, percentile and row', c && c.score(['10', '40', '25'])['Z band'] === 'between Z 1 and 1.5' && c.score(['10', '40', '25'])['Table row'] === 'age 40, BMI 25');
  ok('converter sNfL: age 80 rejected', c && !!c.score(['10', '80', '25'])._err);
  ok('converter group "Blood biomarker" holds snfl', /\{g:"Blood biomarker", ids:\["snfl"\]\}/.test(html));
}

// ---------- Composite CDP (Muller 2023 thresholds; MUSETTE/GAVOTTE components) ----------
{
  const run = (v) => { set(Object.assign({ cdp_base: '', cdp_fu: '', cdp_conf: '', cdp_t25b: '', cdp_t25f: '', cdp_hptb: '', cdp_hptf: '' }, v)); G('calcCDP')(); return out('cdp'); };
  ok('CDP EDSS only: unchanged wording (3.0 -> 4.0 meets 1.0)', /Meets the progression threshold \(\+1\.0 &ge; 1\.0\)/.test(run({ cdp_base: '3', cdp_fu: '4' })));
  ok('CDP EDSS only: 0 -> 1.0 does not reach 1.5', /does not reach the threshold \(&ge; 1\.5/.test(run({ cdp_base: '0', cdp_fu: '1' })));
  ok('cCDP: T25FW +20.0% is not enough (more than 20% needed)', /No component reaches/.test(run({ cdp_base: '3', cdp_fu: '3', cdp_t25b: '10', cdp_t25f: '12' })));
  ok('cCDP: T25FW +21% meets the composite threshold', /composite progression threshold on T25FW/.test(run({ cdp_base: '3', cdp_fu: '3', cdp_t25b: '10', cdp_t25f: '12.1' })));
  ok('cCDP: 9-HPT +25% confirmed at 12 weeks', /Confirmed composite disability progression<\/b> at 12 weeks, driven by 9-HPT/.test(run({ cdp_base: '6', cdp_fu: '6', cdp_conf: '12', cdp_hptb: '20', cdp_hptf: '25' })));
  ok('cCDP: EDSS and T25FW both listed', /driven by EDSS and T25FW/.test(run({ cdp_base: '5.5', cdp_fu: '6', cdp_conf: '24', cdp_t25b: '8', cdp_t25f: '10' })));
  ok('cCDP: timed tests alone, with the no-EDSS note', /No EDSS entered/.test(run({ cdp_t25b: '8', cdp_t25f: '8.5' })));
  ok('cCDP: text names MUSETTE / GAVOTTE and ASCEND differences', /MUSETTE \/ GAVOTTE counted an EDSS increase of at least 1\.0/.test(html) && /NCT01416181/.test(html));
}

// ---------- v38.1 accessibility ----------
{
  const fx = [...html.matchAll(/<div class="fld"><label>(?:(?!<\/label>).)*<\/label>\s*<(?:input|select)\b[^>]*\bid="[A-Za-z0-9_\-]+"/g)];
  ok('v38.1: no static .fld label left unlinked to its control', fx.length === 0);
  ok('v38.1: _a11yLabels exists and runs on load and when a tool opens', typeof G('_a11yLabels') === 'function' && /try\{_a11yLabels\(el\("p_"\+id\)\);\}catch\(e\)\{\}/.test(html) && /DOMContentLoaded",function\(\)\{ try\{_a11yLabels\(document\)/.test(html));
  ok('v38.1: timer buttons use the page surface colour (dark mode)', /\.ms-timer,\.ms-countdown\{[^}]*background:var\(--paper,#fff\)/.test(html) && !/var\(--card,#fff\)/.test(html));
  ok('v38.1: index dark-mode scanner fixes and brand contrast', /html\[data-theme="dark"\] #sc-fs-table-body td\{color:var\(--ink\)!important;\}/.test(idx) && /\.clinical-brand em \{ color:#c24e00;/.test(idx));
}

module.exports = { cases };
if (require.main === module) {
  const f = cases.filter(c => !c.ok);
  for (const c of f) console.log('  FAIL ' + c.name);
  console.log(`v38 new tools: ${cases.length - f.length}/${cases.length} passed`);
  process.exit(f.length ? 1 : 0);
}
