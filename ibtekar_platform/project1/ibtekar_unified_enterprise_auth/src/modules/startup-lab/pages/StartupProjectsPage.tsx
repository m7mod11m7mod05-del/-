// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/StartupProjectsPage.tsx
//
// Route: /startup-lab/projects
// Lists startup projects created through the Startup Lab conversion flow.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Globe,
  Kanban,
  Lock,
  Plus,
  Rocket,
  Search,
  Tag,
  Users,
} from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import type { StartupProjectRow, StartupTeamMemberRow, StartupTaskRow, StartupMilestoneRow } from "../types";
import { SECTOR_LABELS, STAGE_COLORS, STAGE_LABELS } from "../types";

type ProjectSummary = StartupProjectRow & {
  team_count: number;
  task_count: number;
  done_task_count: number;
  milestone_count: number;
  completed_milestone_count: number;
};

async function fetchProjects(userId?: string): Promise<ProjectSummary[]> {
  let query = mysql
    .from("startup_projects")
    .select("*")
    .order("updated_at", { ascending: false });

  // Guests see public projects only. Authenticated users see their projects plus public projects.
  // Row-level policy still remains the source of truth on the server.
  if (!userId) query = query.eq("is_public", true);

  const { data: projects } = await query.limit(50);
  const rows = (projects ?? []) as StartupProjectRow[];
  if (rows.length === 0) return [];

  const projectIds = rows.map((p) => p.id);
  const [{ data: team }, { data: tasks }, { data: milestones }] = await Promise.all([
    mysql.from("startup_team_members").select("project_id,status").in("project_id", projectIds),
    mysql.from("startup_tasks").select("project_id,status").in("project_id", projectIds),
    mysql.from("startup_milestones").select("project_id,status").in("project_id", projectIds),
  ]);

  const teamRows = (team ?? []) as StartupTeamMemberRow[];
  const taskRows = (tasks ?? []) as StartupTaskRow[];
  const milestoneRows = (milestones ?? []) as StartupMilestoneRow[];

  return rows.map((project) => {
    const projectTeam = teamRows.filter((m) => m.project_id === project.id && m.status !== "inactive");
    const projectTasks = taskRows.filter((t) => t.project_id === project.id);
    const projectMilestones = milestoneRows.filter((m) => m.project_id === project.id);
    return {
      ...project,
      team_count: projectTeam.length,
      task_count: projectTasks.length,
      done_task_count: projectTasks.filter((t) => t.status === "done").length,
      milestone_count: projectMilestones.length,
      completed_milestone_count: projectMilestones.filter((m) => m.status === "completed").length,
    };
  });
}

function progressFor(project: ProjectSummary) {
  if (project.milestone_count > 0) {
    return Math.round((project.completed_milestone_count / project.milestone_count) * 100);
  }
  return project.progress_pct ?? 0;
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  const progress = progressFor(project);
  return (
    <Link
      to={`/startup-lab/projects/${project.id}`}
      className="group bg-card border border-border rounded-2xl p-5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
            <Rocket size={20} className="text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-extrabold text-foreground group-hover:text-primary transition line-clamp-1">
              {project.name}
            </h3>
            {project.tagline && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{project.tagline}</p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
          {project.is_public ? <Globe size={12} /> : <Lock size={12} />}
          {project.is_public ? "Public" : "Private"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${STAGE_COLORS[project.stage]}`}>
          {STAGE_LABELS[project.stage]}
        </span>
        <span className="text-xs px-2.5 py-1 rounded-full bg-secondary border border-border text-secondary-foreground font-medium">
          {SECTOR_LABELS[project.sector]}
        </span>
      </div>

      {project.description && <p className="text-sm text-muted-foreground line-clamp-3">{project.description}</p>}

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-bold text-foreground">{progress}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <div className="rounded-xl bg-muted/40 border border-border p-2 text-center">
          <Users size={13} className="mx-auto text-blue-400 mb-1" />
          <p className="text-sm font-bold text-foreground">{project.team_count}</p>
          <p className="text-[11px] text-muted-foreground">Team</p>
        </div>
        <div className="rounded-xl bg-muted/40 border border-border p-2 text-center">
          <CheckCircle2 size={13} className="mx-auto text-green-400 mb-1" />
          <p className="text-sm font-bold text-foreground">{project.completed_milestone_count}/{project.milestone_count}</p>
          <p className="text-[11px] text-muted-foreground">Milestones</p>
        </div>
        <div className="rounded-xl bg-muted/40 border border-border p-2 text-center">
          <Kanban size={13} className="mx-auto text-purple-400 mb-1" />
          <p className="text-sm font-bold text-foreground">{project.done_task_count}/{project.task_count}</p>
          <p className="text-[11px] text-muted-foreground">Tasks</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground pt-1 border-t border-border/60">
        <span className="inline-flex items-center gap-1">
          <Calendar size={11} />
          {new Date(project.updated_at || project.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
        </span>
        {project.tags?.length > 0 && (
          <span className="inline-flex items-center gap-1 truncate">
            <Tag size={11} /> {project.tags.slice(0, 2).join(", ")}
          </span>
        )}
      </div>
    </Link>
  );
}

export default function StartupProjectsPage() {
  const { user } = useAuth();
  const { dir } = useI18n();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState<"all" | "public" | "private">("all");

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchProjects(user?.id)
      .then(setProjects)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load projects"))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((project) => {
      if (visibility === "public" && !project.is_public) return false;
      if (visibility === "private" && project.is_public) return false;
      if (!q) return true;
      return [project.name, project.tagline, project.description, project.sector, project.stage, ...(project.tags ?? [])]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [projects, search, visibility]);

  return (
    <div className="min-h-screen bg-background" dir={dir}>
      <div className="border-b border-border bg-gradient-to-r from-primary/5 via-background to-purple-500/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <Link to="/startup-lab" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition mb-6">
            <ArrowLeft size={15} /> Startup Lab
          </Link>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest mb-3">
                <Rocket size={13} /> Projects
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">Startup Projects</h1>
              <p className="text-muted-foreground mt-2 max-w-2xl">
                Follow ideas after they become structured ventures with teams, milestones, and execution boards.
              </p>
            </div>
            <Link
              to="/startup-lab/ideas"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition self-start md:self-auto"
            >
              <Plus size={16} /> Start from an idea
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-card border border-border rounded-2xl p-4 mb-6 flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by name, sector, stage, or tag..."
              className="w-full ps-10 pe-4 py-2.5 rounded-xl bg-muted border border-border text-sm outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "public", "private"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setVisibility(v)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${visibility === v ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:text-foreground"}`}
              >
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-72 rounded-2xl bg-muted" />)}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-8 text-center">
            <AlertCircle className="w-9 h-9 text-red-400 mx-auto mb-3" />
            <h2 className="font-bold text-foreground">Could not load projects</h2>
            <p className="text-sm text-muted-foreground mt-1">{error}</p>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-10 text-center">
            <Rocket className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground">No startup projects yet</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
              Convert a validated idea into a project to seed milestones, team structure, and tasks automatically.
            </p>
            <Link to="/startup-lab/ideas" className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition">
              Browse ideas <Plus size={15} />
            </Link>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((project) => <ProjectCard key={project.id} project={project} />)}
          </div>
        )}
      </div>
    </div>
  );
}
