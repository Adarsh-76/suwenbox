# SuwenBox Project Roadmap

## 1. Audit scope

Audit basis:

- Repository: `Adarsh-76/suwenbox`
- Audited branch: `master`
- Audited commit: `f4d9f5f1960ccf1ee985bd0e7c5dcf5017bd0171` (current local clone)
- Application state: React/Vite frontend shell with no backend, database, metadata integration, authentication, or playback implementation.
- Validation performed:
  - `npm ci`
  - `npm run lint`
  - `npm run build`
  - `npm audit --omit=dev`
  - Desktop and mobile route inspection with a local browser

## 2. Executive assessment

SuwenBox has a strong visual prototype and a clear product proposition. The design system, landing-page hierarchy, routing shell, reduced-motion support, and CSS organization are already coherent. The repository is not yet a functional discovery or playback platform: `/discover` is explicitly a placeholder, the catalog data is invented demo data, and no API or persistence layer exists.

The first priority should be a usable discovery foundation: legal metadata providers, a typed API contract, catalog search and detail pages, provider/authentication abstractions, and persisted watch state. The landing page should remain intact during implementation and become a polished presentation of real capabilities rather than promises.

Overall maturity: **prototype / pre-alpha**.

## 3. Existing technology stack

| Area | Technology | Evidence |
|---|---|---|
| UI framework | React 19.2.8 | `package.json`, `src/main.tsx` |
| Language | TypeScript 6.0.2 | `tsconfig.app.json`, `.tsx` sources |
| Build tool | Vite 8.2.2 | `vite.config.ts` |
| Routing | React Router DOM 7.18.2 | `src/App.tsx` |
| Styling | CSS Modules and global design tokens | `src/**/*.module.css`, `src/styles/*.css` |
| Linting | ESLint 10 with React Hooks/Refresh plugins | `eslint.config.js` |
| Formatting | Prettier 3 | `.prettierrc`, `package.json` |
| Font | Space Grotesk, loaded from Google Fonts | `index.html` |
| Deployment shape | Static single-page application | Vite build output and no server directory |
| Testing | No test dependencies or test scripts | `package.json` |
| Backend | None | No server/API source in repository |
| Database | None | No persistence or schema source |
| Authentication | None | No auth implementation |
| Analytics | None | No analytics implementation |
| Telemetry/error reporting | None | No error-reporting implementation |
| CI/CD | None visible | No `.github/workflows` directory |
| Containerization | None visible | No Docker or Compose file |

## 4. Existing features

### Application shell

- Client-side routing for `/`, `/discover`, and an application-level catch-all 404 route.
- BrowserRouter SPA navigation.
- A fixed responsive navigation bar.
- A skip-to-content link on the landing page.
- Reusable SuwenBox logo and brand mark.
- Responsive footer with navigation and a non-hosting disclaimer.
- Document metadata including title, description, theme color, viewport, and favicon.

### Landing page

- Hero section introducing anime, films, and web series.
- Primary and secondary calls to action.
- Interactive language-selection demonstration.
- Feature “bento” section covering episode truth, language labels, resume behavior, provider fallback, phone performance, and touch-first layouts.
- Principles section emphasizing availability truth and the no-account browse promise.
- Closing CTA section.
- IntersectionObserver-based reveal animation with CSS reduced-motion handling.

### Language demo

- Original, English, and Hindi audio choices.
- A Hindi selection attempt that is marked unavailable and explains why no choice should be shown.
- Off, English, and Hindi subtitle choices.
- Accessible pressed states with `aria-pressed`.
- A play/pause control with a live status line.
- A static 62% progress visualization.
- Reserved status and notice areas to limit layout shift.

### Design system

- Central warm-dark color, text, surface, accent, semantic, radius, shadow, font, spacing, and motion tokens.
- Shared button and language-tag primitives.
- Responsive clamp-based typography.
- Mobile breakpoints.
- Backdrop-filter fallback.
- Global focus-visible styling.
- Reduced-motion CSS.
- CSS Modules that keep component-level styles isolated.

### Quality and developer experience

