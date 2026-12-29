# SuwenBox privacy policy

SuwenBox is a static website and optional browser extension designed to work locally. The website has no account service, analytics, telemetry, backend, or external API integration. The application does not transmit scan results, passwords, image contents, or checklist state to SuwenBox.

The website scanner reads browser APIs available to the current page. Its results exist in page memory until navigation or reload. A report is downloaded only when the user selects the download action.

The extension reads resource timing entries and resource element references only after the user starts a scan on the active tab. Page resource URLs are reduced to hostnames inside the page before observations are returned to the extension. Reports contain hostnames, resource counts, resource types, categories, and scan times. The latest report is held in extension session storage so its extension-owned detail page can open. Persistent history is disabled by default; when enabled, up to 50 minimized reports remain local and expire after the selected 7, 30, or 90 days. Users can delete individual reports or all saved reports.

The extension does not collect page text, forms, credentials, cookie values, request/response bodies, authentication headers, or complete resource URLs. It does not contact SuwenBox servers, use analytics, or silently monitor browsing. Optional cleanup asks for browsing-data and exact-site access permissions only after the user selects cleanup and explicitly confirms. Optional request blocking asks for declarativeNetRequest permission only after the user selects categories and confirms. Browser vendors may still process data under their own policies.

Persistent report history is off by default. When enabled, only minimized domain summaries are retained, up to 50 reports. Reports older than the selected 7-, 30-, or 90-day window are pruned the next time the popup or report dashboard processes history; there is no background timer.

Local cleanup tools cannot erase information already retained by websites or other companies. Browser API behavior varies and may be unavailable or restricted. SuwenBox does not guarantee anonymity or complete tracking protection.

This policy describes the current implementation; review the source code and browser permissions before installing the unpublished extension. See [the Phase 2 completion checklist](PHASE2_COMPLETION.md) for unimplemented features and testing limitations.
