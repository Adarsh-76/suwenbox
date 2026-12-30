# Changelog

## Unreleased

- Added accessible animated permission, privacy, and destructive-action dialogs across extension workflows with separated approval and deletion confirmation.
- Added permission-specific disclosures for update checks, selected-site cleanup, tracker blocking, and Live Scan, with focus trapping, Escape dismissal, and reduced-motion support.
- Added a matching website privacy disclosure dialog and bumped the extension to 1.2.1.

## 1.2.1 - 2026-12-30

- Replaced native confirmation prompts with accessible branded dialogs for permission requests, cleanup, tracker blocking, and report deletion.
- Added separate permission and cleanup confirmations, explicit scope/consequence details, and selected-tab Live Scan authorization.
- Added focus management, keyboard dismissal, success feedback, reduced-motion support, and a matching website metadata privacy notice.

- Added opt-in extension update checks with 24-hour scheduling, explicit server-contact disclosure, version validation, release notifications, and manual update workflow.
- Added build-generated extension version metadata containing the release notes, version, release date, ZIP URL, SHA-256 checksum, and release history.
- Added the website update center and non-cacheable version metadata response.

## 1.2.0 - 2026-12-30

- Added opt-in extension update checks with a privacy disclosure, a manual check, update-available details, and explicit download/install steps.
- Added generated extension release metadata and an update center with release history, checksum, browser compatibility, and installation guidance.
- Added alarms and optional SuwenBox-site access for daily metadata-only checks. No scan or browsing information is sent.

## 1.1.0 - 2026-12-29

- Added extension Manifest V3 version 1.1.0 Live Scan with authorized-tab PerformanceObserver monitoring, selectable 30-second to 5-minute duration, baseline/live separation, pause/resume/stop/cancel, in-memory event log, and local exports.
- Added website scan-mode selection, actual Quick Scan verification timing, current-page Deep Audit with browser and resource checks, transparent rule-based assessments, recommendations, and opt-in in-memory comparison.
- Added a loopback-only controlled live-monitor test fixture and Phase 3 status/limitations checklist.
- Expanded local browser signals with screen, locale, storage API, permission, secure-context, referrer-origin, and display-preference checks.
- Added a user-triggered Manifest V3 extension scan and local report view.
- Added a pinned EasyPrivacy tracker-domain snapshot, public-suffix-aware domain grouping, third-party classification, and an interactive SVG network report.
- Added origin-scoped opt-in cleanup, opt-in category blocking, local report history controls, scan comparison, CSV export, and print view.
- Added a build-time extension ZIP at `public/downloads/suwenbox-privacy-shield.zip`.
- Added an extension landing page and installation/privacy/security documentation.
- Added a searchable local 20-tool catalog, informational routes, bounded opt-in report retention, and a Phase 2 implementation/limitations checklist.

## 0.0.0

- Initial local-only browser scanner, URL cleaner, password estimator, image metadata helper, privacy guide, and Netlify SPA configuration.
