# SuwenBox Project Roadmap

## Product direction

SuwenBox is a free, local-first browser privacy education platform. It has no backend, account system, paid service, analytics, remote runtime script, or external data service. The product explains browser-visible signals without trying to identify or track visitors.

## Implemented

- Dark emerald landing page with an interactive fingerprint illustration and a clear explanation of passive digital footprints.
- Responsive application shell, mobile sidebar, light/dark theme switch, and keyboard focus treatments.
- Browser scan for browser family/version, operating system, screen dimensions, language, timezone, approximate device memory, logical CPU cores, cookie preference, storage availability, Do Not Track, Global Privacy Control, touch input, and read-only permission status.
- Dashboard with observed-signal counts, category filtering, individual explanations, unsupported-result labels, recommendations, technical details, rescan, and an opt-in local JSON report.
- Local URL tracking-parameter cleaner, password strength heuristic, image metadata marker viewer and PNG re-encoder.
- Browser settings guide, memory-only cleanup checklist, and cautious account deletion guidance.
- Netlify SPA fallback and static security headers.
- Focused automated tests for browser detection, URL validation/cleaning, password heuristics, and image metadata marker detection.

## Known limitations and safeguards

- Browser APIs vary by browser, operating system, privacy mode, and permissions policy. An unsupported or unqueryable value is reported as unavailable instead of inferred.
- User-agent strings may be generalized or spoofed. Device memory is approximate; CPU concurrency is a browser hint rather than a hardware identifier.
- Cookie reporting uses the browser preference API and does not probe cookie writes or inspect first-/third-party cookie contents.
- Storage availability uses a temporary test entry that is immediately removed; browser restrictions can prevent the check.
- Permission status queries do not prompt for access. A status may be unavailable even when the underlying capability exists.
- Password strength is a local educational heuristic, not a breach check or a guarantee. Password input is never persisted.
- Image analysis recognizes common EXIF, XMP, IPTC, PNG text, and color-profile markers. Re-encoding creates a new PNG and can change format, animation, color, or image quality; unsupported metadata formats may not be identified.
- The scanner cannot access ISP logs, private browsing history, third-party cookie contents, other sites’ storage, or activity outside the current page.
- Report downloads are user-initiated. SuwenBox does not automatically clear data, delete accounts, or change browser settings.
- Netlify response headers protect the deployed static app; local development server headers are not a production security boundary.

## Next steps

1. Validate keyboard and screen-reader flows with assistive technology and test the scanner on current desktop and mobile browsers.
2. Expand automated checks for browser API permission failures and the image conversion failure paths.
3. Keep the tool catalog and recommendations current without introducing remote tracking or paid dependencies.
4. Review header policies against the selected host before a production deployment.
