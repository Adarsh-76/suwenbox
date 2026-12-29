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
6. Open a website, select SuwenBox, and choose **Scan current website**.

## Permissions

- `activeTab`: temporary access to the selected active tab after the user invokes the extension.
- `scripting`: read resource timing entries and resource element references in that tab only after the scan action.
- `storage`: hold a temporary report while opening its details; persistent storage is opt-in and retains one minimized report.

No browsing-history, broad host, cookie, or browsing-data permission is requested. Browser/extension pages and restricted tabs cannot be scanned. Reports contain hostnames and counts, not full URLs, credentials, cookies, request bodies, headers, or page text. The bundled tracker list is deliberately disclosed as incomplete. The extension currently does not block requests or clean website data.
