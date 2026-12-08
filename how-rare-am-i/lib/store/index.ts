import { getRuntimeConfig } from "@/lib/config";
import { CORE_QUESTIONS } from "@/domain/research/registry";
import type { Question } from "@/domain/research/types";
import { SqliteStore } from "./sqlite";
import { SupabaseStore } from "./supabase";
import type { DataStore } from "./types";

/**
 * One store instance per server process. SQLite is opened once and reused; the
 * Supabase client is stateless and cheap. In development the instance is pinned
 * to `globalThis` so hot reloads do not open a new SQLite handle per edit.
 */
const globalForStore = globalThis as unknown as {
  __hraiStore?: DataStore;
  __hraiSeeding?: Promise<void>;
};

export function getStore(): DataStore {
  if (globalForStore.__hraiStore) return globalForStore.__hraiStore;
  const config = getRuntimeConfig();
  const store: DataStore =
    config.dataAdapter === "supabase" ? new SupabaseStore() : new SqliteStore();
  globalForStore.__hraiStore = store;
  return store;
}

/**
 * Guarantees a usable dataset. In `demo` mode the synthetic dataset is created
 * once if the database is empty, so a fresh clone behaves like a populated
 * product while every affected surface stays labelled as synthetic.
 */
export async function ensureStoreReady(): Promise<DataStore> {
  const store = getStore();
  const config = getRuntimeConfig();
  if (config.dataMode !== "demo") return store;

  if (!globalForStore.__hraiSeeding) {
    globalForStore.__hraiSeeding = (async () => {
      const completed = await store.countCompleted("core-2026.1", "demo");
      if (completed === 0) await store.seedDemoData();
    })().catch((error) => {
      console.error("[store] demo seed failed", error);
    });
  }
  await globalForStore.__hraiSeeding;
  return store;
}

/**
 * Core questions actually served, after the admin activation override.
 * Deactivating a question immediately removes it from the comparable set, so the
 * question-set version guard in the statistics layer rejects mixed cohorts.
 */
export async function getActiveCoreQuestions(): Promise<Question[]> {
  const store = await ensureStoreReady();
  const overrides = await store
    .getQuestionOverrides()
    .catch((): Record<string, boolean> => ({}));
  return CORE_QUESTIONS.filter((q) => overrides[q.id] ?? true);
}

export type { DataStore };
