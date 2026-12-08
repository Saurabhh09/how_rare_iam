# Development status

Honest per-feature state at the time of writing. **Tested** means an automated test in this
repository exercises it and passed on the current commit. **Not verified** means the code
exists but nothing proves it works — treat it as unproven.

Legend: ✅ complete · 🟡 partial · ⛔ not implemented · 🔑 requires external configuration

---

## Screens

| Feature | Status | Evidence / caveats |
| --- | --- | --- |
| Landing page — "How rare are you, really?", cited prevalence strip, "Discover my rarity" CTA, no registration | ✅ | E2E `states the promise and the evidence policy` |
| Quiz intro with explicit consent gate | ✅ | Consent enforced server-side (`POST /api/session` requires `consent:true`); E2E `intake requires explicit consent` |
| One-question-at-a-time quiz: progress, back navigation, autosave, keyboard shortcuts (1–9, Enter, ←/→) | ✅ | E2E completes the full quiz via keyboard; autosave asserted by waiting on the real `PATCH` |
| Resume after reload | ✅ | E2E `restores answers after a reload` |
| Analysis/reveal transition with real progress states (no fake "AI thinking") | ✅ | Copy states what is being calculated; no invented model |
| Main result reveal | ✅ | E2E `completes, reveals a result and shows the evidence trail` |
| Detailed results with per-trait sources, populations, sample sizes, limitations | ✅ | Same test asserts "Source ·" and "Limitations" render |
| Exact-combination block with zero-match bound | ✅ | Engine + store tests; shown in UI |
| Share card PNG | ✅ | E2E asserts `image/png`; `public/fonts/*.ttf` traced into the route |
| Dynamic Open Graph image | ✅ | Same renderer under `/results/[id]/opengraph-image` |
| Share panel: choose fields, Web Share API, copy link, download | ✅ | Web Share is capability-detected with copy/download fallbacks |
| Challenge links with version compatibility | ✅ | E2E creates one and produces a real two-context comparison |
| **No fake friend statistics** | ✅ | A comparison only appears when both parties completed the same question set |
| Methodology page (grades, methods, sources, rejected candidates, gaps) | ✅ | E2E `exposes methodology and privacy` |
| About and privacy pages | ✅ | Privacy copy corrected to match implementation (IP handling) |
| Branded 404 | ✅ | `app/not-found.tsx`, asserted in E2E |
| Mobile layout | ✅ | Every E2E test runs on a Pixel 7 profile as well as desktop |

## Research registry

| Feature | Status | Notes |
| --- | --- | --- |
| 7 questions with full metadata (definition, options, measurement, evidence, limitations, grade, approval, version, `lastVerified`) | ✅ | `domain/research/questions.ts`; registry tests assert structure |
| Grading A–D and approval rules (A eligible, B conditional + disclosed limits, C hold, D reject) | ✅ | Enforced in `domain/research/registry.ts`; admin-created candidates always start on hold |
| Published figures seeded with populations, n, CIs | ✅ | Six served questions; absolute pitch held with no prevalence |
| Rejected candidates with reasons | ✅ | `domain/research/rejected-candidates.ts`, shown on `/methodology` |
| Recorded evidence gaps (missing DOIs/years) | ✅ | `verificationStatus: metadata-incomplete`; listed in `docs/RESEARCH_METHODOLOGY.md` §5 |
| Registry mirrored into the database | ✅ | Integration test `mirrors the typed registry into the database` |

## Statistics

| Feature | Status | Notes |
| --- | --- | --- |
| Observed percentage = matches / respondents who answered; missing ≠ negative | ✅ | Unit + integration tests |
| Wilson 95% intervals | ✅ | `statistics.test.ts` |
| Zero matches reported as 3/N upper bound, never "0%" | ✅ | Unit + engine tests |
| Minimum-sample policy (100 / 500 / 200, configurable) with suppression | ✅ | Percentage withheld entirely below the floor |
| No multiplication of individual prevalences | ✅ | Engine test `never multiplies marginal prevalences` |
| No fabricated global percentile or "top X%" | ✅ | No such field exists in the result type |
| Exact-combination statistics from observed patterns only | ✅ | Integration test `counts exact joint patterns` |
| Cohort separation demo vs live, and per question-set version | ✅ | Integration tests |
| Small-cell suppression in the UI and in Postgres RLS | ✅ / 🔑 | UI tested; the RLS policy is untested (see below) |
| Recalculation action in admin | ✅ | Invalidates the 30 s in-process cache |

