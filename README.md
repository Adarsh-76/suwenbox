# SuwenBox

**See what follows you online.**

SuwenBox is a free, local-first browser privacy explainer. The React, TypeScript, and Vite website scans signals exposed to the current page and offers local URL, password-estimation, and image metadata tools. An optional Manifest V3 extension performs a user-triggered summary of resource hostnames in the current tab.

## Privacy by design

- No accounts, analytics, telemetry, backend, or external runtime services.
- Website scan results, password input, and selected images remain in the browser.
- The extension does not monitor tabs in the background. It scans only after the user selects **Scan current website**.
- The extension requests `activeTab`, `scripting`, and `storage`; it does not request browsing history or broad host access.
- Extension report persistence is opt-in and stores one minimized domain-level report locally. Session report data is temporary and may be cleared by the browser.
- No passwords, form contents, cookies, headers, request bodies, page text, or complete resource URLs are included in extension reports.

## Implemented features

- Browser-exposed signal scan with detected, unavailable, unsupported, and restricted outcomes.
- Local tracking-parameter cleaner, password strength heuristic, image metadata marker viewer, and PNG re-encoder.
- Browser settings guide and memory-only cleanup checklist.
- Optional extension for local resource-host observations and a local JSON report.
- Netlify-compatible SPA routing, security response headers, and an automated extension ZIP build.

The extension's host matching uses exact hostnames, not registrable domains; subdomains can appear separately. Its small bundled tracker-pattern list is incomplete, and a match is not proof that information was collected. Neither the website nor extension can inspect ISP records, private browsing history, other origins' data, or information retained by external companies.

## Development

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

`npm run build` type-checks the website and extension, creates `public/downloads/suwenbox-privacy-shield.zip`, and builds the website into `dist/`. The archive has `manifest.json` at its root.

## Deployment

Publish `dist/` on Netlify. `public/_redirects` provides the SPA fallback; `public/_headers` defines response security headers. The extension download is part of the normal static-site build. No production deployment is performed by these scripts.

See [extension installation](EXTENSION_INSTALLATION.md), [privacy policy](PRIVACY_POLICY.md), [security reporting](SECURITY.md), and [project roadmap](PROJECT_ROADMAP.md).
