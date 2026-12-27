"""
Unit tests for AutoEDSSguide calculation engine.

Tests cover:
- Each FS calculation in isolation (with edge cases)
- Conversion functions
- Final EDSS step (Fouad Fig 6-8 patterns)
- Ambulation override scenarios
- Real-world clinical cases
"""

import unittest
from edss_calc import (
    calc_visual_fs, visual_fs_converted, snellen_to_score,
    calc_brainstem_fs,
    calc_pyramidal_fs,
    calc_cerebellar_fs,
    calc_sensory_fs,
    calc_bb_fs, bb_fs_converted,
    calc_cerebral_fs,
    calc_edss_step, FSScores,
    calculate_full_edss,
    MUSCLE_KEYS,
)


class TestVisual(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_visual_fs(va_od="20/20", va_os="20/20"), 0)

    def test_mild_one_eye(self):
        # 20/30 in worse eye (Neurostatus 04/10.2 FS 2 zone: 20/30-20/50)
        self.assertEqual(calc_visual_fs(va_od="20/30", va_os="20/20"), 2)

    def test_moderate_unilateral(self):
        # 20/60 in worse eye (Neurostatus 04/10.2 FS 3 zone: 20/60-20/99)
        self.assertEqual(calc_visual_fs(va_od="20/60", va_os="20/20"), 3)

    def test_with_scotoma(self):
        # Neurostatus 04/10.2: large scotoma (raw item 2) maps to Visual FS 3.
        self.assertEqual(calc_visual_fs(scotoma_od=2, va_od="20/20", va_os="20/20"), 3)

    def test_with_field_defect(self):
        # Marked field defect (raw item 3) maps to Visual FS 4. Kurtzke 1983: the
        # one-grade bump needs ACUITY of the better eye 20/60 or less, so bilateral
        # field defects with 20/20 acuity stay at 4; with better-eye 20/70 it is 5.
        self.assertEqual(calc_visual_fs(vf_od=3, vf_os=3, va_od="20/20", va_os="20/20"), 4)
        self.assertEqual(calc_visual_fs(vf_od=3, vf_os=3, va_od="20/70", va_os="20/70"), 5)
        # Unilateral marked field defect (better eye normal) stays at grade 4.
        self.assertEqual(calc_visual_fs(vf_od=3, va_od="20/20", va_os="20/20"), 4)

    def test_severe_one_eye_with_normal_other(self):
        # 20/200 in worse eye, 20/20 in better -> Visual FS 4 (Neurostatus
        # 04/10.2 20/100-20/200 zone; better eye normal, no grade bump).
        result = calc_visual_fs(va_od="20/200", va_os="20/20")
        self.assertEqual(result, 4)

    def test_blindness(self):
        # NLP in worse eye = raw 5; when better eye is also 5, worse-eye rule
        # bumps to 6 (bilateral blindness). Matches JS engine.
        self.assertEqual(calc_visual_fs(va_od="NLP", va_os="NLP"), 6)

    def test_conversion(self):
        # Neurostatus / JS engine conversion: raw 1->1, 2->2, 3->2, 4->3, 5->3, 6->4
        self.assertEqual(visual_fs_converted(0), 0)
        self.assertEqual(visual_fs_converted(1), 1)
        self.assertEqual(visual_fs_converted(2), 2)
        self.assertEqual(visual_fs_converted(3), 2)
        self.assertEqual(visual_fs_converted(4), 3)
        self.assertEqual(visual_fs_converted(5), 3)
        self.assertEqual(visual_fs_converted(6), 4)


class TestBrainstem(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_brainstem_fs(), 0)

    def test_mild_nystagmus(self):
        self.assertEqual(calc_brainstem_fs(nystagmus=1), 1)

    def test_moderate_dysarthria(self):
        self.assertEqual(calc_brainstem_fs(dysarthria=2), 2)

    def test_severe_dysphagia(self):
        # dysphagia=5 → max=5
        self.assertEqual(calc_brainstem_fs(dysphagia=5), 5)

    def test_eom_mapping(self):
        # Moderate EOM impairment = FS 2, marked = FS 3
        self.assertEqual(calc_brainstem_fs(eom=3), 2)
        self.assertEqual(calc_brainstem_fs(eom=4), 3)
        self.assertEqual(calc_brainstem_fs(eom=2), 1)

    def test_rule_decisions_v366(self):
        from edss_calc import calc_pyramidal_fs, calc_sensory_fs, calc_ambulation_score
        self.assertEqual(calc_pyramidal_fs(strength={"hipflex": {"R": 4, "L": 4}, "kneeflex": {"R": 4, "L": 5}}), 3)
        self.assertEqual(calc_pyramidal_fs(strength={"deltoid": {"R": 4, "L": 4}}), 2)
        self.assertEqual(calc_sensory_fs(pos_ue_R=3, pos_le_R=3, pos_le_L=3), 4)
        self.assertEqual(calc_ambulation_score(assistance="unilateral", distance_m=3), 10)
        self.assertEqual(calc_ambulation_score(assistance="bilateral", distance_m=5), 9)

    def test_max_of_multiple(self):
        # Max of all subscores
        self.assertEqual(
            calc_brainstem_fs(eom=1, nystagmus=2, trigeminal=3, facial=2),
            3,
        )


