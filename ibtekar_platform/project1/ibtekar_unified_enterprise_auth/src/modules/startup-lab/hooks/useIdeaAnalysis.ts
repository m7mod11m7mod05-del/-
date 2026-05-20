// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useIdeaAnalysis.ts
//
// Manages analysis request lifecycle:
//   idle → loading → result | error
//
// Also loads any previously stored analysis for a given idea_id on mount.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useCallback, useEffect } from "react";
import {
  requestIdeaAnalysis,
  fetchStoredAnalysis,
} from "../services/ideaAnalysisService";
import type { IdeaAnalysisResult } from "../types";

type AnalysisState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; result: IdeaAnalysisResult }
  | { status: "error"; message: string };

interface UseIdeaAnalysisReturn {
  state: AnalysisState;
  analyse: (description: string, ideaId?: string) => Promise<void>;
  reset: () => void;
}

/**
 * @param ideaId  When provided, the hook loads any stored analysis on mount
 *                and passes idea_id to the edge function for persistence.
 */
export function useIdeaAnalysis(ideaId?: string): UseIdeaAnalysisReturn {
  const [state, setState] = useState<AnalysisState>({ status: "idle" });

  // Load existing analysis if one is stored
  useEffect(() => {
    if (!ideaId) return;
    let cancelled = false;
    (async () => {
      const stored = await fetchStoredAnalysis(ideaId);
      if (cancelled || !stored) return;
      // Convert DB row → IdeaAnalysisResult shape
      const result: IdeaAnalysisResult = {
        analysis_id:          stored.id,
        idea_id:              stored.idea_id,
        innovation_score:     stored.innovation_score ?? 0,
        market_score:         stored.market_score ?? 0,
        feasibility_score:    stored.feasibility_score ?? 0,
        overall_score:        stored.overall_score ?? 0,
        risks:                stored.threats ?? [],
        opportunities:        stored.opportunities ?? [],
        strengths:            stored.strengths ?? [],
        weaknesses:           stored.weaknesses ?? [],
        market_size_estimate: stored.market_size_estimate ?? "",
        competitor_summary:   stored.competitor_summary ?? "",
        recommendation:       stored.recommendation ?? "",
      };
      setState({ status: "success", result });
    })();
    return () => { cancelled = true; };
  }, [ideaId]);

  const analyse = useCallback(
    async (description: string, id?: string) => {
      setState({ status: "loading" });
      try {
        const result = await requestIdeaAnalysis({
          idea_description: description,
          idea_id: id ?? ideaId,
        });
        setState({ status: "success", result });
      } catch (err: any) {
        setState({
          status: "error",
          message: err?.message || "Analysis failed. Please try again.",
        });
      }
    },
    [ideaId]
  );

  const reset = useCallback(() => setState({ status: "idle" }), []);

  return { state, analyse, reset };
}
