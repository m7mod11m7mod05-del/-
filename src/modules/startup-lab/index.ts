// startup-lab/index.ts  —  Public module API

// ── Pages ──────────────────────────────────────────────────────────────────
export { default as StartupLabPage }      from "./pages/StartupLabPage";
export { default as IdeaFeedPage }        from "./pages/IdeaFeedPage";
export { default as IdeaDetailPage }      from "./pages/IdeaDetailPage";
export { default as StartupProjectPage }  from "./pages/StartupProjectPage";
export { default as StartupProjectsPage } from "./pages/StartupProjectsPage";

// ── Types ──────────────────────────────────────────────────────────────────
export type {
  StartupIdea, LabResource, MilestoneItem, StartupLabFilters,
  StartupStage, StartupSector, ResourceType,
  IdeaRow, IdeaWithMeta, IdeaVote, IdeaComment,
  CreateIdeaPayload, CreateCommentPayload, IdeaStatus,
  IdeaAnalysisResult, IdeaAnalysisRow, AnalysisStatus,
  StartupProjectRow, StartupTeamMemberRow, StartupTaskRow, StartupMilestoneRow,
  StartProjectResult, StartProjectFormData,
  TeamRole, TeamMemberStatus, TaskStatus, TaskPriority, MilestoneStatus,
} from "./types";

// ── Services ───────────────────────────────────────────────────────────────
export { ideaApiService }                                     from "./services/ideaApiService";
export { requestIdeaAnalysis, fetchStoredAnalysis, fetchAnalysisById } from "./services/ideaAnalysisService";
export { startProjectFromIdea, fetchProjectForIdea }          from "./services/startProjectService";

// ── Hooks ──────────────────────────────────────────────────────────────────
export { useIdeas }        from "./hooks/useIdeas";
export { useIdeaComments } from "./hooks/useIdeaComments";
export { useIdeaAnalysis } from "./hooks/useIdeaAnalysis";
export { useStartProject } from "./hooks/useStartProject";

// ── Reputation ──────────────────────────────────────────────────────────────
export { default as ReputationPage }                          from "./pages/ReputationPage";
export {
  fetchUserReputation, fetchLabLeaderboard, fetchUserPoints,
  fetchLabBadgeCatalogue, fetchMyPointEvents,
  getLevel, getNextLevel, getLevelProgress,
  LEVEL_TIERS, POINT_VALUES, EVENT_LABELS,
} from "./services/reputationService";
export type { LabBadge, PointEvent, UserReputation, LeaderboardEntry, LabBadgeDef } from "./services/reputationService";
export { useReputation, useLeaderboard } from "./hooks/useReputation";