class TestPyramidal(unittest.TestCase):
    def test_normal(self):
        s = {m: {"R": 5, "L": 5} for m in ["deltoid", "biceps", "triceps"]}
        self.assertEqual(calc_pyramidal_fs(strength=s), 0)

    def test_signs_only_fatigability(self):
        # Neurostatus Forum: motor fatigability with BMRC 5/5 -> FS 2 (minimal
        # disability), not FS 1. FS 1 requires abnormal signs without weakness
        # (reflexes/Babinski/spasticity), which are not present here.
        self.assertEqual(calc_pyramidal_fs(strength={}, overall_motor=1), 2)

    def test_minimal_one_muscle_grade4(self):
        s = {"deltoid": {"R": 4, "L": 5}}
        # BMRC 4 in 1 muscle = FS 2
        self.assertEqual(calc_pyramidal_fs(strength=s), 2)

    def test_mild_grade4_in_3plus(self):
        s = {"deltoid": {"R": 4, "L": 5}, "biceps": {"R": 4, "L": 5},
             "triceps": {"R": 4, "L": 5}}
        # BMRC 4 in >2 muscles = FS 3
        self.assertEqual(calc_pyramidal_fs(strength=s), 3)

    def test_grade3_in_one_muscle(self):
        s = {"deltoid": {"R": 3, "L": 5}}
        # BMRC 3 in 1 muscle = FS 3
        self.assertEqual(calc_pyramidal_fs(strength=s), 3)

    def test_severe_one_limb(self):
        # All UE_R muscles ≤1 → monoplegia
        s = {m: {"R": 1, "L": 5} for m in
             ["deltoid", "biceps", "triceps", "wflex", "wext"]}
        self.assertEqual(calc_pyramidal_fs(strength=s), 4)

    def test_paraplegia(self):
        s = {m: {"R": 0, "L": 0} for m in
             ["hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]}
        # Both LL = 0 → paraplegia → FS 5
        self.assertEqual(calc_pyramidal_fs(strength=s), 5)

    def test_hemiplegia(self):
        # UE_R + LE_R both 0
        s = {m: {"R": 0, "L": 5} for m in
             ["deltoid", "biceps", "triceps", "wflex", "wext",
              "hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]}
        self.assertEqual(calc_pyramidal_fs(strength=s), 5)

    def test_tetraplegia(self):
        s = {m: {"R": 0, "L": 0} for m in
             ["deltoid", "biceps", "triceps", "wflex", "wext",
              "hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]}
        self.assertEqual(calc_pyramidal_fs(strength=s), 6)


class TestCerebellar(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_cerebellar_fs(), 0)

    def test_signs_only(self):
        self.assertEqual(calc_cerebellar_fs(head_tremor=1), 1)

    def test_mild_ataxia(self):
        self.assertEqual(calc_cerebellar_fs(tremor_ue_R=2), 2)

    def test_tandem_impossible(self):
        self.assertEqual(calc_cerebellar_fs(tandem=2), 2)

    def test_moderate_romberg_alone(self):
        self.assertEqual(calc_cerebellar_fs(romberg=2), 2)

    def test_moderate_limb_ataxia(self):
        self.assertEqual(calc_cerebellar_fs(tremor_ue_R=3, tremor_ue_L=2), 3)

    def test_severe_gait(self):
        self.assertEqual(calc_cerebellar_fs(gait_ataxia=4), 3)

    def test_severe_combined(self):
        # 3 limbs at grade 4 + severe gait + severe truncal -> FS 4 per the
        # JS-aligned rule (needs >=3 SEVERE(grade 4) limbs plus one of severe
        # gait/trunc, but NOT both, else FS 5). This case has all three severe
        # so the FS 5 rule fires.
        self.assertEqual(calc_cerebellar_fs(
            tremor_ue_R=4, tremor_ue_L=4, tremor_le_R=4, tremor_le_L=3,
            gait_ataxia=4, truncal_ataxia=4,
        ), 5)
        # FS 4 requires SEVERE limbs + severe gait OR truncal (not both).
        self.assertEqual(calc_cerebellar_fs(
            tremor_ue_R=4, tremor_ue_L=4, tremor_le_R=4, tremor_le_L=3,
            gait_ataxia=4, truncal_ataxia=3,
        ), 4)


class TestSensory(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_sensory_fs(), 0)

    def test_mild_vibration_one_limb(self):
        self.assertEqual(calc_sensory_fs(vib_le_R=1), 1)

    def test_moderate_vibration(self):
        # vib_max=2 in only 1-2 limbs → deep score 2 → final 2
        self.assertEqual(calc_sensory_fs(vib_le_R=2, vib_le_L=2), 2)

    def test_proprioception_loss(self):
        # Loss of position sense in 1-2 limbs → FS 4
        self.assertEqual(calc_sensory_fs(pos_le_R=3), 4)

    def test_combination_5(self):
        # superficial=4 + deep=4 → 5
        # superficial 4: marked decrease in 1-2 limbs
        # deep 4: pos loss in 1-2 limbs
        result = calc_sensory_fs(
            sup_ue_R=4, sup_ue_L=4,    # marked decrease in 2 limbs
            pos_le_R=3,                 # loss of proprioception in 1 limb
        )
        # Should be at least 4; the combination rule promotes 4+4 to 5
        self.assertGreaterEqual(result, 4)

    def test_combination_6(self):
        # superficial=5 + deep=5 → 6
        # superficial 5: complete loss in 1-2 limbs
        # deep 5: pos loss in >2 limbs
        result = calc_sensory_fs(
            sup_ue_R=5, sup_ue_L=5,
            pos_le_R=3, pos_le_L=3, pos_ue_R=3,
        )
        self.assertGreaterEqual(result, 5)


class TestBowelBladder(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_bb_fs(), 0)

    def test_mild_hesitancy(self):
        self.assertEqual(calc_bb_fs(hesitancy=1), 1)

    def test_moderate_urgency(self):
        self.assertEqual(calc_bb_fs(urgency=2), 2)

    def test_constant_catheterisation(self):
        # cath=2 (constant) → equivalent to grade 4
        self.assertEqual(calc_bb_fs(catheterisation=2), 4)

    def test_severe_combination(self):
        # urgency=4 (bladder loss) + bowel=4 (bowel loss) -> FS 6 per Neurostatus
        # 04/10.2 (loss of both bladder and bowel function). Matches JS.
        self.assertEqual(calc_bb_fs(urgency=4, bowel=4), 6)
        # Either alone -> FS 5
        self.assertEqual(calc_bb_fs(urgency=4), 5)
        self.assertEqual(calc_bb_fs(bowel=4), 5)

    def test_conversion(self):
        # B/B FS conversion
        self.assertEqual(bb_fs_converted(0), 0)
        self.assertEqual(bb_fs_converted(3), 3)
        self.assertEqual(bb_fs_converted(4), 3)
        self.assertEqual(bb_fs_converted(5), 4)


class TestCerebral(unittest.TestCase):
    def test_normal(self):
        self.assertEqual(calc_cerebral_fs(), 0)

    def test_fatigue_only(self):
        # 0 mentation + ≥1 fatigue → 1
        # Neurostatus manual: moderate or severe fatigue = Cerebral FS 2; mild fatigue = 1
        self.assertEqual(calc_cerebral_fs(mentation=0, fatigue=2), 2)
        self.assertEqual(calc_cerebral_fs(mentation=0, fatigue=1), 1)
        self.assertEqual(calc_cerebral_fs(mentation=0, fatigue=3), 2)

    def test_mild_mentation(self):
        self.assertEqual(calc_cerebral_fs(mentation=2), 2)

    def test_dementia(self):
        self.assertEqual(calc_cerebral_fs(mentation=5), 5)

    def test_depression_does_not_count(self):
        # Depression doesn't add to FS
        self.assertEqual(calc_cerebral_fs(mentation=0, depression=1), 0)
        # mood alone: recorded as grade 1 (Kurtzke 1983), step unaffected
        r = calculate_full_edss({"m_depress": 1})
        self.assertEqual(r["cerebral_fs"], 1)
        self.assertEqual(r["cerebral_fs_step"], 0)
        self.assertTrue(r["cerebral_mood_only"])
        self.assertEqual(r["edss_step"], 0.0)
        # AS 13-15 (Neurostatus ambulation table): 8.5, 9.0, 9.5
        self.assertEqual(calc_edss_step(FSScores(), 13), 8.5)
        self.assertEqual(calc_edss_step(FSScores(), 14), 9.0)
        self.assertEqual(calc_edss_step(FSScores(), 15), 9.5)
        self.assertEqual(calc_edss_step(FSScores(), 12), 8.0)


class TestEDSSStep(unittest.TestCase):
    """Test final EDSS step calculation against Fouad's Fig 6 patterns."""

    def test_all_zero(self):
        fs = FSScores()
        self.assertEqual(calc_edss_step(fs), 0.0)

    def test_one_fs_one(self):
        fs = FSScores(pyramidal=1)
        self.assertEqual(calc_edss_step(fs), 1.0)

    def test_two_fs_one(self):
        fs = FSScores(pyramidal=1, sensory=1)
        self.assertEqual(calc_edss_step(fs), 1.5)

    def test_one_fs_two(self):
        fs = FSScores(pyramidal=2)
        self.assertEqual(calc_edss_step(fs), 2.0)

    def test_two_fs_two(self):
        fs = FSScores(pyramidal=2, sensory=2)
        self.assertEqual(calc_edss_step(fs), 2.5)

    def test_three_fs_two(self):
        fs = FSScores(pyramidal=2, sensory=2, cerebellar=2)
        self.assertEqual(calc_edss_step(fs), 3.0)

    def test_five_fs_two_special(self):
        # Five FS grade 2, others 0 or 1 -> 3.5 (Neurostatus definition of step 3.5; Kurtzke 1983)
        fs = FSScores(pyramidal=2, sensory=2, cerebellar=2,
                      brainstem=2, visual=2)
        self.assertEqual(calc_edss_step(fs), 3.5)

    def test_one_fs_three_plus_twos(self):
        # one FS 3 with one or two FS 2 -> 3.5; with three FS 2 the pattern exceeds 3.5 -> 4.0
        self.assertEqual(calc_edss_step(FSScores(pyramidal=3, sensory=2)), 3.5)
        self.assertEqual(calc_edss_step(FSScores(pyramidal=3, sensory=2, cerebellar=2)), 3.5)
        self.assertEqual(calc_edss_step(FSScores(pyramidal=3, sensory=2, cerebellar=2, brainstem=2)), 4.0)

    def test_fs_four_combinations(self):
        # Sen 2018 (Arch Neuropsychiatry 55 Suppl 1) worked examples
        self.assertEqual(calc_edss_step(FSScores(brainstem=1, pyramidal=4, cerebellar=2, sensory=1)), 4.5)
        self.assertEqual(calc_edss_step(FSScores(brainstem=1, pyramidal=4, cerebellar=3, sensory=4, bb=1, cerebral=1)), 5.0)
        self.assertEqual(calc_edss_step(FSScores(brainstem=3)), 3.0)
        self.assertEqual(calc_edss_step(FSScores(visual=1, brainstem=3, pyramidal=1, cerebellar=1, cerebral=1)), 3.0)

    def test_fs_pattern_never_exceeds_five_without_ambulation(self):
        # "EDSS steps 5.5 to 8.0 are exclusively defined by the ability to ambulate"
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5, sensory=3)), 5.0)
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5, cerebellar=5)), 5.0)
        self.assertEqual(calc_edss_step(FSScores(pyramidal=4, cerebellar=4, sensory=3)), 5.0)
        # a FS grade 6 alone gives 5.0: steps above 5.0 are set by walking alone (standardized table)
        self.assertEqual(calc_edss_step(FSScores(sensory=6)), 5.0)

    def test_one_fs_three(self):
        fs = FSScores(pyramidal=3)
        self.assertEqual(calc_edss_step(fs), 3.0)

    def test_three_with_two_others(self):
        fs = FSScores(pyramidal=3, sensory=2, cerebellar=2)
        # FS 3 + 2 others at 2 → 3.5
        self.assertEqual(calc_edss_step(fs), 3.5)

    def test_two_fs_three(self):
        fs = FSScores(pyramidal=3, sensory=3)
        self.assertEqual(calc_edss_step(fs), 3.5)

    def test_fs_four_unrestricted(self):
        # FS=4 with AS=0 (unrestricted) → 4.0
        fs = FSScores(pyramidal=4)
        self.assertEqual(calc_edss_step(fs, ambulation_score=0), 4.0)

    def test_fs_four_with_500m(self):
        # FS=4 + AS=1 (>500m) → 4.0
        fs = FSScores(pyramidal=4)
        self.assertEqual(calc_edss_step(fs, ambulation_score=1), 4.0)

    def test_fs_four_with_300_500(self):
        # FS=4 + AS=2 (300-499m) → 4.5
        fs = FSScores(pyramidal=4)
        self.assertEqual(calc_edss_step(fs, ambulation_score=2), 4.5)

    def test_ambulation_5_dominates(self):
        # AS=5 (<100m) → 6.0 regardless of FS (as long as not higher)
        fs = FSScores(pyramidal=2)
        self.assertEqual(calc_edss_step(fs, ambulation_score=5), 6.0)

    def test_wheelchair(self):
        fs = FSScores(pyramidal=5)
        self.assertEqual(calc_edss_step(fs, ambulation_score=10), 7.0)

    def test_wheelchair_with_help(self):
        fs = FSScores(pyramidal=6)
        self.assertEqual(calc_edss_step(fs, ambulation_score=11), 7.5)

    def test_bedbound(self):
        fs = FSScores(pyramidal=6)
        self.assertEqual(calc_edss_step(fs, ambulation_score=12), 8.0)


