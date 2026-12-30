# Browser extension installation

SuwenBox Privacy Shield is an unpublished Manifest V3 extension for Chromium-based browsers. It is not available from the Chrome Web Store, Microsoft Edge Add-ons, or Brave Web Store.

## Build the ZIP

```sh
npm ci
npm run build:extension
```

The package is generated at `public/downloads/suwenbox-privacy-shield.zip`. The normal website build copies it to `dist/downloads/suwenbox-privacy-shield.zip`. `manifest.json` is at the archive root.

## Install locally

1. Download the ZIP and extract it.
2. Open `chrome://extensions/` (Chrome), `edge://extensions/` (Edge), or `brave://extensions/` (Brave).
3. Enable Developer Mode.
4. Select **Load unpacked** and choose the extracted extension directory containing `manifest.json`.
5. Pin SuwenBox from the browser toolbar.
6. Open a regular HTTP(S) website, select SuwenBox, and choose **Scan current website** or select a duration and start Live Scan.

## Permissions

- `activeTab`: temporary access to the selected active tab after the user invokes the extension.
- `scripting`: read resource timing entries and resource element references in that tab only after the scan action.
- `storage`: hold a temporary report while opening its extension-owned detail page; optional history holds up to 50 minimized reports with selectable 7-, 30-, or 90-day retention. Expired reports are pruned when the popup or dashboard next processes saved history; there is no background timer.
- `alarms`: schedules metadata checks about once every 24 hours only after automatic update checking is enabled. It is not used for browsing monitoring.
- SuwenBox update-site access (optional): requested only when you enable automatic update checks or manually check for updates. It fetches static JSON from `https://suwenbox.netlify.app/extension-version.json`; the request includes no scan results or browsing information. The hosting provider can process standard request metadata such as IP address and request time. Checks can be disabled and the permission removed through browser extension settings.
- Live sessions reuse `activeTab`, `scripting`, and `storage`; Phase 3 adds no new permission. The session targets the selected tab ID and exact HTTP(S) origin, runs only after you press Start, and uses PerformanceObserver on that tab. The dashboard checks for origin navigation and stops on navigation, tab close, duration expiry, explicit stop/cancel, or closing the report.
- `browsingData` (optional): requested only after selecting cleanup options. Cleanup targets the exact active HTTP(S) origin and never clears browsing history, passwords, or bookmarks.
- Exact-site HTTP(S) host access (optional): requested after the user starts cleanup and scoped to that site's host; it is checked against the active tab before every removal.
- `declarativeNetRequest` (required at extension installation): enables browser-native global blocking rules when you explicitly turn on Global Tracker Protection in the popup. SuwenBox does not call `chrome.permissions.request()` for this permission. Dynamic rules use bundled domain data across supported websites, remain active after the popup closes, and are reconciled on browser startup and extension updates. Protection is off on first install; the custom consent dialog's Allow access action installs and verifies rules before saving Protection ON.

No browsing-history permission or broad persistent host grant is requested by default. Browser/extension pages and restricted tabs cannot be scanned. Page resource URLs are reduced to hostnames before the scan is returned to the extension; reports contain hostnames and counts, not credentials, cookie values, request bodies, headers, or page text. The bundled tracker rules are incomplete and can produce false positives. Cookie cleanup can affect related subdomains and log you out. Local cleanup cannot remove data already retained by external companies.

Optional permission explanations use an in-extension custom dialog, but Chrome/Edge/Brave still show their own native browser permission prompt after you choose Allow. Global protection uses the already-declared installation permission; its custom Allow access action directly installs and verifies the selected rules without another permission request or redundant confirmation. Cleanup requires a separate explicit deletion confirmation after permission is granted; denying either step performs no deletion. Global protection categories and website exceptions save automatically on this device. Pausing a website excludes requests initiated by that site's registrable domain from SuwenBox's rules only; all other sites remain protected.

Live mode labels pre-existing Resource Timing entries as baseline and entries collected by PerformanceObserver after authorization as live. Timing visibility is incomplete and can be restricted by the page or browser. Live activity is held in the report page's memory only; export creates a local download. The extension does not request `webRequest`, `webRequestBlocking`, broad host permissions for monitoring, or browsing history.

## Extension updates

The ZIP is generated from `extension/manifest.json`; the production build generates `/extension-version.json` with its SHA-256 checksum and release notes. Open `/updates` for verification and installation steps. An unpacked developer-mode extension cannot silently update itself: download the ZIP, replace the extracted files, and use the browser's Reload control. Once published in the Chrome Web Store or Microsoft Edge Add-ons, prefer the browser-managed update channel.
