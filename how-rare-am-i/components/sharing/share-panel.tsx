"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MonoLabel, Pill } from "@/components/ui/primitives";
import { track } from "@/components/analytics/analytics-provider";

/**
 * Share controls.
 *
 * Privacy default: the card shows the combination result only — no individual
 * answers unless the user explicitly opts in. The share URL is the result page
 * itself, which is reachable only by someone who has the 16-character id.
 */
export function SharePanel({
  publicId,
  siteUrl,
  shareText,
}: {
  publicId: string;
  siteUrl: string;
  shareText: string;
}) {
  const [includeTraits, setIncludeTraits] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const resultUrl = `${siteUrl}/results/${publicId}`;
  const cardUrl = `/results/${publicId}/share-card?traits=${includeTraits ? "1" : "0"}`;

  const copy = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(message);
      track("share_copy", { kind: message });
      window.setTimeout(() => setStatus(null), 2600);
    } catch {
      setStatus("Copy failed — select the link manually.");
    }
  };

  const nativeShare = async () => {
    track("share_attempt", { surface: "results" });
    const payload = {
      title: "How Rare Am I?",
      text: shareText,
      url: resultUrl,
    };
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share(payload);
        track("share_intent", { method: "web_share" });
        return;
      } catch {
        /* user cancelled or unsupported — fall through to copy */
      }
    }
    void copy(resultUrl, "Link copied");
  };

  const createChallenge = async () => {
    setCreating(true);
    try {
      const response = await fetch("/api/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error("failed");
      const data = (await response.json()) as { url: string };
      setChallengeUrl(data.url);
      track("share_intent", { method: "challenge_link" });
    } catch {
      setStatus("Could not create a challenge link right now.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid gap-px border border-line bg-line lg:grid-cols-[1.05fr_0.95fr]">
      {/* card preview */}
      <div className="bg-paper-raise p-6 sm:p-8">
        <div className="flex items-baseline justify-between">
          <MonoLabel>Share card</MonoLabel>
          <span className="label-mono text-ink-mute">1200 × 630</span>
        </div>
        <div className="mt-4 overflow-hidden border border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cardUrl}
            alt="Preview of your shareable result card"
            width={1200}
            height={630}
            loading="lazy"
            decoding="async"
            className="h-auto w-full"
          />
        </div>

        <label className="mt-5 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={includeTraits}
            onChange={(event) => setIncludeTraits(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-violet)]"
          />
          <span className="text-[0.8125rem] leading-relaxed text-ink-soft">
            Include my individual answers on the card
            <span className="mt-1 block text-[0.75rem] text-ink-mute">
              Off by default. When off, the card shows only the combination
              result, never your specific answers.
            </span>
          </span>
        </label>
      </div>

      {/* actions */}
      <div className="bg-paper p-6 sm:p-8">
        <MonoLabel>Share</MonoLabel>
        <p className="mt-3 text-[0.875rem] leading-relaxed text-ink-soft">
          {shareText}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={nativeShare}>
            Share result
            <span aria-hidden>↗</span>
          </Button>
          <Button variant="outline" onClick={() => copy(resultUrl, "Link copied")}>
            Copy link
          </Button>
          <a
            href={`${cardUrl}&download=1`}
            download={`how-rare-am-i-${publicId}.png`}
            onClick={() => track("share_download", { surface: "results" })}
            className="inline-flex h-11 items-center border border-line-strong px-5 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper"
          >
            Download image
          </a>
        </div>

        <div className="mt-7 border-t border-line pt-5">
          <MonoLabel>Challenge a friend</MonoLabel>
          <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-mute">
            A challenge link opens the same question set and compares your exact
            answers with theirs — but only once they have completed it. No
            invented friend statistics.
          </p>

          {challengeUrl ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate border border-line bg-paper-raise px-3 py-2 font-mono text-[0.75rem]">
                {challengeUrl}
              </code>
              <Button size="sm" variant="outline" onClick={() => copy(challengeUrl, "Challenge link copied")}>
                Copy
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="outline" className="mt-3" onClick={createChallenge} disabled={creating}>
              {creating ? "Creating…" : "Create challenge link"}
            </Button>
          )}
        </div>

        {status && (
          <Pill tone="violet" className="mt-5">
            {status}
          </Pill>
        )}
      </div>
    </div>
  );
}
