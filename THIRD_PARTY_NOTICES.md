# Third-party notices

## Website runtime

The website uses React, React DOM, React Router, TypeScript, and Vite. Their package licenses and exact locked versions are recorded in `package-lock.json`. No fonts, analytics, hosted APIs, or external runtime scripts are loaded by the application.

## Homepage animation dependencies

The homepage bundles Three.js (MIT) and GSAP with ScrollTrigger (Standard GSAP License) locally. Exact versions are pinned in `package-lock.json`; license notices are retained by the production bundler. No CDN scripts, remote fonts, telemetry, or paid APIs are used. The particle fingerprint is synthetic geometry, not biometric data.

## EasyPrivacy tracking-server rules

`extension/data/tracker-domains.json` contains normalized domain-only rules extracted from EasyList/EasyPrivacy `easyprivacy/easyprivacy_trackingservers_general.txt`, pinned to commit `aaee923aca50be1c02b351b7d8e79e0388746bc6`. The dataset is marked `GPL-3.0-or-later`; the upstream license reference is https://easylist.to/pages/licence.html and the extension ZIP includes a GPL-3.0 license text. The upstream page was unavailable during the latest review, so confirm the exact terms before redistributing this extracted snapshot. The dataset is incomplete and is not proof that a service collected information.

## Public suffix processing

The extension bundles `tldts` and `tldts-core` 7.6.10 under MIT. Their public-suffix data is from the Public Suffix List, distributed under MPL-2.0. The extension ZIP includes license texts and notices.

## Extension bundler

The `esbuild` development dependency is MIT-licensed. Its code is used only to bundle the extension during builds and is not included in the runtime extension package.