class TestRealWorldCases(unittest.TestCase):
    """Realistic clinical scenarios."""

    def test_mild_RRMS(self):
        """Patient with mild RRMS: signs only, fully ambulatory."""
        inputs = {
            "p_str_deltoid_R": 5, "p_str_deltoid_L": 4,
            "c_gait_ataxia": 1,
            "s_vib_le_R": 1, "s_vib_le_L": 1,
            "m_ment": 0, "m_fat": 1,
            "a_score": 0,
        }
        result = calculate_full_edss(inputs)
        # FS 2 (one BMRC 4) + cerebellar 1 + sensory 1 + cerebral 1
        # Max=2, with several 1s → ~2.0
        self.assertLessEqual(result["edss_step"], 3.0)

    def test_RRMS_with_walking_difficulty(self):
        """Moderate RRMS with limited walking."""
        inputs = {
            "p_str_kneeext_R": 3, "p_str_kneeext_L": 4,
            "p_str_ankdorsi_R": 3, "p_str_ankdorsi_L": 4,
            "c_gait_ataxia": 2,
            "a_score": 4,  # 100-200m
        }
        result = calculate_full_edss(inputs)
        # Pyramidal FS=3, Cerebellar=2, AS=4 → EDSS 5.5
        self.assertEqual(result["edss_step"], 5.5)
        self.assertEqual(result["pyramidal_fs"], 3)

    def test_severe_disability(self):
        """Severe MS, wheelchair-bound."""
        inputs = {
            "p_str_kneeext_R": 1, "p_str_kneeext_L": 1,
            "p_str_ankdorsi_R": 1, "p_str_ankdorsi_L": 1,
            "p_str_kneeflex_R": 2, "p_str_kneeflex_L": 2,
            "p_str_hipflex_R": 2,  "p_str_hipflex_L": 2,
            "p_str_ankplant_R": 1, "p_str_ankplant_L": 1,
            "a_score": 10,  # Wheelchair without help
        }
        result = calculate_full_edss(inputs)
        # v29 (parity with the JS engine): hip and knee flexors are 2/5, so the legs are not
        # plegic (plegia needs ALL muscles 0-1). Marked paraparesis -> Pyramidal FS 4. AS=10 -> EDSS 7.0
        self.assertEqual(result["pyramidal_fs"], 4)
        self.assertEqual(result["edss_step"], 7.0)

    def test_visual_dominant(self):
        """Optic neuritis with no other disability."""
        inputs = {
            "v_va_od": "20/200", "v_va_os": "20/20",
        }
        result = calculate_full_edss(inputs)
        # 20/200 worse eye + 20/20 better -> Visual FS raw 4 (Neurostatus zone
        # 20/100-20/200); converted for the EDSS step = 3.
        self.assertEqual(result["visual_fs"], 4)
        self.assertEqual(result["visual_fs_conv"], 3)
        self.assertGreaterEqual(result["edss_step"], 3.0)