- Strict TypeScript build configuration.
- Unused local and parameter detection.
- Prettier configuration.
- ESLint integration for TypeScript, React Hooks, and React Refresh.
- A development URL and `?debug` hook that loads Eruda from esm.sh.

## 5. Incomplete, mock, or broken functionality

| Finding | Severity | Evidence |
|---|---|---|
| Discovery is a placeholder | Critical | `/discover` explicitly says “Discovery arrives in Step 2.” |
| Catalog search is absent | Critical | No search form, query state, API, or result model exists. |
| Filters and discovery categories are absent | Critical | No genre, year, format, rating, language, or sort controls exist. |
| Media detail pages are absent | Critical | No title routes, episode routes, seasons, or provider details exist. |
| Episode counts are not real | Critical | Feature copy promises provider data, but all counts and seasons are static UI data. |
| Language availability is not real | Critical | Audio/subtitle combinations are hard-coded for an invented title. |
| Playback is not implemented | Critical | The play button only changes local React state. |
| Resume is not implemented | Critical | Progress and resume metadata are fixed demo values; no storage is used. |
| Provider fallback is absent | Critical | No provider interface or fallback logic exists. |
| No account or user system exists | High | The UI claims no account is required, but no authenticated profile or watchlist exists. |
| Watchlists/favorites are absent | High | No title actions or storage exist. |
| Mobile navigation is incomplete | High | Primary links disappear below 760px but no replacement menu or bottom navigation exists. |
| External font request can fail | Medium | Google Fonts is an external runtime dependency; a local browser reported `ERR_NAME_NOT_RESOLVED`, while the system fallback still rendered. |
| Reveal behavior can leave content invisible in non-scrolling/print/full-page contexts | Medium | Elements start at `opacity: 0` and depend on IntersectionObserver; the full-page capture contained visibly blank sections. |
| No route title updates | Medium | Every route has the landing-page title. |
| No loading, empty, error, or offline states | Medium | There is no asynchronous UI to support those states. |
| No tests | High | No unit, integration, visual, end-to-end, or accessibility test setup exists. |
| No CI/CD or quality automation | High | The repository has no workflow configuration. |
| No SEO/rendering strategy beyond static metadata | Medium | There is no sitemap, structured data, OpenGraph implementation, canonical URL, or SSR/SSG strategy. |
| No deployment configuration | Medium | No hosting, SPA rewrite, environment, or security-header configuration is included. |
| Dependency vulnerabilities exist | High | Production audit reports one moderate and one high React Router vulnerability; npm reports additional development dependency findings. |
| No privacy or data controls | Medium | No privacy policy, cookie consent, analytics opt-out, or storage retention policy is present. |
| No content/legal review exists | High | The source-availability and authorized-use model needs explicit provider terms, attribution, takedown, and rights-respecting design. |

## 6. Code quality review

### Strengths

- The component structure is small and easy to follow.
- Landing-page sections are separated into focused components.
- TypeScript interfaces exist for demo language options.
- The strict TypeScript configuration catches unused symbols.
- CSS custom properties prevent widespread hard-coded visual values.
- CSS Modules limit cross-component selector collisions.
- Most interactive elements use native buttons or links.
- The dev/build/lint scripts are clear.
- Landing-page copy and UI consistently reinforce the honesty principle.

### Risks and improvements

1. **No domain model.** Add explicit types for media, seasons, episodes, audio tracks, subtitles, providers, availability, and playback state.
2. **No API boundary.** Provider logic would currently leak across components. Introduce a repository/service layer behind typed hooks.
3. **No testable data boundary.** Static demo values should be moved into fixtures and replaced rather than rendered as production behavior.
4. **No error boundary or route-state handling.** Add route-level and application-level fallback UIs.
5. **No accessibility test toolchain.** Add axe and keyboard/end-to-end coverage.
6. **No test script or coverage gates.** Add Vitest, React Testing Library, Playwright, and coverage thresholds.
7. **No component documentation.** Add Storybook or Ladle for reusable states and design-system primitives.
8. **No content-data separation.** Page copy and demo data are embedded in components and should use typed content or CMS fixtures.
9. **No monorepo boundary yet.** A future API, shared types, and web app may need workspace tooling.
10. **No state-management policy.** Establish server-state, URL-state, and local-device-state boundaries before adding features.
11. **No explicit bundle strategy.** Lazy-load route and heavy feature modules.
12. **No observability.** Add privacy-respecting error reporting and performance metrics in a later production phase.
13. **No license file is present.** Add an explicit project license and third-party attribution policy before public distribution.

