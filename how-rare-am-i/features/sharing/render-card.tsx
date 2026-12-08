import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { formatCount, formatPercent } from "@/domain/rarity-engine/statistics";
import type { RarityResult } from "@/domain/rarity-engine/types";

const WIDTH = 1200;
const HEIGHT = 630;

type OgFont = { name: string; data: Buffer; style: "normal"; weight: 400 | 600 };
let fontCache: OgFont[] | null = null;

async function loadFonts() {
  if (fontCache) return fontCache;
  try {
    // Static instances, not variable fonts: the OG renderer (satori) cannot
    // parse an fvar table. These were instanced from the variable originals
    // with fonttools — see public/fonts/README.md.
    const [display, body, bodyBold] = await Promise.all([
      readFile(join(process.cwd(), "public/fonts/fraunces-static-display.ttf")),
      readFile(join(process.cwd(), "public/fonts/inter-static-400.ttf")),
      readFile(join(process.cwd(), "public/fonts/inter-static-600.ttf")),
    ]);
    fontCache = [
      { name: "Fraunces", data: display, style: "normal" as const, weight: 400 as const },
      { name: "Inter", data: body, style: "normal" as const, weight: 400 as const },
      { name: "Inter", data: bodyBold, style: "normal" as const, weight: 600 as const },
    ];
    return fontCache;
  } catch {
    // Fall back to the renderer's built-in font rather than failing the share.
    return undefined;
  }
}

function statLine(result: RarityResult): { big: string; small: string } {
  const { combination } = result;
  if (combination.status === "insufficient") {
    return { big: "—", small: "sample too small to compare the exact pattern" };
  }
  if (combination.zeroMatch) {
    return {
      big: "0",
      small: `exact matches among ${formatCount(combination.eligible)} responses`,
    };
  }
  return {
    big: formatPercent(combination.share ?? 0, { digits: (combination.share ?? 0) < 0.01 ? 2 : 1 }),
    small: `${formatCount(combination.matching)} of ${formatCount(combination.eligible)} responses matched exactly`,
  };
}

export async function renderShareCard(options: {
  result: RarityResult;
  siteHost: string;
  includeTraits: boolean;
}) {
  const { result, siteHost, includeTraits } = options;
  const fonts = await loadFonts();
  const stat = statLine(result);
  const traits = includeTraits ? result.traits.slice(0, 4) : [];

  const headline =
    result.combination.status === "insufficient"
      ? "Among the first to answer this question set."
      : result.combination.zeroMatch
        ? "Nobody matched my exact pattern."
        : "Someone matched my exact pattern.";

  return new ImageResponse(
    (
      <div
        style={{
          width: WIDTH,
          height: HEIGHT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0a0912",
          color: "#f6f2e9",
          padding: "56px 64px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -180,
            right: -120,
            width: 620,
            height: 620,
            borderRadius: 999,
            background: "radial-gradient(circle, rgba(74,31,238,0.55) 0%, rgba(10,9,18,0) 68%)",
            display: "flex",
          }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: "#4a1fee", display: "flex" }} />
            <div
              style={{
                fontFamily: "Inter",
                fontSize: 18,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: "rgba(246,242,233,0.6)",
                display: "flex",
              }}
            >
              How Rare Am I?
            </div>
          </div>
          <div
            style={{
              fontFamily: "Inter",
              fontSize: 16,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: "rgba(246,242,233,0.4)",
              display: "flex",
            }}
          >
            {result.dataMode === "demo" ? "Synthetic demo data" : "Live sample"}
          </div>
        </div>

        <div style={{ display: "flex", gap: 48, alignItems: "flex-end", marginTop: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div
              style={{
                fontFamily: "Fraunces",
                fontSize: 62,
                lineHeight: 1.03,
                letterSpacing: -1.8,
                maxWidth: 660,
                display: "flex",
              }}
            >
              {headline}
            </div>
            <div
              style={{
                fontFamily: "Inter",
                fontSize: 21,
                lineHeight: 1.45,
                color: "rgba(246,242,233,0.62)",
                marginTop: 20,
                maxWidth: 620,
                display: "flex",
              }}
            >
              {result.summary.rarest
                ? `Rarest answer: ${result.summary.rarest.shortLabel} — ${formatPercent(result.summary.rarest.share, { digits: 1 })} of respondents.`
                : "Every figure traced to a published source."}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              borderLeft: "1px solid #2a2739",
              paddingLeft: 40,
              minWidth: 260,
            }}
          >
            <div style={{ fontFamily: "Fraunces", fontSize: 104, lineHeight: 1, display: "flex" }}>{stat.big}</div>
            <div
              style={{
                fontFamily: "Inter",
                fontSize: 17,
                lineHeight: 1.4,
                color: "rgba(246,242,233,0.55)",
                textAlign: "right",
                marginTop: 10,
                maxWidth: 240,
                display: "flex",
              }}
            >
              {stat.small}
            </div>
          </div>
        </div>

        {traits.length > 0 && (
          <div style={{ display: "flex", gap: 18, marginTop: 18, flexWrap: "wrap" }}>
            {traits.map((trait) => (
              <div
                key={trait.questionId}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  border: "1px solid #2a2739",
                  padding: "10px 14px",
                  minWidth: 200,
                }}
              >
                <div style={{ fontFamily: "Inter", fontSize: 13, color: "rgba(246,242,233,0.45)", display: "flex" }}>
                  {trait.shortLabel}
                </div>
                <div style={{ fontFamily: "Inter", fontSize: 16, marginTop: 4, display: "flex" }}>
                  {trait.answerLabel}
                </div>
              </div>
            ))}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #2a2739",
            paddingTop: 18,
          }}
        >
          <div style={{ fontFamily: "Inter", fontSize: 16, color: "rgba(246,242,233,0.45)", display: "flex" }}>
            Published research + observed sample, kept separate.
          </div>
          <div style={{ fontFamily: "Inter", fontSize: 17, color: "#b9a8ff", display: "flex" }}>{siteHost}</div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600",
      },
    },
  );
}
