"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  clearAdminCookie,
  isAdmin,
  issueAdminCookie,
  verifyPassword,
  adminConfigured,
} from "@/lib/admin-auth";
import { ensureStoreReady } from "@/lib/store";
import { getRuntimeConfig } from "@/lib/config";
import { invalidateCommunityCache, getCommunitySnapshot } from "@/features/rarity/service";
import { CORE_QUESTION_IDS, CORE_QUESTION_SET_VERSION } from "@/domain/research/registry";
import { proportionEstimate } from "@/domain/rarity-engine/statistics";

export async function loginAction(formData: FormData): Promise<void> {
  const password = String(formData.get("password") ?? "");
  if (!adminConfigured()) {
    redirect("/admin/login?error=unconfigured");
  }
  if (!verifyPassword(password)) {
    redirect("/admin/login?error=invalid");
  }
  await issueAdminCookie();
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await clearAdminCookie();
  redirect("/admin/login");
}

async function guard() {
  if (!(await isAdmin())) redirect("/admin/login?error=unauthorised");
}

export async function toggleQuestionAction(formData: FormData): Promise<void> {
  await guard();
  const id = String(formData.get("questionId") ?? "");
  const activate = String(formData.get("activate") ?? "") === "true";
  if (!id) return;
  const store = await ensureStoreReady();
  await store.setQuestionActive(id, activate);
  invalidateCommunityCache();
  revalidatePath("/admin");
  revalidatePath("/quiz");
}

export async function addSourceAction(formData: FormData): Promise<void> {
  await guard();
  const store = await ensureStoreReady();
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 8) {
    redirect("/admin?error=source_title");
  }
  const id = `src-admin-${Date.now().toString(36)}`;
  await store.upsertSource({
    id,
    title,
    authors: String(formData.get("authors") ?? "").trim() || null,
    publicationYear: Number(formData.get("year")) || null,
    doi: String(formData.get("doi") ?? "").trim() || null,
    pmid: String(formData.get("pmid") ?? "").trim() || null,
    pmcid: null,
    journal: String(formData.get("journal") ?? "").trim() || null,
    sourceUrl: String(formData.get("url") ?? "").trim() || null,
    studyType: String(formData.get("studyType") ?? "Unclassified").trim(),
    notes: String(formData.get("notes") ?? "").trim(),
    verificationStatus: "unverified",
    createdBy: "admin",
  });
  revalidatePath("/admin");
}

export async function addCandidateQuestionAction(formData: FormData): Promise<void> {
  await guard();
  const store = await ensureStoreReady();
  const text = String(formData.get("questionText") ?? "").trim();
  if (text.length < 12) redirect("/admin?error=question_text");
  const id = `q-candidate-${Date.now().toString(36)}`;
  // Candidates are always created on HOLD: wording alone never authorises a
  // question, and a database row can never bypass the registry review.
  await store.insertCandidateQuestion({
    id,
    questionText: text,
    scientificDefinition: String(formData.get("definition") ?? "").trim(),
    category: String(formData.get("category") ?? "uncategorised"),
    evidenceGrade: String(formData.get("grade") ?? "C"),
    approvalStatus: "hold",
    active: false,
    notes: String(formData.get("notes") ?? "").trim(),
    createdBy: "admin",
  });
  revalidatePath("/admin");
}

export async function recalculateStatisticsAction(): Promise<void> {
  await guard();
  const store = await ensureStoreReady();
  const config = getRuntimeConfig();
  const community = await getCommunitySnapshot(config.dataMode, CORE_QUESTION_IDS);
  const calculatedAt = new Date().toISOString();
  const rows = community.flatMap((row) =>
    Object.entries(row.counts).map(([answerValue, count]) => {
      const estimate = proportionEstimate(count, row.eligible);
      return {
        questionId: row.questionId,
        answerValue,
        matching: count,
        eligible: row.eligible,
        observedPercentage: estimate.estimate,
        ciLower: estimate.lower,
        ciUpper: estimate.upper,
        dataVersion: CORE_QUESTION_SET_VERSION,
        calculatedAt,
      };
    }),
  );
  await store.writeStatsSnapshot(rows);
  revalidatePath("/admin");
  revalidatePath("/methodology");
}

export async function reseedDemoAction(): Promise<void> {
  await guard();
  const config = getRuntimeConfig();
  if (config.dataMode !== "demo") {
    redirect("/admin?error=not_demo");
  }
  const store = await ensureStoreReady();
  await store.resetDemoData();
  await store.seedDemoData();
  invalidateCommunityCache();
  revalidatePath("/admin");
  revalidatePath("/");
}
