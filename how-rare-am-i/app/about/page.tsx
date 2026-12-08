import type { Metadata } from "next";
import Link from "next/link";
import { MonoLabel, Pill } from "@/components/ui/primitives";
import { CORE_QUESTIONS, HELD_QUESTIONS, RESEARCH_SOURCES } from "@/domain/research/registry";

export const metadata: Metadata = {
  title: "About",
  description:
    "What How Rare Am I? is, the principles it is built on, and an honest account of what is finished and what is not.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[920px] px-5 py-14 sm:px-8 sm:py-20">
      <header>
        <MonoLabel>About</MonoLabel>
        <h1 className="mt-5 text-[clamp(2.2rem,5vw,3.4rem)] leading-[0.98]">
          A curiosity experience that refuses to make things up.
        </h1>
        <p className="mt-6 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-soft">
          Most rarity quizzes invent their percentages. This one does not. Every
          published figure is cited, every community figure states its sample,
          and when the data cannot support a claim the interface says so instead
          of filling the space with a number.
        </p>
      </header>

      <section className="mt-14">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">The premise</h2>
        <div className="prose-editorial mt-4 max-w-2xl">
          <p>
            Any single trait you have is probably unremarkable. Left-handedness,
            lucid dreaming, déjà vu — each has a base rate that makes most people
            typical on that axis.
          </p>
          <p>
            But people are not independent random variables. A combination of six
            ordinary answers can still be rare, and the only honest way to say so
            is to count how many completed responses actually match. That is what
            this product does — and when the sample is too small to count, it
            reports the gap.
          </p>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">Non-negotiable principles</h2>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {[
            ["Reality before entertainment", "A claim only exists if a traceable source supports it."],
            ["No fabricated statistics", "No invented percentages, intervals, ranks or percentiles. Ever."],
            ["Explain the evidence", "Every number can be expanded to its source, population and limitation."],
            ["Separate research from community", "Published prevalence and observed answers are stored, labelled and displayed separately."],
            ["No false precision", "If the sample cannot support a number, the number is withheld."],
            ["No diagnosis", "Screening answers are labelled as screening. Nothing here identifies a condition."],
          ].map(([title, body], index) => (
            <li key={title} className="grid gap-2 py-5 sm:grid-cols-[3rem_1fr] sm:gap-6">
              <span className="font-mono text-[0.75rem] text-violet">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="text-[1.0625rem]">{title}</h3>
                <p className="mt-1.5 text-[0.875rem] leading-relaxed text-ink-soft">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">Where the numbers come from</h2>
        <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-ink-soft">
          {CORE_QUESTIONS.length} approved core questions, supported by{" "}
          {RESEARCH_SOURCES.length} sources — systematic reviews, meta-analyses
          and validation studies. {HELD_QUESTIONS.length} further candidate is
          held in the registry but never served, because the evidence cannot
          support a question yet.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Pill tone="violet">Grade A · {CORE_QUESTIONS.filter((q) => q.evidenceGrade === "A").length}</Pill>
          <Pill tone="cyan">Grade B · {CORE_QUESTIONS.filter((q) => q.evidenceGrade === "B").length}</Pill>
          <Pill tone="amber">Held · {HELD_QUESTIONS.length}</Pill>
        </div>
        <Link href="/methodology#sources" className="mt-6 inline-block text-[0.875rem] text-violet underline underline-offset-2">
          Read the full source list
        </Link>
      </section>

      <section id="status" className="mt-14 scroll-mt-24">
        <h2 className="text-[clamp(1.6rem,3vw,2.4rem)]">Development status</h2>
        <div className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2">
          {[
            ["Working", "Landing experience, quiz engine with autosave and restore, rarity engine with tests, results and evidence panels, share cards, challenge links, admin research console, SQLite and Supabase adapters."],
            ["Requires configuration", "Supabase credentials for the Postgres adapter; ADMIN_PASSWORD for the research console; a PostHog key if third-party analytics are wanted."],
            ["Not implemented", "Interactive consistency test for synaesthesia; controlled tone test for absolute pitch (deliberately blocked); multi-instance rate limiting."],
            ["Not claimed", "Population representativeness, clinical validity, or any global percentile."],
          ].map(([title, body]) => (
            <div key={title} className="bg-paper p-5">
              <h3 className="text-[0.9375rem]">{title}</h3>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-soft">{body}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[0.8125rem] leading-relaxed text-ink-mute">
          The repository carries a detailed{" "}
          <span className="font-mono">docs/DEVELOPMENT_STATUS.md</span> that
          distinguishes completed, partial, tested and untested work.
        </p>
      </section>

      <section className="mt-14 border-t border-line pt-8">
        <h2 className="text-[1.25rem]">Contact</h2>
        <p className="mt-2 max-w-2xl text-[0.875rem] leading-relaxed text-ink-soft">
          Data questions, corrections to a citation, or a request to remove your
          response: use the contact address published in the repository
          documentation. This product is independent and is not affiliated with
          any cited researcher or journal.
        </p>
        <Link href="/privacy" className="mt-4 inline-block text-[0.875rem] text-violet underline underline-offset-2">
          Privacy notice
        </Link>
      </section>
    </div>
  );
}
