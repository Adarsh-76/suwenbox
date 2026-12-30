# Security

## Reporting

Please report suspected vulnerabilities privately to the repository owner through GitHub's security reporting feature. Include reproduction steps and the affected version. Do not include real credentials, session tokens, or private browsing data in reports.

## Security measures

- Website response headers set a Content Security Policy, frame restrictions, MIME sniffing protection, referrer policy, HSTS, and a restrictive Permissions Policy.
- Website and extension avoid remote executable code, `eval`, analytics, and server-side handling of private data.
- Extension requires `activeTab`, `alarms`, `declarativeNetRequest`, `scripting`, and `storage`; `browsingData` and exact-site host access remain optional and are requested only when the user activates cleanup. Chromium does not support `declarativeNetRequest` as an optional permission; rules remain off until explicit popup consent.
- The background service worker uses `alarms` only to schedule the user's opt-in daily public release-metadata check. Optional SuwenBox site access is requested on opt-in or a manual check. Requests use a fixed HTTPS URL, omit credentials and referrers, disable cache, validate the response schema, and never include browsing or scan data. The hosting provider may process standard connection metadata. The downloaded extension ZIP is a user-initiated file; remote JavaScript is never fetched or executed.
- Live observation uses only the selected tab ID authorized by the extension action, and the observed origin is revalidated before polling. It stops on cross-origin navigation, selected-tab close, duration expiry, explicit stop/cancel, and report-page close. The injected PerformanceObserver stores only host, initiator type, and timestamp; it does not retain request URLs, headers, bodies, or page text.
- Cleanup validates and revalidates an exact active HTTP(S) origin, passes only that origin and checked data types to `browsingData.remove`, and excludes history, passwords, and bookmarks.
- Global blocking is off by default and uses locally bundled dynamic rules in a reserved extension rule-ID range. The MV3 service worker reconciles local preferences on startup, extension updates, and preference changes; it does not collect tab URLs or network activity. Tab IDs and loading status are used only to synchronize toolbar badges. Permission revocation disables the saved enabled state, and subsequent permission grant alone does not turn protection back on. Website exceptions exclude only matching request initiators.
- Extension UI renders observed values with text nodes, not HTML injection.
- Optional permissions are explained in a branded accessible dialog; the native browser permission prompt is still invoked directly from the explicit Allow click. Destructive cleanup has a second confirmation after permission approval. Dialogs support Escape, focus trapping/restoration, and reduced motion.
- Image tools validate MIME type, enforce file-size and pixel limits, and process content locally.

## Limitations

The extension's resource list is observational and cannot establish data collection or retention. The pinned EasyPrivacy list and category mappings are incomplete and may cause breakage; classification findings can be false positives. Resource Timing/PerformanceObserver may omit resources or expose limited entries; live scans are not complete network captures. No blocked-request count is shown because the extension does not request the additional feedback permission. Browser-restricted pages cannot be scanned. Local cleanup cannot erase external-company records. Automated tests do not substitute for real-browser runtime validation; see [the Phase 2](PHASE2_COMPLETION.md) and [Phase 3](PHASE3_COMPLETION.md) checklists.
