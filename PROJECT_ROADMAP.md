# SuwenBox Project Roadmap

## Product direction

Free, local-first privacy education. No backend, accounts, paid APIs, analytics, or remote runtime services.

## Implemented

- React 19, strict TypeScript, Vite, React Router, responsive dark/light website, and Netlify SPA support.
- Browser-visible signal scan, local URL tracking-parameter cleaner, password estimator, and image metadata marker inspector/re-encoder.
- Browser settings guide and an in-memory cleanup checklist.
- Manifest V3 extension with a user-initiated active-tab resource-host scan, local domain summary, and opt-in single-report storage.
- Node-based extension ZIP packaging integrated into the website production build.

## Known gaps

- The extension's tracker patterns are a small in-house list, not a complete licensed tracker dataset. Its comparison is by hostname, not an up-to-date public suffix list.
- The extension does not block trackers, clear website data, compare multiple scans, or provide scan-history retention settings.
- Site-specific cleanup actions, a network graph, account-specific cleanup links, and the larger requested privacy-tool catalog have not been implemented.
- Website scanner values remain limited to the browser APIs exposed in the current page and are not a security or anonymity score.
- The browser extension has not been submitted to any store; local unpacked installation requires Developer Mode.

## Next steps

1. Adopt a vetted, licensed tracker dataset and maintained public-suffix implementation, with source, version, and attribution.
2. Expand isolated extension tests and manual Chrome, Edge, and Brave permission/restricted-page checks.
3. Design and threat-model any optional blocking and origin-scoped cleanup before adding permissions.
4. Continue accessibility and responsive testing with assistive technology and real devices.
