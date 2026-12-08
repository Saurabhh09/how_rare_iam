import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { MonoLabel } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto max-w-[820px] px-5 py-20 sm:px-8 sm:py-28">
      <MonoLabel>404 · nothing at this address</MonoLabel>
      <h1 className="mt-5 font-display text-[clamp(2.2rem,6vw,3.6rem)] leading-[0.98] tracking-[-0.02em]">
        This page isn&rsquo;t here.
      </h1>
      <p className="mt-5 max-w-lg text-[1rem] leading-relaxed text-ink-soft">
        Result and challenge links are private-by-link, and they stop working if
        the link was mistyped, the session was deleted, or it was created on a
        dataset version that no longer exists. Nothing was recorded from this
        visit.
      </p>
      <div className="mt-9 flex flex-wrap items-center gap-4">
        <ButtonLink href="/quiz" size="lg">
          Take the quiz
          <span aria-hidden>→</span>
        </ButtonLink>
        <Link
          href="/"
          className="label-mono border-b border-line pb-1 text-ink-mute hover:text-violet"
        >
          Back to the start
        </Link>
        <Link
          href="/methodology"
          className="label-mono border-b border-line pb-1 text-ink-mute hover:text-violet"
        >
          How the numbers work
        </Link>
      </div>
    </main>
  );
}
