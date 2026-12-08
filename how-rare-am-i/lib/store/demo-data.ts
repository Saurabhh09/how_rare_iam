import type { AnswerMap } from "@/domain/models/answers";
import { CORE_QUESTIONS, CORE_QUESTION_IDS } from "@/domain/research/registry";

/**
 * Deterministic SYNTHETIC dataset used to exercise the community and
 * combination paths before real responses exist.
 *
 * This is generated data. It is written to the database with
 * `data_origin = 'demo'`, is never pooled with live responses, and every screen
 * that shows it carries a "Synthetic demo dataset" label.
 *
 * The marginals deliberately simulate a self-selected curiosity audience (more
 * left-handed, more lucid dreamers, more self-reported synaesthesia than the
 * general population) because that is what a voluntary online quiz produces.
 */

const TOTAL_COMPLETED = 2400;
const TOTAL_PARTIAL = 260;
const DAYS_BACK = 74;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WEIGHTS: Record<string, Array<[string, number]>> = {
  "q-handedness": [
    ["right", 0.805],
    ["left", 0.13],
    ["mixed", 0.065],
  ],
  "q-lucid-dreaming": [
    ["never", 0.27],
    ["once_or_few", 0.355],
    ["monthly", 0.245],
    ["weekly", 0.13],
  ],
  "q-deja-vu": [
    ["never", 0.055],
    ["rarely", 0.205],
    ["occasionally", 0.435],
    ["often", 0.305],
  ],
  "q-sleep-paralysis": [
    ["never", 0.525],
    ["once", 0.185],
    ["several", 0.212],
    ["frequent", 0.078],
  ],
  "q-grapheme-colour": [
    ["no", 0.862],
    ["unsure", 0.096],
    ["yes", 0.042],
  ],
  "q-colour-vision": [
    ["no", 0.908],
    ["unsure", 0.062],
    ["diagnosed", 0.03],
  ],
};

function pick(random: () => number, weights: Array<[string, number]>): string {
  const r = random();
  let acc = 0;
  for (const [value, weight] of weights) {
    acc += weight;
    if (r <= acc) return value;
  }
  return weights[weights.length - 1][0];
}

function pad(n: number, width = 4): string {
  return String(n).padStart(width, "0");
}

export interface DemoSession {
  id: string;
  tokenHash: string;
  publicId: string;
  answers: AnswerMap;
  startedAt: string;
  completedAt: string | null;
  hasChallenge: boolean;
}

export function generateDemoDataset(): DemoSession[] {
  const random = mulberry32(20261205);
  const now = Date.now();
  const sessions: DemoSession[] = [];

  const makeAnswers = (count: number): AnswerMap => {
    const answers: AnswerMap = {};
    for (const question of CORE_QUESTIONS.slice(0, count)) {
      answers[question.id] = pick(random, WEIGHTS[question.id]);
    }
    return answers;
  };

  for (let i = 0; i < TOTAL_COMPLETED; i += 1) {
    const offsetDays = Math.floor(random() * DAYS_BACK);
    const start = new Date(now - offsetDays * 86_400_000 - Math.floor(random() * 3_600_000));
    const durationMs = 95_000 + Math.floor(random() * 190_000);
    sessions.push({
      id: `demo_s_${pad(i)}`,
      tokenHash: `demo_token_${pad(i)}`,
      publicId: `demo${pad(i, 6)}result`,
      answers: makeAnswers(CORE_QUESTION_IDS.length),
      startedAt: start.toISOString(),
      completedAt: new Date(start.getTime() + durationMs).toISOString(),
      hasChallenge: random() < 0.12,
    });
  }

  for (let i = 0; i < TOTAL_PARTIAL; i += 1) {
    const offsetDays = Math.floor(random() * DAYS_BACK);
    const start = new Date(now - offsetDays * 86_400_000 - Math.floor(random() * 3_600_000));
    const answered = 1 + Math.floor(random() * 4);
    sessions.push({
      id: `demo_p_${pad(i)}`,
      tokenHash: `demo_ptoken_${pad(i)}`,
      publicId: `demopartial${pad(i, 5)}`,
      answers: makeAnswers(answered),
      startedAt: start.toISOString(),
      completedAt: null,
      hasChallenge: false,
    });
  }

  return sessions;
}

/** Analytics events consistent with the synthetic sessions (admin dashboard only). */
export function generateDemoAnalytics(now = new Date()) {
  const random = mulberry32(77123);
  const events: Array<{ name: string; properties: Record<string, unknown> }> = [];
  const push = (name: string, times: number, properties: Record<string, unknown> = {}) => {
    for (let i = 0; i < times; i += 1) events.push({ name, properties });
  };
  void now;
  push("landing_view", 8470);
  push("quiz_intro_view", 5210);
  push("quiz_start", 3960);
  push("quiz_resume", 210);
  push("quiz_complete", TOTAL_COMPLETED);
  push("result_view", 3120);
  push("share_attempt", 486);
  push("share_intent", 402);
  push("challenge_created", 288);
  push("challenge_visit", 1290);
  push("challenge_complete", 344);
  // question-level drop-off
  push("question_answered", 0);
  return { events, dropoff: buildDropoff(random) };
}

function buildDropoff(random: () => number) {
  const base = TOTAL_PARTIAL + TOTAL_COMPLETED;
  return CORE_QUESTION_IDS.map((id, index) => ({
    questionId: id,
    reached: Math.round(base * (1 - index * 0.012 - random() * 0.01)),
  }));
}
