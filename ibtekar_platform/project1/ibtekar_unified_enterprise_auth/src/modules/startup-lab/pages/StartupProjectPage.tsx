// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/StartupProjectPage.tsx
//
// Route: /startup-lab/projects/:projectId
// Full project dashboard for a single startup project:
//   - Header: name, tagline, stage, progress bar, owner actions
//   - Three tabs: Overview · Team · Board (kanban tasks)
//   - Overview:  milestones checklist + project meta
//   - Team:      member cards with roles
//   - Board:     kanban columns (backlog / todo / in_progress / review / done)
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft, Rocket, Users, Kanban, ListChecks,
  CheckCircle2, Circle, AlertCircle, Calendar,
  Globe, Lock, Tag, User, TrendingUp,
  MoreHorizontal, GripVertical, ChevronRight,
  Loader2, ExternalLink,
} from "lucide-react";
import { useAuth }   from "@/contexts/AuthContext";
import { useI18n }   from "@/contexts/I18nContext";
import { mysql }  from "@/integrations/mysql/client";
import type {
  StartupProjectRow,
  StartupTeamMemberRow,
  StartupTaskRow,
  StartupMilestoneRow,
  TaskStatus,
  MilestoneStatus,
} from "../types";
import {
  STAGE_LABELS, STAGE_COLORS,
  SECTOR_LABELS,
  TEAM_ROLE_LABELS,
  TASK_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
} from "../types";

// ── Types ──────────────────────────────────────────────────────────────────

interface ProjectData {
  project:    StartupProjectRow;
  team:       StartupTeamMemberRow[];
  milestones: StartupMilestoneRow[];
  tasks:      StartupTaskRow[];
}

// ── Data fetching ──────────────────────────────────────────────────────────

async function fetchProjectData(projectId: string): Promise<ProjectData | null> {
  const [
    { data: project },
    { data: team },
    { data: milestones },
    { data: tasks },
  ] = await Promise.all([
    mysql.from("startup_projects").select("*").eq("id", projectId).single(),
    mysql.from("startup_team_members").select("*").eq("project_id", projectId).order("created_at"),
    mysql.from("startup_milestones").select("*").eq("project_id", projectId).order("sort_order"),
    mysql.from("startup_tasks").select("*").eq("project_id", projectId).order("sort_order"),
  ]);
  if (!project) return null;
  return {
    project: project as StartupProjectRow,
    team:    (team    ?? []) as StartupTeamMemberRow[],
    milestones: (milestones ?? []) as StartupMilestoneRow[],
    tasks:   (tasks   ?? []) as StartupTaskRow[],
  };
}

// ── Progress bar ───────────────────────────────────────────────────────────

function ProgressBar({ pct, color = "bg-primary" }: { pct: number; color?: string }) {
  return (
    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-700 ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </div>
  );
}

// ── Skeleton ───────────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 animate-pulse flex flex-col gap-8">
      <div className="h-5 w-32 bg-muted rounded" />
      <div className="h-28 bg-muted rounded-2xl" />
      <div className="flex gap-3">
        {[1,2,3].map(i => <div key={i} className="h-8 w-24 bg-muted rounded-full" />)}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1,2,3].map(i => <div key={i} className="h-40 bg-muted rounded-xl" />)}
      </div>
    </div>
  );
}

// ── Milestone status helpers ───────────────────────────────────────────────

const MILESTONE_STATUS_COLORS: Record<MilestoneStatus, string> = {
  not_started: "text-muted-foreground",
  in_progress: "text-blue-400",
  completed:   "text-green-400",
  blocked:     "text-red-400",
};

function MilestoneIcon({ status }: { status: MilestoneStatus }) {
  if (status === "completed")   return <CheckCircle2 size={16} className="text-green-400 flex-shrink-0" />;
  if (status === "in_progress") return <Loader2 size={16} className="text-blue-400 flex-shrink-0 animate-spin" />;
  if (status === "blocked")     return <AlertCircle size={16} className="text-red-400 flex-shrink-0" />;
  return <Circle size={16} className="text-muted-foreground/40 flex-shrink-0" />;
}

// ── Task priority badge ────────────────────────────────────────────────────

