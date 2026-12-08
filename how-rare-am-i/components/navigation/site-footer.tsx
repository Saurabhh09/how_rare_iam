import Link from "next/link";
import { CORE_QUESTIONS } from "@/domain/research/registry";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-paper-deep/60">
      <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8">
        <div className="grid gap-10 sm:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-display text-[1.35rem] leading-tight">
              Discover the unusual.
              <br />
              Understand the evidence.
            </p>
            <p className="mt-4 max-w-xs text-[0.8125rem] leading-relaxed text-ink-soft">
              A research-backed curiosity experience. Every published figure is
              cited, and every community figure states its sample.
            </p>
          </div>

          <nav aria-label="Product" className="flex flex-col gap-2.5">
            <span className="label-mono mb-1 text-ink-mute">Product</span>
            {[
              { href: "/quiz", label: "Take the quiz" },
              { href: "/methodology", label: "Methodology" },
              { href: "/about", label: "About" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="text-[0.875rem] text-ink-soft hover:text-violet">
                {l.label}
              </Link>
            ))}
          </nav>

          <nav aria-label="Research" className="flex flex-col gap-2.5">
            <span className="label-mono mb-1 text-ink-mute">Research</span>
            <Link href="/methodology#sources" className="text-[0.875rem] text-ink-soft hover:text-violet">
              Source list
            </Link>
            <Link href="/methodology#limits" className="text-[0.875rem] text-ink-soft hover:text-violet">
              Limitations
            </Link>
            <Link href="/privacy" className="text-[0.875rem] text-ink-soft hover:text-violet">
              Privacy
            </Link>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[0.75rem] text-ink-mute sm:flex-row sm:items-center sm:justify-between">
          <p>
            {CORE_QUESTIONS.length} approved core questions · question set core-2026.1 · no registration required
          </p>
          <p className="max-w-md sm:text-right">
            Not a medical or psychological assessment. Percentages describe the
            populations named beside them.
          </p>
        </div>
      </div>
    </footer>
  );
}
