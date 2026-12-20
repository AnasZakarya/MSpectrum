// v40 design: spectrum band on the home page, EDSS nerve-fibre scale, z-score curve in the Score Hub.
// Static checks on the page source plus the two pure helpers; the visual result is checked in a browser before deploy.
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const root = path.join(__dirname, '..');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sc = fs.readFileSync(path.join(root, 'scores.html'), 'utf8');
const mc = fs.readFileSync(path.join(root, 'mcdonald.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cases = [];
function ok(name, cond) { cases.push({ name, ok: !!cond }); }
function fn(src, name) { const i = src.indexOf('function ' + name + '('); if (i < 0) return null; let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return null; }

// home page
ok('the four home cards form one band (four columns on wide screens)', idx.indexOf(':is(#explore-home, #edss-modes) .ways-grid { gap: 0;') > 0 && idx.indexOf('@media (min-width: 1025px) { #explore-home .ways-grid, #edss-modes .ways-grid-2 { grid-template-columns: repeat(4, minmax(0, 1fr)); }') > 0);
ok('each lane has its own hue', ['#explore-home .way-card.hub-card { --lane:', '#explore-home .way-card.checker-card, #edss-modes #clinical-way-btn { --lane:', ':is(#explore-home, #edss-modes) .way-card.patient-card { --lane:', '#edss-modes .way-card.scanner-card { --lane:', '#edss-modes #fscalc-way-btn { --lane:'].every(c => idx.indexOf(c) > 0));
ok('the seven AutoEDSSguide mode cards keep their hooks', ['data-enter-view="roadmap"', 'data-enter-view="system"', 'data-enter-view="scanner"', 'id="clinical-way-btn"', 'id="fscalc-way-btn"', 'data-enter-view="train"', 'data-enter-view="quickcheck"'].every(c => idx.indexOf(c) > 0));
ok('home cards keep their ids and links; their accessible name is their visible text', /id="open-edss-hub">/.test(idx) && /class="way-card hub-card" href="scores\.html"/.test(idx) && /class="way-card checker-card" href="mcdonald\.html"/.test(idx) && /class="way-card patient-card" href="scores\.html#report"/.test(idx) && !/class="way-card[^>]*aria-label=/.test(idx) && !/class="tab-btn[^>]*aria-label=/.test(idx));
ok('hero has its two actions again, no arrows glued to the labels', /<button class="btn-cta" id="hero-start-btn" aria-label="Get started">Get started<\/button>\s*<a class="btn-cta secondary" href="#features">Learn more<\/a>/.test(idx));
ok('band, wordmark and lane motion stop with reduced motion', idx.indexOf('@media (prefers-reduced-motion: reduce) { .hero h1 .hl-letter, :is(#explore-home, #edss-modes) .ways-grid.lane-draw .way-card::before { animation: none; }') > 0 && idx.indexOf('@media (prefers-reduced-motion: reduce) { #landing .feature-card::before, .tab-progress b { transition: none; } .app-view.active > .app-main, .tool-hero { animation: none; } }') > 0);

// EDSS nerve-fibre scale
const axSrc = fn(idx, 'edssAxonHTML');
ok('edssAxonHTML exists', !!axSrc);
if (axSrc) {
  const ctx = {}; vm.createContext(ctx); vm.runInContext(axSrc + '; this.f = edssAxonHTML;', ctx);
  const one = ctx.f(4.5), rng = ctx.f(null, { lo: 4, hi: 6.5 }), none = ctx.f(null);
  ok('a step is marked at step x 10 percent', /style="--pos:45%"/.test(one) && /data-pos="4\.5"/.test(one) && /<span class="axon-flag">4\.5<\/span>/.test(one));
  ok('ten myelin segments per row, ticks 0 to 10', (one.match(/class="axon-ramp"/g) || []).length === 20 && /<span>0<\/span>/.test(one) && /<span>10<\/span><\/div><\/div>$/.test(one));
  ok('a range is shaded, with no single marker', /class="axon is-range"/.test(rng) && /--lo:40%;--hi:65%/.test(rng) && !/axon-mark/.test(rng));
  ok('the scale has a text label for screen readers', /aria-label="EDSS 4\.5 on the 0 to 10 scale"/.test(one) && /aria-label="EDSS 4\.0 to 6\.5 on the 0 to 10 scale"/.test(rng));
  ok('no value: empty scale, no marker', /--pos:0%/.test(none) && !/axon-mark/.test(none) && /data-pos=""/.test(none));
  ok('EDSS 0 and 10 stay on the scale', /--pos:0%/.test(ctx.f(0)) && /--pos:100%/.test(ctx.f(10)) && /--pos:100%/.test(ctx.f(12)));
}
ok('colour runs along the fibre from the existing severity tokens, no new cut-offs', /\.axon-ramp \{ background-image: linear-gradient\(90deg, var\(--severity-0\) 0%, var\(--severity-1\) 22%, var\(--severity-2\) 42%, var\(--severity-3\) 56%, var\(--severity-4\) 70%, var\(--severity-5\) 84%, var\(--severity-6\) 100%\);/.test(idx));
ok('scale shown in the breakdown, sEDSS, calculator and Quick Check results', /_ax\.innerHTML = r\.edss_step == null \? "" : edssAxonHTML\(r\.edss_step\)/.test(idx) && /\$\{edssAxonHTML\(edss\)\}/.test(idx) && /\$\{r\.range \? "" : edssAxonHTML\(r\.edss\)\}/.test(idx) && /edssAxonHTML\(null, \{ lo: r\.srdss\.lo, hi: r\.srdss\.hi \}\)/.test(idx));
ok('Quick Check range uses the SRDSS limits already in the code', /return \{ cat: "≥7\.0", lo: 7, hi: 9\.5 \}/.test(idx) && /\{ cat: "4\.0–6\.5", lo: 4, hi: 6\.5 \}/.test(idx) && /\{ cat: "≤3\.5", lo: 0, hi: 3\.5 \}/.test(idx));
ok('the signal does not run with reduced motion', /function edssAxonPulse\(root\) \{\s*const reduce = window\.matchMedia && window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches;/.test(idx) && /if \(reduce \|\| !p \|\|/.test(idx));

// Score Hub curve
const bellGeo = (sc.match(/const _BELL=\(function\(\)\{[\s\S]*?\}\)\(\);/) || [])[0], bellSrc = fn(sc, '_bellHTML');
ok('_bellHTML exists', !!bellGeo && !!bellSrc);
if (bellGeo && bellSrc) {
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext('const Z_BANDS=[[-1.5,"Impaired","b"],[-0.5,"Borderline","w"],[3,"Normal","g"]];' + bellGeo + bellSrc + '; this.f=_bellHTML; this.g=_BELL;', ctx);
  const X = ctx.g.X, h = ctx.f(-1.74, { id: 'sdmt_out', t: '33', pct: '4th' });
  ok('marker sits at the z position (and the markup already holds the final position)', h.indexOf('data-to="' + X(-1.74).toFixed(1) + '" style="transform:translateX(' + X(-1.74).toFixed(1) + 'px)"') > 0);
  ok('z, T and percentile cells repeat the rendered values', /<dt>z-score<\/dt><dd>-1\.74<\/dd>/.test(h) && /<dt>T-score<\/dt><dd>33<\/dd>/.test(h) && /<dt>Percentile<\/dt><dd>about 4th<\/dd>/.test(h));
  ok('dashed lines only at the Parmenter limits already in the text', (h.match(/class="bell-cut"/g) || []).length === 2 && h.indexOf('x1="' + X(-1.5).toFixed(1) + '"') > 0 && h.indexOf('x1="' + X(-0.5).toFixed(1) + '"') > 0);
  ok('band names come from Z_BANDS', />Impaired<\/text>/.test(h) && />Borderline<\/text>/.test(h) && />Normal<\/text>/.test(h));
  ok('z far outside the axis stays on the chart; the label keeps the true value', ctx.f(-5.2, {}).indexOf('data-to="' + X(-3.4).toFixed(1) + '"') > 0 && />z = -5\.20<\/text>/.test(ctx.f(-5.2, {})));
  ok('no z: no chart; no T or percentile: no cells', ctx.f(null) === '' && ctx.f(NaN) === '' && !/bell-stats/.test(ctx.f(0.3, {})));
  ok('still removable by the bar placer and keeps the z-scale note', /^<div class="scorebar scorebar-z bell">/.test(h) && /z-scale: 0 = average of matched healthy people; below -1\.5 = impaired range\./.test(h));
}
ok('curve used only where a published z exists (SDMT, BVMT-R, CVLT-II)', /sdmt_out:\{z:true\}, bvmt_out:\{z:true\}, cvlt_out:\{z:true\}/.test(sc) && sc.indexOf('if(spec.z){ const tx=out.innerText, m=tx.match(/z = (-?\\d+\\.\\d+)/); if(!m) return;') > 0);
ok('T and percentile are taken only from the sentence that holds the z', sc.indexOf("const seg=tx.slice(m.index,m.index+110), tm=seg.match(/^z = -?\\d+\\.\\d+\\s*·\\s*T = (-?\\d+)/), pm=tm?seg.match(") > 0);
ok('Score Hub motion stops with reduced motion', /@media\(prefers-reduced-motion:reduce\)\{\.sb-marker,\.card::after,\.card \.card-name,\.chk-bar-fill\{transition:none\}\.result \.bigscore\{animation:none\}\}/.test(sc) && /window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\)&&you\.dataset\.from!==you\.dataset\.to\) you\.animate/.test(sc));
ok('Criteria Checker step motion stops with reduced motion and in print', /@media \(prefers-reduced-motion: reduce\) \{ \.wizard-step, #result-screen, #result-screen \.result-badge \{ animation: none; \}/.test(mc) && /@media print \{ \.wizard-step, #result-screen, #result-screen \.result-badge \{ animation: none; \} \}/.test(mc));
// second pass of the same day
ok('range bar marker glides from its last position, not with reduced motion', sc.indexOf('if(out._sbPos&&out._sbPos!==to&&mk.animate&&!_still) mk.animate([{left:out._sbPos},{left:to}]') > 0);
ok('range bar keeps exact segment widths (gaps are drawn inside the segment)', /\.sb-seg\{position:relative;border:solid transparent;border-width:0 1\.5px;background-clip:padding-box;/.test(sc));
ok('each hub category gets one of four hues, set after the grid is built and safe without a DOM', sc.indexOf('try{ let gi=-1; Array.prototype.forEach.call(el("toolgrid").children||[],function(n){ if(n.classList.contains("grid-head")) gi++; if(gi>=0) n.style.setProperty("--gh","var(--hue-"+(gi%4+1)+")"); }); }catch(e){}') > 0);
ok('empty result shows a ghost on desktop only', /\.panel-side \.result:empty \+ \.side-placeholder::before\{content:"\\2013"/.test(sc) && sc.indexOf('@media(max-width:999px){.panel.split > .panel-side .side-placeholder::before,.panel.split > .panel-side .side-placeholder::after{display:none!important}}') > 0);
ok('Check my MS: only a newly finished questionnaire is animated', sc.indexOf('const fresh=ok&&_chkSeen&&!_chkSeen.has(f[0]); if(ok&&_chkSeen) _chkSeen.add(f[0]);') > 0 && sc.indexOf('if(!_chkSeen){ _chkSeen=new Set(GFLOW.filter(f=>_gflowDone(f[0])).map(f=>f[0])); }') > 0);
ok('Criteria Checker path is built from the step titles', mc.indexOf('document.querySelectorAll(".wizard-step .step-title")') > 0 && /<ol class="steps-path" id="steps-path" aria-label="Steps of the assessment" hidden><\/ol>/.test(mc) && (mc.match(/<h3 class="step-title">/g) || []).length === 5);
ok('page cross-fade is off with reduced motion on all three pages', [idx, sc, mc].every(s => s.indexOf('@view-transition { navigation: auto; }\n@media (prefers-reduced-motion: reduce) { @view-transition { navigation: none; } }') > 0));
ok('new motion in the Score Hub and the checker stops with reduced motion', sc.indexOf('@media(prefers-reduced-motion:reduce){.panel.active,.chk-row.chk-new,.chk-row.chk-new .chk-mark{animation:none}}') > 0 && mc.indexOf('@media (prefers-reduced-motion: reduce) { .steps-path::before, .steps-path li { animation: none; } }') > 0);
ok('version v40 in page and service worker', /tool_version: "MSpectrum-v40"/.test(idx) && /const CACHE = "mspectrum-v40";/.test(sw));
// third pass (2026-12-16)
ok('hub cards carry their icon again, hidden from screen readers', /<span class="card-ic" aria-hidden="true">/.test(sc) && (sc.match(/\bic:"/g) || []).length >= 46);
ok('navigation arrows are drawn, not typed', [idx, sc, mc].every(s => /class="nav-ic/.test(s)) && !/Next \u2192|\u2190 Back/.test(idx + sc + mc));
ok('MSQOL-54 labels: 43 is attention, 44 is memory', /43:"Keeping attention",44:"Memory difficulty"/.test(sc));
ok('summary card gives the explanation column room', sc.indexOf('.pc-card .rep-row{grid-template-columns:140px 110px minmax(0,1fr)}') > 0);
ok('running countdown button is readable', sc.indexOf('.ms-countdown.running{background:#f57c00;color:#1a1205;border-color:#f57c00}') > 0);
{
  const lg = fs.readFileSync(path.join(root, 'mspectrum-logo.svg'), 'utf8'), fv = fs.readFileSync(path.join(root, 'favicon.svg'), 'utf8');
  ok('logo signal follows the ribbon to its end and fades out', [lg, fv].every(s => /L242,604/.test(s) && /attributeName="opacity" values="0;1;1;0"/.test(s)));
  ok('library licence texts and notices are in the repo', ['THIRD_PARTY_NOTICES.md', 'vendor/LICENSE-jspdf.txt', 'vendor/LICENSE-html2canvas.txt', 'vendor/ocr/tesseract/LICENSE.md', 'vendor/ocr/opencv/LICENSE', 'vendor/ocr/ort/LICENSE', 'vendor/ocr/tessdata/LICENSE'].every(f => fs.existsSync(path.join(root, f))));
  const li = fs.readFileSync(path.join(root, 'LICENSES-INSTRUMENTS.md'), 'utf8');
  ok('instruments table lists BICAMS and holds no library rows', /BICAMS/.test(li) && !/jsPDF|html2canvas|Tesseract/i.test(li.split('THIRD_PARTY_NOTICES')[0]));
}
// content pass (2026-12-16)
ok('Clinical mode uses the full-exam walking cut-offs (one aid 50 m, two aids 120 m)', idx.indexOf('{ key: "A", title: "50 m or more", desc: "EDSS 6.0."') > 0 && idx.indexOf('{ key: "A", title: "120 m or more", desc: "EDSS 6.0.", badge: "mod", score: 7 }') > 0 && idx.indexOf('else if (amb === 2) AS = amb_dist === 7 ? 7 : 9;') > 0);
ok('export of an exam that was not started leaves the scores empty', idx.indexOf('const _st = examStarted(calcIn);') > 0 && idx.indexOf('edss_final:          (_st && r.edss_step != null) ? r.edss_step.toFixed(1) : "",') > 0 && /fs_pyramidal:\s*_sc\(r\.pyramidal_fs\),/.test(idx));
ok('Criteria Checker: no "Possible MS" result label and no "no scenario is missed"', !/"Possible MS: criteria not yet met"/.test(mc) && !/no scenario is missed/.test(mc) && (mc.match(/": "2024 McDonald criteria not yet met",/g) || []).length === 4);
ok('ABC note and converter agree on 16 items; FES-I converter takes up to 4 NA', sc.indexOf('All 16 items are needed.') > 0 && !/Min 12 completed required/.test(sc) && sc.indexOf('fesi:[1,4,12],abc:[0,100,16]') > 0);
ok('FSS names the 4.6 cut-off of Flachenecker 2002', /different cut-offs, for example 4\.6 \(Flachenecker P et al\./.test(sc));
ok('cognitive result box is amber from z -0.5, like the text', (sc.match(/z<=-0\.5\?"warn":"good"\)/g) || []).length === 3 && !/z<=-1\?"warn"/.test(sc));
ok('BICAMS panel warns outside the Parmenter control range', sc.indexOf('((cvz!=null||bvz!=null)?_parNote(age,edu):"")') > 0 && sc.indexOf('the oral norms cover ages 18 to 74: no z-score at this age') > 0);
ok('MHI-18 shows computable subscales when the total cannot be computed', sc.indexOf('The total needs at least 9 items"+(miss<18&&sub.some(x=>sc(x[1],2)!=null)?"; subscales with no more than 2 skipped items are shown (n/c = not computed).":"."))') > 0);
ok('RAND-36 health change is also given on the 0-100 scale', sc.indexOf('((5-v[1])*25)+" on the 0&ndash;100 scale; RAND Table 1)') > 0 && sc.indexOf('o["Health change (item 2, 0-100)"]=x[1]==null?"":(5-x[1])*25;') > 0);
ok('Score Hub has a "New patient" button that clears the page', /<button type="button" class="btn pb-new" onclick="newPatient\(\)">New patient<\/button>/.test(sc) && /function newPatient\(\)\{\s*if\(!confirm\(/.test(sc) && sc.indexOf('location.replace(location.pathname);') > 0);
ok('T25FW tool shows two decimals like the converter', sc.indexOf('avg.toFixed(2)+\'<small> s (avg)</small>') > 0 && sc.indexOf('"Mean (s)":_fx(avg,2)') > 0);
ok('PIRA table: the remove column has a header for screen readers', sc.indexOf('<th style="position:relative"><span class="sr-only">Remove row</span></th>') > 0);
ok('number boxes accept Arabic-Indic and Persian digits on all three pages', [idx, sc, mc].every(s => s.indexOf('document.addEventListener("beforeinput",function(e){') > 0 && s.indexOf('[\\u0660-\\u0669\\u06F0-\\u06F9\\u066B]') > 0));
ok('no moving background layers (owner: they got in the way of the content)', [idx, sc, mc].every(s => !/fibreSlide|washDrift/.test(s)));
ok('scroll reveal is back (v39 behaviour) and hides nothing without JS or with reduce motion', [idx, sc].every(s => s.indexOf('.reveal-on-scroll{opacity:0;translate:0 22px;') > 0 && s.indexOf('matchMedia("(prefers-reduced-motion: reduce)").matches)) return;') > 0 && s.indexOf('e.classList.remove("reveal-on-scroll","in")') > 0) && sc.indexOf("var SEL='#toolgrid > *';") > 0);
ok('justified text only on long lines', sc.indexOf('.lead,.note,.interp,.tool-hero-desc{text-align:justify;') > 0 && sc.indexOf('@media(max-width:560px){.card .desc{text-align:justify;') > 0 && idx.indexOf('\n.feature-card p{text-align:justify;') > 0 && idx.indexOf('@media(max-width:560px){.way-card p{text-align:justify;') > 0);
ok('headers stay in view on every page and lift off once the page scrolls', /#landing \.app-header \{ position: sticky; \}/.test(idx) && idx.indexOf('.clinical-header, .qc-header{position:sticky;top:0;z-index:100;background:var(--paper)}') > 0 && [idx, sc, mc].every(s => s.indexOf('document.documentElement.classList.toggle("is-scrolled",s)') > 0 && /html\.is-scrolled [^{]*\{box-shadow:/.test(s)));
ok('hero scroll hint is back (v39), drawn, and fades once the page scrolls', /<button type="button" class="hero-scroll-hint no-print" aria-label="Scroll to see the tools"/.test(idx) && /@keyframes heroBounce/.test(idx) && idx.indexOf('html.is-scrolled .hero-scroll-hint{opacity:0;pointer-events:none;animation:none}') > 0 && idx.indexOf('@media(prefers-reduced-motion:reduce){.hero-scroll-hint{animation:none}}') > 0);
// design additions (2026-12-20)
ok('grain: soft-light noise over the wash on all three pages, light and dark', [idx, sc, mc].every(s => (s.match(/feTurbulence type='fractalNoise'/g) || []).length === 2 && /background-blend-mode: ?soft-light/.test(s)));
ok('lane pictures: four, hidden from screen readers, no example values', (idx.match(/<span class="lane-viz" aria-hidden="true">/g) || []).length === 4 && idx.indexOf('Kurtzke EDSS steps') > 0 && (idx.match(/<span class="lane-viz"[\s\S]*?<\/span>/g) || []).every(v => !/class="lv-t"[^>]*>[\d.\-]+ ?(?:z|EDSS)?</.test(v.replace(/>0<|>10</g, '><'))));
ok('lanes share rows (subgrid) so names, pictures and links line up', idx.indexOf('#explore-home .way-card{display:grid;grid-template-rows:subgrid;grid-row:span 7;') > 0);
ok('How it works band: full width without adding scroll width', idx.indexOf('box-shadow:0 0 0 100vmax var(--band);clip-path:inset(0 -100vmax);') > 0 && idx.indexOf('border-image-outset:0 max(0px,calc(50vw - 550px))') > 0);
ok('tool list: pause button, stops with reduce motion, hidden from screen readers, chips not in the tab order', idx.indexOf('<div class="tt-rows" aria-hidden="true">') > 0 && idx.indexOf('class="tt-pause" aria-pressed="false"') > 0 && idx.indexOf('@media(prefers-reduced-motion:reduce){.tt-track{animation:none}') > 0 && idx.indexOf('<a class="tt-chip" tabindex="-1" href="scores.html#tool=') > 0);
ok('Score Hub opens a tool from #tool=<id>, only for known ids', /location\.hash\.match\(\/\^#tool=\(\[a-z0-9\]\+\)\$\/\)/.test(sc) && sc.indexOf('if(_ht&&_TMAP[_ht])') > 0);
ok('dividers draw only with IntersectionObserver and without reduce motion', idx.indexOf('.sec-div.sd-wait:not(.sd-go) i{transform:scaleX(0)}') > 0 && /IntersectionObserver" in window\)\|\|\(window\.matchMedia&&matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\)\) return;\n  var io=new IntersectionObserver\(function\(en\)\{en\.forEach\(function\(x\)\{if\(x\.isIntersecting\)\{x\.target\.classList\.add\("sd-go"\)/.test(idx));
ok('no nerve-fibre drawing in the margins (owner: did not look good)', [sc, mc].every(s => !/nerve-fibre drawing|body::after\{content/.test(s)));
ok('justified text on long paragraphs, stronger than the old .panel .lead left rule', sc.indexOf('.panel .lead,.panel .interp,.panel .note,.panel .usenote,.viz-note,details.howto>div,details.howto-read>div,.tool-disclaimer p,.tool-disclaimer .disc-list li,.grid-head small{text-align:justify;') > 0 && idx.indexOf('#landing .about-block>p,#landing .about-toggle p,#landing .feature-card p,#explore-home .way-card p,') > 0 && mc.indexOf('.more-body,.tool-disclaimer p,.tool-disclaimer .disc-list li{text-align:justify;') > 0);

ok('How it works band prints as dark text on paper', idx.indexOf('@media print{#landing #features{--ink:#1a1f2e;') > 0);
// one design language (2026-12-20, second round)
ok('text fills its box: no fixed reading width on any page', [idx, sc, mc].every(s => /:root\{--measure:none\}/.test(s)) && idx.indexOf('line-height: 1.6; max-width: none; }') > 0);
ok('every tool title carries its icon and the page-title style', sc.indexOf('var h=document.querySelector("#p_"+t.id+" > h2"); if(h&&!h.querySelector(".tool-hero-icon"))') > 0 && sc.indexOf('.panel>h2{font-variation-settings:"opsz" 144;font-weight:500;font-size:clamp(30px,4vw,40px);') > 0);
ok('result column has a Results label and a clear empty message on every tool', sc.indexOf('hd.className="side-head"; hd.textContent="Results";') > 0 && sc.indexOf('ph.textContent="Results will appear here as you enter values."') > 0 && sc.indexOf('sideBox.classList.toggle("has-result", !!res.textContent.trim())') > 0);
ok('Criteria Checker title matches the other page titles', mc.indexOf('.tool-hero h1{font-family:var(--serif);font-variation-settings:"opsz" 144;font-weight:500;font-size:clamp(30px,4vw,40px);') > 0);
ok('one box colour: warm paper tint on the Score Hub too', sc.indexOf(':root{--paper-tint:#fdfbf6}') > 0 && sc.indexOf('#p_report .report-flow{background:var(--paper-tint)!important;') > 0);

// one size for controls, new home sections (2026-12-20, third round)
const nf = fs.readFileSync(path.join(root, '404.html'), 'utf8');
ok('fields are 16 px and 44 px tall in the Score Hub and AutoEDSSguide patient details', sc.indexOf('.panel select,#patient-bar input,#patient-bar select{font-size:16px;min-height:44px;') > 0 && idx.indexOf('input[id^="pt_"],select[id^="pt_"]{font-size:16px;min-height:44px;') > 0);
ok('date fields and text boxes look like the other fields on every page', [idx, sc, mc].every(s => s.indexOf('input[type=date],textarea{border:1px solid var(--rule-strong);border-radius:4px;background:var(--paper);') > 0));
ok('fields in one row line up when a label wraps', sc.indexOf('.row>.fld{display:flex;flex-direction:column}\n.row>.fld>label{margin-top:auto}') > 0);
ok('back link on its own line in tools without a result column', sc.indexOf('.panel:not(.split)>.tool-back{float:none;display:flex;margin:0 0 10px auto;width:max-content}') > 0);
ok('404 title uses the page-title style', nf.indexOf("h1::after{content:'';display:block;width:60px;height:1px;") > 0);
ok('header shows "&" not "&amp;" for the converter', sc.indexOf("_TMAP[id].name.replace(/&amp;/g,'&')") > 0);
const feat = idx.slice(idx.indexOf('id="features"'), idx.indexOf('id="your-data"'));
ok('How it works keeps 9 cards; privacy card moved to Your data', (feat.match(/class="feature-card"/g) || []).length === 9 && feat.indexOf('Private, browser-based') < 0 && feat.indexOf('<h3>Built-in checks</h3>') > 0);
const yd = idx.slice(idx.indexOf('id="your-data"'), idx.indexOf('id="faq"'));
ok('Your data: 2 x 2 between 901 and 1024 px, never 3 + 1', idx.indexOf('@media (min-width:901px) and (max-width:1024px){#landing #your-data .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}') > 0);
ok('Your data has 4 cards in one row on desktop', (yd.match(/class="feature-card"/g) || []).length === 4 && idx.indexOf('#landing #your-data .feature-grid{grid-template-columns:repeat(4,minmax(0,1fr))}') > 0);
const fq = idx.slice(idx.indexOf('id="faq"'), idx.indexOf('id="about-mspectrum"'));
ok('Questions: 6 closed items in two columns, before About', (fq.match(/<details name="faq">/g) || []).length === 6 && fq.indexOf(' open') < 0 && idx.indexOf('#faq .faq-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))') > 0);
ok('no closing call-to-action band (owner: Get started already does it)', idx.indexOf('Pick a tool and start') < 0);
ok('new sections hidden while picking a tool', idx.indexOf('#landing.picking #your-data,#landing.picking #faq{display:none!important}') > 0);

// Home button, About, Questions motion, tool list (2026-12-20, fourth round)
const mc2 = mc, nf2 = fs.readFileSync(path.join(root, '404.html'), 'utf8');
ok('one Home button: same word on every page and view', idx.indexOf('<button class="home-btn" id="landing-back-btn" style="display:none;" aria-label="Home"><i class="nav-ic" aria-hidden="true"></i>Home</button>') > 0 && sc.indexOf('<a class="back" href="index.html"><i class="nav-ic" aria-hidden="true"></i>Home</a>') > 0 && mc2.indexOf('<a class="back" href="index.html"><i class="nav-ic" aria-hidden="true"></i><span>Home</span></a>') > 0 && nf2.indexOf('<a class="back" href="index.html"><i class="nav-ic" aria-hidden="true"></i><span>Home</span></a>') > 0 && !/MSpectrum <\/span>home/.test(sc + mc2 + nf2));
ok('About opens straight on its toggles', /<h2>About MSpectrum<\/h2>\n    <div class="section-rule"><\/div>\n    <details class="about-toggle">/.test(idx));
ok('divider between Your data and Questions', idx.indexOf('<i></i></div>\n  <div class="section-block" id="faq">') > 0);
ok('questions reveal on scroll and the answer slides in, still with reduce motion', idx.indexOf(", #faq details';") > 0 && idx.indexOf('#faq details[open] p{animation:faqIn') > 0 && idx.indexOf('#faq details[open] p{animation:none}') > 0);
ok('tool list built right after its markup and twice as fast', idx.indexOf('<script id="tool-ticker-js">') > 0 && idx.indexOf('<script id="tool-ticker-js">') < idx.indexOf('id="explore"') && idx.indexOf('animation:ttSlide 60s linear infinite') > 0);

ok('Questions keep the normal section padding, so the space above and below the dividers is equal', idx.indexOf('#landing #faq{padding-bottom:28px}') < 0);
ok('Questions: one answer open at a time, and the row shows clearly on hover', idx.indexOf('#faq details:hover{background:color-mix(in srgb,var(--accent) 7%,transparent)}') > 0 && idx.indexOf('#faq summary:hover,#faq details[open]>summary{color:var(--accent)}') > 0);
const f = cases.filter(c => !c.ok);
f.forEach(c => console.log('FAIL: ' + c.name));
console.log(`v40 design: ${cases.length - f.length}/${cases.length} passed`);
if (f.length) process.exit(1);
