// v41 additions: MFIS-5, PHQ-2, GAD-2, walking speed, modified Rio, MEDA, agreement of two EDSS ratings,
// OCT helper, unsaved-work guard, Back button, opening an exported exam, entry timing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sc = rd('scores.html'), idx = rd('index.html'), mc = rd('mcdonald.html');
const results = []; const ok = (name, cond, info) => results.push({ name, ok: !!cond, info });
const near = (a, b, e) => Math.abs(a - b) < (e || 1e-6);
function cut(src, head) { const i = src.indexOf(head); if (i < 0) throw new Error('not found: ' + head); let d = 0, j = src.indexOf('{', src.indexOf(')', i)); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); }
const mk = (names, extra) => vm.runInNewContext((extra || '') + names.map(n => cut(sc, 'function ' + n + '(')).join('\n') + '\n({' + names.join(',') + '})', { Math, String, Number, isNaN, Array });
const F = mk(['mfis5', 'twoItem', 'modRio', 'medaStatus', '_edssOk', 'agreeParse', 'wKappa', 'agreeStats', '_cvNum']);

// short forms
const all = v => { const o = {}; for (let i = 1; i <= 21; i++) o[i] = v; return o; };
ok('MFIS-5 = items 1, 9, 10, 17, 19 (0 to 20)', F.mfis5(all(4)) === 20 && F.mfis5(Object.assign(all(0), { 1: 1, 9: 2, 10: 3, 17: 4, 19: 1, 2: 4 })) === 11);
ok('MFIS-5 is not shown when one of the five is blank', F.mfis5(Object.assign(all(2), { 17: null })) === null);
ok('PHQ-2 / GAD-2 = first two items; blank gives nothing', F.twoItem({ 1: 3, 2: 2, 3: 3 }) === 5 && F.twoItem({ 1: 3, 2: null }) === null);
ok('walking speed from 25 ft = 7.62 m', /\(7\.62\/avg\)\.toFixed\(2\)/.test(sc) && /\(25\/avg\)\.toFixed\(2\)/.test(sc));

// modified Rio (Sormani 2013) and MEDA (Prosperini 2020)
ok('modified Rio: 5 lesions = 0, 6 lesions = 1', F.modRio(0, 5) === 0 && F.modRio(0, 6) === 1);
ok('modified Rio: relapses 1 = 1, 2 or more = 2, maximum 3', F.modRio(1, 0) === 1 && F.modRio(2, 0) === 2 && F.modRio(2, 9) === 3 && F.modRio(1, 6) === 2);
ok('MEDA: no relapse + 1 or 2 lesions + no enhancing lesion', F.medaStatus(0, 1, 'no') === 'yes' && F.medaStatus(0, 2, 'no') === 'yes');
ok('MEDA not met: relapse, 3 lesions, or enhancing lesion', F.medaStatus(1, 1, 'no') === 'no' && F.medaStatus(0, 3, 'no') === 'no' && F.medaStatus(0, 1, 'yes') === 'no');
ok('MEDA: no activity and enhancing lesions not entered are told apart', F.medaStatus(0, 0, 'no') === 'none' && F.medaStatus(0, 1, '') === 'gd');

// agreement. Reference values from scikit-learn cohen_kappa_score(weights="quadratic") on the EDSS x 2.
const REF = {"P": [[10.0, 9.5], [4.0, 4.0], [10.0, 10.0], [3.5, 3.5], [5.0, 5.5], [7.0, 7.0], [4.5, 3.0], [4.5, 5.5], [10.0, 8.5], [3.5, 3.5], [3.0, 3.0], [5.5, 4.0]], "k": 0.9462540716612378, "m": -0.2916666666666667, "sd": 0.810676858986964};
const P = REF.P.map(([a, b]) => ({ a, b })), S = F.agreeStats(P);
ok('weighted kappa equals scikit-learn', near(S.kappa, REF.k, 1e-9), S.kappa + ' vs ' + REF.k);
ok('mean difference and SD', near(S.mean, REF.m, 1e-9) && near(S.sd, REF.sd, 1e-9) && near(S.loaHi, REF.m + 1.96 * REF.sd, 1e-9));
ok('interval contains the estimate and is repeatable', S.kLo <= S.kappa && S.kappa <= S.kHi && F.agreeStats(P).kLo === S.kLo);
const same = F.agreeStats([1, 2, 3.5, 6].map(v => ({ a: v, b: v })));
ok('identical ratings: kappa 1, all exact', near(same.kappa, 1) && same.exact === 4 && same.kLo === null);
ok('one constant value: kappa not defined', F.agreeStats([{ a: 2, b: 2 }, { a: 2, b: 2 }]).kappa === null);
const h = F.agreeStats([{ a: 1, b: 1.5 }, { a: 2, b: 3 }, { a: 4, b: 4 }, { a: 5, b: 6.5 }]);
ok('counts: exact 1, within 0.5 = 2, within 1.0 = 3 of 4', h.exact === 1 && h.w05 === 2 && h.w10 === 3);
const pr = F.agreeParse('id,rater,tool\nA1, 3.5, 4\nB2\t6\t6.0\n2.0 2.5\nC3, 0.5, 1\nD4, 3.2, 3\nE5, 11, 2\n\nF6, , 3');
ok('paste: header skipped, ID optional, impossible EDSS values reported', pr.pairs.length === 3 && pr.pairs[0].id === 'A1' && pr.pairs[2].id === '3' && pr.bad.map(b => b.line).join() === '5,6,7,9', JSON.stringify(pr.bad));
ok('agreement panel gives no grade word in the result', !/excellent|substantial|moderate agreement/i.test(cut(sc, 'function runAgree(')));
ok('pasted text is escaped in the message', /_esc\(b\.text\)/.test(cut(sc, 'function runAgree(')));

