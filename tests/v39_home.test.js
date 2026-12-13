// v39 home page: flat paper background, hairline section breaks, Safari install hint.
// Static checks on index.html; the visual result is checked in a browser before deploy.
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cases = [];
function ok(name, cond) { cases.push({ name, ok: !!cond }); }

ok('moving hero aura removed', !/heroAura/.test(idx) && !/\.hero-wrap::before/.test(idx) && !/\.hero-wrap::after/.test(idx));
ok('no colour wash, dotted grid or animated canvas behind the landing page', !/#landing\.active::before/.test(idx) && !/hero-canvas/.test(idx) && !/radial-gradient\(rgba\(30,74,110/.test(idx.slice(0, idx.indexOf('</style>', idx.indexOf('design tokens')))));
ok('hero is left-aligned and the entry points follow it (no full-screen hero, no scroll hint)', /\.hero \{\s*padding: 56px 24px 8px;\s*text-align: left;/.test(idx) && !/hero-scroll-hint/.test(idx) && !/\.hero-wrap \{ min-height/.test(idx));
ok('landing sections separated by a hairline, no logo dividers', !/class="sec-div"/.test(idx) && /#landing \.section-block \{ border-top: 1px solid var\(--rule\); \}/.test(idx));
ok('landing content is not hidden behind a scroll reveal', !/reveal-on-scroll/.test(idx));
ok('install hint text 12 px', /font-size:12px;color:var\(--ink-soft\);\n\}\n\.install-pill \.icons\{font-size:13px/.test(idx));
ok('install dismissal lasts 30 days', /DAYS30 = 30\*24\*60\*60\*1000/.test(idx) && /\(Date\.now\(\) - t\) < DAYS30/.test(idx));
ok('never shown once installed', /display-mode: standalone/.test(idx) && /navigator\.standalone === true/.test(idx));
ok('Safari hint texts', /'Share › Add to Home Screen'/.test(idx) && /'File › Add to Dock'/.test(idx) && /ver >= 17/.test(idx));
ok('Safari hint uses text nodes, not innerHTML', /txt\.textContent = hint\.pre;/.test(idx) && !/install-pill-text'\)\.innerHTML/.test(idx));
ok('version v39 in page and service worker', /tool_version: "MSpectrum-v39"/.test(idx) && /const CACHE = "mspectrum-v39";/.test(sw));

const f = cases.filter(c => !c.ok);
f.forEach(c => console.log('FAIL: ' + c.name));
console.log(`v39 home page: ${cases.length - f.length}/${cases.length} passed`);
if (f.length) process.exit(1);
