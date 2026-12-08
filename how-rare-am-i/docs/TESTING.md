# Testing

```bash
npm run test        # Vitest — 61 unit + integration tests, ~1 s
npm run test:e2e    # Playwright — 24 journey tests across desktop + mobile
npm run verify      # typecheck → lint → unit/integration → production build
```

Everything described as "tested" below was run against the current commit. Anything not
listed here should be treated as untested (see `docs/DEVELOPMENT_STATUS.md`).

## Unit — `tests/unit/`

### `statistics.test.ts` (18)
Wilson interval brackets the observed proportion, stays in [0, 1] at extreme counts,
narrows as n grows, and **throws on impossible counts** (`count > eligible`, non-integers,
negatives). Rule of three approximates 3/N and never exceeds 1. `proportionEstimate` never
returns a zero-width interval around zero (so the UI can never print "0%"), handles
all-matches and empty samples, and applies the sample policy (insufficient / cautious /
descriptive, with a stricter floor for combinations and support for custom thresholds).
Formatting keeps precision proportionate to the value.

### `rarity-engine.test.ts` (12)
Band classification; only answered questions are evaluated; community share uses eligible
respondents only; the percentage is withheld below the minimum sample; a missing answer is
never treated as a negative; a zero match is reported as a bound, not as zero probability;
**marginal prevalences are never multiplied**; published estimates carry population and
limitations; population-specific sleep-paralysis figures stay separate; no research
comparison is invented for answers the literature does not measure; the combination is
withheld below its threshold; the data mode is labelled so synthetic results cannot pass as
live.

### `registry.test.ts` (18)
Only approved/conditional questions are served; held questions never enter the served set;
stable unique ids and versions; unique option values with labels; every evidence bucket
resolves to an existing source; at most one primary estimate per bucket; every source
carries a traceable identifier; the question-set version is exposed. Answer validation
accepts known questions/options and rejects unknown questions, unknown options, held
questions posted by a client, non-string values, and incomplete core sets. Combination keys
are order-independent, null when incomplete, change when one answer changes, are
deterministic and do not leak the answers.

## Integration — `tests/integration/store.test.ts` (13)

Runs against a real temporary SQLite database (not mocks):
session creation stores a hashed token and no public id until completion; a repeated answer
is upserted rather than duplicated; **completion is idempotent**; community statistics count
only completed sessions; the denominator is the number of people who answered; **demo rows
never enter live statistics**; statistics are scoped to the question-set version; resetting
demo data leaves live responses untouched; combination matching counts exact joint patterns
rather than marginals; challenges are stored and retrieved per question-set version; the
registry mirror survives admin toggling; admin-created candidates start on hold and are
never active; analytics events are scoped by data origin.

## End-to-end — `tests/e2e/journey.spec.ts` (12 tests × 2 projects = 24)

Playwright, Chromium, `Desktop Chrome` and `Pixel 7`. Run against a **production build**
(`npm run build && npm start`, `PLAYWRIGHT_BASE_URL=http://localhost:3000`), because
development-mode compilation and prerender diagnostics distort navigation timing.

**Landing:** states the promise and evidence policy; exposes methodology and privacy.

**Quiz journey:** the intake requires explicit consent before a session exists; the full
quiz completes, reveals a result and shows the evidence trail (source, limitations, "Source ·",
sample-size language); answers survive a reload (waits on the autosave `PATCH`, not a
sleep); a second completion cannot overwrite a published result (`alreadyComplete: true`,
same public id).

**Sharing and challenges:** a challenge link is created and a real two-context comparison is
produced (inviter and friend in separate browser contexts); the share card responds as a
PNG and result pages are `noindex`.

**Security and robustness:** an unknown result id renders the not-found UI with a `noindex`
robots tag and leaks nothing (the HTTP status is `200` — see the note below); unauthenticated
`PATCH /api/session/answers` returns 401 and invalid or held answers return 422; `/admin`
redirects anonymously; `/api/stats` contains no session ids, tokens or public ids.

### Two framework behaviours the suite pins down

1. **Unknown result ids return 200** with the streamed 404 document. With Cache Components,
   Next.js flushes the prerendered shell before request-time work runs, so a `notFound()`
   raised during that work cannot change the status. The document is the 404 UI, carries
   `noindex`, and contains no result data. The documented mitigation (a Proxy-side 404 for
   malformed ids) is future work; the test asserts today's honest behaviour rather than a
   wished-for status code.
2. **Rate limits are raised for the suite only** (`RATE_LIMIT_MULTIPLIER=50`, set by the
   Playwright `webServer` config). The limiter itself is covered by its own unit behaviour
   and remains fully enforced for real traffic.

## What is *not* tested

- **Supabase/Postgres adapter.** The code and migration exist and mirror the SQLite schema,
  but no automated test runs against a Postgres instance: it requires external credentials.
  Treat the Supabase path as **implemented, not verified**.
- **PostHog forwarding.** Only active with a key; no automated test (outbound call).
- **Audio/consistency interactive tests** for absolute pitch and synesthesia — not
  implemented, so not testable.
- **Cross-browser** rendering (Firefox/WebKit) and real-device mobile Safari.
- **Accessibility automation** (axe/Lighthouse). Keyboard operation of the quiz is exercised
  by the E2E suite because it drives the quiz with number keys and Enter, but no automated
  contrast or screen-reader audit is run.
- **Load/performance testing** and multi-instance rate-limit behaviour.
- **Admin write actions** beyond the anonymous-access check: approving/toggling through the
  UI is exercised at the store level in the integration suite, not end-to-end in a browser.

## Adding tests

- Statistics and engine changes: add a case to `tests/unit/`. If a change makes an
  impossible count possible, the test should fail loudly.
- Anything that touches a table: extend `tests/integration/store.test.ts` so the behaviour is
  proven against a real database, including cohort separation.
- Anything a user clicks: add a Playwright test. Drive the quiz with the keyboard helper
  (`completeQuiz` / `answerAllQuestions`) — it is faster and far less flaky than chasing
  animated pointer targets, and it doubles as a keyboard-accessibility check. Wait on real
  signals (responses, locators), never on fixed sleeps.
