# Deployment

Target: Vercel (Next.js App Router) + Supabase (Postgres). Self-hosting works the same way
— `npm run build && npm start` — but you own the database, TLS and rate limiting.

> **Never deploy with `DATA_MODE=demo` for a public audience.** The demo banner makes the
> synthetic dataset obvious, but community percentages would still be generated numbers.

---

## 1. Database

1. Create the Supabase project.
2. Apply `database/migrations/0001_init.sql`:
   ```bash
   supabase db push
   # or
   psql "$DATABASE_URL" -f database/migrations/0001_init.sql
   ```
3. Confirm RLS is enabled on all ten tables and that the five public-read policies exist.
   A quick check:
   ```sql
   select tablename, rowsecurity from pg_tables where schemaname = 'public';
   ```
4. On first boot the server projects the typed registry into `research_sources`,
   `questions` and `question_evidence`, so reference data is never hand-maintained twice.

## 2. Environment (Vercel → Project → Settings → Environment Variables)

Production values:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain.example` — **without** a trailing slash |
| `DATA_ADAPTER` | `supabase` |
| `DATA_MODE` | `live` |
| `NEXT_PUBLIC_SUPABASE_URL` | project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key (used only for RLS-limited reads) |
| `SUPABASE_SERVICE_ROLE_KEY` | service-role key — server-side only, never `NEXT_PUBLIC_` |
| `ADMIN_PASSWORD` | long random string |
| `ADMIN_COOKIE_SECRET` | `openssl rand -hex 32` |
| `POSTHOG_API_KEY` | optional |
| `STATS_*` | optional overrides (defaults are production-sane) |

Do **not** set `RATE_LIMIT_MULTIPLIER` in production.

## 3. Deploy

```bash
npm run verify          # typecheck, lint, unit/integration tests, production build
git push                # Vercel builds and deploys
```

Build notes:
- `next.config.ts` traces `public/fonts/*.ttf` into the share-card and OG routes
  (`outputFileTracingIncludes`). Without that the card falls back to a system font on
  serverless, so keep it if you rename or move the font files.
- `better-sqlite3` is listed in `serverExternalPackages`. In a Supabase deployment it is
  still in `dependencies`; if you want a smaller function bundle you can drop it, but the
  local adapter is part of the documented quickstart for contributors.

## 4. Post-deploy checks

1. `/` renders and the data-mode banner says "Live respondent data".
2. Take the quiz end to end; the result shows **no** community percentage until the sample
   floor is reached, and says so.
3. `GET /api/stats` returns `dataMode: "live"` and counts that grow as respondents complete.
4. `/results/<id>` carries `noindex`; the share card returns `image/png`.
5. `/admin` redirects to `/admin/login` without a password; wrong passwords are rejected.
6. Shared links use the production origin (a localhost link means `NEXT_PUBLIC_SITE_URL` is
   wrong).

## 5. Rate limiting and abuse

The limiter is in-process (`lib/rate-limit.ts`) and adequate for a single instance. On
Vercel, serverless instances do not share memory, so a per-IP limit is only approximately
enforced. Before real promotion:

- Move buckets to a shared store (Vercel KV, Upstash Redis, or Supabase with an expiry
  column) behind the same `rateLimit()` signature.
- Add a platform-level rule (Vercel Firewall / WAF) for `/api/*`.
- Keep the per-scope limits in `lib/api.ts` call sites as the source of truth.

## 6. Data operations

| Task | How |
| --- | --- |
| Recalculate community statistics | Admin console → "Recalculate"; the in-process cache is invalidated |
| Retire a question set | Ship a new `CORE_QUESTION_SET_VERSION`; old responses stop being eligible automatically |
| Remove a session on request | Delete the `quiz_sessions` row; responses cascade |
| Backups | Supabase point-in-time recovery; the dataset is small and append-mostly |
| Retention | Answers for the life of the question-set version, analytics 12 months (`docs/PRIVACY.md`) |

## 7. Analytics

First-party events are always written to `analytics_events`. If `POSTHOG_API_KEY` is set,
the same allow-listed events are forwarded server-side; there is no browser SDK, so nothing
to configure client-side and no cookie banner implication from PostHog. Tracked events:
landing view, quiz intro, quiz start/resume, question answered, completion, result view,
evidence opened, share attempt/intent/copy/download, challenge created/visit/complete,
methodology view.

## 8. Rollback

Vercel keeps immutable deployments: promote the previous one. If a schema change is
involved, migrations are additive-only by policy (new columns/tables; no destructive
rewrites in place), so a rollback does not strand data.

## 9. Preview deployments

Preview URLs get a distinct origin, which breaks absolute links built from
`NEXT_PUBLIC_SITE_URL` (share links, OG images). Set a preview-specific
`NEXT_PUBLIC_SITE_URL` or treat previews as UI-only environments and point them at a
staging database, never at production.
