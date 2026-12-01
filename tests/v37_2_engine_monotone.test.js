// v37.2: EDSS engine monotonicity. A worse FS grade or a worse ambulation score must never give a lower EDSS step,
// and a longer walking distance with the same aid must never give a worse Ambulation Score.
// Step and ambulation rules: Kurtzke JF. Neurology 1983;33:1444-52; Sen S. Noro Psikiyatr Ars 2018;55(Suppl 1):S80-S83.
const { loadEngine } = require('./load_engine');
const E = loadEngine();
const MAX = { visual: 4, brainstem: 5, pyramidal: 6, cerebellar: 5, sensory: 6, bb: 5, cerebral: 5 }; // visual and bb after conversion
const K = Object.keys(MAX);
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
let checks = 0, down = 0;
for (let it = 0; it < 20000; it++) {
  const fs = {}; K.forEach(k => fs[k] = Math.floor(rnd() * (MAX[k] + 1)));
  const as = Math.floor(rnd() * 16);
  const base = E.calcEDSSStep(fs, as);
  for (const k of K) if (fs[k] < MAX[k]) { const f2 = { ...fs }; f2[k]++; checks++; if (E.calcEDSSStep(f2, as) < base) down++; }
  if (as < 15) { checks++; if (E.calcEDSSStep(fs, as + 1) < base) down++; }
}
const cases = [{ name: `EDSS never decreases when one FS grade or the Ambulation Score rises (${checks} checks)`, ok: down === 0 }];
let ambBad = 0;
for (const a of ['none', 'unilateral', 'bilateral']) { let prev = Infinity; for (let d = 0; d <= 700; d++) { const s = E.calcAmbulationScore({ assistance: a, distance_m: d }); if (s != null && s > prev) ambBad++; if (s != null) prev = s; } }
cases.push({ name: 'Ambulation Score never worsens as the distance rises with the same aid (0-700 m)', ok: ambBad === 0 });
module.exports = { cases };
if (require.main === module) {
  for (const c of cases) if (!c.ok) console.log('  FAIL ' + c.name);
  console.log(`v37.2 engine monotonicity: ${cases.filter(c => c.ok).length}/${cases.length} passed`);
  process.exit(cases.every(c => c.ok) ? 0 : 1);
}
