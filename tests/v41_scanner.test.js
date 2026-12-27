// Sheet Scanner reader (v41): box image to 28 x 28 digit, placing the form, page order, corners.
const fs = require('fs'), path = require('path');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const results = []; const ok = (name, cond, info) => results.push({ name, ok: !!cond, info });
function cut(head) { const i = idx.indexOf(head); if (i < 0) throw new Error('not found: ' + head); let d = 0, p = 0, j = idx.indexOf('(', i);
  for (; j < idx.length; j++) { if (idx[j] === '(') p++; else if (idx[j] === ')' && --p === 0) break; }
  for (j = idx.indexOf('{', j); j < idx.length; j++) { if (idx[j] === '{') d++; else if (idx[j] === '}' && --d === 0) return idx.slice(i, j + 1); } }
const line = re => idx.match(re)[0];
const consts = [/const PDF_W=595\.276, PDF_H=841\.89, SCALE=[^\n]*/, /const ZONES = \[.*?\];/, /const ANCHOR_REF = \{.*?\};/, /const CONTRAST_MIN=[^\n]*/, /const zoneCentres=[^\n]*/].map(line).join('\n');
const names = ['cellInk', 'inkStats', 'cleanInk', 'inkToVec', 'patternStarts', 'mutualPairs', 'pagesSwapped'];
const env = {}; new Function('env', 'PAGE', 'detectBoxes', 'placeZones', consts + '\n' + names.map(n => cut('function ' + n + '(')).join('\n') + '\nObject.assign(env,{ZONES,SCALE,zoneCentres,' + names.join(',') + '});')(env, [null, null], () => [], () => null);

// A grey picture that behaves like a canvas for getImageData.
function pic(w, h, f) { const px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f(x, y); px.set([v, v, v, 255], (y * w + x) * 4); }
  return { width: w, height: h, getContext: () => ({ getImageData: (X, Y, W, H) => { const o = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) o[y * W * 4 + x] = px[((Y + y) * w + X) * 4 + x]; return { data: o }; } }) }; }
const read = c => env.cleanInk(env.cellInk(c, 0, 0, c.width, c.height, 0.08));
const grain = (x, y) => 200 + ((x * 7 + y * 13) % 5) - 2;

ok('empty box with paper grain has no ink', read(pic(78, 48, grain)).cnt === 0);
ok('a shaded empty box has no ink', read(pic(78, 48, (x, y) => 200 - x * 0.12 + ((x + y) % 3))).cnt === 0);
const one = (x, y) => Math.abs(x - 39) <= 1.5 && y > 10 && y < 38;
const plain = read(pic(78, 48, (x, y) => one(x, y) ? 50 + (x + y) % 9 : grain(x, y)));
ok('a stroke is found', plain.cnt > 60 && plain.maxy - plain.miny >= 24, plain.cnt);
const messy = read(pic(78, 48, (x, y) => one(x, y) || y >= 42 || (Math.hypot(x - 60, y - 34) < 1.2) ? 50 + (x + y) % 9 : grain(x, y)));
ok('a frame line and a small pen dot are removed, the stroke stays', messy.cnt === plain.cnt && messy.minx === plain.minx && messy.maxy === plain.maxy, [messy.cnt, plain.cnt]);
const edge = read(pic(78, 48, (x, y) => Math.abs(x - 9) <= 1.5 && y > 10 && y < 38 ? 50 + (x + y) % 9 : grain(x, y)));
ok('a digit written next to the frame is not cut', edge.cnt === plain.cnt, [edge.cnt, plain.cnt]);

