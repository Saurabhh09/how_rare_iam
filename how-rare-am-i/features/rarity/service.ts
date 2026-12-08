import { cache } from "react";
import { connection } from "next/server";
import type { AnswerMap, DataMode } from "@/domain/models/answers";
import { CORE_QUESTION_SET_VERSION, CORE_QUESTION_IDS, QUESTION_BY_ID } from "@/domain/research/registry";
import { evaluateRarity } from "@/domain/rarity-engine/engine";
import type { CommunityInput } from "@/domain/rarity-engine/engine";
import type { RarityResult } from "@/domain/rarity-engine/types";
import { classifyBand, BAND_COPY } from "@/domain/rarity-engine/engine";
import { getRuntimeConfig } from "@/lib/config";
import { ensureStoreReady } from "@/lib/store";
import type { SessionRecord } from "@/lib/store/types";

/**
 * Community statistics are aggregated from `responses` joined to completed
 * sessions of the *same* question-set version and the *same* data origin.
 * Synthetic demo data can never be mixed into live statistics.
 */

interface CacheEntry {
  value: CommunityInput[];
  expiresAt: number;
}

const globalCache = globalThis as unknown as { __hraiCommunity?: Map<string, CacheEntry> };
const cacheStore = (globalCache.__hraiCommunity ??= new Map<string, CacheEntry>());
const TTL_MS = 30_000;

export async function getCommunitySnapshot(origin: DataMode, questionIds: string[] = CORE_QUESTION_IDS) {
  // Every consumer of these statistics is request-specific; never prerender them.
  await connection();
  const key = `${origin}:${CORE_QUESTION_SET_VERSION}:${questionIds.join(",")}`;
  const hit = cacheStore.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const store = await ensureStoreReady();
  const value = await store.getCommunity(questionIds, CORE_QUESTION_SET_VERSION, origin);
  cacheStore.set(key, { value, expiresAt: Date.now() + TTL_MS });
  return value;
}

export function invalidateCommunityCache(): void {
  cacheStore.clear();
}

export interface LoadedResult {
  session: SessionRecord;
  answers: AnswerMap;
  result: RarityResult;
}

/** Builds the rarity result for a completed session. Request-scoped memoised. */
export const loadResult = cache(async (publicId: string): Promise<LoadedResult | null> => {
  const store = await ensureStoreReady();
  const session = await store.getSessionByPublicId(publicId);
  if (!session || !session.completedAt) return null;

  const answerRecords = await store.getAnswers(session.id);
  const answers: AnswerMap = {};
  for (const record of answerRecords) {
    // A response recorded against an older question version is not comparable
    // with the current set and is dropped rather than silently reinterpreted.
    if (record.questionVersion !== 1) continue;
    answers[record.questionId] = record.value;
  }

  const config = getRuntimeConfig();
  const origin = session.dataOrigin;
  const community = await getCommunitySnapshot(origin);
  const combination = session.combinationKey
    ? await store.getCombination(session.combinationKey, session.questionSetVersion, origin)
    : null;

  const result = evaluateRarity({
    answers,
    community,
    combination,
    dataMode: origin,
    policy: config.samplePolicy,
    questionSetVersion: session.questionSetVersion,
    generatedAt: session.completedAt,
  });

  return { session, answers, result };
});

export interface PublicStats {
  dataMode: DataMode;
  questionSetVersion: string;
  completedResponses: number;
  traits: Array<{
    questionId: string;
    shortLabel: string;
    eligible: number;
    options: Array<{
      value: string;
      label: string;
      count: number;
      share: number | null;
      band: string;
      bandLabel: string;
    }>;
  }>;
}

/** Aggregate, non-personal statistics used by /methodology and the public API. */
export async function getPublicStats(): Promise<PublicStats> {
  const config = getRuntimeConfig();
  const store = await ensureStoreReady();
  const origin = config.dataMode;
  const [completed, community] = await Promise.all([
    store.countCompleted(CORE_QUESTION_SET_VERSION, origin),
    getCommunitySnapshot(origin),
  ]);

  return {
    dataMode: origin,
    questionSetVersion: CORE_QUESTION_SET_VERSION,
    completedResponses: completed,
    traits: community.map((row) => {
      const question = QUESTION_BY_ID.get(row.questionId);
      return {
        questionId: row.questionId,
        shortLabel: question?.shortLabel ?? row.questionId,
        eligible: row.eligible,
        options: question
          ? question.options.map((option) => {
              const count = row.counts[option.value] ?? 0;
              const share = row.eligible > 0 ? count / row.eligible : null;
              const band = classifyBand(share);
              return {
                value: option.value,
                label: option.label,
                count,
                share,
                band,
                bandLabel: BAND_COPY[band].label,
              };
            })
          : [],
      };
    }),
  };
}