class TestAmbulationFSCombinations(unittest.TestCase):
    """
    Critical tests for the 4.0-5.5 range where FS and AS combine.
    Each AS level dictates a floor; FS pattern can push higher.
    """

    # ========== AS=0 (Unrestricted) - pure FS ==========
    def test_AS0_no_fs(self):
        self.assertEqual(calc_edss_step(FSScores(), 0), 0.0)

    def test_AS0_one_fs1(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=1), 0), 1.0)

    def test_AS0_fs2(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=2), 0), 2.0)

    def test_AS0_fs3(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=3), 0), 3.0)

    def test_AS0_fs4(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=4), 0), 4.0)

    def test_AS0_fs5(self):
        # FS=5 alone but unrestricted (rare but possible)
        self.assertEqual(calc_edss_step(FSScores(sensory=5), 0), 5.0)

    # ========== AS=1 (>=500m, not unrestricted) - floor 2.0 ==========
    def test_AS1_no_fs(self):
        # Neurostatus: AS=1 with all FS = 0 -> EDSS 2.0 (FS pattern drives).
        self.assertEqual(calc_edss_step(FSScores(), 1), 2.0)

    def test_AS1_low_fs(self):
        # AS=1 + pyramidal=2 (single FS grade 2) -> EDSS 2.0.
        # Floor is 2.0; FS pattern determines exact step between 2.0 and 5.0.
        self.assertEqual(calc_edss_step(FSScores(pyramidal=2), 1), 2.0)

    def test_AS1_fs4(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=4), 1), 4.0)

    def test_AS1_fs5(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5), 1), 5.0)

    # ========== AS=2 (300-499m) - floor 4.5 ==========
    def test_AS2_no_fs(self):
        self.assertEqual(calc_edss_step(FSScores(), 2), 4.5)

    def test_AS2_with_low_fs(self):
        # Low FS but AS=2 → 4.5
        self.assertEqual(calc_edss_step(FSScores(pyramidal=2), 2), 4.5)

    def test_AS2_fs4(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=4), 2), 4.5)

    def test_AS2_fs5(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5), 2), 5.0)

    # ========== AS=3 (200-299m) - floor 5.0 ==========
    def test_AS3_no_fs(self):
        # Critical case: AS=3 alone → 5.0
        self.assertEqual(calc_edss_step(FSScores(), 3), 5.0)

    def test_AS3_low_fs(self):
        # Critical case from user: FS=2 + AS=3 → must be 5.0 not 2.0
        self.assertEqual(calc_edss_step(FSScores(pyramidal=2), 3), 5.0)

    def test_AS3_fs4(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=4), 3), 5.0)

    def test_AS3_fs5(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5), 3), 5.0)

    def test_AS3_fs6(self):
        # FS=6 counts as 5.0; AS=3 sets 5.0
        self.assertEqual(calc_edss_step(FSScores(pyramidal=6), 3), 5.0)

    # ========== AS=4 (100-199m) - fixed 5.5 ==========
    def test_AS4_no_fs(self):
        self.assertEqual(calc_edss_step(FSScores(), 4), 5.5)

    def test_AS4_low_fs(self):
        self.assertEqual(calc_edss_step(FSScores(pyramidal=1), 4), 5.5)

    def test_AS4_fs6(self):
        # FS=6 counts as 5.0; AS=4 sets 5.5
        self.assertEqual(calc_edss_step(FSScores(pyramidal=6), 4), 5.5)

    # ========== AS=5+ (no aid <100m or with aid) - ambulation only ==========
    def test_AS5(self):
        self.assertEqual(calc_edss_step(FSScores(), 5), 6.0)

    def test_AS5_high_fs(self):
        # AS=5 alone determines, FS doesn't matter once >5
        self.assertEqual(calc_edss_step(FSScores(pyramidal=5), 5), 6.0)

    def test_AS6_unilateral(self):
        self.assertEqual(calc_edss_step(FSScores(), 6), 6.0)

    def test_AS7_bilateral(self):
        self.assertEqual(calc_edss_step(FSScores(), 7), 6.0)

    def test_bilateral_no_distance_conservative(self):
        from edss_calc import calc_ambulation_score
        self.assertEqual(calc_ambulation_score("bilateral", None), 7)

    def test_AS8_unilateral_short(self):
        self.assertEqual(calc_edss_step(FSScores(), 8), 6.5)

    def test_AS9_bilateral_short(self):
        self.assertEqual(calc_edss_step(FSScores(), 9), 6.5)

    def test_AS10_wheelchair(self):
        self.assertEqual(calc_edss_step(FSScores(), 10), 7.0)

    def test_AS11_wheelchair_help(self):
        self.assertEqual(calc_edss_step(FSScores(), 11), 7.5)

    def test_AS12_bedbound(self):
        self.assertEqual(calc_edss_step(FSScores(), 12), 8.0)


