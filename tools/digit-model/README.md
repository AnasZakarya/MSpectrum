# Digit model of the Sheet Scanner

The model that reads single handwritten digits in the Sheet Scanner (`MODEL_B64` in `index.html`). Trained on 2026-12-27 for v41. It replaces a model of July 2026 that was trained on MNIST and on X and slash marks drawn from system fonts.

**Training data**
- Handwritten digits from https://github.com/kensanata/numbers, commit `fb1f8fb90eddd4c43b22bbbdff7d146cfafc2d3a` (CC0 1.0, public domain): 13,403 digits of 23 writers, and 234,776 digits of the automatic collection after 4,900 likely wrong labels were dropped.
- X marks, quick clinical forms of 5 and 1, and marks that are not digits (dashes, ticks, arrows, printed letters), all drawn by `make_data.py`.
- No MNIST, no patient data and none of the sample EDSS sheets.

**Held out for testing**: 6 writers of the same collection (0002, 0008, 0011, 0019, 0023, 0027). The network never saw them.

**Files**
- `pre.py`: the same steps as `cellInk`, `cleanInk` and `inkToVec` in the page. Later the page took the paper brightness from the 75th percentile (here the median), which matters only for deciding that a box is empty.
- `make_data.py <folder of kensanata/numbers>`: builds the training files.
- `train_digit_model.py 5 digits_v2.onnx`: trains the network and writes the ONNX file.

```
git clone https://github.com/kensanata/numbers
pip install jax optax onnx numba opencv-python numpy
python make_data.py numbers
python train_digit_model.py 5 digits_v2.onnx
```

Versions used: jax 0.12.2, optax 0.2.9, onnx 1.24.0, numba 0.68.1, opencv-python 5.0.0, numpy 2.5.3. About 40 minutes on two processor cores. A new run gives a file with a different hash and nearly the same accuracy.

**Interface**: input `input` [1,1,28,28], pixel (v - 0.1307) / 0.3081 with ink = 1; output `output`, 12 classes: 0-9, X, not a digit.

**Results** (values read in the page, single-digit boxes)

| Test | v40 | v41 |
|---|---|---|
| 3 real sample sheets, 297 values | 246 right (82.8%), 20 wrong and not marked | 295 right (99.3%), 0 wrong and not marked |
| 12 filled test sheets, 1,113 digits of the held-out writers | 763 right (68.6%), 166 wrong and not marked | 1,069 right (96.0%), 0 wrong and not marked |

The three real sheets were used to find and fix errors of the reader, so the 99.3% is optimistic. The 12 test sheets were made after the last change of the reader: photos of the same three forms, filled by computer with digits of the held-out writers, then distorted, shaded and blurred. Other forms, other pens and other phones were not tested. Every value still has to be checked against the sheet.