## 7. Defensive security review

No sensitive credentials or environment secrets were found in repository source. The application currently has no authentication, server-side API, database, or server-rendering layer, so most account and transport risks are not yet present.

Immediate controls for future implementation:

- Upgrade React Router DOM to the patched release and run dependency audits in CI.
- Never place API keys or provider credentials in `VITE_*` variables or browser bundles.
- Proxy provider credentials through a backend and use short-lived, least-privilege tokens.
- Validate every API response with runtime schemas; do not trust provider metadata.
- Restrict provider allowlists and normalize external URLs before rendering or opening them.
- Use parameterized database queries or an ORM and validate all request bodies.
- Add server-side authorization for watchlist, profile, history, and playback operations.
- Enforce CORS, CSP, frame protections, HSTS, MIME sniffing protection, referrer policy, and permission policies at hosting/proxy layers.
- Disable or tightly constrain third-party scripts; bundle fonts or self-host licensed files.
- Prevent open redirect and XSS patterns in language, title, provider, and search query parameters.
- Do not store resume tokens or playback secrets in localStorage without a clear threat model.
- Use privacy-preserving, consent-based analytics and data retention limits.
- Add rate limiting and abuse protection before search, autocomplete, watchlist, and account endpoints.
- Establish takedown, attribution, and provider compliance workflows before exposing third-party media metadata or links.

## 8. Performance improvements

- Upgrade dependencies and remove known vulnerable or unused packages.
- Lazy-load `/discover`, detail, and account routes.
- Add route-level loading boundaries and skeleton layouts.
- Self-host fonts with only required weights and WOFF2 subsetting.
- Remove the Google Fonts runtime dependency or preload it safely.
- Use responsive, fixed-aspect-ratio poster images with modern formats and blur/placeholders.
- Add image CDN sizing, caching headers, lazy loading, and explicit dimensions.
- Paginate or virtualize large catalog/episode lists.
- Use React Query/TanStack Query or another cache for provider/API requests.
- Add stale-while-revalidate, request deduplication, and cancellation.
- Debounce search and autocomplete.
- Memoize only genuine expensive calculations; prefer stable data structures and keying.
- Split and lazy-load player SDK/adapters after user intent.
- Verify and limit IntersectionObserver usage; avoid per-card observers where a shared observer is sufficient.
- Add Lighthouse CI and bundle-size budgets.
- Cache static assets and add SPA rewrite rules in production hosting.
- Add a service worker only after API and cache invalidation behavior are defined.
- Precompute catalog indexes or use a search service for large datasets.

## 9. Accessibility improvements

- Audit with automated rules plus manual keyboard and screen-reader testing.
- Add a visible mobile menu or bottom navigation, plus `aria-expanded` and focus management.
- Ensure unavailable language buttons communicate “unavailable” to assistive technology rather than relying on dim opacity.
- Add text labels or tooltips for icon-only controls.
- Prevent reveal-only content from disappearing under unsupported or blocked browser APIs.
- Use semantic heading hierarchy and maintain unique route-level page titles.
- Give all form fields labels and programmatic error descriptions.
- Add live regions for search status, loading, errors, and result counts.
- Add focus-visible states to every interactive element.
- Ensure 44px minimum touch targets and adequate spacing.
- Check WCAG contrast, especially tertiary text and unavailable states.
- Preserve visible focus after dialogs, menus, and route transitions.
- Provide keyboard and screen-reader playback controls.
- Support captions, subtitle settings, audio descriptions, and transcript options where source material provides them.
- Respect `prefers-reduced-motion` in JavaScript as well as CSS.
- Add skip links to major page regions, not only the landing page.
- Test at 200% zoom and narrow, long, and translated content widths.
- Avoid color as the only indication of active or unavailable state.

