// v37 checks: EDSS engine changes (E10a-E10h), worked examples from Fouad 2023 and the
// MOD II workshop that agree with the standardized rules (E10e), IP wording (E1-E8) and
// licence wording (E11). Run: node tests/v37.test.js
const fs = require('fs');
const path = require('path');
const { loadEngine } = require('./load_engine');
const E = loadEngine();

const cases = [];
function eq(name, got, want) { cases.push({ name, got, want, ok: got === want }); }
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

// ---------- helpers ----------
const UE = ['deltoid', 'biceps', 'triceps', 'wflex', 'wext'], LE = ['hipflex', 'kneeflex', 'kneeext', 'ankdorsi', 'ankplant'];
function str(spec) {           // spec: { 'L:deltoid': 3, 'R:LE': 0, ... }
  const s = {};
  for (const [k, v] of Object.entries(spec)) {
    const [side, m] = k.split(':');
    const list = m === 'UE' ? UE : m === 'LE' ? LE : [m];
    const sides = side === 'B' ? ['R', 'L'] : [side];
    for (const mm of list) { s[mm] = s[mm] || { R: 5, L: 5 }; for (const sd of sides) s[mm][sd] = v; }
  }
  return s;
}
const P = (spec, extra) => E.calcPyramidalFS(Object.assign({ strength: str(spec) }, extra || {}));
const VC = (od, os) => E.visualFSConverted(E.calcVisualFS({ va_od: od, va_os: os }));
const STEP = (v, bs, p, c, s, bb, cer, as) => E.calcEDSSStep({ visual: v, brainstem: bs, pyramidal: p, cerebellar: c, sensory: s, bb, cerebral: cer }, as);
const notes = inp => { const r = E.calculateFullEDSS(inp); return { r, n: E.edssRuleNotes(inp, r).map(x => x.msg).join(' | ') }; };

