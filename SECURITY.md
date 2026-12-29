# Security

## Reporting

Please report suspected vulnerabilities privately to the repository owner through GitHub's security reporting feature. Include reproduction steps and the affected version. Do not include real credentials, session tokens, or private browsing data in reports.

## Security measures

- Website response headers set a Content Security Policy, frame restrictions, MIME sniffing protection, referrer policy, HSTS, and a restrictive Permissions Policy.
- Website and extension avoid remote executable code, `eval`, analytics, and server-side handling of private data.
- Extension permissions are limited to `activeTab`, `scripting`, and `storage`; scans are user-triggered.
- Extension UI renders observed values with text nodes, not HTML injection.
- Image tools validate MIME type, enforce file-size and pixel limits, and process content locally.

## Limitations

The extension's resource list is observational and cannot establish data collection or retention. Its locally curated tracker rules and hostname-level comparison are incomplete. No request blocking or website-data cleanup is implemented. Browser-restricted pages cannot be scanned. See [the roadmap](PROJECT_ROADMAP.md) for additional gaps.
