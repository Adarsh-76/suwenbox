# SuwenBox Project Roadmap

## Product direction

Free, local-first privacy education. No application backend, accounts, paid APIs, analytics, or telemetry. Remote requests are limited to the opt-in extension update checker and public static release metadata. Browser scans are observations, not proof of collection, an anonymity guarantee, or a risk score.

## Phase 2 implementation

The current implementation includes:

- A responsive React, TypeScript, and Vite website with the requested informational routes, a local browser-signal scanner, and a searchable 20-tool catalog.
- A user-triggered Manifest V3 extension scan that reduces resource references to hostnames, uses a pinned EasyPrivacy-derived local list and `tldts` Public Suffix List processing, and offers an SVG network map, accessible table, JSON/CSV export, print, comparison, and optional local history.
- Opt-in, origin-scoped site cleanup and opt-in local dynamic blocking rules, with explicit permissions, confirmations, and domain exceptions.
- Global tracker protection remains explicitly opt-in, stores selected categories and website exceptions locally, and restores missing dynamic rules on startup or extension update when permission is still granted. Permission revocation and user disable remain fail-closed.
- A bundled extension ZIP produced by the website production build.
- A feature-by-feature status, source, test, and limitation matrix in [PHASE2_COMPLETION.md](PHASE2_COMPLETION.md).

## Phase 3 implementation

- Website Quick Scan retains browser-exposed checks and adds a per-scan identifier, real start/end times, measured execution duration, and check counts.
- Website Deep Audit combines browser-exposure checks with a local resource snapshot of the SuwenBox page, local classification, non-score exposure findings, actions, and opt-in in-memory comparison. The website cannot inspect another tab or query extension protection state.
- Extension Live Scan is an explicit, selected-tab PerformanceObserver session with a Resource Timing baseline, 30-second to 5-minute duration, pause/resume/stop/cancel, session-only host-level events, category charts, timeline, connection map, filtering, and local exports.
- Phase 3 source, test, and limitation status is tracked in [PHASE3_COMPLETION.md](PHASE3_COMPLETION.md).

## Extension update management

- The Manifest V3 version is the source of truth. The extension build regenerates the ZIP and `/extension-version.json`; the generated metadata contains dated release notes, download URL, SHA-256, and release history.
- The extension update checker is off by default, uses explicit optional permission to request public metadata, and schedules checks at 24-hour intervals when enabled. Manual checks remain available. Unpacked installations require a user-driven download and reload.
- The `/updates` center displays version history, checksum, compatibility, and manual update instructions. Chrome Web Store / Edge Add-ons distribution is not yet published; when it is, browser-managed store updates should replace the manual ZIP update path.

## Accessible permission dialogs

- Extension optional permission requests and destructive confirmations use the branded glass-style dialog with keyboard focus trapping/restoration, Escape dismissal, reduced-motion support, permission-specific details, and native browser permission prompts after explicit Allow.
- Cleanup permission approval and site-data deletion confirmation are separate steps. Dashboard and popup report deletion use the same component.
- `/updates` provides a matching website privacy disclosure modal for public metadata access.

## Remaining work and limits

- The 20-service digital-footprint cleanup directory with verified official action links and optional per-service progress tracking is not implemented. No unverified account or deletion links should be added.
- Website-level dedicated pages for each tool and automated route/link tests are outstanding.
- Automated tests cover scanner classification, cleanup and blocker rule helpers, core tool functions, history retention, live session state and observer sanitization, and ZIP structure. Real Chrome, Edge, and Brave permission, restricted-page, navigation-stop, DNR network blocking, cleanup, accessibility, and mobile-device integration checks remain outstanding.
- Tracker coverage is incomplete; list matches and categories can be false positives. The pinned upstream license page could not be fetched during the latest review, so verify the upstream terms before redistributing the extracted data.
- Browser APIs vary. Local cleanup cannot remove data already retained by websites or other companies; blocking can break site features; blocked-request counts are not available under the current permission set.
- Store publication, deployment, and device-level accessibility testing are not performed by this repository build.

## Next steps

1. Verify the upstream tracker-data license and refresh process before publishing a new dataset snapshot.
2. Build and test the verified vendor action directory without guessing URLs.
3. Add browser-level integration coverage for permissions, cleanup scope and cancellation, DNR activation/exceptions, retention, and restricted pages.
4. Add automated route, accessibility, and mobile responsive checks; manually test supported browsers.
