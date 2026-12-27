// MSpectrum test runner — one command to verify the whole app.
//   node tests/run.js   (or: npm test)
// Each suite is run in an isolated child process so DOM stubs never collide.
const { execFileSync } = require('child_process');
const path = require('path');
const suites = ['engine.test.js', 'v29.test.js', 'scorehub.test.js', 'convert.test.js', 'promis.test.js', 'norms.test.js', 'v33_scorehub.test.js', 'v34_scorehub.test.js', 'v36_scorehub.test.js', 'mcdonald.test.js', 'disclaimer.test.js', 'checkmyms.test.js', 'edss_record.test.js', 'fscalc.test.js', 'v37.test.js', 'v37_2_audit.test.js', 'v37_2_engine_monotone.test.js', 'v38_newtools.test.js', 'v39_home.test.js', 'v40_design.test.js', 'review_v39.test.js', 'review_v40_deep_index.test.js', 'review_v40_deep_scores.test.js', 'review_v40_deep_mcd.test.js', 'review_v40_deep_shared.test.js', 'v41_features.test.js', 'v41_decisions.test.js', 'v41_scanner.test.js'];
let failed = 0;
for (const s of suites) {
  console.log('\n=== ' + s + ' ===');
  try { console.log(execFileSync('node', [path.join(__dirname, s)], { encoding: 'utf8' }).trim()); }
  catch (e) { failed++; console.log((e.stdout||'').trim()); console.log((e.stderr||'').trim()); }
}
// v29: JS-Python engine parity (needs python3; skipped if it is not installed)
console.log('\n=== parity_check.py (JS vs edss_calc.py) ===');
for (const py of ['python3', 'python']) {
  try { console.log(execFileSync(py, [path.join(__dirname, 'parity_check.py'), '2000'], { encoding: 'utf8' }).trim()); break; }
  catch (e) { if (e.code === 'ENOENT') { if (py === 'python') console.log('skipped (python not found)'); continue; } failed++; console.log((e.stdout||'').trim()); break; }
}
// v37: random JS-Python check of the single FS functions (dense inputs for rare patterns)
console.log('\n=== fs_parity_check.py (FS functions, JS vs Python) ===');
for (const py of ['python3', 'python']) {
  try { console.log(execFileSync(py, [path.join(__dirname, 'fs_parity_check.py'), '3000'], { encoding: 'utf8' }).trim()); break; }
  catch (e) { if (e.code === 'ENOENT') { if (py === 'python') console.log('skipped (python not found)'); continue; } failed++; console.log((e.stdout||'').trim()); break; }
}
console.log('\n' + '='.repeat(40));
console.log(failed ? `❌ ${failed} suite(s) FAILED` : '✅ ALL SUITES PASSED');
process.exit(failed ? 1 : 0);