## 10. Scalable architecture recommendation

Use a modular monolith initially, then add isolated services only for measured bottlenecks.

### Recommended product shape

```text
Browser SPA
  -> API gateway/BFF
  -> Catalog/search service
  -> User/watch-history service
  -> Provider adapter layer
  -> PostgreSQL
  -> Redis/cache
  -> OpenSearch/Meilisearch
  -> Object storage/CDN
```

### Frontend

- Continue React/TypeScript/Vite for the web application.
- Organize by feature: `catalog`, `title`, `player`, `watchlist`, `account`, `search`, and `shared`.
- Keep reusable UI primitives separate from feature and provider logic.
- Use React Router loaders/actions or a typed router only after server integration exists.
- Use TanStack Query for server state and Zustand or Context for intentionally small client state.
- Store URL state for search, filters, pagination, sort, and selected episodes.
- Keep device-only resume state behind a storage adapter and synchronize authenticated state when available.
- Make provider availability an explicit union/state, never inferred from UI styling.

### Backend

- Start with a typed TypeScript service such as Fastify or NestJS, or a Python service if existing team expertise favors it.
- Use PostgreSQL for durable catalog and user state.
- Use Redis for sessions/rate limits/provider caching.
- Use Meilisearch or OpenSearch for search and autocomplete.
- Use an object-storage/CDN provider for uploaded avatars and derived artwork.
- Keep provider clients server-side behind a normalizable catalog contract.
- Use background jobs for metadata refresh, availability checks, artwork normalization, and indexing.
- Design read models and indexes before optimizing raw provider queries.

### Open-source/free-first tools

| Concern | Preference |
|---|---|
| Database | PostgreSQL |
| Cache/job queue | Redis and BullMQ |
| Search | Meilisearch |
| API | Fastify, OpenAPI, Zod/runtime validation |
| Auth | Auth.js or a self-hosted OIDC solution |
| Storage/CDN | S3-compatible object storage plus a CDN |
| Error monitoring | Sentry only if self-hosted/plan limits are acceptable; GlitchTip is an OSS option |
| Analytics | Plausible or Umami, with consent controls |
| Feature flags | OpenFeature plus a local provider initially |
| CI | GitHub Actions |
| Infrastructure | Docker Compose locally; managed PostgreSQL/Redis/object storage in production |
| Tests | Vitest, React Testing Library, Playwright, axe |
| Documentation | OpenAPI, typed API, Storybook or Ladle |

## 11. 50 recommended additional features

### Discovery and catalog

1. Global title search with debounced autocomplete.
2. Trending and recently added shelves.
3. Genre, format, year, language, rating, and provider filters.
4. Multiple sort modes: relevance, newest, rating, popularity, and title.
5. Personalized recommendations based on explicit preferences and viewing behavior.
6. Similar-title and “because you watched” recommendations.
7. Complete season and episode detail views.
8. Batch episode import or provider refresh status.
9. Availability comparison across authorized sources.
10. Collections, franchises, and franchise continuation views.

### Language and accessibility

11. Audio language filter.
12. Subtitle language filter.
13. Original-language preference.
14. Per-title audio/subtitle availability matrix.
15. Captions and subtitle style settings.
16. Audio description indicator and filtering.
17. Translation quality/edition labels.
18. Region-aware availability messaging.
19. Text-to-speech friendly catalog labels.
20. Accessibility preference presets.

### Viewing and playback

21. Resume across devices for signed-in users.
22. Per-profile watch progress.
23. Continue Watching carousel.
24. Skip intro/outro controls where legally available.
25. Configurable playback quality and connection handling.
26. Picture-in-picture support.
27. Cast-to-device support where source APIs permit.
28. Keyboard shortcuts.
29. Sleep timer.
30. Watch history with deletion controls.

### Personalization and social

