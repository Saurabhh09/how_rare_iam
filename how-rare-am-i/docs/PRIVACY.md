# Privacy

The user-facing notice is `/privacy` (`app/privacy/page.tsx`) and the consent gate is on
`/quiz`. This document is the implementation view: what the code actually stores, and how
that maps to the promises in the notice.

## Collected

| Data | Where | Why | Lifetime |
| --- | --- | --- | --- |
| Six answers to the current question set | `responses` | to compute the result and community statistics | as long as the question-set version is analysed |
| Random session token (SHA-256 hash only) | `quiz_sessions.token_hash` | to recognise the browser's session and restore progress | 30 days (cookie), row retained with the session |
| Session record: start/completion timestamps, question-set version, consent version, data origin | `quiz_sessions` | version-correct statistics, consent record | same as answers |
| Public result id (random, 16 chars) | `quiz_sessions.public_id` | a shareable, unguessable result URL | same as answers |
| Combination hash | `quiz_sessions.combination_key` | exact-pattern statistics without storing the pattern again | same as answers |
| Coarse analytics events | `analytics_events` | product usage counts (landing view, quiz start, completion, shares, challenge visits) | 12 months |

The cookie is the only client-side storage: `hrai_sid`, `httpOnly`, `SameSite=Lax`,
`Secure` in production, 30-day expiry. No analytics cookie, no local storage of answers,
no fingerprinting.

## Deliberately not collected

- No name, email, password or account. Registration does not exist.
- **No IP address is persisted.** An IP is used as an in-memory bucket key for rate
  limiting (`lib/rate-limit.ts`) and is never written to the database, to an analytics
  event, or to an application log.
- No user agent, device id, advertising id or precise location.
- No medical records, and no free-text answers — every answer is one of the registry's
  fixed options.
- No third-party JavaScript. There is no analytics SDK in the browser bundle.

## Consent

`POST /api/session` requires `{consent: true}`; the server refuses to create a session
without it, so consent is enforced server-side rather than by a client-side checkbox. The
consent version is stored with the session so a materially changed notice can be
identified later. Incomplete sessions are excluded from all statistics, so leaving midway
removes a user's answers from every published figure.

## Sharing and challenges

- A result page is reachable by anyone holding the link. The id is random, unguessable and
  the page is `noindex,nofollow,nocache`.
- The share card renders only what the user switched on (combination summary, and
  individual traits only if chosen). Defaults are conservative.
- A **challenge link is a disclosure by the inviter.** The challenge page shows the
  inviter's *aggregate* pattern (how many respondents share their exact answer pattern)
  and their rarest answer label — never their individual answers, and never the friend's.
  The share panel states this before the link is created.
- Nothing about a friend is shown to the inviter beyond the shared-answer count.

## Aggregation

Only aggregates leave the server for community figures. Small cells are suppressed below
the sample floor, so a single respondent can never be singled out from a published
percentage. `/api/stats` exposes distributions and counts only: no session ids, no tokens,
no public ids (asserted in `tests/e2e/journey.spec.ts`).

## Retention and deletion

- Answers and their session row persist for as long as the question-set version is
  analysed; retiring a version removes its responses from live statistics immediately.
- Analytics events are retained for 12 months.
- Deletion on request: because nothing identifying is stored, a request needs the result
  link or the session cookie value. Deleting a session cascades to its responses.
- Nothing is auto-deleted for being unusual (see `docs/STATISTICAL_METHODS.md` §7).

## Third parties

| Provider | Data | Notes |
| --- | --- | --- |
| Hosting (e.g. Vercel) | requests, functions logs | infrastructure provider; no application data beyond what the app writes |
| Database (Supabase/Postgres) | the tables above | service-role access from the server only; RLS denies anonymous access |
| PostHog (**optional**) | event name + small property bag + anonymous session id | forwarded **server-side**; no SDK in the browser, no IP forwarded by us |

If `POSTHOG_API_KEY` is unset — the default — there is no third-party analytics at all and
the privacy page says so dynamically.

## Security posture

- httpOnly session cookie; only its hash is stored.
- All mutating endpoints validate origin, rate limit per IP + scope, and validate bodies
  with Zod **and** against the research registry.
- Admin is password + HMAC-signed cookie, `SameSite=Strict`, 8-hour expiry, constant-time
  comparison; server actions re-check the session.
- Service-role keys are read from server-side environment variables only and never
  referenced by client components (see `docs/ENVIRONMENT_SETUP.md`).

## Honest limitations of this notice

- The app cannot verify a respondent's age. It asks, in the notice, that under-16s take
  part only with a guardian; there is no enforcement mechanism.
- Rate limiting is in-process; a distributed deployment needs a shared store before the
  per-IP claim holds across instances (documented in `docs/DEPLOYMENT.md`).
- "No IP stored" holds for application data. Hosting providers necessarily see request
  metadata in their own infrastructure logs, which this project does not control.
