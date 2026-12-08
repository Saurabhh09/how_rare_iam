import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  addCandidateQuestionAction,
  addSourceAction,
  logoutAction,
  recalculateStatisticsAction,
  reseedDemoAction,
  toggleQuestionAction,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { EvidenceGradeBadge, MonoLabel, Pill } from "@/components/ui/primitives";
import { isAdmin, adminConfigured } from "@/lib/admin-auth";
import { ensureStoreReady } from "@/lib/store";
import { getRuntimeConfig } from "@/lib/config";
import { CORE_QUESTION_SET_VERSION } from "@/domain/research/registry";
import { formatCount, formatPercent, proportionEstimate } from "@/domain/rarity-engine/statistics";
import type { EvidenceGrade } from "@/domain/research/types";

// Per-request, private route: it must never be prerendered or cached at the CDN.
export const instant = false;

export const metadata: Metadata = {
  title: "Research console",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  await connection();
  if (!adminConfigured()) redirect("/admin/login?error=unconfigured");
  if (!(await isAdmin())) redirect("/admin/login?error=unauthorised");

  const config = getRuntimeConfig();
  const store = await ensureStoreReady();
  const origin = config.dataMode;

  const [questions, sources, analytics, community, completed] = await Promise.all([
    store.listQuestionRows(),
    store.listSources(),
    store.getAnalyticsSummary(origin),
    store.getCommunity([], CORE_QUESTION_SET_VERSION, origin),
    store.countCompleted(CORE_QUESTION_SET_VERSION, origin),
  ]);

  const allQuestions = await store.listQuestionRows();
  const communityRows = await store.getCommunity(
    allQuestions.filter((q) => q.inCoreSet).map((q) => q.id),
    CORE_QUESTION_SET_VERSION,
    origin,
  );
  void community;

  const completionRate =
    analytics.quizStarts > 0 ? analytics.quizCompletions / analytics.quizStarts : null;

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <MonoLabel>Research console</MonoLabel>
          <h1 className="mt-3 text-[2rem] leading-tight">Operations</h1>
          <p className="mt-2 max-w-xl text-[0.875rem] leading-relaxed text-ink-soft">
            Question activation, evidence records and statistics recalculation.
            Question wording and approval live in the typed registry; this console
            controls activation and audit records.
          </p>
        </div>
        <form action={logoutAction}>
          <Button variant="outline" size="sm" type="submit">
            Sign out
          </Button>
        </form>
      </div>

      {/* status */}
      <section className="mt-9 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Data mode", config.dataMode === "demo" ? "demo (synthetic)" : "live"],
          ["Adapter", config.dataAdapter],
          ["Completed responses", formatCount(completed)],
          ["Question set", CORE_QUESTION_SET_VERSION],
        ].map(([label, value]) => (
          <div key={label} className="bg-paper-raise p-4">
            <MonoLabel>{label}</MonoLabel>
            <p className="mt-2 font-mono text-[0.9375rem]">{value}</p>
          </div>
        ))}
      </section>

      {/* funnel */}
      <section className="mt-8">
        <h2 className="text-[1.15rem]">Funnel (current data origin)</h2>
        <div className="mt-3 grid gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {[
            ["Landing views", analytics.landingViews],
            ["Quiz starts", analytics.quizStarts],
            ["Completions", analytics.quizCompletions],
            ["Result views", analytics.resultViews],
            ["Share attempts", analytics.shareAttempts],
            ["Challenge visits", analytics.challengeVisits],
          ].map(([label, value]) => (
            <div key={String(label)} className="bg-paper p-4">
              <MonoLabel>{label}</MonoLabel>
              <p className="num mt-2 font-mono text-[1.1rem]">{formatCount(Number(value))}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[0.75rem] text-ink-mute">
          Visitor → completion:{" "}
          {completionRate === null ? "—" : `${(completionRate * 100).toFixed(1)}%`}. Targets are internal
          validation goals, not benchmarks.
        </p>
      </section>

      {/* question activation */}
      <section className="mt-10">
        <h2 className="text-[1.15rem]">Questions</h2>
        <p className="mt-1 text-[0.8125rem] text-ink-mute">
          Deactivating a question removes it from the served set immediately. The
          question-set version must be bumped before statistics are recomputed if
          wording changes.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[0.8125rem]">
            <thead>
              <tr className="border-b border-line-strong">
                {["Id", "Question", "Grade", "Approval", "Version", "Active", "Action"].map((h) => (
                  <th key={h} className="label-mono py-2 pr-4 font-normal text-ink-mute">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id} className="border-b border-line align-middle">
                  <td className="py-3 pr-4 font-mono text-[0.75rem] text-ink-mute">{question.id}</td>
                  <td className="max-w-[320px] py-3 pr-4 leading-snug">{question.questionText}</td>
                  <td className="py-3 pr-4">
                    <EvidenceGradeBadge grade={question.evidenceGrade as EvidenceGrade} />
                  </td>
                  <td className="py-3 pr-4">
                    <Pill tone={question.approvalStatus === "approved" ? "violet" : question.approvalStatus === "conditional" ? "cyan" : "amber"}>
                      {question.approvalStatus}
                    </Pill>
                  </td>
                  <td className="num py-3 pr-4 font-mono">{question.version}</td>
                  <td className="py-3 pr-4">{question.active ? "Yes" : "No"}</td>
                  <td className="py-3 pr-4">
                    <form action={toggleQuestionAction}>
                      <input type="hidden" name="questionId" value={question.id} />
                      <input type="hidden" name="activate" value={(!question.active).toString()} />
                      <Button size="sm" variant="outline" type="submit">
                        {question.active ? "Deactivate" : "Activate"}
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* community statistics */}
      <section className="mt-10">
        <h2 className="text-[1.15rem]">Community distributions</h2>
        <div className="mt-4 space-y-3">
          {communityRows.map((row) => (
            <div key={row.questionId} className="border border-line p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[0.75rem] text-ink-mute">{row.questionId}</span>
                <span className="num font-mono text-[0.75rem]">eligible {formatCount(row.eligible)}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                {Object.entries(row.counts).map(([value, count]) => {
                  const estimate = proportionEstimate(count, row.eligible);
                  return (
                    <span key={value} className="font-mono text-[0.75rem] text-ink-soft">
                      {value}: {count} ({formatPercent(estimate.estimate, { digits: 1 })} · CI{" "}
                      {formatPercent(estimate.lower, { digits: 1 })}–{formatPercent(estimate.upper, { digits: 1 })})
                    </span>
                  );
                })}
                {Object.keys(row.counts).length === 0 && (
                  <span className="text-[0.75rem] text-ink-mute">No responses yet.</span>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={recalculateStatisticsAction}>
            <Button size="sm" type="submit">
              Recalculate statistics snapshot
            </Button>
          </form>
          <form action={reseedDemoAction}>
            <Button size="sm" variant="outline" type="submit">
              Reset & reseed demo data
            </Button>
          </form>
        </div>
      </section>

      {/* sources */}
      <section className="mt-10">
        <h2 className="text-[1.15rem]">Research sources</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {sources.map((source) => (
            <li key={source.id} className="py-3 text-[0.8125rem]">
              <p className="leading-snug">{source.title}</p>
              <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-[0.6875rem] text-ink-mute">
                <span>{source.id}</span>
                {source.doi && <span>doi:{source.doi}</span>}
                {source.pmid && <span>PMID {source.pmid}</span>}
                <span>{source.verificationStatus}</span>
                <span>by {source.createdBy}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* add forms */}
      <section className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="text-[1.15rem]">Add a research source</h2>
          <form action={addSourceAction} className="mt-4 space-y-3">
            {[
              ["title", "Title (required)", "text", true],
              ["authors", "Authors", "text", false],
              ["journal", "Journal", "text", false],
              ["year", "Publication year", "number", false],
              ["doi", "DOI", "text", false],
              ["pmid", "PMID", "text", false],
              ["url", "Stable URL", "url", false],
              ["studyType", "Study type", "text", false],
            ].map(([name, label, type, required]) => (
              <label key={String(name)} className="block">
                <span className="label-mono text-ink-mute">{label}</span>
                <input
                  name={String(name)}
                  type={String(type)}
                  required={Boolean(required)}
                  className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
                />
              </label>
            ))}
            <label className="block">
              <span className="label-mono text-ink-mute">Notes</span>
              <textarea
                name="notes"
                rows={2}
                className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
              />
            </label>
            <Button size="sm" type="submit">
              Save source
            </Button>
          </form>
        </div>

        <div>
          <h2 className="text-[1.15rem]">Add a candidate question</h2>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-mute">
            Candidates are always created on <strong>hold</strong>. A database row
            cannot approve a question — approval requires a registry change with a
            code review and a version bump.
          </p>
          <form action={addCandidateQuestionAction} className="mt-4 space-y-3">
            <label className="block">
              <span className="label-mono text-ink-mute">Question text</span>
              <textarea
                name="questionText"
                rows={2}
                required
                className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
              />
            </label>
            <label className="block">
              <span className="label-mono text-ink-mute">Operational definition</span>
              <textarea
                name="definition"
                rows={2}
                className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="label-mono text-ink-mute">Category</span>
                <input
                  name="category"
                  className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
                />
              </label>
              <label className="block">
                <span className="label-mono text-ink-mute">Grade (C or D)</span>
                <select
                  name="grade"
                  className="mt-1 w-full border border-line bg-paper-raise px-3 py-2 text-[0.8125rem] outline-none focus:border-violet"
                >
                  <option value="C">C — hold</option>
                  <option value="D">D — reject</option>
                </select>
              </label>
            </div>
            <Button size="sm" type="submit">
              Save candidate
            </Button>
          </form>
        </div>
      </section>
    </div>
  );
}
