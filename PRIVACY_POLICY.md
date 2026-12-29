# SuwenBox privacy policy

SuwenBox is a static website and optional browser extension designed to work locally. The website has no account service, analytics, telemetry, backend, or external API integration. The application does not transmit scan results, passwords, image contents, or checklist state to SuwenBox.

The website scanner reads browser APIs available to the current page. Its results exist in page memory until navigation or reload. A report is downloaded only when the user selects the download action.

The extension reads resource timing entries and resource element references only after the user starts a scan on the active tab. It reduces observations to hostnames, resource counts, and coarse categories. The latest report is held in extension session storage so its extension-owned detail page can open. Persistent report storage is optional, local to the browser profile, and limited to one minimized report; users can delete it in the popup.

The extension does not collect page text, forms, credentials, cookies, request/response bodies, authentication headers, or complete resource URLs. It does not contact SuwenBox servers, use analytics, or silently monitor browsing. Browser vendors may still process data under their own policies.

Local cleanup tools cannot erase information already retained by websites or other companies. Browser API behavior varies and may be unavailable or restricted. SuwenBox does not guarantee anonymity or complete tracking protection.

This policy describes the current implementation; review the source code and browser permissions before installing the unpublished extension.
