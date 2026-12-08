import type { Metadata } from "next";
import Link from "next/link";
import { MonoLabel } from "@/components/ui/primitives";
import { getRuntimeConfig } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What How Rare Am I? stores, why, for how long, and what it never collects.",
};

export default function PrivacyPage() {
  const config = getRuntimeConfig();

  return (
    <div className="mx-auto max-w-[820px] px-5 py-14 sm:px-8 sm:py-20">
      <header>
        <MonoLabel>Privacy notice · consent-2026.1</MonoLabel>
        <h1 className="mt-5 text-[clamp(2rem,4.6vw,3rem)] leading-[1]">
          We collect six answers and almost nothing else.
        </h1>
      </header>

      <div className="prose-editorial mt-8">
        <h2>What we store</h2>
        <ul>
          <li><strong>Your six answers</strong> to the current question set, linked to an anonymous session record.</li>
          <li><strong>A random session token</strong>, hashed with SHA-256 before storage. The raw token exists only in your browser cookie.</li>
          <li><strong>A completion timestamp</strong> and the question-set version, so statistics can be versioned correctly.</li>
          <li><strong>Coarse event counts</strong> (for example “quiz started”, “result viewed”) stored without any identifier beyond the session id.</li>
        </ul>

        <h2>What we do not collect</h2>
        <ul>
          <li>No name, email address or account. Registration is not required and does not exist.</li>
          <li>No IP addresses are stored. An IP is used in memory as a rate-limit bucket key and is never written to a database or to an event record.</li>
          <li>No device fingerprinting, advertising identifiers or third-party tracking pixels.</li>
          <li>No medical information. The questions are population-level characteristics, not clinical data.</li>
        </ul>

        <h2>Cookies</h2>
        <p>
          One cookie, <span className="font-mono text-[0.9em]">hrai_sid</span>,
          set by the server as <span className="font-mono text-[0.9em]">httpOnly</span> and{" "}
          <span className="font-mono text-[0.9em]">SameSite=Lax</span>. It exists
          to save your progress and to attach your result to you. It expires
          after 30 days. There are no analytics cookies — the analytics endpoint
          does not set any.
        </p>

        <h2>Why we can ask you to take part</h2>
        <p>
          You give consent explicitly on the quiz intro screen before any answer
          is stored. The legal basis is consent. You can leave at any time;
          incomplete sessions are excluded from all statistics.
        </p>

        <h2>How your answers are used</h2>
        <p>
          Answers are aggregated into counts of the form “N respondents chose
          answer X”. Only aggregates are used in results pages, share cards and
          published statistics. Individual responses are never sold, licensed or
          shared with third parties.
        </p>

        <h2>Result links</h2>
        <p>
          Your result lives at a URL containing a random 16-character id. Anyone
          holding that link can view the result, which is what makes sharing
          possible. The id cannot be guessed or enumerated. Share cards show the
          combination summary only — individual answers are omitted unless you
          switch them on. Result pages are marked{" "}
          <span className="font-mono text-[0.9em]">noindex</span> so they never
          appear in search engines.
        </p>

        <h2>Retention</h2>
        <p>
          Responses are retained for as long as they are needed to calculate
          community statistics for the question-set version they belong to.
          Analytics events are retained for 12 months. When a question set is
          retired its responses stop contributing to any live statistic.
        </p>

        <h2>Third parties</h2>
        <p>
          Hosting (Vercel) and database (Supabase) providers process data on our
          behalf. If an analytics key is configured, aggregate event names are
          forwarded to PostHog server-side; no PostHog SDK runs in your browser
          and no identifier beyond the anonymous session id is sent.{" "}
          {config.analytics.posthogKey
            ? "Third-party analytics forwarding is currently enabled for this deployment."
            : "Third-party analytics forwarding is currently disabled for this deployment."}
        </p>

        <h2>Your requests</h2>
        <p>
          You can request deletion of the responses associated with your session.
          Because we hold no identifying information, you will need to provide
          the result link or the session cookie value so the record can be
          located. Requests are handled through the contact address published in
          the repository documentation.
        </p>

        <h2>Children</h2>
        <p>
          The quiz is intended for people aged 16 and over. It is not directed at
          children and we do not knowingly collect responses from them.
        </p>

        <h2>Not a medical service</h2>
        <p>
          This site does not provide medical or psychological advice, diagnosis
          or treatment. Several questions reference clinical constructs; the
          answers are self-report only and cannot identify a condition.
        </p>
      </div>

      <p className="mt-10 border-t border-line pt-5 text-[0.8125rem] text-ink-mute">
        Read the{" "}
        <Link href="/methodology" className="text-violet underline underline-offset-2">
          methodology
        </Link>{" "}
        for how the statistics are produced, including the minimum-sample policy.
      </p>
    </div>
  );
}
