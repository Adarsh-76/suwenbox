# SuwenBox

**See what follows you online.**

SuwenBox is a free, local-first browser privacy explainer. The React, TypeScript, and Vite website offers Quick Scan of browser-exposed signals and a searchable catalog of 20 local privacy tools. The optional Manifest V3 extension scans resources on a selected tab and can run a time-limited Live Scan. Optional extension update checks contact the SuwenBox site for public release metadata only.

## Privacy by design

- No accounts, analytics, telemetry, backend, or paid/external application APIs. The optional update checker contacts the SuwenBox site for version metadata only.
- Website scan results, password input, and selected images remain in the browser.
- The extension does not collect browsing activity or history. Its service worker reconciles saved local rules and uses tab IDs/loading status only to keep toolbar badges in sync; Quick resource scans and 30-second, 60-second, 2-minute, or 5-minute Live Scans start only after explicit user activation for the selected tab.
- Live sessions use the Resource Timing API baseline and PerformanceObserver in the selected tab's isolated extension context. New observations stop when the user stops/cancels, the duration expires, the extension report closes, the selected tab closes, or the tab navigates to a different origin. Logs are in-memory only unless the user exports them.
- The extension requires `activeTab`, `alarms`, `declarativeNetRequest`, `scripting`, and `storage`. Automatic update scheduling uses alarms only when enabled; site cleanup uses optional, user-activated `browsingData` and exact-site host access. Global tracker protection stays active through popup closure, browser restarts, and extension updates once explicitly enabled; per-site exceptions and categories are stored locally. Its consent dialog activates and verifies rules without an unsupported runtime DNR permission request.
- Extension update checks are off by default. Enabling them requests optional access to `suwenbox.netlify.app` and checks only public release metadata once per day; manual checks are available. Scan and browsing data are never sent; the hosting provider can process ordinary connection metadata such as IP address. Unpacked extensions must be manually replaced/reloaded; browser-managed updates can be used after store publication.
- Extension permission requests and destructive actions use branded accessible dialogs; browser permission prompts remain native and are opened only by the user’s Allow action. Cleanup always asks for a second, separate deletion confirmation.
- Extension report history is disabled by default. If enabled, up to 50 domain-only summaries are stored locally with a configurable 7-, 30-, or 90-day retention period; expired records are pruned when the popup or dashboard next processes history.
- No passwords, form contents, cookies, headers, request bodies, page text, or complete resource URLs are included in extension reports.

## Implemented features

- Browser-exposed signal scan with detected, unavailable, unsupported, and restricted outcomes.
- Three scan choices: website Quick Scan, website Deep Audit of the current SuwenBox page plus browser checks, and extension-only Live Scan of a user-selected tab. The public website does not pretend to inspect another tab or query extension state.
- Extension Live Scan shows pre-session baseline separately from newly observed entries, a live activity timeline, third-party and tracker summaries, connection map, filtered activity log, pause/resume/stop/cancel, and JSON/CSV export. Only hostname, resource type, phase, and timestamp are retained in the live report.
- Deep Audit combines real browser-exposure checks with a current-page resource snapshot, local tracker classification, categorized rule-based findings, recommendations, and opt-in in-memory comparison. No artificial score is generated.
- Local tracking-parameter cleaner, password strength heuristic, image metadata marker viewer, and PNG re-encoder.
- Browser settings guide and memory-only cleanup checklist.
- Optional extension for user-initiated resource-host observations, an interactive SVG network map, JSON/CSV/print reports, optional local history and scan comparison.
- Optional origin-scoped cache, cookie, local storage, IndexedDB, Cache Storage, and service-worker cleanup with explicit selections, permission request, revalidation, and confirmation.
- Optional Manifest V3 global tracker protection; off by default, persistent category controls, per-registrable-domain website pause exceptions, an animated master toggle, and automatic rule reconciliation. The browser does not expose blocked-request counts under the requested permissions.
- Searchable local tools for URL inspection, browser signals, permissions, storage, HTTPS, cleanup guidance, scan/report comparison, secure password and passphrase generation, QR codes, redaction, and unsent data-removal request drafts.
- Informational routes for Privacy Shield, tracker inspection, cleanup guidance, FAQ, About, privacy, terms, and contact.
- Build-generated `/extension-version.json` with version, release notes, release date, ZIP URL, and archive SHA-256; `/updates` presents release history, download verification, browser compatibility, and installation steps.
- Netlify-compatible SPA routing, security response headers, and an automated extension ZIP build.

Tracker matching uses a pinned EasyPrivacy tracking-server rule snapshot and a small set of explicitly categorized tracker domains. Dataset source, revision, and license notices are bundled in the extension; verify the upstream license terms before redistributing the extracted data. The `tldts` Public Suffix List implementation groups registrable domains correctly, including private suffixes. Coverage remains incomplete; a match is not proof that information was collected. Neither the website nor extension can inspect ISP records, private browsing history, other origins' data, or information retained by external companies. The requested vendor-by-vendor cleanup directory is not yet implemented.

See [the Phase 2 checklist](PHASE2_COMPLETION.md) and [Phase 3 checklist](PHASE3_COMPLETION.md) for implementation details, test coverage, feature status, and remaining limitations.

## Development

### Cinematic homepage

The homepage uses locally bundled Three.js and GSAP ScrollTrigger for a reversible fingerprint → globe → network → shield particle story. CSS sticky positioning pins the visual without blocking native scrolling. Rendering pauses when offscreen or hidden, and GPU resources and listeners are released on navigation. Mobile uses fewer particles and a capped pixel ratio; reduced-motion and unavailable WebGL use a static SVG fallback. The intro never blocks the page and can be skipped.

The homepage's scan panel calls the existing local scanner only after a user action. Its circular indicator measures readable checks, not a privacy score. The interactive browser mockup is a labeled simulation and never changes extension state. Extension permissions, scanning, and blocking logic are unchanged.

```sh
npm ci
npm run dev
npm run test:live-fixture
npm test
npm run lint
npm run build
```

`npm run build` type-checks the website and extension, bundles extension dependencies, creates `public/downloads/suwenbox-privacy-shield.zip` and `public/extension-version.json`, then builds the website into `dist/`. The archive has `manifest.json` at its root. Netlify headers disable caching for version metadata.

For a controlled browser check, start `npm run test:live-fixture`, load `http://127.0.0.1:4178/` in a Chromium browser with the unpacked extension, start a live scan, then use the page buttons to issue real loopback script/image requests. Stop the fixture with Ctrl+C. This is a manual test fixture, not an automated browser-extension test and it performs no external requests.

## Deployment

Publish `dist/` on Netlify. `public/_redirects` provides the SPA fallback; `public/_headers` defines response security headers. The extension download is part of the normal static-site build. No production deployment is performed by these scripts.

See [extension installation](EXTENSION_INSTALLATION.md), [privacy policy](PRIVACY_POLICY.md), [security reporting](SECURITY.md), and [project roadmap](PROJECT_ROADMAP.md).