// ---------- E10e Pyramidal ----------
eq('E10e P: both legs all groups 0 = 5', P({ 'B:LE': 0 }), 5);
eq('E10e P: both legs all groups 2 = 4', P({ 'B:LE': 2 }), 4);
eq('E10e P: left knee reflex 3 only = 1', E.calcPyramidalFS({ reflexes: { knee_L: 3 } }), 1);
eq('E10e P: left arm all groups 0 = 4', P({ 'L:UE': 0 }), 4);
eq('E10e P: motor fatigability = 2', E.calcPyramidalFS({ overall_motor: 1 }), 2);
eq('E10e P: left deltoid, biceps, triceps 3 = 3 (Fouad gives 4)', P({ 'L:deltoid': 3, 'L:biceps': 3, 'L:triceps': 3 }), 3);
eq('E10e P: left hip flexors 4 + ankle dorsiflexors 4 = 2', P({ 'L:hipflex': 4, 'L:ankdorsi': 4 }), 2);
eq('E10d P: right deltoid 2 + biceps 2, rest normal = 3', P({ 'R:deltoid': 2, 'R:biceps': 2 }), 3);
eq('E10d P: one leg, 4 groups <=2 (not plegic) = 3', P({ 'R:hipflex': 3, 'R:kneeflex': 2, 'R:kneeext': 2, 'R:ankdorsi': 1, 'R:ankplant': 1 }), 3);
eq('E10d P: marked hemiparesis RLE 2 + RUE 3 stays 4 (Nour 2026-11-30)', P({ 'R:LE': 2, 'R:UE': 3 }), 4);
eq('E10d P: RLE 2 + LUE 3 (not same side) = 3', P({ 'R:LE': 2, 'L:UE': 3 }), 3);
// ---------- E10e / E10a Cerebellar ----------
eq('E10e C: limb tremor grade 1 only = 1', E.calcCerebellarFS({ tremor_ue_R: 1 }), 1);
eq('E10a C: Romberg 3 (unstable eyes open) = 3', E.calcCerebellarFS({ romberg: 3 }), 3);
eq('E10a C: Romberg 2 stays 2', E.calcCerebellarFS({ romberg: 2 }), 2);
// ---------- E10e / E10b Sensory ----------
eq('E10e S: superficial 3 both legs = 3', E.calcSensoryFS({ sup_le_R: 3, sup_le_L: 3 }), 3);
eq('E10e S: superficial 4 left arm = 4', E.calcSensoryFS({ sup_ue_L: 4 }), 4);
eq('E10e S: vibration 3 both legs = 3', E.calcSensoryFS({ vib_le_R: 3, vib_le_L: 3 }), 3);
eq('E10e S: vibration 2 + position 1 one leg = 2', E.calcSensoryFS({ vib_le_L: 2, pos_le_L: 1 }), 2);
const all4 = v => ({ sup_ue_R: v, sup_ue_L: v, sup_le_R: v, sup_le_L: v });
eq('E10b S: superficial 3 all limbs + both trunk sides = 5', E.calcSensoryFS(Object.assign(all4(3), { sup_trunk_R: 3, sup_trunk_L: 3 })), 5);
eq('E10b S: superficial 3 all limbs, trunk 2 = 4', E.calcSensoryFS(Object.assign(all4(3), { sup_trunk_R: 2, sup_trunk_L: 2 })), 4);
eq('E10b S: superficial 3 all limbs, one trunk side 3 = 4', E.calcSensoryFS(Object.assign(all4(3), { sup_trunk_R: 3 })), 4);
eq('E10b S: superficial 3 in three limbs + trunk 3 = 4', E.calcSensoryFS({ sup_ue_R: 3, sup_le_R: 3, sup_le_L: 3, sup_trunk_R: 3, sup_trunk_L: 3 }), 4);
// ---------- E10e Brainstem ----------
eq('E10e BS: nystagmus 3 + trigeminal 2 = 3', E.calcBrainstemFS({ nystagmus: 3, trigeminal: 2 }), 3);
eq('E10e BS: EOM 3 + facial 4 = 4', E.calcBrainstemFS({ eom: 3, facial: 4 }), 4);
// ---------- E10e Visual (converted) ----------
eq('E10e V: 20/20 and 20/30 = 2', VC('20/20', '20/30'), 2);
eq('E10e V: 20/30 and 20/60 = 2', VC('20/30', '20/60'), 2);
eq('E10e V: 20/60 and 20/100 = 3', VC('20/60', '20/100'), 3);
eq('E10e V: 20/400 both = 4', VC('20/400', '20/400'), 4);
// ---------- E10e EDSS step (V, BS, P, C, S, BB, Cer; AS) ----------
[[2, 0, 1, 2, 3, 0, 0, 0, 3.5], [2, 0, 2, 2, 1, 0, 0, 0, 3.0], [2, 0, 3, 2, 3, 0, 0, 0, 4.0], [2, 0, 3, 2, 4, 0, 0, 0, 4.5],
 [2, 0, 4, 2, 4, 0, 0, 0, 5.0], [0, 0, 1, 1, 3, 0, 0, 0, 3.0], [0, 2, 1, 1, 2, 0, 0, 0, 2.5], [0, 0, 1, 1, 5, 0, 0, 0, 5.0],
 [0, 2, 1, 1, 1, 2, 0, 0, 2.5], [0, 0, 3, 0, 3, 0, 0, 0, 3.5], [0, 0, 0, 0, 3, 0, 0, 1, 3.0], [2, 3, 0, 0, 0, 0, 0, 0, 3.5],
 [0, 0, 0, 0, 2, 0, 0, 0, 2.0], [0, 2, 1, 2, 2, 0, 0, 0, 3.0]].forEach(c => {
  eq(`E10e step (${c.slice(0, 7).join(',')};${c[7]}) = ${c[8].toFixed(1)}`, STEP(...c.slice(0, 8)), c[8]);
});