const vec = c => env.inkToVec(c.ink, c.w, c.h, c.minx, c.miny, c.maxx - c.minx + 1, c.maxy - c.miny + 1);
const spread = v => { let l = 28, r = -1; for (let i = 0; i < 784; i++) if (v[i] > 0.3) { l = Math.min(l, i % 28); r = Math.max(r, i % 28); } return r - l + 1; };
for (const s of [-0.4, 0.4]) { const c = read(pic(78, 48, (x, y) => Math.abs(x - 39 - s * (y - 24)) <= 1.5 && y > 8 && y < 40 ? 50 + (x + y) % 9 : grain(x, y)));
  ok('a stroke slanted by ' + s + ' is made upright', c.maxx - c.minx > 12 && spread(vec(c)) <= 5, [c.maxx - c.minx + 1, spread(vec(c))]); }
{ const v = vec(plain); let m = 0, x = 0, y = 0; for (let i = 0; i < 784; i++) { m += v[i]; x += v[i] * (i % 28 + 0.5); y += v[i] * (Math.floor(i / 28) + 0.5); }
  ok('the digit is centred by its mass', Math.abs(x / m - 14) < 0.6 && Math.abs(y / m - 14) < 0.6, [x / m, y / m]); }

// Placing the form from the boxes alone: page moved, scaled and slightly turned, a quarter of the boxes missing, false boxes added.
for (const pg of [0, 1]) {
  const zc = env.zoneCentres(pg, 1), mv = z => [z[0] * 0.93 - 0.02 * z[1] + 90, z[1] * 1.08 + 0.02 * z[0] - 75], want = zc.map(mv);
  const det = want.filter((_, i) => i % 4 !== 1).map((p, i) => ({ cx: p[0] + (i % 3) - 1, cy: p[1] + (i % 5) - 2 })); for (let i = 0; i < 25; i++) det.push({ cx: 97 * i % 1700 + 40, cy: 211 * i % 2400 + 50 });
  const starts = env.patternStarts(zc, det, 1), err = P => Math.max(...P.map((p, i) => Math.hypot(p[0] - want[i][0], p[1] - want[i][1])));
  ok('page ' + (pg + 1) + ': the box pattern gives a start within 40 px of every box', starts.length <= 40 && Math.min(...starts.map(err)) < 40, Math.min(...starts.map(err)));
}
ok('pairs are each other\'s nearest neighbour', JSON.stringify(env.mutualPairs([[0, 0], [10, 0]], [{ cx: 9, cy: 0 }], 20)) === '[[1,0]]');

// Page order from the printed labels
const p1 = { Hearing: 1, Nystagmus: 1, Knee: 1, Plantar: 1, Facial: 1 }, p2 = { Tandem: 1, Vibration: 1, Fatigue: 1, Distance: 1, Bladder: 1 };
ok('pages in the right order are left alone', env.pagesSwapped([p1, p2]) === false);
ok('pages in the wrong order are recognised', env.pagesSwapped([p2, p1]) === true);
ok('a single page in the wrong slot is recognised', env.pagesSwapped([p2, null]) === true && env.pagesSwapped([null, p1]) === true && env.pagesSwapped([p1, null]) === false);

ok('corners moved by the user reach the reader', /toRefCanvas\(RAWP\[pg\], true, SC_CORNERS_BY_HAND\[pg\] \? SC_CORNERS\[pg\] : null\)/.test(idx) && /const quad=corners\|\|detectSheetQuad/.test(idx));
ok('a new photo starts with its own corners', /SC_RAW_PAGES\[page\] = cvs; SC_CORNERS\[page\] = null;/.test(idx));
ok('uncertain places and unlikely marks are sent to review', /if\(rect\.unsure && res\.text\) res\.flag=true;/.test(idx) && /r\.mass < 0\.5/.test(idx) && /snapped, unsure:true/.test(idx));
// Check sheet: marks visible in dark mode, a name for every box, each photo beside the page it holds
ok('dark mode keeps the green, orange and red marks of the check sheet', ['ocr-high', 'ocr-verify', 'sc-entry-invalid'].every(c => idx.includes('html[data-theme="dark"] .sc-sheet-wrap input.' + c + ':not([type=checkbox]):not([type=radio])')));
ok('boxes of the check sheet are named before the reading starts', /scNameBoxes\(\);\n  await scExtractAllZones\(\);/.test(idx));
ok('photos follow the page order that was read', /const slot=SC_PAGES_SWAPPED\?1-pp:pp;/.test(idx));

const failed = results.filter(r => !r.ok);
failed.forEach(r => console.log('  FAIL ' + r.name + (r.info !== undefined ? '  [' + r.info + ']' : '')));
console.log(`v41 scanner: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