class TestClinicalScenariosExpanded(unittest.TestCase):
    """Real-world cases at multiple disability levels."""

    def test_normal_exam(self):
        result = calculate_full_edss({})
        self.assertEqual(result["edss_step"], 0.0)

    def test_signs_only(self):
        # Neurostatus Forum: subjective fatigability with BMRC 5/5 -> FS 2,
        # EDSS 2.0 (not FS 1 / EDSS 1.0). Matches JS engine.
        inputs = {
            "p_str_biceps_R": 5, "p_str_biceps_L": 5,
            "p_overall": 1,  # subjective fatigability only
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["pyramidal_fs"], 2)
        self.assertEqual(result["edss_step"], 2.0)

    def test_minimal_two_fs(self):
        # Two FS at grade 2 → EDSS 2.5
        inputs = {
            "p_str_deltoid_R": 4,  # FS pyramidal 2
            "c_gait_ataxia": 2,    # FS cerebellar 2 (mild ataxia)
            "a_score": 0,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["pyramidal_fs"], 2)
        # Cerebellar=2 (mild ataxia → mild = 2)
        self.assertEqual(result["edss_step"], 2.5)

    def test_moderate_one_fs_3(self):
        # One FS at 3, rest minimal
        inputs = {
            "p_str_deltoid_R": 3,  # BMRC 3 in 1 muscle → FS 3
            "a_score": 0,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["pyramidal_fs"], 3)
        self.assertEqual(result["edss_step"], 3.0)

    def test_fully_ambulatory_severe_disability(self):
        # FS=4 but still walks >500m without aid (AS=1)
        inputs = {
            # Monoplegia of UE_R
            "p_str_deltoid_R": 1, "p_str_biceps_R": 1,
            "p_str_triceps_R": 1, "p_str_wflex_R": 1,
            "p_str_wext_R": 1,
            "p_str_deltoid_L": 5, "p_str_biceps_L": 5,
            "p_str_triceps_L": 5, "p_str_wflex_L": 5,
            "p_str_wext_L": 5,
            "p_str_hipflex_R": 5, "p_str_kneeflex_R": 5,
            "p_str_kneeext_R": 5, "p_str_ankdorsi_R": 5,
            "p_str_ankplant_R": 5,
            "p_str_hipflex_L": 5, "p_str_kneeflex_L": 5,
            "p_str_kneeext_L": 5, "p_str_ankdorsi_L": 5,
            "p_str_ankplant_L": 5,
            "a_score": 1,  # >500m
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["pyramidal_fs"], 4)
        self.assertEqual(result["edss_step"], 4.0)

    def test_walking_300_500m(self):
        # AS=2 → EDSS 4.5
        inputs = {
            "p_str_kneeext_R": 4, "p_str_kneeext_L": 4,
            "a_score": 2,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 4.5)

    def test_walking_200_300m(self):
        # AS=3 → EDSS 5.0 floor regardless of mild FS
        inputs = {
            "p_str_kneeext_R": 4,  # only one BMRC4 → FS 2
            "a_score": 3,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["pyramidal_fs"], 2)
        self.assertEqual(result["edss_step"], 5.0)  # AS dominates

    def test_walking_100_200m(self):
        # AS=4 → EDSS 5.5
        inputs = {
            "p_str_kneeext_R": 4,
            "a_score": 4,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 5.5)

    def test_walking_lt_100m_unaided(self):
        # AS=5 → EDSS 6.0
        inputs = {
            "p_str_kneeext_R": 3,
            "a_score": 5,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 6.0)

    def test_unilateral_cane(self):
        # AS=6 → EDSS 6.0
        inputs = {
            "p_str_hipflex_R": 3, "p_str_hipflex_L": 3,
            "a_score": 6,
        }
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 6.0)

    def test_bilateral_cane(self):
        # AS=7 → EDSS 6.0
        inputs = {"a_score": 7}
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 6.0)

    def test_wheelchair_independent(self):
        # AS=10 → EDSS 7.0
        inputs = {"a_score": 10}
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 7.0)

    def test_wheelchair_help(self):
        # AS=11 → EDSS 7.5
        inputs = {"a_score": 11}
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 7.5)

    def test_bedbound(self):
        # AS=12 → EDSS 8.0
        inputs = {"a_score": 12}
        result = calculate_full_edss(inputs)
        self.assertEqual(result["edss_step"], 8.0)



