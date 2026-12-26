#!/usr/bin/env node
/*
 * fetch-vendor.mjs - download and self-host MSpectrum's third-party libraries.
 *
 * Purpose: pull the export + OCR libraries from npm at their pinned versions
 * into ./vendor, so the app runs with no CDN requests, and compare every file with
 * the SHA-256 recorded in sbom.cdx.json (a different file is reported and not kept).
 * Fonts are not fetched here.
 *
 * Usage:   node tools/fetch-vendor.mjs
 * Needs:   network access to the npm registry, `npm` on PATH, Node 18+.
 *
 * opencv.js is not on npm (docs.opencv.org build): it is not fetched, only checked by
 * tests/review_v40_deep_shared.test.js, which compares every vendored file with the SBOM.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, copyFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const VENDOR = join(ROOT, 'vendor');
mkdirSync(VENDOR, { recursive: true });

// SHA-256 values recorded in the SBOM; a fetched file must match one of them.
const KNOWN = new Set(JSON.parse(readFileSync(join(ROOT, 'sbom.cdx.json'), 'utf8')).components
  .flatMap((c) => (c.hashes || []).map((h) => h.content)));
const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// package spec -> [ [fileInsideTarball, destPath under vendor/], ... ]
const JOBS = [
  ['html2canvas@1.4.1', [['package/dist/html2canvas.min.js', 'html2canvas.min.js']]],
  ['jspdf@4.2.1', [['package/dist/jspdf.umd.min.js', 'jspdf.umd.min.js']]],
  ['pdfjs-dist@3.11.174', [
    ['package/build/pdf.min.js', 'ocr/pdfjs/pdf.min.js'],
    ['package/build/pdf.worker.min.js', 'ocr/pdfjs/pdf.worker.min.js']]],
  ['tesseract.js@5.1.0', [
    ['package/dist/tesseract.min.js', 'ocr/tesseract/tesseract.min.js'],
    ['package/dist/worker.min.js', 'ocr/tesseract/worker.min.js']]],
  ['tesseract.js-core@5.1.0', [
    ['package/tesseract-core-lstm.wasm.js', 'ocr/tesseract-core/tesseract-core-lstm.wasm.js'],
    ['package/tesseract-core-simd-lstm.wasm.js', 'ocr/tesseract-core/tesseract-core-simd-lstm.wasm.js']]],
  ['@tesseract.js-data/eng@1.0.0', [['package/4.0.0_best_int/eng.traineddata.gz', 'ocr/tessdata/eng.traineddata.gz']]],
  ['onnxruntime-web@1.19.2', [
    ['package/dist/ort.min.js', 'ocr/ort/ort.min.js'],
    ['package/dist/ort-wasm-simd-threaded.mjs', 'ocr/ort/ort-wasm-simd-threaded.mjs'],
    ['package/dist/ort-wasm-simd-threaded.wasm', 'ocr/ort/ort-wasm-simd-threaded.wasm']]],
];

function fetchInto(spec) {
  const work = mkdtempSync(join(tmpdir(), 'mspv-'));
  const tgz = execFileSync('npm', ['pack', spec, '--silent'], { cwd: work, encoding: 'utf8' }).trim().split('\n').pop();
  execFileSync('tar', ['-xzf', tgz], { cwd: work });
  return work;
}

for (const [spec, files] of JOBS) {
  process.stdout.write(`* ${spec} ... `);
  try {
    const work = fetchInto(spec);
    for (const [src, dest] of files) {
      const p = join(work, src);
      if (!existsSync(p)) throw new Error(`missing ${src}`);
      if (!KNOWN.has(sha256(p))) throw new Error(`${src} does not match the SHA-256 in sbom.cdx.json; not copied`);
      mkdirSync(dirname(join(VENDOR, dest)), { recursive: true });
      copyFileSync(p, join(VENDOR, dest));
    }
    console.log('ok');
  } catch (e) {
    console.log('FAILED:', e.message);
    process.exitCode = 1;
  }
}

console.log('Done. Update sbom.cdx.json first when a version is changed on purpose, then test the exports and the Sheet Scanner.');
