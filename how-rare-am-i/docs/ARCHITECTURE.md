# Architecture

## Shape

```
app/            Routes only. Server components fetch, client components interact.
components/     Presentation. No statistics are computed here.
features/       Read models: rarity service, headline copy, share-card renderer.
domain/         Pure logic and data. No I/O, no React, no environment access.
lib/            Infrastructure: config, session, store adapters, rate limiting, admin auth.
database/       Postgres migrations for the Supabase adapter.
scripts/        Operational scripts (demo seeding).
tests/          Vitest (unit + integration) and Playwright (end-to-end).
```

The dependency direction is one-way: `app → features/components → domain`, with `lib`
available to everything except `domain`. `domain/` is deliberately importable in a plain
Node test runner, which is why the honesty rules live there rather than in components.

## Where the honesty rules are enforced

| Rule | Enforced in |
| --- | --- |
| No invented prevalence, CI or ranking | `domain/research/questions.ts` — evidence is typed data, and there is no code path that derives a prevalence from anything else |
| Never multiply individual prevalences into a combination probability | `domain/rarity-engine/engine.ts` — the combination block is built only from observed matching rows |
| No fabricated global percentile | There is no such field in `RarityResult` (`domain/rarity-engine/types.ts`) |
| Zero observed matches must not be printed as "0%" | `ruleOfThreeUpperBound` + `proportionEstimate` in `domain/rarity-engine/statistics.ts` |
| Only approved evidence may be asked | `validateAnswers` / registry serving rules in `domain/research/registry.ts`, re-checked server-side in the API |
| Held or rejected questions are never served | `CORE_QUESTIONS` filter (grade A/B **and** approved/conditional **and** `inCoreSet`) |
| Demo data never mixes with live data | `data_origin` on every row plus `origin` as an argument to every statistic query |
| Claims are traceable | Every trait card renders the source (title, year, population, n, CI) and its limitations |

Components can therefore *format* a claim, but they cannot *invent* one: the type they
receive already carries its provenance.

## Request flow — completing the quiz

```
client (components/quiz/quiz-experience.tsx)
  │  POST /api/session            {consent:true}          → httpOnly cookie + session row
  │  PATCH /api/session/answers   {answers}               → validated against registry, upserted
  │  POST /api/session/complete   {}                      → public id, combination hash
  ▼
window.location.assign("/results/<publicId>")
  ▼
app/results/[id]/page.tsx        (server, request-time)
  └─ features/rarity/service.ts  loadResult(publicId)
       ├─ store.getSessionByPublicId → responses → AnswerMap
       ├─ getCommunitySnapshot(origin)   ← aggregate counts for the current question-set version
       ├─ evaluateRarity(...)            ← pure: per-trait shares, CIs, sample status, bands
       └─ combination lookup             ← observed match count for the exact answer pattern
```

The client never sends a percentage, a rarity band, a result id or a score. Everything
that appears in a result is computed on the server from stored answers.

## Rendering strategy

`cacheComponents: true` and `partialPrefetching: true` are on (no `force-dynamic`
escapes), so the build output is a mix of static shells and request-time work:

| Route | Mode | Why |
| --- | --- | --- |
| `/`, `/methodology`, `/quiz` | partial prerender | Marketing/intro shell is static; the quiz session check is per-request |
| `/about`, `/privacy`, `/_not-found` | static | No per-request data |
| `/results/[id]`, `/challenge/[token]` | partial prerender, `export const instant = false` | Private-by-link, never cached; the lookup runs before the response is meaningful |
| `/admin`, `/api/*`, share card, OG image | dynamic | Auth- or request-dependent |

**Known framework consequence:** with Cache Components, Next.js flushes the prerendered
shell before request-time work runs, so `notFound()` fired during that work cannot change
the HTTP status. An unknown result link therefore returns `200` with the streamed 404 UI,
a `noindex` robots tag and no result data. This is documented Next.js behaviour and is
asserted in `tests/e2e/journey.spec.ts`; the documented mitigation (a Proxy-side 404 for
malformed ids) is listed as future work in `docs/DEVELOPMENT_STATUS.md`.

**Navigation to a result is a hard document load on purpose.** A client-side transition
into a private, per-request route can stall behind prefetch/streaming work while the
session cookie and fresh statistics resolve. `window.location.assign` is the reliable
path and is annotated as deliberate in `components/quiz/quiz-experience.tsx`.

## Data layer

`lib/store/types.ts` defines one `DataStore` interface with two implementations:

- `SqliteStore` (`lib/store/sqlite.ts`) — default for local development, zero config,
  WAL mode, file at `.data/hrai.db`.
- `SupabaseStore` (`lib/store/supabase.ts`) — Postgres via `@supabase/supabase-js` using
  the **server-side service-role key only**.

Both implement identical semantics (including `COALESCE`-based idempotent completion), so
switching adapters never changes a number. `ensureStoreReady()` seeds the synthetic demo
dataset once when the database is empty; `lib/store/registry-sync.ts` projects the typed
registry into the `research_sources` / `questions` / `question_evidence` tables so the
admin console and the code agree.

## Statistics caching

Community aggregates are cached in-process for 30 seconds per
`(data_origin, question-set version, question ids)` key
(`getCommunitySnapshot` in `features/rarity/service.ts`). The cache is invalidated by the
admin "recalculate statistics" action. This is a query-cost optimisation only: the cache
holds counts, not verdicts, and the counts are always recomputed from rows.

## Security boundaries

- **Session** — random token in an `httpOnly`, `sameSite=lax`, `secure`-in-production
  cookie; the database stores only its SHA-256 hash (`lib/session.ts`).
- **API** — every mutating route calls `guardRequest()`: same-origin check, in-process
  rate limit per IP+scope, Zod body validation, and registry validation of answers
  (`lib/api.ts`, `lib/rate-limit.ts`).
- **Admin** — password + HMAC-signed cookie, `sameSite=strict`, 8-hour expiry, constant
  time comparison, and a redirect for anyone without it (`lib/admin-auth.ts`). The admin
  server actions re-check the session; they are not protected by the page guard alone.
- **Analytics** — first-party only, no IP or user agent stored, event names restricted to
  an allow-list (`lib/analytics/server.ts`).

## Deliberate omissions

- No accounts, no email, no names, no IP storage.
- No client-side statistics library: the published and community numbers are computed and
  formatted on the server, so a compromised client cannot present a different claim.
- No third-party analytics SDK in the browser bundle (server-side forwarding only).