class TestNeurostatusForumVerified(unittest.TestCase):
    """
    Cases verified against the official Neurostatus.net public forum Q&A.
    These lock down behavior that was previously wrong in the Python engine
    but correct in the JS engine (index.html).
    """

    def test_motor_fatigability_alone_returns_pyramidal_fs_2(self):
        """Forum (11.07.2014, 29.11.2007): reduced performance in strenuous
        motor tasks with BMRC 5/5 everywhere -> Pyramidal FS 2 (not FS 1)."""
        strength_normal = {m: {"R": 5, "L": 5} for m in MUSCLE_KEYS}
        self.assertEqual(
            calc_pyramidal_fs(strength=strength_normal, overall_motor=1), 2)

    def test_marked_hemiparesis_returns_pyramidal_fs_4(self):
        """Forum training case: RLE 2/5 all groups + RUE 3/5 all groups,
        LUE/LLE 5/5 -> Pyramidal FS 4 (marked hemiparesis; kept at FS 4 in v37,
        decided by Nour 2026-11-30)."""
        strength = {m: {"R": 5, "L": 5} for m in MUSCLE_KEYS}
        for m in ["deltoid", "biceps", "triceps", "wflex", "wext"]:
            strength[m]["R"] = 3
        for m in ["hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]:
            strength[m]["R"] = 2
        self.assertEqual(calc_pyramidal_fs(strength=strength), 4)

    def test_restricted_ambulation_with_normal_fs_returns_edss_2(self):
        """Forum (20.07.2009, 07.03.2009): AS=1 (>=500m without aid but
        not unrestricted) with all FS = 0 should give EDSS 2.0, not 4.0.
        Ambulation Score alone does not impose a hard 4.0 floor here."""
        self.assertEqual(calc_edss_step(FSScores(), ambulation_score=1), 2.0)




class TestV37(unittest.TestCase):
    """v37 engine changes (E10a, E10b, E10d) and the worked examples of E10e
    (Fouad 2023 lecture, MOD II workshop) that agree with the standardized rules.
    Mirrors tests/v37.test.js."""

    @staticmethod
    def _str(spec):
        ue = ["deltoid", "biceps", "triceps", "wflex", "wext"]
        le = ["hipflex", "kneeflex", "kneeext", "ankdorsi", "ankplant"]
        s = {}
        for k, v in spec.items():
            side, m = k.split(":")
            muscles = ue if m == "UE" else le if m == "LE" else [m]
            sides = ["R", "L"] if side == "B" else [side]
            for mm in muscles:
                s.setdefault(mm, {"R": 5, "L": 5})
                for sd in sides:
                    s[mm][sd] = v
        return s

    def test_pyramidal(self):
        P = lambda spec, **kw: calc_pyramidal_fs(strength=self._str(spec), **kw)
        self.assertEqual(P({"B:LE": 0}), 5)
        self.assertEqual(P({"B:LE": 2}), 4)
        self.assertEqual(calc_pyramidal_fs(reflexes={"knee_L": 3}), 1)
        self.assertEqual(P({"L:UE": 0}), 4)
        self.assertEqual(calc_pyramidal_fs(overall_motor=1), 2)
        self.assertEqual(P({"L:deltoid": 3, "L:biceps": 3, "L:triceps": 3}), 3)   # Fouad gives 4
        self.assertEqual(P({"L:hipflex": 4, "L:ankdorsi": 4}), 2)
        self.assertEqual(P({"R:deltoid": 2, "R:biceps": 2}), 3)                   # E10d
        self.assertEqual(P({"R:hipflex": 3, "R:kneeflex": 2, "R:kneeext": 2, "R:ankdorsi": 1, "R:ankplant": 1}), 3)
        self.assertEqual(P({"R:LE": 2, "R:UE": 3}), 4)                            # marked hemiparesis
        self.assertEqual(P({"R:LE": 2, "L:UE": 3}), 3)

    def test_cerebellar(self):
        self.assertEqual(calc_cerebellar_fs(tremor_ue_R=1), 1)
        self.assertEqual(calc_cerebellar_fs(romberg=3), 3)                        # E10a
        self.assertEqual(calc_cerebellar_fs(romberg=2), 2)

    def test_sensory(self):
        self.assertEqual(calc_sensory_fs(sup_le_R=3, sup_le_L=3), 3)
        self.assertEqual(calc_sensory_fs(sup_ue_L=4), 4)
        self.assertEqual(calc_sensory_fs(vib_le_R=3, vib_le_L=3), 3)
        self.assertEqual(calc_sensory_fs(vib_le_L=2, pos_le_L=1), 2)
        four = dict(sup_ue_R=3, sup_ue_L=3, sup_le_R=3, sup_le_L=3)
        self.assertEqual(calc_sensory_fs(sup_trunk_R=3, sup_trunk_L=3, **four), 5)   # E10b
        self.assertEqual(calc_sensory_fs(sup_trunk_R=2, sup_trunk_L=2, **four), 4)
        self.assertEqual(calc_sensory_fs(sup_trunk_R=3, **four), 4)
        self.assertEqual(calc_sensory_fs(sup_ue_R=3, sup_le_R=3, sup_le_L=3, sup_trunk_R=3, sup_trunk_L=3), 4)

    def test_brainstem(self):
        self.assertEqual(calc_brainstem_fs(nystagmus=3, trigeminal=2), 3)
        self.assertEqual(calc_brainstem_fs(eom=3, facial=4), 4)

    def test_visual_converted(self):
        vc = lambda a, b: visual_fs_converted(calc_visual_fs(va_od=a, va_os=b))
        self.assertEqual(vc("20/20", "20/30"), 2)
        self.assertEqual(vc("20/30", "20/60"), 2)
        self.assertEqual(vc("20/60", "20/100"), 3)
        self.assertEqual(vc("20/400", "20/400"), 4)

    def test_steps(self):
        cases = [((2, 0, 1, 2, 3, 0, 0), 0, 3.5), ((2, 0, 2, 2, 1, 0, 0), 0, 3.0), ((2, 0, 3, 2, 3, 0, 0), 0, 4.0),
                 ((2, 0, 3, 2, 4, 0, 0), 0, 4.5), ((2, 0, 4, 2, 4, 0, 0), 0, 5.0), ((0, 0, 1, 1, 3, 0, 0), 0, 3.0),
                 ((0, 2, 1, 1, 2, 0, 0), 0, 2.5), ((0, 0, 1, 1, 5, 0, 0), 0, 5.0), ((0, 2, 1, 1, 1, 2, 0), 0, 2.5),
                 ((0, 0, 3, 0, 3, 0, 0), 0, 3.5), ((0, 0, 0, 0, 3, 0, 0), 1, 3.0), ((2, 3, 0, 0, 0, 0, 0), 0, 3.5),
                 ((0, 0, 0, 0, 2, 0, 0), 0, 2.0), ((0, 2, 1, 2, 2, 0, 0), 0, 3.0)]
        for (v, bs, p, c, s, bb, cer), AS, want in cases:
            fs = FSScores(visual=v, brainstem=bs, pyramidal=p, cerebellar=c, sensory=s, bb=bb, cerebral=cer)
            self.assertEqual(calc_edss_step(fs, ambulation_score=AS), want, (v, bs, p, c, s, bb, cer, AS))

    def test_relapse_flag_does_not_change_score(self):
        a = calculate_full_edss({"p_str_deltoid_R": 3})
        b = calculate_full_edss({"p_str_deltoid_R": 3, "pt_relapse_exam": True})
        self.assertEqual(a["edss_step"], b["edss_step"])


class TestStandardizedTable(unittest.TestCase):
    """FS combinations from the standardized step table (v36.6)."""
    def test_table(self):
        cases = [
            (dict(pyramidal=2, cerebellar=2, brainstem=2, sensory=2, bb=2, visual=2), 4.0),          # six FS 2
            (dict(pyramidal=2, cerebellar=2, brainstem=2, sensory=2, bb=2), 3.5),                    # five FS 2
            (dict(pyramidal=3, cerebellar=3, sensory=3, bb=2), 4.0),                                 # three FS 3 + FS 2
            (dict(pyramidal=3, cerebellar=3, sensory=3, bb=3, brainstem=3), 4.5),                    # five FS 3
            (dict(pyramidal=3, cerebellar=3, sensory=3, bb=3, brainstem=3, cerebral=3), 5.0),        # six FS 3
            (dict(pyramidal=4, cerebellar=3, sensory=3), 4.5),                                       # FS 4 + two FS 3
            (dict(pyramidal=4, cerebellar=2, sensory=2), 4.5),                                       # FS 4 + two FS 2
            (dict(pyramidal=4, cerebellar=4), 5.0),                                                  # two FS 4
        ]
        for fs, want in cases:
            self.assertEqual(calc_edss_step(FSScores(**fs)), want, fs)


class TestSen2018Table3(unittest.TestCase):
    """Sen 2018 (Arch Neuropsychiatry 55 Suppl 1:S80-3), Table 3: the ten worked examples."""
    def test_rows(self):
        rows = [(0, 3, 0, 0, 0, 0, 0, 3.0), (1, 3, 0, 0, 0, 0, 0, 3.0), (1, 3, 1, 1, 0, 0, 1, 3.0), (2, 3, 0, 0, 0, 0, 0, 3.5), (2, 3, 1, 1, 1, 0, 0, 3.5), (1, 3, 1, 1, 3, 0, 1, 3.5), (1, 3, 1, 3, 3, 1, 0, 4.0), (0, 1, 4, 2, 1, 0, 0, 4.5), (0, 1, 4, 3, 3, 1, 0, 4.5), (0, 1, 4, 3, 4, 1, 1, 5.0)]
        for v, bs, p, c, s, bb, cb, want in rows:
            self.assertEqual(calc_edss_step(FSScores(visual=v, brainstem=bs, pyramidal=p, cerebellar=c, sensory=s, bb=bb, cerebral=cb), 0), want)


class TestV40DeepReview(unittest.TestCase):
    """Fixes made after the v40 deep review (same cases as tests/review_v40_deep_index.test.js)."""

    def test_acuity_listed_values_unchanged(self):
        listed = {"20/20": 0, "20/25": 1, "20/30": 2, "20/40": 2, "20/50": 2, "20/60": 3, "20/70": 3, "20/80": 3,
                  "20/100": 4, "20/200": 4, "20/400": 5, "CF": 5, "HM": 5, "LP": 5, "NLP": 5}
        for k, want in listed.items():
            self.assertEqual(snellen_to_score(k), want, k)

    def test_acuity_graded_by_range(self):
        more = {"20/32": 2, "20/63": 3, "20/125": 4, "20/160": 4, "20/800": 5, "20/ 200": 4, "6/6": 0, "6/7.5": 1,
                "6/9": 2, "6/18": 3, "6/36": 4, "6/60": 4, "3/60": 5, "1.0": 0, "0.8": 1, "0,8": 1, "0.67": 2,
                "0.5": 2, "0,5": 2, "0.33": 3, "0.1": 4, "0,1": 4, "0.05": 5, "cf": 5, "nlp": 5}
        for k, want in more.items():
            self.assertEqual(snellen_to_score(k), want, k)

    def test_acuity_unreadable_is_never_zero(self):
        for k in ("20/4?", "FC", "abc", "0", "20", "20/0", "2040"):
            self.assertIsNone(snellen_to_score(k), k)
        for k in (None, "", "  ", "-"):
            self.assertEqual(snellen_to_score(k), 0)
        r = calculate_full_edss({"v_va_od": "FC", "v_va_os": "0.5"})
        self.assertEqual(r["visual_acuity_unread"], ["v_va_od"])
        r = calculate_full_edss({"v_va_od": "20/125", "v_va_os": "20/20"})
        self.assertEqual((r["visual_fs"], r["visual_fs_conv"], r["edss_step"], r["visual_acuity_unread"]), (4, 3, 3.0, []))

    def test_text_numbers_and_blanks(self):
        a = calculate_full_edss({"b_nys": "2", "c_gait_ataxia": " 3 ", "s_pos_le_R": "2", "m_ment": "2", "a_score": "4", "p_str_hipflex_R": "3", "p_str_hipflex_L": ""})
        b = calculate_full_edss({"b_nys": 2, "c_gait_ataxia": 3, "s_pos_le_R": 2, "m_ment": 2, "a_score": 4, "p_str_hipflex_R": 3})
        self.assertEqual(a, b)
        r = calculate_full_edss({"a_score": "  ", "amb_distance_reported": "250", "p_str_biceps_L": "  "})
        self.assertEqual((r["ambulation_source"], r["ambulation_score"], r["pyramidal_fs"]), ("auto", 3, 0))
        self.assertEqual(calculate_full_edss({"amb_is_normal": "1", "amb_distance_reported": "600"})["ambulation_score"], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
