// v39 home page: continuous colour wash, full-screen hero, section dividers, Safari install hint.
// Static checks on index.html; the visual result is checked in a browser before deploy.
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cases = [];
function ok(name, cond) { cases.push({ name, ok: !!cond }); }

ok('moving hero aura removed', !/heroAura/.test(idx) && !/\.hero-wrap::before/.test(idx) && !/\.hero-wrap::after/.test(idx));
ok('one fixed wash behind the landing page (light)', /#landing\.active::before \{\s*content: ""; position: fixed; inset: 0; z-index: -1;/.test(idx));
ok('dark-mode wash present', /html\[data-theme="dark"\] #landing\.active::before \{ background:/.test(idx));
ok('hero fills the first screen', /\.hero-wrap \{ min-height: calc\(100vh - 76px\); min-height: calc\(100svh - 76px\);/.test(idx));
ok('axon canvas fades at the bottom', /#hero-canvas \{ -webkit-mask-image: linear-gradient\(to bottom, #000 65%, transparent\); mask-image:/.test(idx));
const divs = idx.match(/<div class="sec-div" aria-hidden="true"><i><\/i><img src="mspectrum-logo\.svg" alt="" width="30" height="32"><i><\/i><\/div>/g) || [];
// Nour 2026-12-20: a divider between every home section, so a fourth one sits before Questions.
ok('four section dividers, hidden from screen readers', divs.length === 4);
ok('dividers sit before Explore, How it works and About', ['explore', 'features', 'about-mspectrum'].every(id => new RegExp('<i></i></div>\\n  <div class="section-block[^"]*" id="' + id + '">').test(idx)));
ok('wash and dividers hidden in print', /@media print \{ #landing\.active::before, \.sec-div \{ display: none !important; \} \}/.test(idx));
ok('install hint text 12 px', /font-size:12px;color:var\(--ink-soft\);\n\}\n\.install-pill \.icons\{font-size:13px/.test(idx));
ok('install dismissal lasts 30 days', /DAYS30 = 30\*24\*60\*60\*1000/.test(idx) && /\(Date\.now\(\) - t\) < DAYS30/.test(idx));
ok('never shown once installed', /display-mode: standalone/.test(idx) && /navigator\.standalone === true/.test(idx));
ok('Safari hint texts', /'Share › Add to Home Screen'/.test(idx) && /'File › Add to Dock'/.test(idx) && /ver >= 17/.test(idx));
ok('Safari hint uses text nodes, not innerHTML', /txt\.textContent = hint\.pre;/.test(idx) && !/install-pill-text'\)\.innerHTML/.test(idx));
ok('axon pulses kept; still with reduced motion; paused off screen', /function tick\(\) \{ draw\(\); raf = requestAnimationFrame\(tick\); \}/.test(idx) && /prefers-reduced-motion: reduce\)"\)\.matches/.test(idx) && /if \(still\) \{ resize\(\); draw\(\); return; \}/.test(idx) && /new IntersectionObserver\(\(entries\) => \{\s*onScreen = entries\[0\]\.isIntersecting;/.test(idx));
// the version check moved to v40_design.test.js when v40 was cut

const f = cases.filter(c => !c.ok);
f.forEach(c => console.log('FAIL: ' + c.name));
console.log(`v39 home page: ${cases.length - f.length}/${cases.length} passed`);
if (f.length) process.exit(1);
