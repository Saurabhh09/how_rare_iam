# Environment setup

Nothing is required to run the app locally. Every variable below is optional for
development and becomes meaningful only in the situations described.

```bash
npm install
cp .env.example .env.local
npm run dev            # http://localhost:3000
```

Node 20.20+ is currently used (Next 16 requires 20.9+). `better-sqlite3` ships prebuilt
binaries for common platforms; if yours needs compiling, `python3` and a C++ toolchain are
required.

---

## Variables

### Core

| Variable | Default | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Public origin used to build share links, challenge links and Open Graph URLs. Must be the real origin in production or shared links will point at localhost. |

### Data store

| Variable | Values | Notes |
| --- | --- | --- |
| `DATA_ADAPTER` | `sqlite` (default) \| `supabase` | Selects the store implementation. Both implement the same contract. |
| `DATA_MODE` | `demo` (default) \| `live` | `demo` reads and writes a **clearly labelled synthetic dataset** and seeds 2,400 generated respondents on first use. `live` uses only real respondents. **A public deployment must set `live`.** |
| `SQLITE_PATH` | `.data/hrai.db` | Only used by the SQLite adapter. |

The default is `demo` deliberately: an unlabelled empty dataset would be more misleading
than an explicitly labelled synthetic one. The banner, the results copy and the footer all
state which mode is active.

### Supabase (only when `DATA_ADAPTER=supabase`)

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL. Public by design. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Only usable for the read-only reference data allowed by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only.** Bypasses RLS. Never expose it to a client component, never prefix it with `NEXT_PUBLIC_`, never commit it. |

Setup:

1. Create the project, then apply `database/migrations/0001_init.sql`
   (`supabase db push`, or `psql "$DATABASE_URL" -f database/migrations/0001_init.sql`).
2. Set the three variables above plus `DATA_ADAPTER=supabase`.
3. First boot projects the typed registry into `research_sources` / `questions` /
   `question_evidence` (`lib/store/registry-sync.ts`), so the admin console and the code
   agree from the start.
4. Demo seeding is intentionally **not** performed against Supabase; the local SQLite
   file is the demo environment.

### Admin console

| Variable | Notes |
| --- | --- |
| `ADMIN_PASSWORD` | Any long random string. Without both admin variables, `/admin` reports that it is not configured and refuses access. |
| `ADMIN_COOKIE_SECRET` | HMAC key for the admin cookie. Generate with `openssl rand -hex 32`. |

The cookie is `httpOnly`, `SameSite=Strict`, `Secure` in production, and expires after 8
hours. Rotating either value invalidates existing admin sessions.

### Analytics (optional)

| Variable | Notes |
| --- | --- |
| `POSTHOG_API_KEY` | When set, each allow-listed event is forwarded **server-side** to PostHog. No SDK is loaded in the browser. |
| `POSTHOG_HOST` | Defaults to `https://eu.i.posthog.com`. |

First-party analytics (our own `analytics_events` table) always run and store no IP, user
agent or device id.

### Statistical policy

| Variable | Default | Meaning |
| --- | --- | --- |
| `STATS_MIN_OBSERVATIONS` | `100` | Below this, no community percentage is shown |
| `STATS_DESCRIPTIVE_FROM` | `500` | At or above this, comparisons become "descriptive" |
| `STATS_COMBINATION_MIN` | `200` | Extra floor for exact-combination statistics |

These are policy thresholds, not statistical constants: raising them makes the product more
conservative. See `docs/STATISTICAL_METHODS.md` §3.

### Automated tests only

| Variable | Notes |
| --- | --- |
| `RATE_LIMIT_MULTIPLIER` | Multiplies every API rate limit. The Playwright run sets `50` because the suite legitimately completes dozens of sessions per minute. It can only raise a limit, never disable the limiter, and it must be unset anywhere real traffic arrives. |

## Verifying a configuration

```bash
npm run typecheck && npm run lint && npm run test && npm run build
npm run seed:demo -- --reset      # rebuild the synthetic dataset (SQLite only)
```

If Supabase credentials are missing while `DATA_ADAPTER=supabase`, the app fails loudly
rather than silently falling back to SQLite — a fallback could look like success while
writing to the wrong database. There is no scenario in which the app pretends a backend
call succeeded.