// ---------- Rule notes (E10a-E10d) ----------
{
  let t = notes({ p_str_deltoid_R: 2, p_str_biceps_R: 2 });
  eq('E10d note: severe monoparesis wording', /Pyramidal FS 3: BMRC 2 or less in more than one muscle group of one limb is closest to severe monoparesis/.test(t.n), true);
  t = notes({ p_str_hipflex_R: 2, p_str_kneeflex_R: 2, p_str_kneeext_R: 2, p_str_ankdorsi_R: 2, p_str_ankplant_R: 2,
              p_str_deltoid_R: 3, p_str_biceps_R: 3, p_str_triceps_R: 3, p_str_wflex_R: 3, p_str_wext_R: 3 });
  eq('E10d hemiparesis: FS 4', t.r.pyramidal_fs, 4);
  eq('E10d hemiparesis note', /closest to marked hemiparesis/.test(t.n), true);
  t = notes({ p_str_hipflex_R: 3, p_str_kneeflex_R: 3, p_str_ankdorsi_R: 3 });
  eq('E10c note: closest to moderate paresis', /closest to moderate paresis \(FS 3\)\. FS 4 needs BMRC 2, a plegic limb, or BMRC 3 in three or more limbs\./.test(t.n), true);
  t = notes({ c_romberg: 3 });
  eq('E10a: Romberg 3 full exam = Cerebellar 3', t.r.cerebellar_fs, 3);
  eq('E10a: old Romberg note removed', /not placed higher than moderate/.test(t.n), false);
  t = notes(Object.assign({}, ...['ue_R', 'ue_L', 'le_R', 'le_L'].map(k => ({ ['s_sup_' + k]: 3 }))));
  eq('E10b note: FS 4 needs the trunk', t.r.sensory_fs === 4 && /FS 5 needs the trunk as well/.test(t.n), true);
  t = notes(Object.assign({ s_sup_trunk_R: 3, s_sup_trunk_L: 3 }, ...['ue_R', 'ue_L', 'le_R', 'le_L'].map(k => ({ ['s_sup_' + k]: 3 }))));
  eq('E10b note: FS 5 most of the body', t.r.sensory_fs === 5 && /all four limbs and the trunk/.test(t.n), true);
  const idx = read('index.html');
  const notesSrc = idx.slice(idx.indexOf('function edssRuleNotes'), idx.indexOf('// Export for node testing'));
  eq('E10d: no "exceed" wording in FS-level rule notes', /add\("(pyramidal|sensory|cerebellar|brainstem|visual)", "[^"]*exceed/.test(notesSrc), false);
  eq('E10d: engine has no "exceed one level" rule', /exceed one level, take the next/.test(idx), false);
  eq('E10a: FS wording cerebellar 3', (idx.match(/Moderate truncal or limb ataxia, or Romberg unstable with eyes open/g) || []).length, 2);
}

// ---------- E10h: systems with no entries ----------
{
  const pyrOnly = E.edssNoEntryNotes({ p_str_deltoid_R: 4, p_str_deltoid_L: 5 });
  eq('E10h: only Pyramidal entered gives 6 notes', pyrOnly.length, 6);
  eq('E10h: Pyramidal not listed', pyrOnly.some(x => /Pyramidal/.test(x.msg)), false);
  eq('E10h: wording', pyrOnly[0].msg, 'No entries for Visual; it is counted as normal (FS 0). Enter 0 if it was examined and normal.');
  eq('E10h: empty exam gives no notes', E.edssNoEntryNotes({}).length, 0);
  eq('E10h: false checkboxes only give no notes', E.edssNoEntryNotes({ c_x_marker: false, m_fat_excl: true, amb_is_normal: false }).length, 0);
  const allIn = { v_va_od: '20/20', b_eom: 0, p_str_deltoid_R: 5, c_romberg: 0, s_vib_ue_R: 0, bb_hes: 0, m_ment: 0, amb_assistance: 'none' };
  eq('E10h: all systems entered gives none', E.edssNoEntryNotes(allIn).length, 0);
  eq('E10h: walking only gives 7 notes', E.edssNoEntryNotes({ amb_assistance: 'none', amb_is_normal: true }).length, 7);
  eq('E10h: bb_ is not read as Brainstem', E.edssNoEntryNotes({ bb_hes: 1 }).some(x => /Brainstem/.test(x.msg)), true);
  const r0 = E.calculateFullEDSS({ p_str_deltoid_R: 4 }).edss_step;
  eq('E10h: score unchanged', r0, E.calculateFullEDSS({ p_str_deltoid_R: 4, v_va_od: '20/20' }).edss_step);
}

