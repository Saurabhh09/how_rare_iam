# Fonts

Self-hosted so the app makes no third-party font requests at runtime.

| File | Used by | Format |
| --- | --- | --- |
| `fraunces-latin-var.woff2` | `next/font/local` → `--font-fraunces` (display face) | variable, Latin subset |
| `inter-latin-var.woff2` | `next/font/local` → `--font-inter` (body) | variable, Latin subset |
| `plexmono-latin-400.woff2` | `next/font/local` → `--font-mono` (labels, numerals) | static, 400 |
| `fraunces-display.ttf`, `inter-body.ttf` | source TTFs kept for regeneration | static instances |
| `fraunces-static-display.ttf`, `inter-static-400.ttf`, `inter-static-600.ttf` | `features/sharing/render-card.tsx` (share card + OG image) | static TTFs |

## Licences

All three families are published under the SIL Open Font License 1.1:

- **Fraunces** — Undercase Type (Phaedra Charles, Flavia Zimbardi)
- **Inter** — Rasmus Andersson
- **IBM Plex Mono** — IBM

The OFL permits bundling and self-hosting. Keep this notice with the font files.

## Why the share card uses separate static TTFs

The card renderer (`next/og` / Satori) cannot parse variable fonts — it throws
`parseFvarAxis` on them — and the `next/og` entry point does not resolve outside the
bundler. The renderer therefore reads static TTFs from disk with `fs.readFile` and caches
them (`fontCache: OgFont[]`).

Consequence for deployment: `next.config.ts` must trace those files into the serverless
bundle, which it does:

```ts
outputFileTracingIncludes: {
  "/results/[id]/share-card": ["./public/fonts/*.ttf"],
  "/results/[id]/opengraph-image": ["./public/fonts/*.ttf"],
}
```

Without it the card silently falls back to a system font in production.

## Regenerating the static instances

From the variable TTFs, with `fontTools` installed (`pip install fonttools`):

```bash
# Display face at its optical-size default, weight 500
fonttools varLib.instancer fraunces-display.ttf opsz=72 wght=500 \
  --output fraunces-static-display.ttf

# Body weights
fonttools varLib.instancer inter-body.ttf wght=400 --output inter-static-400.ttf
fonttools varLib.instancer inter-body.ttf wght=600 --output inter-static-600.ttf
```

Then re-check the share card renders with the intended face
(`/results/<id>/share-card`) — a silent fallback is the failure mode to watch for.

## When adding a font

1. Prefer a Latin-subset `woff2` for the browser (small, and `next/font/local` handles
   preloading and `font-display`).
2. If the card renderer needs it, also produce a **static** TTF — never point Satori at a
   variable font.
3. Update the trace glob in `next.config.ts` only if the file names or directories change.
