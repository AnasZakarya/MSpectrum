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

// PIRA paste: pasted cells went into value="..." unescaped, so pasted markup became live elements.
{
  const sc = read('scores.html');
  const src = cut(sc, 'function piraRender()');
  const tb = { innerHTML: '' }, rel = { innerHTML: '' };
  const evil = '"><img src=x onerror="window.__x=1">';
  new Function('PIRA_ROWS', 'PIRA_REL', 'el', src + '; piraRender();')([{ d: '2024-01-01', edss: evil, t25: '', hpt: '', sdmt: '' }], [evil], id => id === 'pira_rows' ? tb : rel);
  ok('piraRender escapes pasted cell values', src && !/<img/.test(tb.innerHTML) && tb.innerHTML.includes('value="&quot;&gt;&lt;img src=x'), tb.innerHTML.slice(200, 330));
  ok('piraRender escapes relapse chips', !/<img/.test(rel.innerHTML));
  ok('piraRender keeps ordinary values', tb.innerHTML.includes('value="2024-01-01"'));
}

// The ARMSS / MSSS reference tables are stored twice (AutoEDSSguide and the Score Hub).
// Nothing kept the two copies equal, so an edit to one page could change the severity score on that page only.
{
  const sc = read('scores.html');
  for (const name of ['GLOBAL_ARMSS', 'GLOBAL_MSSS_ORIG', 'GLOBAL_MSSS_UPD']) {
    const re = new RegExp('^var ' + name + '=\\{.*$', 'm');
    const a = (idx.match(re) || [''])[0], b = (sc.match(re) || [''])[0];
    ok(name + ' is the same table in index.html and scores.html', a.length > 1000 && a === b, a.length + ' vs ' + b.length + ' chars');
  }
}

// Blank exam: the header readout shows a dash until something clinical is entered.
ok('blank exam shows a dash in the header readout', /const nv = \(r\.edss_step != null && _examStarted\) \? r\.edss_step\.toFixed\(1\) : "-";/.test(idx) && /const _examStarted = Object\.keys\(inputs\)\.some\(/.test(idx));

module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name + (c.info ? '  [' + c.info + ']' : ''));
  const f = cases.filter(c => !c.ok).length;
  console.log(`v39 review fixes: ${cases.length - f}/${cases.length} passed`);
  process.exit(f ? 1 : 0);
}
