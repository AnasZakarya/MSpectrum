"""Random JS-Python check of the single Functional System functions.

Feeds dense random inputs (fixed seed) straight into calcPyramidalFS, calcSensoryFS,
calcCerebellarFS, calcBrainstemFS and calcAmbulationScore (index.html, via node) and
their Python twins in edss_calc.py, and fails on any difference. The full-exam parity
check (tests/parity_check.py) samples sparse inputs; this one hits the rare patterns
(all four limbs plus trunk, several weak groups in one limb, Romberg 3).
Run from the repo root:  python3 tests/fs_parity_check.py [n_cases_per_function]
"""
import json, os, random, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import edss_calc as P  # noqa: E402

UE = ["deltoid", "biceps", "triceps", "wflex", "wext"]
LE = ["hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]

JS = r"""
const fs = require('fs');
const { loadEngine } = require(process.argv[3]);
const E = loadEngine();
const c = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = {
  pyr: c.pyr.map(a => E.calcPyramidalFS(a)),
  sen: c.sen.map(a => E.calcSensoryFS(a)),
  cer: c.cer.map(a => E.calcCerebellarFS(a)),
  bs: c.bs.map(a => E.calcBrainstemFS(a)),
  amb: c.amb.map(a => E.calcAmbulationScore(a)),
};
process.stdout.write(JSON.stringify(out));
"""


def gen(rng, n):
    pyr, sen, cer, bs, amb = [], [], [], [], []
    for _ in range(n):
        # Pyramidal: pick 1-3 "weak" limbs and fill some of their groups with low grades
        st = {}
        limbs = [(UE, "R"), (UE, "L"), (LE, "R"), (LE, "L")]
        for ms, side in rng.sample(limbs, rng.randint(0, 4)):
            lvl = rng.choice([[0, 1], [1, 2], [2, 3], [2, 3, 4], [3, 4], [4, 5], [0, 1, 2, 3, 4, 5]])
            for m in ms:
                if rng.random() < 0.7:
                    st.setdefault(m, {"R": 5, "L": 5})[side] = rng.choice(lvl)
        a = {"strength": st}
        if rng.random() < 0.2: a["overall_motor"] = rng.randint(0, 2)
        if rng.random() < 0.2: a["plantar"] = {"R": rng.randint(0, 2), "L": rng.randint(0, 2)}
        if rng.random() < 0.2: a["reflexes"] = {"knee_L": rng.randint(0, 5), "biceps_R": rng.randint(0, 5)}
        if rng.random() < 0.2: a["spasticity"] = {"legs_R": rng.randint(0, 4), "arms_L": rng.randint(0, 4)}
        if rng.random() < 0.2: a["gait_spast"] = {"R": rng.randint(0, 3), "L": rng.randint(0, 3)}
        pyr.append(a)
        # Sensory: often all four limbs and trunk at similar grades
        base = rng.randint(0, 5)
        s = {}
        for part in ("ue_R", "ue_L", "le_R", "le_L", "trunk_R", "trunk_L"):
            if rng.random() < 0.85:
                s["sup_" + part] = max(0, min(5, base + rng.choice([-1, 0, 0, 0, 1])))
        for part in ("ue_R", "ue_L", "le_R", "le_L"):
            if rng.random() < 0.5: s["vib_" + part] = rng.randint(0, 3)
            if rng.random() < 0.4: s["pos_" + part] = rng.randint(0, 3)
        sen.append(s)
        c = {}
        for k, hi in (("head_tremor", 3), ("truncal_ataxia", 4), ("tandem", 2), ("gait_ataxia", 4), ("romberg", 3)):
            if rng.random() < 0.5: c[k] = rng.randint(0, hi)
        for k in ("tremor_ue_R", "tremor_ue_L", "tremor_le_R", "tremor_le_L", "rapid_ue_R", "rapid_ue_L", "rapid_le_R", "rapid_le_L"):
            if rng.random() < 0.4: c[k] = rng.randint(0, 4)
        cer.append(c)
        b = {}
        for k, hi in (("eom", 4), ("nystagmus", 3), ("trigeminal", 4), ("facial", 4), ("hearing", 4), ("dysarthria", 5), ("dysphagia", 5), ("other_cn", 4)):
            if rng.random() < 0.4: b[k] = rng.randint(0, hi)
        bs.append(b)
        w = {"assistance": rng.choice(["", "none", "unilateral", "bilateral", "wheelchair_indep", "wheelchair_help", "bedbound", "bed_much", "bed_helpless", "bed_nocomm"])}
        if rng.random() < 0.8: w["distance_m"] = rng.choice([0, 3, 4, 5, 6, 49, 50, 51, 99, 100, 119, 120, 199, 200, 299, 300, 499, 500, 900])
        if rng.random() < 0.3: w["is_normal"] = True
        amb.append(w)
    return {"pyr": pyr, "sen": sen, "cer": cer, "bs": bs, "amb": amb}


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    rng = random.Random(20261130)
    cases = gen(rng, n)
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(cases, f); cpath = f.name
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(JS); jpath = f.name
    js = json.loads(subprocess.check_output(["node", jpath, cpath, os.path.join(HERE, "load_engine.js")]))
    os.unlink(cpath); os.unlink(jpath)
    py = {
        "pyr": [P.calc_pyramidal_fs(**a) for a in cases["pyr"]],
        "sen": [P.calc_sensory_fs(**a) for a in cases["sen"]],
        "cer": [P.calc_cerebellar_fs(**a) for a in cases["cer"]],
        "bs": [P.calc_brainstem_fs(**a) for a in cases["bs"]],
        "amb": [P.calc_ambulation_score(**a) for a in cases["amb"]],
    }
    bad = 0
    for k in py:
        for i, (a, b) in enumerate(zip(js[k], py[k])):
            if a != b:
                bad += 1
                if bad <= 5:
                    print("MISMATCH", k, i, "js", a, "py", b, "input", json.dumps(cases[k][i]))
    total = n * len(py)
    print(f"FS-function parity: {total - bad}/{total} identical ({n} cases x {len(py)} functions)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