// ---------- E10g: exam during a relapse ----------
{
  const base = { visual: 0, brainstem: 1, pyramidal: 2, cerebellar: 2, sensory: 1, bb: 0, cerebral: 0, as: 0 };
  const a = E.fsCalcCompute(base), b = E.fsCalcCompute(Object.assign({ during_relapse: true }, base));
  eq('E10g calc: score unchanged', b.edss, a.edss);
  eq('E10g calc: info note shown', b.flags.some(f => f.level === 'info' && f.text === E.RELAPSE_EXAM_NOTE), true);
  eq('E10g calc: no note when unticked', a.flags.some(f => f.text === E.RELAPSE_EXAM_NOTE), false);
  eq('E12a: note text', E.RELAPSE_EXAM_NOTE, 'Exam done during a relapse: this EDSS reflects the relapse. Reassess after recovery; the reference score is reset only if the relapse leaves residual disability (M\u00fcller 2023).');
  eq('E12a: no day count in index.html', /30 days after relapse onset|at least 30 days/.test(read('index.html')), false);
  const r1 = E.calculateFullEDSS({ p_str_deltoid_R: 3 }), r2 = E.calculateFullEDSS({ p_str_deltoid_R: 3, pt_relapse_exam: true });
  eq('E10g full exam: score unchanged', JSON.stringify([r2.edss_step, r2.pyramidal_fs]), JSON.stringify([r1.edss_step, r1.pyramidal_fs]));
  eq('E10g: _duringRelapse', E._duringRelapse({ pt_relapse_exam: true }) && !E._duringRelapse({ pt_relapse_exam: false }), true);
  const idx = read('index.html');
  eq('E10g: guided field', /\{ type: "checkbox", id: "pt_relapse_exam", label: "Exam during a relapse \(optional\)" \}/.test(idx), true);
  eq('E10g: scanner checkbox', /id="sc-relapse-exam"/.test(idx), true);
  eq('E10g: CSV column during_relapse', /during_relapse: \(g\("pt_relapse_exam"\)/.test(idx), true);
  eq('E10g: data dictionary row', /during_relapse:\s+\["yesno"/.test(idx), true);
  eq('E10g: EMR note line', /During relapse: yes\. \$\{RELAPSE_EXAM_NOTE\}/.test(idx), true);
  eq('E10g: record page 1 line', /<span class="er-k">During relapse<\/span>Yes\. /.test(idx), true);
  eq('E10g: calculator CSV column', /"cerebellar_x", "during_relapse"/.test(idx), true);
}

// ---------- v37.1: scanner assistance text mapper ----------
{
  const idx = read('index.html');
  const src = idx.slice(idx.indexOf('function _scAssistFromText'), idx.indexOf('function scSheetToEngineInputs'));
  const map = new Function(src + '; return _scAssistFromText;')();
  const cases = [['', 'none'], ['0', 'none'], ['1', 'unilateral'], ['2', 'bilateral'], ['None - unrestricted (normal)', 'none'],
    ['Unilateral (cane/crutch)', 'unilateral'], ['Bilateral (walker/two canes)', 'bilateral'], ['Wheelchair - independent', 'wheelchair_indep'],
    ['Wheelchair - with help', 'wheelchair_help'], ['Bed / chair-bound, arms effective', 'bedbound'], ['In bed much of the day', 'bed_much'],
    ['Helpless bed patient', 'bed_helpless'], ['Cannot communicate or eat', 'bed_nocomm'], ['AFO brace', 'none']];
  for (const [t, want] of cases) eq(`v37.1 sheet assistance "${t}"`, map(t), want);
  eq('v37.1: scAmbSync kept (sheet oninput handlers) and uses the shared mapper', /function scAmbSync\(\)[\s\S]{0,600}_scAssistFromText\(assistText\)/.test(idx), true);
}

// ---------- v37.1: Score Hub review fixes ----------
{
  const sc = read('scores.html');
  eq('v37.1 EDSS meaning 2.5 = Kurtzke wording', /2\.5:"Minimal disability in two functional systems"/.test(sc), true);
  eq('v37.1 EDSS meaning 4.5 fully ambulatory', /4\.5:"Fully ambulatory without aid for about 300 m/.test(sc), true);
  eq('v37.1 old EDSS bands gone', /Mainly uses a wheelchair|Minimal or no disability/.test(sc), false);
  eq('v37.1 MFIS: no verdict below 38 while incomplete', /The cut-off of 38 can be judged once all items are answered/.test(sc), true);
  eq('v37.1 MSQOL/PROMIS group Normal/Max/Reset helpers present (built by _grpBar)', /function msqNormal\(/.test(sc) && /function prReset\(/.test(sc), true);
  // Every inline handler name on the 3 pages resolves to a defined function
  for (const f of ['index.html', 'scores.html', 'mcdonald.html']) {
    const h = read(f); const code = [...h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
    const names = new Set(); for (const m of h.matchAll(/\son[a-z]+\s*=\s*"([A-Za-z_$][\w$]*)\s*\(/g)) names.add(m[1]);
    const miss = [...names].filter(n => !['if', 'return', 'typeof'].includes(n) && !new RegExp('function\\s+' + n + '\\s*\\(|(?:window\\.|\\b(?:var|let|const)\\s+)' + n + '\\s*=').test(code));
    eq(`v37.1 ${f}: every inline handler is defined`, miss.join(','), '');
  }
  eq('v37.1 html2pdf not loaded', /html2pdf/.test(sc), false);
  eq("v37.1 scores CSP without 'unsafe-eval'", /<meta http-equiv="Content-Security-Policy"[^>]*'unsafe-eval'/.test(sc), false);
  eq('v37.1 sw.js does not cache html2pdf', /html2pdf/.test(read('sw.js')), false);
}

// ---------- E6: Kurtzke attribution ----------
{
  const idx = read('index.html');
  eq('E6: EDSS_SOURCE', E.EDSS_SOURCE, 'EDSS: Kurtzke JF. Neurology 1983;33:1444-52');
  eq('E6: EMR note', /lines\.push\(`\$\{EDSS_SOURCE\}\.`\)/.test(idx), true);
  eq('E6: flat CSV/JSON', /edss_source: EDSS_SOURCE,/.test(idx), true);
  eq('E6: batch CSV', /"engine_version", "edss_source"\]\]/.test(idx), true);
  eq('E6: record footer', /er-foot">EDSS: Kurtzke JF\. Neurology 1983;33:1444&ndash;52\./.test(idx), true);
  eq('E6: explain panel', /class="explain-src"[^>]*>EDSS: Kurtzke JF\./.test(idx), true);
  eq('E6: clinical sEDSS result', /\$\{EDSS_SOURCE_HTML\}\. Streamlined EDSS/.test(idx), true);
  eq('E6: quick check result', /\$\{EDSS_SOURCE_HTML\}\. Sources: SRDSS/.test(idx), true);
  eq('E6: calculator result + print', (idx.match(/\$\{EDSS_SOURCE_HTML\}\. Same conversions/g) || []).length, 2);
  eq('E6: final sheet stamp', /\$\{ENGINE_VERSION\} &middot; \$\{EDSS_SOURCE_HTML\}/.test(idx), true);
}

// ---------- E1-E8: IP wording ----------
{
  const html = ['index.html', 'scores.html', 'mcdonald.html', '404.html'].map(f => [f, read(f)]);
  for (const [f, s] of html) {
    eq(`E1 ${f}: no "&copy; 2026 Anas"`, /&copy; 2026 Anas|© 2026 Anas|© 2026 MSpectrum/.test(s), false);
  }
  eq('E1: WSU line count index/scores/mcdonald/404', [3, 3, 1, 1].join(), html.map(([f, s]) => (s.match(/(&copy;|©) 2026 Wayne State University/g) || []).length).join());
  for (const f of ['index.html', 'scores.html', 'mcdonald.html']) {
    const m = read(f).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    let d = null; try { d = JSON.parse(m[1]); } catch (e) {}
    eq(`E4 ${f}: JSON-LD parses with WSU copyrightHolder`, !!d && d.copyrightHolder.name === 'Wayne State University' && d.copyrightYear === 2026 && d.author[0].name === 'Anas Nourelden', true);
  }
  eq('E2 README copyright', /© 2026 Wayne State University\. Developed by Anas Z\. Nourelden\. Licensed under/.test(read('README.md')), true);
  eq('E2 README OTC contact', /Office for Technology Commercialization \(ttoinfo@wayne\.edu\)/.test(read('README.md')), true);
  eq('E3 LICENSE copyright', /Copyright \(C\) 2026  Wayne State University/.test(read('LICENSE')), true);
  eq('E3 LICENSE still AGPL v3', /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3/.test(read('LICENSE')), true);
  const sc = read('scores.html');
  eq('E7 SDMT note', /'\+\(nm\.src\|\|"Peer-reviewed published norms"\)\+'\. Norms from this published paper, not from the test manual\./.test(sc), true);
  eq('E7 BVMT-R + CVLT-II notes', (sc.match(/MS-validated in N=395\)\. Norms from this published paper, not from the test manual\./g) || []).length, 2);
  eq('E7 converter SDMT oral/written', /Norms:"Strober 2020 \(published paper; not test manual\)"/.test(sc) && /Norms:"Fellows 2020 \(published paper; not test manual\)"/.test(sc), true);
  eq('E7 converter BVMT-R/CVLT-II', (sc.match(/MS-validated US norms; published paper, not test manual\)/g) || []).length, 2);
  // E5 + E11: no "public domain" next to Kurtzke, Pfizer or MFIS
  const near = (s, word) => { const re = new RegExp('[^\\n]{0,160}' + word + '[^\\n]{0,160}', 'gi'); return (s.match(re) || []).some(x => /public domain/i.test(x)); };
  for (const f of ['index.html', 'scores.html', 'README.md', 'LICENSES-INSTRUMENTS.md', 'edss_calc.py']) {
    const s = read(f);
    eq(`E5/E11 ${f}: no public domain near Kurtzke`, near(s, 'Kurtzke'), false);
    eq(`E11 ${f}: no public domain near Pfizer`, near(s, 'Pfizer'), false);
    eq(`E11 ${f}: no public domain near MFIS`, near(s, 'MFIS'), false);
    eq(`E5 ${f}: no "Government work"`, /Government work/i.test(s), false);
  }
  const lic = read('LICENSES-INSTRUMENTS.md');
  eq('E11 PHQ/GAD status', /Copyright Pfizer Inc\.; no permission required to reproduce, translate, display or distribute/.test(lic), true);
  eq('E11 MFIS status', /Free; distributed in the National MS Society MSQLI manual \(1997\)/.test(lic), true);
  eq('E11 PDDS status', /Free to use; NARCOMS credit line/.test(lic) && !/Not copyrighted/i.test(lic), true);
  eq('E11 SymptoMScreen status', /SymptoMScreen[^\n]*CC BY 4\.0 \(stated in the article/.test(lic), true);  // Green 2016, last paragraph (PDF in the folder since December 2026)
  eq('E11 SRDSS unchanged', /CC BY-NC-ND 4\.0/.test(lic), true);
  eq('E11 Sen/Piri Cinar', /Free-to-read articles \(copyright Turkish Neuropsychiatric Society\)/.test(lic) && !/Open-access/.test(lic), true);
  eq('E11 RAND line', (lic.match(/free for non-commercial use \(RAND\)/gi) || []).length >= 2, true);
  eq('E11 scores.html: CC BY 4.0 for SymptoMScreen', /SymptoMScreen[^\n]{0,300}CC BY 4\.0/.test(sc), true);
  eq('E11 scores.html: no "not copyrighted"', /not copyrighted/i.test(sc), false);
  // No Neurostatus text added in v37 user-visible strings
  // v37.1 literature pass: no unsourced raw-SDMT bands; ABC bands worded as balance confidence (Myers 1998)
  eq('v37.1 SDMT: no unsourced raw bands', /typical adult range|low-average/.test(sc), false);
  eq('v37.1 ABC: bands do not claim fall risk', /physical functioning \/ (low|moderate|high) fall risk/.test(sc), false);
  eq('v37.2 ABC: Myers 1998 physical-functioning groups (same wording as the panel)', /Above 80%: the range Myers 1998 found/.test(sc) && /50% to 80%: the range Myers 1998 found/.test(sc), true);
  eq('No Neurostatus in v37 strings', /Neurostatus/.test([E.RELAPSE_EXAM_NOTE, E.EDSS_SOURCE].join(' ') + E.edssNoEntryNotes({ p_str_deltoid_R: 4 }).map(x => x.msg).join(' ')), false);
}

module.exports = { cases };

if (require.main === module) {
  const fails = cases.filter(c => !c.ok);
  for (const f of fails) console.log(`  FAIL  ${f.name}: got ${f.got}, want ${f.want}`);
  console.log(`v37 checks: ${cases.length - fails.length}/${cases.length} passed`);
  process.exit(fails.length ? 1 : 0);
}