## Backend and security

| Feature | Status | Notes |
| --- | --- | --- |
| SQLite adapter | ✅ | Integration tests against a real database |
| Supabase/Postgres adapter + migration + RLS | 🟡 🔑 | Implemented and mirrored column-for-column; **not verified** — needs a real project |
| Session cookie (`httpOnly`, `SameSite=Lax`, 30 days), hashed token storage | ✅ | Integration test |
| Idempotent completion | ✅ | Unit store test + E2E |
| Server-side validation (Zod + registry) with 401/422 responses | ✅ | E2E `rejects unauthenticated submissions and invalid answers` |
| Rate limiting per IP + scope | 🟡 | In-process only; correct for one instance, approximate on Vercel serverless. Shared-store upgrade documented in `docs/DEPLOYMENT.md` §5 |
| Protected admin console (`/admin`): login, funnel, question activation, candidate questions, source entry, community distributions, recalculation, demo reseed | ✅ 🔑 | Anonymous access assert-tested; write actions exercised at store level, not end-to-end. Needs `ADMIN_PASSWORD` + `ADMIN_COOKIE_SECRET` |
| Admin never publicly reachable | ✅ | Redirect tested; server actions re-check the session |
| First-party analytics (allow-listed events, no IP/UA) | ✅ | Integration test for event scoping |
| PostHog server-side forwarding | 🟡 🔑 | Implemented; no automated test (needs a key) |
| `/api/stats` leaks no identifiers | ✅ | E2E assertion |

## Deliberately not implemented

| Item | Why | What it would take |
| --- | --- | --- |
| Interactive synesthesia consistency test | Self-report cannot identify synesthesia; the item is a screening question until a battery exists | 8–12 grapheme presentations, repeat-consistency scoring, timing, documented thresholds |
| Absolute pitch tone test | No gold-standard phenotype; the question is on **hold** and never served | Randomised tones, no reference pitch, defined pass thresholds, calibration |
| Accounts, email results, export | Rejected by design: no registration, minimal data | — |
| Global percentile / "top X%" score | Would be a fabricated claim | A representative sample, which a self-selected quiz cannot provide |
| Distributed rate limiting | Needs external infrastructure | Vercel KV / Upstash behind `rateLimit()` |
| Proxy-side 404 status for unknown result ids | Cache Components returns 200 with the streamed 404 document | A Proxy check for malformed ids (documented in `docs/ARCHITECTURE.md`) |
| Rich question editor in admin | Editing wording in place would silently invalidate a versioned question set | Versioned edit flow with a new question-set version |
| i18n / localisation | Out of scope for this build | — |
| Programmatic accessibility audit (axe) | Not run | Add `@axe-core/playwright` and assert on key screens |

## Test and quality status (current commit)

| Gate | Result |
| --- | --- |
| `npm run typecheck` | ✅ clean (strict) |
| `npm run lint` | ✅ clean (0 errors, 0 warnings) |
| `npm run test` (Vitest) | ✅ 4 files, 61 tests passing |
| `npm run test:e2e` (Playwright, desktop + Pixel 7) | ✅ 24/24 passing against a production build |
| `npm run build` | ✅ 18 routes |
| Docs set | ✅ README + 9 documents in `docs/` |

### Known functional limitations

1. **Unknown result ids answer with HTTP 200** (streamed 404 document, `noindex`, no data).
   Documented Next.js behaviour under Cache Components; mitigation identified, not built.
2. **Supabase path is unverified.** Switching `DATA_ADAPTER=supabase` without testing it
   against a real project would be a deployment risk, not a code change.
3. **Community comparisons are empty on a fresh clone until the sample floor is met** — by
   design. In demo mode the synthetic dataset clears it; in live mode the first results
   honestly say "not enough data".
4. **Two portfolio-critical pieces are held, not shipped**: tested synesthesia and absolute
   pitch. They stay held until an instrument exists that can support the claim.
