// Normative-table regression for the Score Hub cognitive/motor norms.
// Drives the live norm functions with stubbed inputs and locks the published values.
// SDMT oral: Strober 2020, Table 5 (age x sex x education). Verified vs Norms/SDMT.pdf.
const fs = require('fs'); const path = require('path');
const { install } = require('./dom_stub');
install();
const html = fs.readFileSync(path.join(__dirname, '..', 'scores.html'), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;\n');

// controllable input map for el(id).value
const inputs = {};
global.document.getElementById = (id) => ({
  value: (id in inputs) ? inputs[id] : '',
  classList:{add(){},remove(){},toggle(){},contains(){return false;}},
  parentNode:{classList:{add(){},remove(){},toggle(){}}},
  querySelectorAll:()=>[], addEventListener(){}, insertAdjacentHTML(){}, style:{}, innerHTML:'',
});
try { (0, eval)(code); } catch (e) {}

// Strober 2020 Table 5 — [mean, sd] by [edu][sex][ageband], ageband midpoints below
const T5 = {
  lo:{ M:[[65.32,10.17],[61.33,8.93],[56.77,8.42],[55.42,6.63],[50.50,8.46],[47.85,5.76]],
       F:[[64.78,8.85],[65.30,10.30],[63.33,10.51],[60.00,8.45],[55.85,8.64],[52.85,7.53]] },
  hi:{ M:[[67.55,10.92],[62.65,6.11],[66.55,8.79],[58.62,9.92],[50.80,6.75],[49.18,4.67]],
       F:[[65.30,9.54],[70.41,7.23],[65.38,9.99],[64.95,7.31],[56.17,4.90],[52.35,8.06]] },
};
const ageForBand = [20,30,40,50,60,70]; // <25,25-34,35-44,45-54,55-64,65-74
const near = (a,b) => Math.abs(a-b) < 0.005;
const results = [];
for (const edu of ['lo','hi']) for (const sex of ['M','F']) for (let b=0;b<6;b++){
  inputs.sdmt_raw='50'; inputs.sdmt_age=String(ageForBand[b]); inputs.sdmt_sex=sex; inputs.sdmt_edu=(edu==='lo'?'12':'16'); inputs.sdmt_ver='oral';
  const nm = global.sdmtNorm();
  const ok = nm && near(nm.mean, T5[edu][sex][b][0]) && near(nm.sd, T5[edu][sex][b][1]);
  results.push({name:`SDMT ${edu}/${sex}/band${b} = ${T5[edu][sex][b][0]}(${T5[edu][sex][b][1]})`, ok});
}

// --- BVMT-R / CVLT-II: Marrie 2021 (Canadian) norms removed in v36 (US norms only: Parmenter 2010) ---
function zclose(name, got, want){ results.push({name, ok: got!=null && Math.abs(got-want)<0.01}); }
results.push({name:'Marrie 2021 Canadian norms removed (cvltNorm/bvmtNorm undefined)', ok: typeof global.cvltNorm==='undefined' && typeof global.bvmtNorm==='undefined'});

// --- MSFC / PASAT-3 / T25FW / 9-HPT: Fischer 2001 reference (verified vs Norms/MSFC_Manual.pdf) ---
const srcHasRef = html.includes('pegM:0.0439') && html.includes('pegSD:0.0101') && html.includes('walkM:9.5353')
  && html.includes('walkSD:11.4058') && html.includes('pasatM:45.0311') && html.includes('pasatSD:12.0771');
results.push({name:'MSFC_REF Fischer 2001 constants present', ok: srcHasRef});
zclose('zPasat at reference mean = 0', global.zPasat(45.0311), 0);
zclose('zPasat mean+SD = 1', global.zPasat(45.0311+12.0771), 1);
zclose('zWalk at reference mean = 0', global.zWalk(9.5353), 0);
zclose('zWalk mean+SD = -1 (slower=worse)', global.zWalk(9.5353+11.4058), -1);

// --- MSSS (Roxburgh 2005 / updated global) & ARMSS (Manouchehrinia 2017) spot values ---
zclose('MSSS-orig EDSS4.0 x 10y = 5.267', global.computeMSSSorig(4.0,10), 5.267);
zclose('MSSS-orig EDSS6.0 x 5y = 8.827',  global.computeMSSSorig(6.0,5), 8.827);
zclose('MSSS-orig EDSS3.0 x 15y = 2.824', global.computeMSSSorig(3.0,15), 2.824);
zclose('MSSS-upd EDSS4.0 x 10y = 6.26',   global.computeMSSSupd(4.0,10), 6.26);
zclose('ARMSS EDSS4.0 x age40 = 7.03',    global.computeARMSS(4.0,40), 7.03);
zclose('ARMSS EDSS0.0 x age20 = 1.44',    global.computeARMSS(0.0,20), 1.44);

// --- 6MWT % predicted: Enright & Sherrill 1998 reference equations ---
(function(){ const m=global.score6MWT(500,{sex:'M',age:50,ht:175,wt:80});
  results.push({name:'6MWT predicted (male ref eq)', ok: m && Math.abs(m.pred-623.95)<0.05});
  const w=global.score6MWT(500,{sex:'F',age:50,ht:165,wt:65});
  results.push({name:'6MWT predicted (female ref eq)', ok: w && Math.abs(w.pred-577.3)<0.05});
})();


// --- CVLT-II LDFR (Parmenter 2010) — VERIFIED vs the actual paper (Norms/CVLT-II-Subscores-US.pdf):
//     Table 1 raw->scaled, Table 4 regression (const 1.648, age 0.245, age^2 -0.003, sex 1.661, educ 0.073), Table 2 residual SD 2.93344 ---
(function(){ const got=[5,6,8,9,14,16].map(r=>global._ldfrScaled(r)).join(',');
  results.push({name:'CVLT LDFR raw->scaled matches Parmenter Table 1', ok: got==='3,4,5,6,12,16'}); })();
zclose('CVLT LDFR T (Parmenter regression) raw12/age40/M/edu12 = 49.37', global.ldfrT(12,40,1,12), 49.37);

// --- BVMT-R Delayed Recall (Parmenter 2010 MACFIMS) — Table 1 raw->scaled + Table 4 regression (SD 2.37938).
//     v28: replaces the BVMT-R manual (Benedict 1997, PAR) sub-score tables. ---
(function(){
  const map=[[5,3],[6,5],[7,5],[8,6],[9,8],[10,9],[11,10],[12,13]];
  results.push({name:'BVMT-R DR raw->scaled matches MACFIMS Table 1', ok: map.every(([r,sc])=>global._bvmtDrScaled(r)===sc)});
  zclose('BVMT-R DR T raw9/age40/M/edu12 = 38.77', global.bvmtDrT(9,40,1,12), 38.77);
  zclose('BVMT-R DR T raw12/age30/F/edu16 = 57.65', global.bvmtDrT(12,30,2,16), 57.65);
  results.push({name:'Benedict manual tables removed', ok: typeof global.benedictBVMT==='undefined' && !html.includes('BENEDICT_BVMT')});
})();

// --- v33: SDMT written norms = Fellows & Schmitter-Edgecombe 2020 (oracle: authors' Excel calculator) ---
(function(){ const exp=[[45,52,'F',16,37.5296],[60,30,'M',12,52.2625]];
  for(const [raw,age,sex,edu,T] of exp){ inputs.sdmt_ver='written'; inputs.sdmt_raw=String(raw); inputs.sdmt_age=String(age); inputs.sdmt_sex=sex; inputs.sdmt_edu=String(edu);
    const n=global.sdmtNorm();
    results.push({name:`SDMT-written (Fellows 2020) raw${raw}/age${age}/${sex}/edu${edu} -> T ${T}`, ok:n&&Math.abs(50+10*n.z-T)<0.01}); }
  inputs.sdmt_ver='oral';
})();

// --- v37.1: BVMT-R Total Learning raw->scaled = Parmenter 2010 MACFIMS Table 1 (full table, every raw 0-36) ---
(function(){
  const band=[[0,12,2],[13,13,3],[14,15,4],[16,16,5],[17,19,6],[20,22,7],[23,24,8],[25,26,9],[27,28,10],[29,30,11],[31,31,12],[32,32,13],[33,33,14],[34,35,15],[36,36,18]];
  let ok=true; for(const [a,b,sc] of band) for(let r=a;r<=b;r++) if(global.bvmtScaledPar(r)!==sc) ok=false;
  results.push({name:'BVMT-R TL raw->scaled matches MACFIMS Table 1 (raw 0-36)', ok});
  const cv=[[31,2],[32,4],[35,4],[36,5],[43,5],[44,6],[46,6],[47,7],[48,7],[49,8],[51,8],[52,9],[53,9],[54,10],[57,10],[58,11],[60,11],[61,12],[63,12],[64,13],[66,13],[67,14],[70,14],[71,15],[73,15],[74,16],[75,18]];
  results.push({name:'CVLT-II TL raw->scaled matches MACFIMS Table 1', ok: cv.every(([r,sc])=>global.cvltScaledPar(r)===sc)});
  const n=global.bvmtNormPar(21,40,1,12); // scaled 7; pred = -3.216+0.437*40-0.006*1600+0.844*1+0.391*12
  const pred=-3.216+0.437*40-0.006*1600+0.844+0.391*12;
  results.push({name:'BVMT-R TL raw21/age40/M/edu12: scaled 7, z from Table 4', ok: n && n.scaled===7 && Math.abs(n.z-(7-pred)/2.70744)<1e-9});
})();

module.exports = { results };
if (require.main === module) {
  for (const r of results) if(!r.ok) console.log(`  FAIL ${r.name}`);
  const f = results.filter(r=>!r.ok).length;
  console.log(`Normative tables (SDMT Strober 2020): ${results.length-f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
}
