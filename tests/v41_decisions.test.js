// Scoring rules v3.6 and the other content decisions of 2026-12-27.
const fs = require('fs'), path = require('path'), vm = require('vm');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const { loadEngine } = require('./load_engine');
const E = loadEngine(), sc = rd('scores.html'), idx = rd('index.html'), mc = rd('mcdonald.html'), py = rd('edss_calc.py');
const results = []; const ok = (name, cond, info) => results.push({ name, ok: !!cond, info });
function cut(src, head) { const i = src.indexOf(head); if (i < 0) throw new Error('not found: ' + head); let d = 0, j = src.indexOf('{', src.indexOf(')', i)); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); }

// Deep sensation (Kurtzke 1983, App. A): position and vibration are graded separately, the higher grade counts.
const deep = (v, p) => E.calcSensoryFS({ vib_ue_R: v[0], vib_ue_L: v[1], vib_le_R: v[2], vib_le_L: v[3], pos_ue_R: p[0], pos_ue_L: p[1], pos_le_R: p[2], pos_le_L: p[3] });
ok('vibration lost in one limb = 3, and mild position loss does not lower it', deep([0, 0, 0, 3], [0, 0, 0, 0]) === 3 && deep([0, 0, 0, 3], [0, 0, 0, 1]) === 3);
ok('vibration lost in four limbs = 4, and moderate position loss does not lower it', deep([3, 3, 3, 3], [0, 0, 0, 0]) === 4 && deep([3, 3, 3, 3], [2, 0, 0, 0]) === 4);
ok('unchanged: mild position 2, moderate 3, marked 4, both lost in four limbs 5', deep([0, 0, 0, 0], [1, 0, 0, 0]) === 2 && deep([0, 0, 0, 0], [2, 0, 0, 0]) === 3 && deep([0, 0, 0, 0], [3, 0, 0, 0]) === 4 && deep([3, 3, 3, 3], [3, 3, 3, 3]) === 5);
{ // all 65,536 deep-sensation exams: a worse finding never gives a lower grade; v3.5 differed in 3,470 of them, always lower
  const old = (v, p) => { const pm = Math.max(...p), np = p.filter(x => x >= 3).length, vm = Math.max(...v), nm = v.filter(x => x === vm).length, nv = v.filter(x => x >= 3).length;
    if (pm >= 3) return np === 4 && nv === 4 ? 5 : 4; if (pm === 2) return 3; if (pm === 1) return 2;
    if (vm >= 3) return nv <= 2 ? 3 : 4; if (vm === 2) return 2; if (vm === 1) return nm >= 3 ? 2 : 1; return 0; };
  const T = new Uint8Array(65536); let up = 0, down = 0, drop = 0;
  for (let n = 0; n < 65536; n++) { const a = []; for (let i = 0; i < 8; i++) a.push((n >> (2 * i)) & 3); const g = deep(a.slice(0, 4), a.slice(4)), o = old(a.slice(0, 4), a.slice(4)); T[n] = g; if (g > o) up++; if (g < o) down++; }
  for (let n = 0; n < 65536; n++) for (let i = 0; i < 8; i++) if (((n >> (2 * i)) & 3) < 3 && T[n + (1 << (2 * i))] < T[n]) drop++;
  ok('65,536 deep-sensation exams: no worse finding lowers the grade', drop === 0, drop);
  ok('against v3.5: 3,470 exams score higher, none lower', up === 3470 && down === 0, up + ' / ' + down);
}
// Mood alone: recorded as grade 1, not counted in the step (Kurtzke 1983; Sen 2018)
const base = { a_score: 0 };
const m = E.calculateFullEDSS({ ...base, m_euph: 1 }), f = E.calculateFullEDSS({ ...base, m_euph: 1, m_fat: 1 }), z = E.calculateFullEDSS(base);
ok('mood alone: recorded 1, step value 0, EDSS 0.0', m.cerebral_fs === 1 && m.cerebral_fs_step === 0 && m.cerebral_mood_only === true && m.edss_step === 0);
ok('mood with mild fatigue: grade 1 is counted', f.cerebral_fs === 1 && f.cerebral_fs_step === 1 && f.cerebral_mood_only === false && f.edss_step === 1);
ok('no finding: grade 0', z.cerebral_fs === 0 && z.cerebral_mood_only === false);
ok('plain-language text names contributors from the step value', /r\.cerebral_fs_step != null \? r\.cerebral_fs_step : r\.cerebral_fs\) \|\| 0\]/.test(cut(idx, 'function edssPlainLanguage(')));
ok('both engines carry rules v3.6', /scoring rules v3\.6/.test(idx) && /scoring rules v3\.6/.test(py) && !/scoring rules v3\.5/.test(idx + py));