const PRIORITY_STYLES = {
  low:      "bg-muted text-muted-foreground",
  medium:   "bg-blue-500/10 text-blue-400 border-blue-500/20",
  high:     "bg-orange-500/10 text-orange-400 border-orange-500/20",
  critical: "bg-red-500/10 text-red-400 border-red-500/20",
};

function PriorityDot({ priority }: { priority: string }) {
  const colors = {
    low: "bg-muted-foreground/40", medium: "bg-blue-400",
    high: "bg-orange-400", critical: "bg-red-400",
  };
  return <span className={`w-2 h-2 rounded-full flex-shrink-0 ${colors[priority as keyof typeof colors] ?? colors.medium}`} />;
}

// ── Task Card ──────────────────────────────────────────────────────────────

function TaskCard({ task }: { task: StartupTaskRow }) {
  return (
    <div className="bg-card border border-border rounded-xl p-3.5 flex flex-col gap-2.5 hover:border-primary/30 hover:shadow-sm transition-all cursor-default group">
      <div className="flex items-start gap-2">
        <PriorityDot priority={task.priority} />
        <p className="text-sm font-medium text-foreground leading-snug flex-1">{task.title}</p>
      </div>
      {task.description && (
        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 ps-4">
          {task.description}
        </p>
      )}
      <div className="flex items-center gap-2 ps-4 flex-wrap">
        <span className={`text-xs px-2 py-0.5 rounded-md border font-medium ${PRIORITY_STYLES[task.priority as keyof typeof PRIORITY_STYLES]}`}>
          {task.priority}
        </span>
        {task.due_date && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Calendar size={10} />
            {new Date(task.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </span>
        )}
        {task.tags.slice(0, 2).map((t) => (
          <span key={t} className="text-xs text-muted-foreground flex items-center gap-0.5">
            <Tag size={9} /> {t}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Kanban Board ───────────────────────────────────────────────────────────

const KANBAN_COLUMNS: { id: TaskStatus; label: string; color: string; dot: string }[] = [
  { id: "backlog",     label: "Backlog",     color: "border-muted-foreground/20",  dot: "bg-muted-foreground/40" },
  { id: "todo",        label: "To Do",       color: "border-blue-500/30",          dot: "bg-blue-400" },
  { id: "in_progress", label: "In Progress", color: "border-yellow-500/30",        dot: "bg-yellow-400" },
  { id: "review",      label: "Review",      color: "border-purple-500/30",        dot: "bg-purple-400" },
  { id: "done",        label: "Done",        color: "border-green-500/30",         dot: "bg-green-400" },
];

function KanbanView({ tasks }: { tasks: StartupTaskRow[] }) {
  const byStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1">
      {KANBAN_COLUMNS.map((col) => {
        const colTasks = byStatus(col.id);
        return (
          <div key={col.id}
            className={`flex-shrink-0 w-64 flex flex-col gap-3 bg-muted/30 border ${col.color} rounded-xl p-3`}>
            {/* Column header */}
            <div className="flex items-center gap-2 px-1">
              <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
              <span className="text-xs font-bold text-foreground uppercase tracking-wide">{col.label}</span>
              <span className="ms-auto text-xs text-muted-foreground bg-background border border-border rounded-full w-5 h-5 flex items-center justify-center font-semibold">
                {colTasks.length}
              </span>
            </div>

            {/* Cards */}
            <div className="flex flex-col gap-2">
              {colTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border/50 p-3 text-center">
                  <p className="text-xs text-muted-foreground/60">No tasks</p>
                </div>
              ) : (
                colTasks.map((task) => <TaskCard key={task.id} task={task} />)
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Team Member Card ───────────────────────────────────────────────────────

function TeamMemberCard({ member }: { member: StartupTeamMemberRow }) {
  const statusColor = {
    active:   "bg-green-500/10 text-green-400 border-green-500/20",
    invited:  "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    inactive: "bg-muted text-muted-foreground border-border",
  }[member.status];

  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-4 hover:border-primary/20 transition">
      <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
        <User size={18} className="text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-foreground">
              {member.invited_email ?? "Team Member"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {TEAM_ROLE_LABELS[member.role]}
            </p>
          </div>
          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex-shrink-0 ${statusColor}`}>
            {member.status}
          </span>
        </div>
        {member.bio && (
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2">{member.bio}</p>
        )}
        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
          {member.equity_pct != null && (
            <span className="flex items-center gap-1">
              <TrendingUp size={10} /> {member.equity_pct}% equity
            </span>
          )}
          {member.joined_at && (
            <span className="flex items-center gap-1">
              <Calendar size={10} />
              Joined {new Date(member.joined_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Overview Tab ───────────────────────────────────────────────────────────

function OverviewTab({ project, milestones }: { project: StartupProjectRow; milestones: StartupMilestoneRow[] }) {
  const completedMilestones = milestones.filter((m) => m.status === "completed").length;
  const progress = milestones.length > 0
    ? Math.round((completedMilestones / milestones.length) * 100)
    : project.progress_pct;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* Milestones column */}
      <div className="lg:col-span-2 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListChecks size={17} className="text-primary" />
            <h3 className="font-bold text-foreground">Milestones</h3>
          </div>
          <span className="text-xs text-muted-foreground font-medium">
            {completedMilestones}/{milestones.length} complete
          </span>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-3">
          <ProgressBar pct={progress} />
          <span className="text-sm font-bold text-foreground flex-shrink-0">{progress}%</span>
        </div>

        {/* Milestones list */}
        <div className="flex flex-col gap-2">
          {milestones.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">No milestones yet.</div>
          ) : (
            milestones.map((m) => (
              <div key={m.id}
                className={`flex items-start gap-3 p-4 rounded-xl border transition-all
                  ${m.status === "completed"
                    ? "bg-green-500/5 border-green-500/20"
                    : "bg-card border-border hover:border-primary/20"
                  }`}
              >
                <MilestoneIcon status={m.status} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-semibold leading-snug ${
                      m.status === "completed" ? "text-muted-foreground line-through" : "text-foreground"
                    }`}>
                      {m.title}
                    </p>
                    <span className={`text-xs font-medium flex-shrink-0 ${MILESTONE_STATUS_COLORS[m.status]}`}>
                      {MILESTONE_STATUS_LABELS[m.status]}
                    </span>
                  </div>
                  {m.description && (
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{m.description}</p>
                  )}
                  {m.due_date && (
                    <p className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                      <Calendar size={10} />
                      Due {new Date(m.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Project meta column */}
      <div className="flex flex-col gap-4">
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
          <h3 className="font-bold text-foreground">Project Details</h3>

          {[
            { label: "Stage",   value: STAGE_LABELS[project.stage],   badge: `text-xs px-2.5 py-1 rounded-full border font-medium ${STAGE_COLORS[project.stage]}` },
            { label: "Sector",  value: SECTOR_LABELS[project.sector],  badge: "text-xs px-2.5 py-1 rounded-full bg-secondary border border-border text-secondary-foreground font-medium" },
          ].map(({ label, value, badge }) => (
            <div key={label}>
              <p className="text-xs text-muted-foreground mb-1.5">{label}</p>
              <span className={badge}>{value}</span>
            </div>
          ))}

          <div>
            <p className="text-xs text-muted-foreground mb-1.5">Visibility</p>
            <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-medium
              ${project.is_public ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-muted text-muted-foreground border-border"}`}>
              {project.is_public ? <Globe size={11} /> : <Lock size={11} />}
              {project.is_public ? "Public" : "Private"}
            </span>
          </div>

          {project.idea_id && (
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Source Idea</p>
              <Link to={`/startup-lab/ideas/${project.idea_id}`}
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium">
                <ExternalLink size={11} /> View original idea
              </Link>
            </div>
          )}

          {project.tags.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {project.tags.map((tag) => (
                  <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs text-muted-foreground mb-1.5">Created</p>
            <p className="text-sm text-foreground font-medium">
              {new Date(project.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

type ActiveTab = "overview" | "team" | "board";

export default function StartupProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { dir } = useI18n();

  const [data, setData]       = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");

  useEffect(() => {
    if (!projectId) return;
    fetchProjectData(projectId).then((result) => {
      if (!result) setNotFound(true);
      else setData(result);
      setLoading(false);
    });
  }, [projectId]);

  if (loading) return <div className="min-h-screen bg-background"><PageSkeleton /></div>;

  if (notFound || !data) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center py-20 flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
          <AlertCircle size={28} className="text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Project not found</h2>
          <p className="text-sm text-muted-foreground mt-1">This project may be private or doesn't exist.</p>
        </div>
        <Link to="/startup-lab"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition">
          <ArrowLeft size={15} /> Back to Startup Lab
        </Link>
      </div>
    </div>
  );

  const { project, team, milestones, tasks } = data;
  const isOwner = user?.id === project.owner_id;

  const completedMilestones = milestones.filter((m) => m.status === "completed").length;
  const completedTasks      = tasks.filter((t) => t.status === "done").length;
  const progress = milestones.length > 0
    ? Math.round((completedMilestones / milestones.length) * 100)
    : project.progress_pct;

  return (
    <div className="min-h-screen bg-background" dir={dir}>

      {/* ── Breadcrumb ───────────────────────────────────────────────────── */}
      <div className="border-b border-border bg-card/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link to="/startup-lab" className="hover:text-foreground transition">Startup Lab</Link>
            <span className="opacity-40">/</span>
            <span className="text-foreground font-medium line-clamp-1 max-w-[200px]">{project.name}</span>
          </div>
        </div>
      </div>

      {/* ── Project header ───────────────────────────────────────────────── */}
      <div className="border-b border-border bg-gradient-to-r from-primary/5 via-background to-purple-500/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-start gap-5">

            {/* Icon */}
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
              <Rocket size={28} className="text-primary" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${STAGE_COLORS[project.stage]}`}>
                  {STAGE_LABELS[project.stage]}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-secondary border border-border text-secondary-foreground font-medium">
                  {SECTOR_LABELS[project.sector]}
                </span>
                {!project.is_public && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-muted border border-border text-muted-foreground font-medium flex items-center gap-1">
                    <Lock size={10} /> Private
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">{project.name}</h1>
              {project.tagline && (
                <p className="text-base text-muted-foreground mt-1">{project.tagline}</p>
              )}

              {/* Progress */}
              <div className="flex items-center gap-3 mt-4 max-w-sm">
                <ProgressBar pct={progress} />
                <span className="text-sm font-bold text-foreground flex-shrink-0">{progress}%</span>
              </div>
            </div>

            {/* Stats */}
            <div className="flex sm:flex-col gap-3 flex-wrap">
              {[
                { val: team.length,       label: "members",    color: "text-blue-400" },
                { val: milestones.length, label: "milestones", color: "text-green-400" },
                { val: tasks.length,      label: "tasks",      color: "text-purple-400" },
              ].map(({ val, label, color }) => (
                <div key={label} className="bg-card border border-border rounded-xl px-4 py-2.5 text-center min-w-[80px]">
                  <p className={`text-xl font-extrabold ${color}`}>{val}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Tabs ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-border bg-card/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex gap-1">
            {([
              { id: "overview" as const, icon: <ListChecks size={14} />, label: "Overview" },
              { id: "team"     as const, icon: <Users size={14} />,      label: `Team (${team.length})` },
              { id: "board"    as const, icon: <Kanban size={14} />,     label: `Board (${tasks.length})` },
            ] as const).map(({ id, icon, label }) => (
              <button key={id} onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-5 py-3.5 text-sm font-semibold border-b-2 transition-all
                  ${activeTab === id
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
              >
                {icon} {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Tab content ───────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        {activeTab === "overview" && (
          <OverviewTab project={project} milestones={milestones} />
        )}

        {activeTab === "team" && (
          <div className="flex flex-col gap-5 max-w-3xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-primary" />
                <h3 className="font-bold text-foreground">Team Members</h3>
              </div>
              <span className="text-xs text-muted-foreground">{team.length} member{team.length !== 1 ? "s" : ""}</span>
            </div>
            {team.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground text-sm">No team members yet.</div>
            ) : (
              <div className="flex flex-col gap-3">
                {team.map((member) => <TeamMemberCard key={member.id} member={member} />)}
              </div>
            )}
          </div>
        )}

        {activeTab === "board" && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Kanban size={17} className="text-primary" />
                <h3 className="font-bold text-foreground">Task Board</h3>
              </div>
              <span className="text-xs text-muted-foreground">
                {completedTasks}/{tasks.length} done
              </span>
            </div>
            <KanbanView tasks={tasks} />
          </div>
        )}
      </div>
    </div>
  );
}
