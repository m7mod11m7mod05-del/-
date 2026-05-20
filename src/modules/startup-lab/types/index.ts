// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/types/index.ts
// Isolated type definitions for the Startup Lab module.
// No imports from outside this module (except shared UI primitives).
// ─────────────────────────────────────────────────────────────────────────────

export type StartupStage =
  | "idea"
  | "validation"
  | "mvp"
  | "growth"
  | "scale";

export type StartupSector =
  | "fintech"
  | "healthtech"
  | "edtech"
  | "agritech"
  | "cleantech"
  | "saas"
  | "ecommerce"
  | "other";

export type ResourceType = "article" | "video" | "tool" | "template" | "checklist";

export interface StartupIdea {
  id: string;
  title: string;
  description: string;
  sector: StartupSector;
  stage: StartupStage;
  tags: string[];
  authorId: string;
  authorName: string;
  createdAt: string;
  upvotes: number;
  hasUserUpvoted?: boolean;
}

export interface LabResource {
  id: string;
  title: string;
  description: string;
  type: ResourceType;
  url: string;
  stage: StartupStage;
  sector?: StartupSector;
  isFeatured: boolean;
}

export interface MilestoneItem {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  stage: StartupStage;
}

export interface StartupLabFilters {
  stage: StartupStage | "all";
  sector: StartupSector | "all";
  search: string;
}

export const STAGE_LABELS: Record<StartupStage, string> = {
  idea: "Idea",
  validation: "Validation",
  mvp: "MVP",
  growth: "Growth",
  scale: "Scale",
};

export const SECTOR_LABELS: Record<StartupSector, string> = {
  fintech: "FinTech",
  healthtech: "HealthTech",
  edtech: "EdTech",
  agritech: "AgriTech",
  cleantech: "CleanTech",
  saas: "SaaS",
  ecommerce: "E-Commerce",
  other: "Other",
};

export const STAGE_COLORS: Record<StartupStage, string> = {
  idea: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  validation: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  mvp: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  growth: "bg-green-500/20 text-green-400 border-green-500/30",
  scale: "bg-orange-500/20 text-orange-400 border-orange-500/30",
};

// ── Idea submission system types ──────────────────────────────────────────────

export type IdeaStatus = "draft" | "published" | "archived";

/** Raw row shape returned from `ideas` table */
export interface IdeaRow {
  id: string;
  author_id: string;
  title: string;
  description: string;
  sector: StartupSector;
  stage: StartupStage;
  status: IdeaStatus;
  tags: string[];
  upvotes: number;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

/** ideas row enriched with session-user context (vote state, comment count) */
export interface IdeaWithMeta extends IdeaRow {
  author_name: string;
  comment_count: number;
  has_voted: boolean;
}

/** Raw row from idea_votes table */
export interface IdeaVote {
  id: string;
  idea_id: string;
  user_id: string;
  created_at: string;
}

/** Raw row from idea_comments table */
export interface IdeaComment {
  id: string;
  idea_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  author_name: string | null;
  created_at: string;
  updated_at: string;
  replies?: IdeaComment[];
}

/** Payload for creating a new idea */
export interface CreateIdeaPayload {
  title: string;
  description: string;
  sector: StartupSector;
  stage: StartupStage;
  tags: string[];
  status?: IdeaStatus;
}

/** Payload for posting a comment */
export interface CreateCommentPayload {
  idea_id: string;
  content: string;
  parent_id?: string | null;
}

// ── Idea Analysis types ───────────────────────────────────────────────────────

export type AnalysisStatus = "pending" | "processing" | "completed" | "failed";

/**
 * Structured result returned directly from the edge function
 * (also the shape of the JSON stored in raw_ai_response).
 */
export interface IdeaAnalysisResult {
  analysis_id: string | null;
  idea_id: string | null;
  innovation_score: number;    // 0-100
  market_score: number;        // 0-100
  feasibility_score: number;   // 0-100
  overall_score: number;       // 0-100
  risks: string[];
  opportunities: string[];
  strengths: string[];
  weaknesses: string[];
  market_size_estimate: string;
  competitor_summary: string;
  recommendation: string;
}

/**
 * Row shape from the idea_analysis database table.
 */
export interface IdeaAnalysisRow {
  id: string;
  idea_id: string;
  requested_by: string;
  status: AnalysisStatus;
  innovation_score: number | null;
  market_score: number | null;
  feasibility_score: number | null;
  overall_score: number | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  opportunities: string[] | null;
  threats: string[] | null;
  market_size_estimate: string | null;
  competitor_summary: string | null;
  recommendation: string | null;
  raw_ai_response: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

// ── Start Project types ───────────────────────────────────────────────────────

export type TeamRole =
  | "founder" | "co_founder" | "advisor" | "developer"
  | "designer" | "marketer" | "investor" | "member";

export type TeamMemberStatus = "invited" | "active" | "inactive";
export type TaskStatus       = "backlog" | "todo" | "in_progress" | "review" | "done";
export type TaskPriority     = "low" | "medium" | "high" | "critical";
export type MilestoneStatus  = "not_started" | "in_progress" | "completed" | "blocked";

export interface StartupProjectRow {
  id: string;
  owner_id: string;
  idea_id: string | null;
  name: string;
  tagline: string | null;
  description: string | null;
  sector: StartupSector;
  stage: StartupStage;
  website_url: string | null;
  pitch_deck_url: string | null;
  logo_url: string | null;
  is_public: boolean;
  progress_pct: number;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface StartupTeamMemberRow {
  id: string;
  project_id: string;
  user_id: string | null;
  invited_email: string | null;
  role: TeamRole;
  status: TeamMemberStatus;
  equity_pct: number | null;
  bio: string | null;
  joined_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StartupTaskRow {
  id: string;
  project_id: string;
  created_by: string;
  assigned_to: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  tags: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StartupMilestoneRow {
  id: string;
  project_id: string;
  created_by: string;
  completed_by: string | null;
  stage: StartupStage;
  title: string;
  description: string | null;
  status: MilestoneStatus;
  due_date: string | null;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Full result returned after starting a project from an idea */
export interface StartProjectResult {
  project: StartupProjectRow;
  teamMember: StartupTeamMemberRow;        // the founder (current user)
  milestones: StartupMilestoneRow[];       // seeded from idea stage
  tasks: StartupTaskRow[];                 // starter tasks
}

/** Wizard form data collected before calling startProjectFromIdea */
export interface StartProjectFormData {
  name: string;
  tagline: string;
  description: string;
  stage: StartupStage;
  is_public: boolean;
}

export const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  founder:    "Founder",
  co_founder: "Co-Founder",
  advisor:    "Advisor",
  developer:  "Developer",
  designer:   "Designer",
  marketer:   "Marketer",
  investor:   "Investor",
  member:     "Member",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  backlog:     "Backlog",
  todo:        "To Do",
  in_progress: "In Progress",
  review:      "Review",
  done:        "Done",
};

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed:   "Completed",
  blocked:     "Blocked",
};
