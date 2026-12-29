# SuwenBox

**See what follows you online.**

SuwenBox is a free, local-first browser privacy explainer. The React, TypeScript, and Vite website scans signals exposed to the current page and offers a searchable catalog of 20 local privacy tools. An optional Manifest V3 extension performs a user-triggered summary of resource hostnames in the current tab.

## Privacy by design

- No accounts, analytics, telemetry, backend, or external runtime services.
- Website scan results, password input, and selected images remain in the browser.
- The extension does not monitor tabs in the background. It scans only after the user selects **Scan current website**.
- The extension requires `activeTab`, `scripting`, and `storage`. Site cleanup and request blocking require optional, user-activated `browsingData`, exact-site host access, and `declarativeNetRequest` permissions.
- Extension report history is disabled by default. If enabled, up to 50 domain-only summaries are stored locally with a configurable 7-, 30-, or 90-day retention period; expired records are pruned when the popup or dashboard next processes history.
- No passwords, form contents, cookies, headers, request bodies, page text, or complete resource URLs are included in extension reports.

## Implemented features

- Browser-exposed signal scan with detected, unavailable, unsupported, and restricted outcomes.
- Local tracking-parameter cleaner, password strength heuristic, image metadata marker viewer, and PNG re-encoder.
- Browser settings guide and memory-only cleanup checklist.
- Optional extension for user-initiated resource-host observations, an interactive SVG network map, JSON/CSV/print reports, optional local history and scan comparison.
- Optional origin-scoped cache, cookie, local storage, IndexedDB, Cache Storage, and service-worker cleanup with explicit selections, permission request, revalidation, and confirmation.
- Optional Manifest V3 dynamic tracker blocking; disabled by default, category controls, per-registrable-domain exceptions, and an immediate disable control. The browser does not expose blocked-request counts under the requested permissions.
- Searchable local tools for URL inspection, browser signals, permissions, storage, HTTPS, cleanup guidance, scan/report comparison, secure password and passphrase generation, QR codes, redaction, and unsent data-removal request drafts.
- Informational routes for Privacy Shield, tracker inspection, cleanup guidance, FAQ, About, privacy, terms, and contact.
- Netlify-compatible SPA routing, security response headers, and an automated extension ZIP build.

Tracker matching uses a pinned EasyPrivacy tracking-server rule snapshot and a small set of explicitly categorized tracker domains. Dataset source, revision, and license notices are bundled in the extension; verify the upstream license terms before redistributing the extracted data. The `tldts` Public Suffix List implementation groups registrable domains correctly, including private suffixes. Coverage remains incomplete; a match is not proof that information was collected. Neither the website nor extension can inspect ISP records, private browsing history, other origins' data, or information retained by external companies. The requested vendor-by-vendor cleanup directory is not yet implemented.

See [the Phase 2 completion checklist](PHASE2_COMPLETION.md) for source files, test coverage, feature status, and remaining limitations.

## Development

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

`npm run build` type-checks the website and extension, bundles extension dependencies, creates `public/downloads/suwenbox-privacy-shield.zip`, and builds the website into `dist/`. The archive has `manifest.json` at its root.

## Deployment

Publish `dist/` on Netlify. `public/_redirects` provides the SPA fallback; `public/_headers` defines response security headers. The extension download is part of the normal static-site build. No production deployment is performed by these scripts.

See [extension installation](EXTENSION_INSTALLATION.md), [privacy policy](PRIVACY_POLICY.md), [security reporting](SECURITY.md), and [project roadmap](PROJECT_ROADMAP.md).
