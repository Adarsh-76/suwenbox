# SuwenBox

**Discover what your browser reveals about you.**

SuwenBox is a free, privacy-first browser footprint explainer. Its scan checks browser-exposed signals in the current tab and provides local tools for cleaning common tracking parameters, estimating password strength, and inspecting/re-encoding images.

## Privacy by design

- Scan results, password input, selected images, and checklist progress stay in browser memory.
- There are no analytics, accounts, API calls, third-party scripts, or external fonts.
- The scanner never requests device permissions. Permission results use read-only status queries.
- No scan history is retained. The optional JSON report is generated only when you choose to download it.
- Images are decoded and re-encoded in the browser; the original is not uploaded or saved by SuwenBox.

The scanner only sees information exposed to a web page. It cannot inspect private browsing history, ISP logs, third-party cookies, other websites’ data, or activity outside this tab. Browser APIs may be restricted or unavailable; those checks are explicitly labeled rather than guessed. The number of observed signals is not a privacy or risk score.

## Stack

React 19 · TypeScript (strict) · Vite · React Router · CSS · Netlify-compatible static SPA

## Develop

```sh
npm ci
npm run dev
```

## Quality checks

```sh
npm test
npm run lint
npm run build
```

The test suite uses Node’s built-in test runner and TypeScript type stripping; no paid services or additional runtime packages are required.

## Deployment

Build with `npm run build` and publish `dist/` on Netlify. `public/_redirects` provides the SPA fallback and `public/_headers` defines security headers. No production deployment is performed by this project workflow.
