# Security

MSpectrum is a **fully static, client-side web app**. There is no backend, no
database, no account system, and no server-side code. Everything (EDSS scoring,
questionnaires, OCR, PDF export) runs in the visitor's browser. This shapes the
whole security model: the main asset to protect is the patient data a user types
in, and that data stays on the user's device.

## Data flow

- Scores, exam findings and any text a user enters live only in page memory and,
  if the user presses **Save to browser**, in that browser's `localStorage`.
- Nothing is uploaded. The app makes no API calls with user data.
- Network requests are limited to fetching **static libraries** (see Third-party
  code below). None of them receive patient data.
- **Export** (PDF / JSON / CSV) writes files to the user's own device only.

## In-page protections (active on every deploy, including GitHub Pages)

- **Content-Security-Policy** meta tag on all three pages: `default-src 'self'`,
  `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and an explicit
  allow-list for the few library origins the OCR needs. `scores.html` and
  `mcdonald.html` load **no external origins at all**.

> `'unsafe-eval'` is kept only in `index.html`, because the OCR libraries need it. Since v37.1 `scores.html` no longer loads `html2pdf.bundle` (it was never called; the Score Hub saves images with html2canvas and PDFs through the browser's print dialog), so its CSP drops `'unsafe-eval'`.
- **`<meta name="referrer" content="no-referrer">`** so URLs are never leaked.
- Fonts are **self-hosted** (`fonts/`); the app makes **no request to Google
  Fonts** or any font CDN.
- The PDF/screenshot libraries used by the EDSS and Score Hub pages are
  **self-hosted** (`vendor/`), so third-party code never touches the rendered
  patient sheet on those paths.

## Server deployment (when not on GitHub Pages)

GitHub Pages cannot set HTTP response headers, so the meta CSP is the ceiling
there. When hosting MSpectrum on your own server or a headers-capable host, add
the stronger transport headers:

- `_headers` - Netlify / Cloudflare Pages.
- `deploy/nginx-security.conf` - Nginx snippet.
- `deploy/apache.htaccess` - Apache (rename to `.htaccess`).

These add HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`
(plus CSP `frame-ancestors 'none'`), `Referrer-Policy`, a locked-down
`Permissions-Policy`, and cross-origin isolation headers. Always serve over
**HTTPS**.

## Third-party code (OCR only, `index.html`)

The Sheet Scanner uses OpenCV.js, Tesseract.js (with its core and English data),
onnxruntime-web and pdf.js. All are version-pinned and self-hosted in
`vendor/ocr/` (see `vendor/README.md`). Since v37.1 there is no CDN fallback and
the page CSP allows no third-party script or connect origin, so the OCR makes no
third-party requests. The uploaded sheet image is processed **in the browser**
and nothing is sent back.

## Reporting a vulnerability

Please report security issues privately to the maintainers (see `CITATION.cff` /
the GitHub repository contact) rather than opening a public issue. Include steps
to reproduce and the affected page.
