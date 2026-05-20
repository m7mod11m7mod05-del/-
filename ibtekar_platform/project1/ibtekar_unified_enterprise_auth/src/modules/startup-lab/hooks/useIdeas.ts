// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useIdeas.ts
//
// Hook that drives the full idea listing + submission + voting flow.
// Backed by ideaApiService (real MySQL calls).
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { ideaApiService, type IdeaFilters } from "../services/ideaApiService";
import type {
  IdeaWithMeta,
  CreateIdeaPayload,
  StartupStage,
  StartupSector,
} from "../types";

const DEFAULT_FILTERS: IdeaFilters = {
  stage: "all",
  sector: "all",
  search: "",
};

interface UseIdeasReturn {
  ideas: IdeaWithMeta[];
  loading: boolean;
  error: string | null;

  // Filters
  filters: IdeaFilters;
  setFilterStage: (stage: StartupStage | "all") => void;
  setFilterSector: (sector: StartupSector | "all") => void;
  setSearch: (q: string) => void;
  resetFilters: () => void;

  // Actions
  createIdea: (payload: CreateIdeaPayload) => Promise<IdeaWithMeta>;
  voteOnIdea: (ideaId: string) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useIdeas(userId?: string): UseIdeasReturn {
  const [ideas, setIdeas] = useState<IdeaWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<IdeaFilters>(DEFAULT_FILTERS);

  // ── Fetch ───────────────────────────────────────────────────────────────
  const fetchIdeas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ideaApiService.fetchIdeas(filters, userId);
      setIdeas(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load ideas.");
    } finally {
      setLoading(false);
    }
  }, [filters, userId]);

  useEffect(() => {
    fetchIdeas();
  }, [fetchIdeas]);

  // ── Create ──────────────────────────────────────────────────────────────
  const createIdea = useCallback(
    async (payload: CreateIdeaPayload): Promise<IdeaWithMeta> => {
      if (!userId) throw new Error("Must be logged in to submit an idea.");
      const row = await ideaApiService.createIdea(payload, userId);
      const enriched: IdeaWithMeta = {
        ...row,
        author_name: "You",
        comment_count: 0,
        has_voted: false,
      };
      setIdeas((prev) => [enriched, ...prev]);
      return enriched;
    },
    [userId]
  );

  // ── Vote ────────────────────────────────────────────────────────────────
  const voteOnIdea = useCallback(
    async (ideaId: string) => {
      if (!userId) return;

      // Optimistic update
      setIdeas((prev) =>
        prev.map((idea) => {
          if (idea.id !== ideaId) return idea;
          const willVote = !idea.has_voted;
          return {
            ...idea,
            has_voted: willVote,
            upvotes: willVote ? idea.upvotes + 1 : Math.max(idea.upvotes - 1, 0),
          };
        })
      );

      try {
        const result = await ideaApiService.voteOnIdea(ideaId, userId);
        // Reconcile with authoritative count from DB
        setIdeas((prev) =>
          prev.map((idea) =>
            idea.id === ideaId
              ? { ...idea, upvotes: result.upvotes, has_voted: result.has_voted }
              : idea
          )
        );
      } catch {
        // Rollback optimistic update on failure
        fetchIdeas();
      }
    },
    [userId, fetchIdeas]
  );

  // ── Filter setters ───────────────────────────────────────────────────────
  const setFilterStage = useCallback((stage: StartupStage | "all") => {
    setFilters((f) => ({ ...f, stage }));
  }, []);

  const setFilterSector = useCallback((sector: StartupSector | "all") => {
    setFilters((f) => ({ ...f, sector }));
  }, []);

  const setSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  return {
    ideas,
    loading,
    error,
    filters,
    setFilterStage,
    setFilterSector,
    setSearch,
    resetFilters,
    createIdea,
    voteOnIdea,
    refetch: fetchIdeas,
  };
}