// BVMT-R and CVLT-II: no z or T outside ages 20 to 60 (Parmenter 2010 controls)
const N = vm.runInNewContext(['_parAgeOut', 'cvltScaledPar', 'bvmtScaledPar', 'cvltNormPar', 'bvmtNormPar', '_bvmtDrScaled', 'bvmtDrT', '_ldfrScaled', 'ldfrT', '_parNoZ'].map(n => cut(sc, 'function ' + n + '(')).join('\n') + '\n({cvltNormPar,bvmtNormPar,bvmtDrT,ldfrT,_parNoZ,bvmtScaledPar})', { Math });
const four = age => [N.bvmtNormPar(13, age, 1, 16), N.cvltNormPar(40, age, 1, 16), N.bvmtDrT(5, age, 1, 16), N.ldfrT(8, age, 1, 16)];
ok('ages 20 and 60 are scored', four(20).concat(four(60)).every(x => x !== null));
ok('ages 19, 61 and 75 give no z or T', four(19).concat(four(61), four(75)).every(x => x === null));
ok('the scaled score is still shown, with the reason', N.bvmtScaledPar(13) === 3 && /Scaled score 3<\/b>/.test(N._parNoZ(75, 3)) && /aged 20&ndash;60/.test(N._parNoZ(75, 3)));
ok('BICAMS and the converter say it too', /the norms cover ages 20 to 60: no z-score at this age/.test(sc) && (sc.match(/"Scaled \(Parmenter\)"/g) || []).length === 2);

// PHQ-9 / GAD-7: the difficulty question of the form is shown and never scored
ok('difficulty question with its four answers', /how difficult have these problems made it for you to do your work, take care of things at home, or get along with other people\?/.test(sc) && /\["Not difficult at all","Somewhat difficult","Very difficult","Extremely difficult"\]/.test(sc));
ok('it is on both forms and outside the scored items', /_diffRow\("phqd_","calcPHQ"\)/.test(sc) && /_diffRow\("gadd_","calcGAD"\)/.test(sc) && /i<=9;i\+\+\)o\[i\]/.test(cut(sc, 'function readPHQ()')) && /i<=7;i\+\+\)o\[i\]/.test(cut(sc, 'function readGAD()')));
ok('Clear also clears it', /_clearScale\("phqd_",1,1\)/.test(cut(sc, 'function clearPHQ()')) && /_clearScale\("gadd_",1,1\)/.test(cut(sc, 'function clearGAD()')));

// Criteria Checker: CIS is a first attack only
ok('two attacks without lesions are not called CIS', /attacks >= 2 \|\| historical/.test(mc) && /"Criteria not met: no typical lesions entered"/.test(mc));

// Sheet Scanner check screen: MSpectrum's own labels, same order; the user answers for the licence of the scanned form
{ const a = idx.indexOf('<div class="sc-review" id="sc-review">'), sheet = idx.slice(a, idx.indexOf('<!-- Results -->', a));
  const form = ['FUNCTIONAL SYSTEM SCORE', 'CRANIAL NERVE EXAMINATION', 'Extraocular movements (EOM) impairment', 'Trigeminal damage', 'Rapid alternating movements UE', 'Superficial sensation', 'Urinary hesitancy/retention', 'MENTAL STATUS EXAMINATION', 'Decrease in mentation', 'Position test UE', 'OVERALL MOTOR PERFORMANCE', '* = optional'];
  ok('check screen carries none of the paper form phrases', form.every(x => !sheet.includes(x)), form.filter(x => sheet.includes(x)).join());
  ok('every box of the check screen is still there', ['v-fields-od', 'b-eom', 'p-ref-biceps-r', 'p-str-hipflex-l', 'c-ram-le-r', 's-', 'bb-', 'cb-mentation', 'amb-assistance-text'].every(x => sheet.includes('id="' + x)));
}
ok('scanner page: licence notice before the upload', idx.indexOf('Your form, your licence.') > 0 && idx.indexOf('Your form, your licence.') < idx.indexOf('id="sc-slot-0"') && /by scanning one, you confirm that you are allowed to use it/.test(idx));
ok('LICENSES names what the AGPL does not cover', /does not cover third-party content embedded in the pages/.test(rd('LICENSES-INSTRUMENTS.md')));
ok('developer notes cite the published papers', !/neurostatus/i.test(rd('DEVELOPER.md') + rd('tests/README.md')));

const failed = results.filter(r => !r.ok);
failed.forEach(r => console.log('  FAIL ' + r.name + (r.info !== undefined ? '  [' + r.info + ']' : '')));
console.log(`v41 decisions: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
