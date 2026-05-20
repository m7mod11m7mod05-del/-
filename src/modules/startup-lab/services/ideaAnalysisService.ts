// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/services/ideaAnalysisService.ts
//
// Client-side wrapper for the ai-assistant edge function's analyze_idea action.
// Also handles reading persisted analysis rows from idea_analysis table.
// ─────────────────────────────────────────────────────────────────────────────

import { mysql } from "@/integrations/mysql/client";
import type { IdeaAnalysisResult, IdeaAnalysisRow } from "../types";

// ── Call edge function ─────────────────────────────────────────────────────

/**
 * Request AI analysis for an idea description.
 * Optionally pass idea_id to persist the result linked to an ideas row.
 *
 * The edge function:
 *   1. Upserts a `processing` row in idea_analysis (when idea_id provided)
 *   2. Calls the AI model
 *   3. Updates the row to `completed` with all scores + text fields
 *   4. Returns the structured result to this client
 */
export async function requestIdeaAnalysis(params: {
  idea_description: string;
  idea_id?: string;
}): Promise<IdeaAnalysisResult> {
  const {
    data: { session },
  } = await mysql.auth.getSession();

  if (!session?.access_token) {
    throw new Error("You must be signed in to analyse an idea.");
  }

  const { data, error } = await mysql.functions.invoke("ai-assistant", {
    body: {
      action: "analyze_idea",
      idea_description: params.idea_description,
      ...(params.idea_id ? { idea_id: params.idea_id } : {}),
    },
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  if (error) throw error;

  // The edge function returns a flat JSON object — validate key fields exist
  if (
    typeof data?.innovation_score !== "number" ||
    typeof data?.market_score !== "number" ||
    typeof data?.feasibility_score !== "number"
  ) {
    throw new Error(data?.error ?? "Unexpected response from analysis service.");
  }

  return data as IdeaAnalysisResult;
}

// ── Read persisted analysis row ────────────────────────────────────────────

/**
 * Fetch the stored analysis row for an idea from the idea_analysis table.
 * Returns null if no completed analysis exists yet.
 */
export async function fetchStoredAnalysis(
  ideaId: string
): Promise<IdeaAnalysisRow | null> {
  const { data, error } = await mysql
    .from("idea_analysis")
    .select("*")
    .eq("idea_id", ideaId)
    .eq("status", "completed")
    .single();

  if (error) return null;
  return data as IdeaAnalysisRow;
}

/**
 * Fetch analysis by its own primary key.
 */
export async function fetchAnalysisById(
  analysisId: string
): Promise<IdeaAnalysisRow | null> {
  const { data, error } = await mysql
    .from("idea_analysis")
    .select("*")
    .eq("id", analysisId)
    .single();

  if (error) return null;
  return data as IdeaAnalysisRow;
}