31. Watchlist and favorites.
32. Custom lists and shareable public/private collection links.
33. Per-profile avatars and profile names.
34. Progress-based rating or “want to watch” status.
35. Spoiler-safe activity feed.
36. Friend recommendations.
37. Content discussion threads or comments, optionally moderation-ready.
38. Rating and review workflow with anti-abuse controls.
39. Preference-based release notifications.
40. Weekly discovery digest.

### Platform, quality, and operations

41. PWA installation and offline shell.
42. Offline watchlist/cache mode for metadata.
43. Provider-health and availability-status dashboard.
44. Metadata freshness and source provenance display.
45. Admin moderation and catalog editing tools.
46. Import/export for watchlist and user data.
47. Audit logs and account security controls.
48. Internationalization and locale-aware date/number/currency formats.
49. Public API or embeddable catalog widgets for licensed partners.
50. Privacy dashboard with consent, export, deletion, and retention controls.

## 12. Phased development roadmap

### Phase 0: Foundation and guardrails

- Lock the product domain and legal/provider policy.
- Upgrade React Router and address dependency findings.
- Add test, lint, typecheck, build, accessibility, and Lighthouse CI.
- Add API, environment, secrets, license, and deployment documentation.
- Preserve the existing landing page and demo interaction behavior.
- Introduce route-specific metadata and error boundaries.
- Replace external font loading with a bundled or system fallback strategy.
- Add privacy, terms, and source-attribution pages.

**Exit criteria:** reproducible builds, clean lint/build, no known production dependency vulnerability, basic automated test and CI coverage, no hard-coded secrets.

### Phase 1: Real discovery MVP

- Define catalog and provider contracts.
- Integrate one or two legal/open metadata sources.
- Implement search, pagination, filters, title detail, seasons, and episodes.
- Use real data on `/discover`.
- Build loading, empty, error, and not-found states.
- Make language availability provider-backed.
- Implement mobile navigation and route titles.
- Add typed fixtures and a provider adapter for local development.

**Exit criteria:** users can search and view real titles, seasons, episodes, and provider-verified availability without fake promises.

### Phase 2: Watch state and personalization

- Add local watchlist and history storage.
- Add anonymous resume data through a versioned storage adapter.
- Add optional account/profile support.
- Add Continue Watching and multi-profile progress.
- Synchronize local and authenticated state safely.
- Add preferences and basic recommendations.
- Add analytics only after consent and privacy controls.

**Exit criteria:** watch state survives refresh/device state as defined and can migrate cleanly without lost progress.

### Phase 3: Authorized playback

- Add server-side provider adapter and playback authorization.
- Integrate an accessible player shell.
- Implement resume position and source/language selection.
- Add quality, captions, keyboard, and PiP controls.
- Add provider fallback only for authorized sources.
- Build expiry/retry/region/rights handling.

**Exit criteria:** real playback works only for allowed sources and preserves verified user progress.

### Phase 4: Search and scale

- Add Redis caching and background metadata refresh.
- Add Meilisearch/OpenSearch for catalog discovery.
- Introduce CDN/object storage and responsive artwork.
- Virtualize or paginate large lists.
- Add provider-health monitoring and stale-data indicators.
- Add observability and performance budgets.

**Exit criteria:** search, catalog refresh, and large result sets meet measured latency and freshness targets.

### Phase 5: Community and platform

- Add lists, ratings/reviews, recommendations, notifications, and moderation.
- Add PWA and offline metadata support.
- Add internationalization.
- Add admin and catalog operations.
- Add public API or partner widgets if licensing permits.
- Add export/deletion workflows and account security.

**Exit criteria:** social and account features are policy-complete, moderated, accessible, and backed by auditability.

## 13. Recommended sequencing and acceptance rules

The roadmap should not start with broader social features or a custom player. The first deliverable is a truthful discovery MVP:

1. Replace every static/catalog claim with a provider-backed domain model.
2. Implement `/discover` before adding more landing-page claims.
3. Keep provider credentials and media rights decisions out of browser code.
4. Preserve the landing-page visual identity and existing no-account browsing promise.
5. Add tests alongside each feature, not after the feature is complete.
6. Ship all new flows behind measurable quality gates: lint, typecheck, build, unit tests, e2e tests, accessibility checks, and bundle budgets.
