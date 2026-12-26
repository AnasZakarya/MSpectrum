// v40 deep review: fixes shared by the pages (number boxes, service worker, vendored files, deploy samples).
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const results = [];
const ok = (name, cond, info) => results.push({ name, ok: !!cond, info });

// 1. Number boxes: Arabic-Indic / Persian digits and the decimal comma, by key press and by beforeinput.
for (const page of ['index.html', 'scores.html', 'mcdonald.html']) {
  const html = rd(page);
  const block = html.slice(html.indexOf('// Number boxes reject Arabic-Indic'));
  const code = block.slice(0, block.indexOf('</script>'));
  const on = {}, typed = [];
  vm.runInNewContext(code, { document: { addEventListener: (e, f) => { on[e] = f; }, execCommand: (c, u, t) => { typed.push(t); return true; } }, Event: function () {}, String, console });
  const press = (key, value, extra) => { typed.length = 0; let stopped = false;
    on.keydown(Object.assign({ key, target: { tagName: 'INPUT', type: 'number', value: value || '' }, preventDefault: () => { stopped = true; } }, extra)); return (stopped ? 'stop:' : 'pass:') + typed.join(''); };
  ok(page + ': key press of Arabic-Indic 3 enters 3', press('\u0663') === 'stop:3');
  ok(page + ': key press of Persian 7 enters 7', press('\u06F7') === 'stop:7');
  ok(page + ': a decimal comma enters a point', press(',', '5') === 'stop:.');
  ok(page + ': a second decimal mark is ignored', press(',', '5.2') === 'stop:');
  ok(page + ': 0-9, point, minus and shortcuts are left to the browser', ['5', '.', '-', 'Backspace', 'Tab'].every(k => press(k) === 'pass:') && press(',', '', { ctrlKey: true }) === 'pass:');
  ok(page + ': other fields are left alone', press('\u0663', '', { target: { tagName: 'INPUT', type: 'text', value: '' } }) === 'pass:');
  typed.length = 0; on.beforeinput({ target: { tagName: 'INPUT', type: 'number', value: '5' }, data: ',', preventDefault() {} });
  ok(page + ': beforeinput path also takes the comma', typed.join('') === '.');
}

// 2. CSV formula guard: same answers, no slow case.
for (const page of ['index.html', 'scores.html']) {
  const m = rd(page).match(/function _csvNoFormula\(v\) \{.*\}\n/)[0];
  const f = vm.runInNewContext(m + ';_csvNoFormula');
  ok(page + ': guard marks formulas and keeps numbers', f('=1+1') === "'=1+1" && f('-cmd') === "'-cmd" && f('@x') === "'@x" && ['-5', '+3.2', '-5.', '-.5', '-1e-3', 'text', '12'].every(v => f(v) === v));
  const t = Date.now(); f('-' + '1'.repeat(200000) + 'x'); ok(page + ': 200,000 digits in under 200 ms', Date.now() - t < 200, (Date.now() - t) + ' ms');
}

// 3. Service worker.
(function () {
  const on = {}, deleted = [], put = [];
  let names = ['mspectrum-v40', 'mspectrum-v41', 'other-app-v1'];
  const ctx = { URL, Promise, Response: { error: () => 'err' }, self: { addEventListener: (e, f) => { on[e] = f; }, location: { origin: 'https://x.test' }, clients: { claim() {} }, skipWaiting() {} },
    caches: { keys: () => ({ then: f => { f(names); return { then: g => g() }; } }), delete: k => { deleted.push(k); }, open: () => ({ then: f => { f({ put: r => put.push(r.url) }); return { catch() {} }; } }), match() {} },
    fetch: () => ({ then: f => { f({ status: 200, clone: () => ({}) }); return { catch() {} }; } }) };
  vm.runInNewContext(rd('sw.js'), ctx);
  on.activate({ waitUntil() {} });
  ok('service worker deletes only its own old caches', deleted.join() === 'mspectrum-v40', deleted.join());
  for (const url of ['https://x.test/scores.html', 'https://x.test/scores.html?utm=1', 'https://other.test/a.js']) on.fetch({ request: { method: 'GET', url, mode: 'navigate' }, respondWith() {} });
  ok('service worker does not store addresses with a query or from another site', put.join() === 'https://x.test/scores.html', put.join());
})();

// 4. Vendored libraries equal the SBOM; the pdf.js workaround stays on every call.
const known = new Set(JSON.parse(rd('sbom.cdx.json')).components.flatMap(c => (c.hashes || []).map(h => h.content)));
const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const bad = walk('vendor').filter(f => !/(LICENSE[^/]*|README\.md)$/.test(f)).filter(f => !known.has(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex')));
ok('every vendored file has its SHA-256 in sbom.cdx.json', bad.length === 0, bad.join());
const calls = rd('index.html').match(/getDocument\([^;]{0,200}/g) || [];
ok('every pdf.js getDocument call has isEvalSupported: false', calls.length > 0 && calls.every(c => /isEvalSupported:\s*false/.test(c)));

// Header of the guided exam: the Roadmap / System switch is not inside a clipping box.
ok('Roadmap / System switch has its own unclipped item', /qr-item qr-toggle">\s*<div class="view-toggle"/.test(rd('index.html')) && /\.qr-item\.qr-toggle \{ flex: none; overflow: visible; \}/.test(rd('index.html')));
ok('unread sheet shows a dash, not 0.0, in the EDSS box', /id="edss-step-val" placeholder="-"/.test(rd('index.html')));

// 5. Deploy samples and privacy document.
const ng = rd('deploy/nginx-security.conf');
ok('nginx sample: security headers also inside the fonts / vendor location', /location ~ \^\/\(fonts\|vendor\)\/ \{[^}]*Content-Security-Policy[^}]*nosniff/.test(ng));
ok('samples: no preload, no immutable cache for unversioned names', ['deploy/nginx-security.conf', '_headers', 'deploy/apache.htaccess'].every(f => !/preload|immutable/.test(rd(f))));
ok('privacy document names the e-mail path and the scanner language file', /Email sheet/.test(rd('PRIVACY-and-HIPAA.md')) && /IndexedDB/.test(rd('PRIVACY-and-HIPAA.md')) && !/PROJECT-REVIEW/.test(rd('PRIVACY-and-HIPAA.md')));

const failed = results.filter(r => !r.ok);
failed.forEach(r => console.log('  FAIL ' + r.name + (r.info ? '  [' + r.info + ']' : '')));
console.log(`v40 deep review fixes (shared): ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
