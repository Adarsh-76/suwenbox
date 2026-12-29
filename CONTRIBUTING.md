# Contributing

SuwenBox is a local-first privacy project. Keep changes narrow, preserve existing working tools, avoid new dependencies unless essential, and never add telemetry or send user data to external services.

## Development checks

```sh
npm ci
npm test
npm run lint
npm run build
```

The production build generates the browser extension ZIP and the website in `dist/`. Do not commit `node_modules`, `dist`, `extension/build`, or the generated extension ZIP.

## Privacy and security review

- Keep scans user initiated and report only the minimum useful data.
- Never collect credentials, message contents, full sensitive URLs, cookies, request bodies, or authentication headers.
- Do not add permissions without explaining why they are necessary and requesting them only for an explicitly activated capability.
- Label unsupported and restricted results honestly; do not infer missing values or invent statistics.
- Add focused tests for new behavior and use fixtures rather than real browsing data.
