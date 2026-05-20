// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useStartupLab.ts
// Main data hook for the Startup Lab module.
// Encapsulates all state, filtering, and service calls.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { startupLabService } from "../services/startupLabService";
import type {
  StartupIdea,
  LabResource,
  MilestoneItem,
  StartupLabFilters,
  StartupStage,
  StartupSector,
} from "../types";

interface UseStartupLabReturn {
  // Ideas
  ideas: StartupIdea[];
  ideasLoading: boolean;
  filters: StartupLabFilters;
  setFilterStage: (stage: StartupStage | "all") => void;
  setFilterSector: (sector: StartupSector | "all") => void;
  setSearch: (q: string) => void;
  handleUpvote: (ideaId: string) => Promise<void>;
  submitIdea: (payload: Omit<StartupIdea, "id" | "createdAt" | "upvotes" | "hasUserUpvoted">) => Promise<void>;

  // Resources
  resources: LabResource[];
  resourcesLoading: boolean;
  resourceStageFilter: StartupStage | "all";
  setResourceStageFilter: (stage: StartupStage | "all") => void;

  // Milestones
  milestones: MilestoneItem[];
  milestonesLoading: boolean;
  selectedMilestoneStage: StartupStage;
  setSelectedMilestoneStage: (stage: StartupStage) => void;
  toggleMilestone: (milestoneId: string) => void;

  // UI state
  activeTab: "ideas" | "resources" | "milestones";
  setActiveTab: (tab: "ideas" | "resources" | "milestones") => void;
}

const DEFAULT_FILTERS: StartupLabFilters = {
  stage: "all",
  sector: "all",
  search: "",
};

export function useStartupLab(userId?: string): UseStartupLabReturn {
  // ── Ideas state ───────────────────────────────────────────────────────────
  const [ideas, setIdeas] = useState<StartupIdea[]>([]);
  const [ideasLoading, setIdeasLoading] = useState(true);
  const [filters, setFilters] = useState<StartupLabFilters>(DEFAULT_FILTERS);

  // ── Resources state ───────────────────────────────────────────────────────
  const [resources, setResources] = useState<LabResource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [resourceStageFilter, setResourceStageFilter] = useState<StartupStage | "all">("all");

  // ── Milestones state ──────────────────────────────────────────────────────
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(true);
  const [selectedMilestoneStage, setSelectedMilestoneStage] = useState<StartupStage>("idea");

  // ── UI state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"ideas" | "resources" | "milestones">("ideas");

  // ── Fetch ideas ───────────────────────────────────────────────────────────
  const fetchIdeas = useCallback(async () => {
    setIdeasLoading(true);
    try {
      const data = await startupLabService.fetchIdeas(filters);
      setIdeas(data);
    } finally {
      setIdeasLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchIdeas(); }, [fetchIdeas]);

  // ── Fetch resources ───────────────────────────────────────────────────────
  const fetchResources = useCallback(async () => {
    setResourcesLoading(true);
    try {
      const data = await startupLabService.fetchResources(resourceStageFilter);
      setResources(data);
    } finally {
      setResourcesLoading(false);
    }
  }, [resourceStageFilter]);

  useEffect(() => { fetchResources(); }, [fetchResources]);

  // ── Fetch milestones ──────────────────────────────────────────────────────
  const fetchMilestones = useCallback(async () => {
    setMilestonesLoading(true);
    try {
      const data = await startupLabService.fetchMilestones(selectedMilestoneStage);
      setMilestones(data);
    } finally {
      setMilestonesLoading(false);
    }
  }, [selectedMilestoneStage]);

  useEffect(() => { fetchMilestones(); }, [fetchMilestones]);

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleUpvote = useCallback(async (ideaId: string) => {
    if (!userId) return;
    const result = await startupLabService.toggleUpvote(ideaId, userId);
    setIdeas((prev) =>
      prev.map((i) =>
        i.id === ideaId ? { ...i, upvotes: result.upvotes, hasUserUpvoted: result.hasUserUpvoted } : i
      )
    );
  }, [userId]);

  const submitIdea = useCallback(async (
    payload: Omit<StartupIdea, "id" | "createdAt" | "upvotes" | "hasUserUpvoted">
  ) => {
    const newIdea = await startupLabService.submitIdea(payload);
    setIdeas((prev) => [newIdea, ...prev]);
  }, []);

  const toggleMilestone = useCallback((milestoneId: string) => {
    setMilestones((prev) =>
      prev.map((m) => (m.id === milestoneId ? { ...m, completed: !m.completed } : m))
    );
  }, []);

  // ── Filter setters ────────────────────────────────────────────────────────
  const setFilterStage = useCallback((stage: StartupStage | "all") => {
    setFilters((f) => ({ ...f, stage }));
  }, []);

  const setFilterSector = useCallback((sector: StartupSector | "all") => {
    setFilters((f) => ({ ...f, sector }));
  }, []);

  const setSearch = useCallback((search: string) => {
    setFilters((f) => ({ ...f, search }));
  }, []);

  return {
    ideas, ideasLoading, filters,
    setFilterStage, setFilterSector, setSearch,
    handleUpvote, submitIdea,
    resources, resourcesLoading, resourceStageFilter, setResourceStageFilter,
    milestones, milestonesLoading, selectedMilestoneStage, setSelectedMilestoneStage, toggleMilestone,
    activeTab, setActiveTab,
  };
}
