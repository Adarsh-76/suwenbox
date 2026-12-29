# Phase 3: real-time monitoring and deep analysis

| Feature | Status | Source | Automated coverage | Remaining limitation |
| --- | --- | --- | --- | --- |
| Quick Scan keeps the website browser signal scan | Implemented | `src/pages/DashboardPage.tsx`, `src/privacy/scanner.ts` | `src/privacy/privacy.test.ts` checks real check values, ephemeral ID, start/end timestamps, duration, and no sensitive prompts | Checks are limited to APIs exposed to the current website origin. |
| Actual Quick Scan verification summary | Implemented | `src/privacy/scanner.ts`, `src/pages/DashboardPage.tsx` | Scanner test verifies timestamps/duration and check count | Timing is browser wall/performance time and not a performance benchmark. |
| Separate Quick Scan, Live Scan, and Deep Audit choices | Implemented | `src/pages/DashboardPage.tsx`, `extension/popup.html` | Build and route smoke checks | The public site cannot inspect another tab; selected-tab live observation must be started in the extension. |
| Timed live monitor for 30 seconds, 60 seconds, 2 minutes, or 5 minutes | Implemented | `extension/src/liveScan.ts`, `extension/src/popup.ts`, `extension/src/live.ts` | `extension/src/live.test.ts` tests duration validation, active elapsed, pause/resume, stop, cancel, and origin guard | Actual Chrome/Edge/Brave extension runtime was not exercised in this environment. |
| Resource Timing baseline and new PerformanceObserver activity | Implemented | `extension/src/liveObserver.ts`, `extension/src/live.ts` | `extension/src/liveObserver.test.ts` mocks real-shaped timing entries, baseline separation, hostname minimization, pause flush, resume, and stop | Browser timing may omit entries, be buffer-limited, or be restricted; this is not a complete network capture. |
| One authorized tab only, no hidden monitoring, navigation/close/expiry stop | Implemented | `extension/src/live.ts`, `extension/src/liveScan.ts` | Origin guard unit coverage | Tab-event behavior and activeTab revocation still need real-browser testing; 250ms polling also checks tab/origin while active. |
| Pause, resume, stop, cancel, live counter, active elapsed and remaining duration | Implemented | `extension/src/live.ts`, `extension/live.html` | Live-session state unit tests | Browser API call timing and visual control behavior require manual browser validation. |
| Baseline/live event separation, graph, distribution, timeline, recently observed domains | Implemented | `extension/src/live.ts`, `extension/live.html`, `extension/live.css` | Observer and sanitizer tests; graph uses actual event hosts only | Charts refresh on actual event batches; category labels inherit the incomplete tracker dataset. |
| Filterable, searchable, sortable expandable event log and local exports | Implemented | `extension/src/live.ts`, `extension/live.html` | Sanitization test rejects sensitive URL fields | Log stays in memory; user-triggered file export is the only live-log persistence path. |
| Rule-based exposure findings with evidence, explanations, limitations, setting/action links, side effects | Implemented | `src/pages/DashboardPage.tsx` | Website build | Assessment categories are guidance, not validated risk prediction. No arbitrary score is calculated. |
| Deep Audit browser checks plus current-page resource snapshot, local classification, recommendations | Partial | `src/pages/DashboardPage.tsx`, `src/privacy/scanner.ts`, `extension/src/scanner.ts` | Scanner/unit tests and production build | Website Deep Audit observes only the SuwenBox page itself; selected-tab analysis, actual extension protection state and cleanup remain extension-only. Unsupported extension state is explicitly unknown on the site. |
| Explicit before/after comparison for current-page observations and browser settings | Implemented | `src/pages/DashboardPage.tsx`, `extension/src/liveScan.ts`, `extension/src/dashboard.ts` | `extension/src/live.test.ts` tests domain/tracker/count changes | Website comparison is page-memory-only. Missing domains are not attributed to blocking; page contents can vary. |
| No complete URLs, request bodies, headers, credentials, cookies, page text; no automatic log retention | Implemented | `extension/src/liveObserver.ts`, `extension/src/liveScan.ts`, `extension/src/live.ts` | Observer/sanitizer tests inspect serialized output | The browser’s PerformanceEntry object contains a URL internally; code immediately derives a hostname and never includes its URL in session records or report output. |
| New permissions for live scanning | No new permissions | `extension/manifest.json` | Manifest ZIP test | Live uses existing `activeTab`, `scripting`, and `storage`; it does not require `webRequest`, `tabs`, or broad host access. |
| Controlled local resource fixture | Implemented | `scripts/live-monitor-fixture.mjs` | Not a browser automation test | Run `npm run test:live-fixture`, start monitoring on the loopback page, and click resource controls manually. No browser extension integration test was executed. |
| Existing Phase 1/2 features and production ZIP | Verified by unit/build suite | Existing scanner, tool, cleanup, blocker, history and package sources | `npm test`, `npm run lint`, `npm run build:extension`, `npm run build` | Build/tests do not verify store installation, production deployment, or browser runtime extension behavior. |

## Detection methods

- Quick Scan: Navigator, Screen, Storage, Permissions, `matchMedia`, and page document APIs.
- Live Scan: Resource Timing API baseline and PerformanceObserver in the authorized tab's isolated extension context; host classification from the bundled EasyPrivacy-derived dataset.
- Website Deep Audit: the Quick Scan plus current-page Performance Resource Timing entries and script/image/iframe/link references, then local Public Suffix List and tracker classification.
- Protection: live report reads dynamic rule configuration only inside the extension. The website deliberately cannot query the extension.

## Verification run

- `npm ci`: passed; 199 packages audited, 0 vulnerabilities.
- `npm run lint`: passed.
- `npm test`: passed; 32 tests, 0 failures.
- `npm run build:extension`: passed; 15-file MV3 ZIP generated.
- `npm run build`: passed; TypeScript build and Vite production build completed.
- ZIP verification: archive integrity passed; root manifest, `live.html`, `live.css`, and `src/live.js` are present. The archive copied byte-for-byte to `dist/downloads/suwenbox-privacy-shield.zip`.
- Browser smoke test: production `/dashboard` loaded; Quick Scan rendered 30 real checks with execution verification, and website Deep Audit completed against the current page. The local fixture served its HTML and controlled resource endpoints successfully.
- Not run: live Chrome/Edge/Brave extension installation and runtime observation. The loopback fixture was HTTP-smoke-tested but was not used with a live browser extension.
