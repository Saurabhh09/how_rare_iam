# How Rare Am I?

An evidence-first rarity quiz. Answer a short, fixed set of questions and see how your
answers compare with **published population research** and with **actual responses to
this quiz** — with every number traceable to its source, or explicitly marked as not
available.

> **The product rule:** never show a number we cannot defend.
> No fabricated percentages, no invented confidence intervals, no made-up global
> percentile, no multiplying individual prevalences into a fake "rarity score", and no
> fake AI analysis. When the evidence does not exist, the interface says so.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # optional: everything works with the defaults
npm run dev                    # http://localhost:3000
```

With no credentials the app runs on a local SQLite database at `.data/hrai.db` and a
**clearly labelled synthetic demo dataset** (2,400 generated respondents, tagged
`data_origin = 'demo'`). Published research figures are real and cited; community
figures on a fresh clone are labelled synthetic wherever they appear. Real deployments
set `DATA_MODE=live` and a real database (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

```bash
npm run seed:demo              # (re)create the synthetic dataset
npm run seed:demo -- --reset   # delete the local DB first — destructive
```

## Verification

```bash
npm run typecheck   # tsc --noEmit, strict
npm run lint        # eslint, zero warnings
npm run test        # vitest — 61 unit/integration tests
npm run build       # production build (18 routes)
npm run verify      # all of the above in sequence
npm run test:e2e    # Playwright — 24 journey tests (desktop + mobile), needs a build
```

The Playwright suite drives a real browser through the whole product: consent gating,
the six-question quiz, reload/restore, idempotent completion, the evidence trail, share
card and OG metadata, a two-person challenge comparison, 404 handling, unauthenticated
API rejection, admin protection and the "no personal data in /api/stats" check. It
runs against a production build: `npm run build && npm start`, then
`PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e`.

---

## What is in the product

| Route | Purpose |
| --- | --- |
| `/` | Landing — "How rare are you, really?", the cited prevalence strip, CTA "Discover my rarity" |
| `/quiz` | Consent → one question at a time, keyboard operable, autosaved, resumable |
| `/results/[id]` | Main reveal, per-trait detail with sources and limitations, share panel (`noindex`) |
| `/results/[id]/share-card` | Generated PNG share card (also used for Open Graph) |
| `/challenge/[token]` | A friend's challenge link, with version-compatibility handling |
| `/methodology` | Research methodology, statistical methods, full source list, limitations |
| `/about`, `/privacy` | Product intent and the privacy notice (also linked from consent) |
| `/admin` | Protected research console: sources, questions, evidence, approvals, data quality |

Six core questions are served (`core-2026.1`): writing hand, lucid dreaming, déjà vu,
sleep paralysis, grapheme→colour synesthesia (screening only) and colour vision
deficiency. Absolute pitch is **held** in the registry and never asked — no
gold-standard phenotype exists to support a yes/no claim (see
[docs/RESEARCH_METHODOLOGY.md](docs/RESEARCH_METHODOLOGY.md)).

## Stack

Next.js 16.5 (App Router, Cache Components, Turbopack) · React 19.3 · TypeScript 5
strict · Tailwind CSS 4 · Motion for React 15 · Zod 4 · better-sqlite3 12 (dev) or
Supabase/Postgres (production) · Vitest 4 · Playwright 1.65.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, data flow, rendering strategy, where the honesty rules are enforced |
| [docs/RESEARCH_METHODOLOGY.md](docs/RESEARCH_METHODOLOGY.md) | The question registry, grading A–D, approval rules, per-question evidence and limitations, recorded gaps |
| [docs/STATISTICAL_METHODS.md](docs/STATISTICAL_METHODS.md) | Percentages, Wilson intervals, zero-match handling, minimum samples, combination logic, cohort separation |
| [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) | Every table, column and constraint; RLS model |
| [docs/PRIVACY.md](docs/PRIVACY.md) | What is collected, what is deliberately not, retention, consent |
| [docs/ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) | Every environment variable, Supabase setup, admin access |
| [docs/TESTING.md](docs/TESTING.md) | What the unit, integration and E2E suites cover, and what is still untested |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel + Supabase deployment, analytics, rate-limit hardening |
| [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) | Honest per-feature status: completed / partial / not implemented / requires external config |

## Licence and data etiquette

The code is a self-contained product implementation. Published figures are quoted from
the cited sources with their populations, sample sizes and limitations attached — if
you reuse them, keep the citations and the limitations with them.
