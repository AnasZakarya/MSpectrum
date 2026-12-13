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

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v39 review fixes: ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