// OCT helper
(function () {
  const val = {}, out = { innerHTML: '' };
  const c = vm.runInNewContext(cut(mc, 'function octCalc(') + ';octCalc', { document: { getElementById: id => id === 'oct_out' ? out : { value: val[id] || '' } }, parseFloat, isFinite, Math });
  const go = o => { Object.keys(val).forEach(k => delete val[k]); Object.assign(val, o); c(); return out.innerHTML; };
  ok('OCT: pRNFL 6 = at or above, 5.9 = below', /pRNFL difference 6 .*at or above 6/.test(go({ oct_rnfl_r: '90', oct_rnfl_l: '96' })) && /pRNFL difference 5\.9 .*below 6/.test(go({ oct_rnfl_r: '90', oct_rnfl_l: '95.9' })));
  ok('OCT: GCIPL 4 = at or above; names the thinner eye', /GCIPL difference 4 .*at or above 4.*thinner in the left eye/.test(go({ oct_gcipl_r: '80', oct_gcipl_l: '76' })));
  ok('OCT: one eye only gives nothing; the helper never ticks the box', go({ oct_rnfl_r: '90' }) === '' && !/checked/.test(cut(mc, 'function octCalc(')));
})();

// guard, history, file
for (const [n, s] of [['index', idx], ['scores', sc], ['mcdonald', mc]]) {
  const b = s.slice(s.indexOf('/* Unsaved work:')); const code = b.slice(0, b.indexOf('</script>'));
  const doc = {}, win = {}; const w = { addEventListener: (e, f) => { win[e] = f; } };
  vm.runInNewContext(code, { window: w, document: { addEventListener: (e, f) => { doc[e] = f; } }, Date });
  const leave = () => { let p = false; win.beforeunload({ preventDefault() { p = true; } }); return p; };
  const t = { matches: () => true, closest: () => null, type: 'text' };
  const a = leave(); doc.input({ type: 'input', isTrusted: false, target: t }); const b1 = leave(); doc.input({ type: 'input', isTrusted: true, target: t }); const c1 = leave(); w._unsaved(false); const d1 = leave();
  doc.input({ type: 'input', isTrusted: true, target: t }); w._unsavedPause(1000); const e1 = leave();
  ok(n + ': asks only after a real entry; not after saving or while the mail app opens', !a && !b1 && c1 && !d1 && !e1);
}
ok('hub: the address holds only the tool name', /"#tool="\+id/.test(cut(sc, 'function _navPush(')) && !/value/.test(cut(sc, 'function _navPush(')));
ok('exam: Reset also clears the P / T markers', /PT_FLAGS = \{\}/.test(cut(idx, 'function clearSystemForm(')));
ok('exam file: goes through the same cleaning as Load', /_cleanSavedForm/.test(cut(idx, 'function openExamFile(')) && /_cleanSavedForm/.test(cut(idx, 'function _showSavedExam(')));
ok('export has the entry timing and the dictionary knows it', /exam_entry_minutes:   \["text"/.test(idx) && /examEntryTiming\(\)/.test(cut(idx, 'function buildFlatRecord(')));

ok('converter page stays one full-width column', /pn\.id==="p_batch"/.test(sc));
// "All normal", Clear and Save write to every field of #form-root; a file field there throws and stops the button.
{ const form = idx.slice(idx.indexOf('function renderCard('), idx.indexOf('function clearSystemForm('));
  ok('no file field is drawn inside the exam form', !/type="file"/.test(form) && idx.indexOf('id="open-json-file"') < idx.indexOf('id="explain-overlay"'), 'open-json-file'); }
const failed = results.filter(r => !r.ok);
failed.forEach(r => console.log('  FAIL ' + r.name + (r.info ? '  [' + r.info + ']' : '')));
console.log(`v41 additions: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
