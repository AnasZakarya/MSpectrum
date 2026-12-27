// McDonald checker (mcdonald.html): load-without-throw sanity.
const fs = require('fs'); const path = require('path');
const { install, loadInline } = require('./dom_stub');
install();
const html = fs.readFileSync(path.join(__dirname, '..', 'mcdonald.html'), 'utf8');
const load = loadInline(html);
const results = [
  { name: 'found inline script blocks', ok: load.blocks >= 1, info: `${load.blocks} blocks` },
  { name: 'mcdonald.html inline JS loads without throwing', ok: load.ok, info: load.err },
];

// Pathway regression checks: drive calculateDiagnosis() through the DOM stub and read what it
// hands to updateUI(). These lock the current category for each pathway; they are not a
// clinical validation against the 2024 paper.
if (load.ok && typeof calculateDiagnosis === 'function') {
  const $ = id => document.getElementById(id);
  const FIELDS = ['age','course','attacks','clinical_lesions','prog_months'];
  const BOXES = ['no_better_expl','avail_mri','avail_csf','avail_visual','avail_susc','dis_pv','dis_jc','dis_it','dis_sc','dis_sc_2plus','dis_on','on_mri','on_oct','on_vep','dit_new_t2','dit_gd_plus','dit_historical','dit_simul','bio_ocb','bio_kflc','bio_cvs','bio_prl','adem_check','adem_satisfied','vasc_hypertension','vasc_diabetes','vasc_smoking','vasc_hyperlipidemia','vasc_macro','flag_letm','flag_bilateral_on','flag_disc_edema','flag_area_postrema','flag_encephalopathy','flag_atypical_csf'];
  let got = null; global.updateUI = (...a) => { got = { status: a[0], basis: a[1].join(' | '), alert: a[2] || '', alertType: a[3] || '', steps: (a[4] || []).join(' | '), complete: a[14] || '' }; };
  global.updatePrintLayout = () => {};
  const run = (o) => { FIELDS.forEach(f => $(f).value = ''); BOXES.forEach(b => $(b).checked = false);
    for (const [k, v] of Object.entries(o)) { if (typeof v === 'boolean') $(k).checked = v; else $(k).value = v; }
    got = null; calculateDiagnosis(); return got || { status: '(no result)', basis: '', alert: '', alertType: '', steps: '', complete: '' }; };
  const rel = { age: '30', course: 'relapsing', attacks: '1', clinical_lesions: '1', no_better_expl: true, avail_mri: true };
  const prog = { age: '45', course: 'progressive', prog_months: '24', no_better_expl: true, avail_mri: true };
  const ris = { age: '35', course: 'ris', no_better_expl: true, avail_mri: true };
  const is = (name, o, want) => { const r = run(o); results.push({ name, ok: r.status === want, info: r.status === want ? '' : 'got "' + r.status + '"' }); return r; };
  is('relapsing: 2 regions + OCB = criteria met', { ...rel, avail_csf: true, dis_pv: true, dis_sc: true, bio_ocb: true }, '2024 McDonald criteria met');
  is('relapsing: same, exclusion box not ticked = pending', { ...rel, no_better_expl: false, avail_csf: true, dis_pv: true, dis_sc: true, bio_ocb: true }, '2024 McDonald criteria met (pending exclusion of alternatives)');
  is('relapsing: 2 regions, nothing else = possible MS', { ...rel, dis_pv: true, dis_sc: true }, 'Possible Multiple Sclerosis');
  is('relapsing: 4 regions alone = criteria met', { ...rel, dis_pv: true, dis_jc: true, dis_it: true, dis_sc: true }, '2024 McDonald criteria met');
  is('relapsing: 1 region + CSF + CVS = criteria met', { ...rel, avail_csf: true, avail_susc: true, dis_pv: true, bio_ocb: true, bio_cvs: true }, '2024 McDonald criteria met');
  is('relapsing: 1 region + CVS + PRL (no CSF, no DIT) = not met', { ...rel, avail_susc: true, dis_pv: true, bio_cvs: true, bio_prl: true }, 'Possible Multiple Sclerosis (Single Location)');
  is('relapsing: optic nerve ticked without objective evidence adds no region', { ...rel, avail_csf: true, dis_pv: true, dis_on: true, bio_ocb: true }, 'Possible Multiple Sclerosis (Single Location)');
  is('relapsing: no lesions = clinically isolated syndrome', { ...rel }, 'Criteria not met (clinically isolated syndrome)');
  is('relapsing: no MRI = incomplete', { ...rel, avail_mri: false }, 'Incomplete - brain MRI required');
  // M2 (2024 p 851, Panel 1, Figure 3): no clinical-only route; paraclinical confirmation is required.
  const m2a = is('M2: 2 attacks + 2 exam sites, no MRI = incomplete', { ...rel, attacks: '2', clinical_lesions: '2', avail_mri: false }, 'Incomplete - brain MRI required');
  results.push({ name: 'M2: no-MRI result explains the 2024 change', ok: /paraclinical confirmation/.test(m2a.basis), info: m2a.basis.slice(0, 90) });
  is('M2: 2 attacks + 2 exam sites, MRI normal = not met, not called CIS', { ...rel, attacks: '2', clinical_lesions: '2' }, 'Criteria not met (no typical lesions)');
  is('M2b: 1 attack + a documented earlier attack, MRI normal = not called CIS', { ...rel, attacks: '1', dit_historical: true }, 'Criteria not met (no typical lesions)');
  is('M2: 2 attacks + 2 regions = met (attack is DIT)', { ...rel, attacks: '2', dis_pv: true, dis_it: true }, '2024 McDonald criteria met');
  results.push({ name: 'M2: Quick Calculate shortcut is gone', ok: !/btn-quick-calculate|Quick Calculate|confirmed MS/.test(html) });
  is('RIS: 2 regions alone = RIS', { ...ris, dis_pv: true, dis_jc: true }, 'Radiologically Isolated Syndrome (RIS)');
  is('RIS: 2 regions + OCB = criteria met (RIS-onset)', { ...ris, avail_csf: true, dis_pv: true, dis_jc: true, bio_ocb: true }, '2024 McDonald criteria met (RIS-onset)');
  is('RIS: 1 region = non-specific', { ...ris, dis_pv: true }, 'Criteria not met (non-specific incidental lesions)');
  is('progressive: under 12 months = under evaluation', { ...prog, prog_months: '6', dis_pv: true, dis_sc: true }, 'Possible MS (Under Evaluation)');
  is('progressive: 2 cord lesions + OCB = criteria met', { ...prog, avail_csf: true, dis_sc: true, dis_sc_2plus: true, bio_ocb: true }, '2024 McDonald criteria met');
  // M1 (2024 Panel 3, Figure 3): examination signs do not stand in for a DIS region.
  is('M1: 1 attack, 2 exam sites, MRI normal, OCB = CIS, not met', { ...rel, clinical_lesions: '2', avail_csf: true, bio_ocb: true }, 'Criteria not met (clinically isolated syndrome)');
  const m1b = is('M1: 1 attack, 2 exam sites, 1 region, OCB = single location, not met', { ...rel, clinical_lesions: '2', avail_csf: true, dis_pv: true, bio_ocb: true }, 'Possible Multiple Sclerosis (Single Location)');
  results.push({ name: 'M1: exam signs at 2 sites are reported as context, not as DIS', ok: /Examination signs at/.test(m1b.basis) && !/DIS met/.test(m1b.basis), info: m1b.basis.slice(0, 90) });
  // M3 (2024 Panel 6, p 859): one Panel 6 check for every arm, RIS included.
  const caut = (name, o, want, expectCaution, textRe) => { const r = is(name, o, want); results.push({ name: name + ' [caution ' + (expectCaution ? 'shown' : 'absent') + ']', ok: expectCaution ? (/CAUTION/.test(r.alert) && r.alertType === 'danger' && (!textRe || textRe.test(r.alert + ' ' + r.steps))) : !/CAUTION/.test(r.alert), info: r.alert.slice(0, 80) }); };
  caut('M3: relapsing age 49, brain-only + DIT', { ...rel, age: '49', dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met', false);
  caut('M3: relapsing age 50, brain-only + DIT', { ...rel, age: '50', dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met', true, /age . 50.*strongly recommend.*Schedule spinal cord MRI/);
  caut('M3: relapsing age 50, cord lesion + DIT', { ...rel, age: '50', dis_pv: true, dis_sc: true, dit_new_t2: true }, '2024 McDonald criteria met', false);
  caut('M3: relapsing age 40 + hypertension, brain-only + DIT', { ...rel, age: '40', vasc_hypertension: true, dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met', true, /vascular risk factors/);
  caut('M3: relapsing age 55, 1 region DIT + PRL', { ...rel, age: '55', avail_susc: true, dis_pv: true, dit_new_t2: true, bio_prl: true }, '2024 McDonald criteria met', true, /DIT \+ PRL is less specific.*Lumbar puncture \(CSF index\)/);
  caut('M3: progressive age 60, brain-only + DIT', { ...prog, age: '60', dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met', true, /highly specific marker.*Obtain spinal cord MRI/);
  caut('M3: progressive age 60, 1 brain region DIT + PRL', { ...prog, age: '60', avail_susc: true, dis_pv: true, dit_new_t2: true, bio_prl: true }, '2024 McDonald criteria met', true, /highly specific marker/);
  caut('M3: progressive age 60, 2 cord lesions + DIT', { ...prog, age: '60', dis_sc: true, dis_sc_2plus: true, dit_new_t2: true }, '2024 McDonald criteria met', false);
  caut('M3: RIS age 55, brain-only + DIT', { ...ris, age: '55', dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met (RIS-onset)', true, /age . 50.*highly specific marker.*Obtain spinal cord MRI/);
  caut('M3: RIS age 40 + hypertension, brain-only + DIT', { ...ris, age: '40', vasc_hypertension: true, dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met (RIS-onset)', true, /vascular risk factors/);
  caut('M3: RIS age 55, cord lesion + DIT', { ...ris, age: '55', dis_pv: true, dis_sc: true, dit_new_t2: true }, '2024 McDonald criteria met (RIS-onset)', false);
  caut('M3: RIS age 55, not met (DIS only)', { ...ris, age: '55', dis_pv: true, dis_jc: true }, 'Radiologically Isolated Syndrome (RIS)', false);
  // M4 (2024 Panel 5; NMSS RIS algorithm footnote 4): an earlier relapse is not DIT in RIS.
  const m4 = is('M4: RIS + earlier relapse only is not DIT', { ...ris, dis_pv: true, dis_jc: true, dit_historical: true }, 'Radiologically Isolated Syndrome (RIS)');
  results.push({ name: 'M4: RIS + earlier relapse tells the user to re-run as relapsing-onset', ok: /re-run as relapsing-onset/.test(m4.steps) && /not counted as dissemination in time/.test(m4.basis), info: m4.steps.slice(0, 80) });
  is('M4: RIS + new T2 still met', { ...ris, dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met (RIS-onset)');
  is('M4: relapsing 1 attack + earlier relapse + 2 regions still met', { ...rel, dis_pv: true, dis_jc: true, dit_historical: true }, '2024 McDonald criteria met');
  is('M4: progressive 2 regions + earlier relapse still met', { ...prog, dis_pv: true, dis_jc: true, dit_historical: true }, '2024 McDonald criteria met');
  // M5 (Saidha 2025 p 889; Montalban 2025 p 852): under 18, OCT or VEP alone does not add the optic nerve.
  const m5 = is('M5: age 10, PV + optic nerve by OCT only + OCB = single location', { ...rel, age: '10', avail_csf: true, avail_visual: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true }, 'Possible Multiple Sclerosis (Single Location)');
  results.push({ name: 'M5: basis says why the optic nerve was not counted', ok: /Optic nerve not counted: under 18/.test(m5.basis), info: m5.basis.slice(0, 80) });
  is('M5: age 17, PV + optic nerve by VEP only + OCB = single location', { ...rel, age: '17', avail_csf: true, avail_visual: true, dis_pv: true, dis_on: true, on_vep: true, bio_ocb: true }, 'Possible Multiple Sclerosis (Single Location)');
  is('M5: age 10, PV + optic nerve by MRI + OCB = met', { ...rel, age: '10', avail_csf: true, dis_pv: true, dis_on: true, on_mri: true, bio_ocb: true }, '2024 McDonald criteria met');
  is('M5: age 18, PV + optic nerve by OCT only + OCB = met', { ...rel, age: '18', avail_csf: true, avail_visual: true, dis_pv: true, dis_on: true, on_oct: true, bio_ocb: true }, '2024 McDonald criteria met');
  // M6 (2024 Panel 5, p 858): MOG-IgG advice under 18 is shown in every category.
  const mog = (name, o, re, want) => { const r = run(o); results.push({ name, ok: re.test(r.steps) === want, info: r.status + ' :: ' + r.steps.slice(0, 80) }); };
  mog('M6: age 11, criteria not met, MOG-IgG strongly recommended', { ...rel, age: '11', dis_pv: true, dis_sc: true }, /^Pediatric Guideline: MOG-IgG cell-based assay testing is strongly recommended/, true);
  mog('M6: age 11, criteria met, MOG-IgG strongly recommended', { ...rel, age: '11', avail_csf: true, dis_pv: true, dis_sc: true, bio_ocb: true }, /MOG-IgG cell-based assay testing is strongly recommended/, true);
  mog('M6: age 11, no lesions (CIS), MOG-IgG strongly recommended', { ...rel, age: '11' }, /MOG-IgG cell-based assay testing is strongly recommended/, true);
  mog('M6: age 10, ADEM not yet satisfied, MOG-IgG strongly recommended', { ...rel, age: '10', adem_check: true, dis_pv: true, dis_sc: true }, /MOG-IgG cell-based assay testing is strongly recommended/, true);
  mog('M6: age 11, no MRI (incomplete), MOG-IgG strongly recommended', { ...rel, age: '11', avail_mri: false }, /MOG-IgG cell-based assay testing is strongly recommended/, true);
  mog('M6: age 12, criteria not met, MOG-IgG only if not typical', { ...rel, age: '12', dis_pv: true, dis_sc: true }, /recommended in adolescents &ge; 12 years with symptoms not typical of MS/, true);
  mog('M6: age 12 is not given the under-12 wording', { ...rel, age: '12', dis_pv: true, dis_sc: true }, /strongly recommended/, false);
  mog('M6: age 18 gets no paediatric MOG-IgG line', { ...rel, age: '18', dis_pv: true, dis_sc: true }, /Pediatric Guideline/, false);
  // M8 (2024 Panel 6): known macrovascular disease is a listed risk factor; on-page text matches the engine.
  caut('M8: relapsing age 40 + known macrovascular disease, brain-only + DIT', { ...rel, age: '40', vasc_macro: true, dis_pv: true, dis_jc: true, dit_new_t2: true }, '2024 McDonald criteria met', true, /vascular risk factors.*without a spinal cord lesion, positive CSF or select-6 CVS/);
  results.push({ name: 'M8: vascular hint states age OR risk factor', ok: /at age &ge; 50, or with any of these risk factors at any age/.test(html) && !/in patients aged &ge; 50, the tool advises/.test(html) });
  if (typeof updateVascularNote === 'function') { run({ age: '40', vasc_hypertension: true }); updateVascularNote(); const n = $('step1-vascular-note'); results.push({ name: 'M8: Step 1 note is shown under 50 when a vascular risk factor is ticked', ok: n.style.display === 'block' && /Vascular risk factors present/.test(String(n.innerHTML)), info: String(n.style.display) }); run({ age: '40' }); updateVascularNote(); results.push({ name: 'M8: Step 1 note hidden at 40 with no risk factor', ok: $('step1-vascular-note').style.display === 'none' }); }
  // M9: the DIT basis line names the evidence that was entered, not a fixed list.
  const m9a = run({ ...prog, dis_pv: true, dis_jc: true, dit_historical: true });
  results.push({ name: 'M9: progressive, DIT from an earlier attack is named as such', ok: /Dissemination in Time demonstrated \(documented earlier clinical attack\)/.test(m9a.basis) && !/new T2/.test(m9a.basis), info: m9a.basis.slice(-90) });
  const m9b = run({ ...rel, attacks: '2', dis_pv: true, dis_it: true });
  results.push({ name: 'M9: relapsing, DIT from 2 attacks is named as such', ok: /DIT\) met \(&ge; 2 clinical attacks\)/.test(m9b.basis) && !/simultaneous|new T2/.test(m9b.basis), info: m9b.basis.slice(-90) });
  const m9c = run({ ...rel, dis_pv: true, dis_jc: true, dit_new_t2: true, dit_simul: true });
  results.push({ name: 'M9: relapsing, two MRI sources are both named', ok: /DIT\) met \(new T2 lesion on follow-up MRI, simultaneous enhancing and non-enhancing lesions\)/.test(m9c.basis), info: m9c.basis.slice(-110) });
  const m9d = run({ ...ris, dis_pv: true, dis_jc: true, dit_gd_plus: true });
  results.push({ name: 'M9: RIS, DIT on MRI names the enhancing lesion', ok: /verified on MRI \(new gadolinium-enhancing lesion on follow-up MRI\)/.test(m9d.basis), info: m9d.basis.slice(-90) });
  // M10 (2024 Panel 5, p 857): under 18 the CVS box and basis state the paediatric rule.
  const m10 = run({ ...ris, age: '10', avail_susc: true, dis_pv: true, dis_jc: true, bio_cvs: true });
  results.push({ name: 'M10: age 10, CVS basis states the paediatric rule', ok: /Under 18, the central vein sign is counted only when more than half/.test(m10.basis), info: m10.basis.slice(-90) });
  const m10b = run({ ...ris, age: '30', avail_susc: true, dis_pv: true, dis_jc: true, bio_cvs: true });
  results.push({ name: 'M10: adult CVS basis has no paediatric note', ok: !/Under 18/.test(m10b.basis) });
  if (typeof updateStepVisibilities === 'function') { $('age').value = '10'; updateStepVisibilities(); const pedShown = $('cvs-label-ped').style.display !== 'none' && $('cvs-label-adult').style.display === 'none'; $('age').value = '30'; updateStepVisibilities(); const adultShown = $('cvs-label-ped').style.display === 'none' && $('cvs-label-adult').style.display !== 'none'; results.push({ name: 'M10: CVS label switches between select-6 and the under-18 rule', ok: pedShown && adultShown && /id="cvs-label-ped"[^>]*>Central vein sign \(CVS\) positive \(<b>under 18<\/b>: more than half/.test(html) }); }
  const cord = is('progressive: 2 cord lesions alone = possible MS', { ...prog, dis_sc: true, dis_sc_2plus: true }, 'Possible Multiple Sclerosis');
  results.push({ name: 'progressive: 2 cord lesions alone is reported as DIS met, not as a single region', ok: /DIS met/.test(cord.basis) && !/not yet met/.test(cord.basis) && !/2 spinal cord lesions/.test(cord.complete), info: cord.basis.slice(0, 90) });
}
module.exports = { results };
if (require.main === module) {
  for (const r of results) console.log(`  ${r.ok?'ok  ':'FAIL'} ${r.name}${r.info?'  ['+r.info+']':''}`);
  const f = results.filter(r => !r.ok).length;
  console.log(`\nMcDonald checker: ${results.length-f}/${results.length} checks passed`);
  process.exit(f ? 1 : 0);
}
