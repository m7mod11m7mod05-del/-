// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/services/startProjectService.ts
//
// Converts a startup idea into a full project by writing to four tables
// in a single logical transaction (sequential inserts; first failure throws
// and nothing further is written):
//
//   startup_projects      — 1 row
//   startup_team_members  — 1 row  (founder = current user, status active)
//   startup_milestones    — N rows (seeded from idea stage)
//   startup_tasks         — N rows (starter tasks for the stage)
//
// No existing tables are touched.
// ─────────────────────────────────────────────────────────────────────────────

import { mysql } from "@/integrations/mysql/client";
import { sanitizeText, sanitizeMultilineText, sanitizeStringArray } from "@/lib/validation";
import type {
  StartupProjectRow,
  StartupTeamMemberRow,
  StartupTaskRow,
  StartupMilestoneRow,
  StartProjectResult,
  StartProjectFormData,
  StartupStage,
  StartupSector,
} from "../types";

// ── Seed data: milestones per stage ───────────────────────────────────────────

const MILESTONE_SEEDS: Record<
  StartupStage,
  { title: string; description: string }[]
> = {
  idea: [
    { title: "Define problem statement",   description: "Write a one-sentence problem statement that is clear and testable." },
    { title: "Identify target user",        description: "Create a one-page persona for the primary user who suffers most from this problem." },
    { title: "Map existing solutions",      description: "List 3–5 current alternatives and articulate their key gaps." },
    { title: "Draft value proposition",     description: "Write a value proposition canvas covering customer jobs, pains, and gains." },
  ],
  validation: [
    { title: "Run 10 customer interviews",  description: "Validate the problem is real and urgent with qualitative user research." },
    { title: "Build a landing page",        description: "Gauge demand via email signups or waitlist before building." },
    { title: "Define success metrics",      description: "Decide quantitatively what 'validated' looks like (e.g. 100 signups, 5 LOIs)." },
    { title: "Create pitch deck v1",        description: "Summarise the problem, solution, market size, and team in 10 slides." },
  ],
  mvp: [
    { title: "Ship MVP to 20 users",        description: "Get your first cohort of paying or deeply engaged beta users." },
    { title: "Establish feedback loop",     description: "Create a weekly cadence for structured user input (interviews + NPS)." },
    { title: "Hit week-2 retention target", description: "Achieve 40%+ week-2 retention as a signal of product-market fit." },
    { title: "Set up analytics",            description: "Instrument the product with event tracking to measure key funnels." },
  ],
  growth: [
    { title: "Identify primary growth channel", description: "Run experiments across 3 channels and double down on the top performer." },
    { title: "Reach 1,000 active users",         description: "Hit your first meaningful user milestone with consistent MoM growth." },
    { title: "Achieve positive unit economics",  description: "Demonstrate LTV > CAC consistently for at least 3 months." },
    { title: "Build growth team",                description: "Hire or assign dedicated growth function (marketing, partnerships)." },
  ],
  scale: [
    { title: "Close funding round",         description: "Secure seed or Series A to fuel market expansion." },
    { title: "Build leadership team",       description: "Hire VP-level or equivalent for Engineering, Marketing, and Sales." },
    { title: "Expand to second market",     description: "Enter a new geographic or vertical market with a repeatable playbook." },
    { title: "Establish board & governance",description: "Formalise board structure, OKR cadence, and investor reporting." },
  ],
};

// ── Seed data: starter tasks per stage ────────────────────────────────────────

const TASK_SEEDS: Record<
  StartupStage,
  { title: string; description: string; priority: "low" | "medium" | "high" | "critical" }[]
> = {
  idea: [
    { title: "Research top 5 competitors",         description: "Analyse pricing, positioning, and feature gaps.",          priority: "high" },
    { title: "Set up project workspace",           description: "Create Notion/Linear workspace and invite collaborators.",  priority: "medium" },
    { title: "Draft one-page business concept",    description: "Summarise problem, solution, and why now in one page.",    priority: "high" },
    { title: "Find 10 potential interview subjects",description: "Identify and reach out to people who have the problem.",  priority: "medium" },
  ],
  validation: [
    { title: "Design interview script",            description: "Prepare open-ended questions that avoid leading the interviewee.", priority: "high" },
    { title: "Build landing page",                 description: "Use Framer, Webflow, or similar — collect email signups.",  priority: "critical" },
    { title: "Set up CRM for leads",               description: "Track every potential customer and their pain-level score.", priority: "medium" },
    { title: "Write summary of learnings",         description: "Synthesise interview findings into insight clusters.",      priority: "high" },
  ],
  mvp: [
    { title: "Define MVP scope",                   description: "List must-haves vs nice-to-haves; cut everything not essential.", priority: "critical" },
    { title: "Set up CI/CD pipeline",              description: "Automate testing and deployment from day one.",             priority: "high" },
    { title: "Onboard first 5 beta users",         description: "Hand-hold first users through setup to gather raw feedback.", priority: "critical" },
    { title: "Instrument key events in analytics", description: "Track signup, activation, key action, and retention events.", priority: "high" },
  ],
  growth: [
    { title: "Run paid acquisition experiment",    description: "Test $500 on one channel; measure CPA and conversion rate.", priority: "high" },
    { title: "Launch referral programme",          description: "Incentivise existing users to invite others.",             priority: "medium" },
    { title: "Write 4 SEO blog posts",             description: "Target high-intent keywords in your niche.",               priority: "medium" },
    { title: "Set up weekly growth review",        description: "Review MoM growth, channel performance, and funnel metrics.", priority: "high" },
  ],
  scale: [
    { title: "Prepare Series A data room",         description: "Assemble financials, cap table, KPI dashboard, and legal docs.", priority: "critical" },
    { title: "Write job descriptions for VP hires",description: "Define the role, success metrics, and compensation range.", priority: "high" },
    { title: "Localise product for new market",    description: "Translate UI, adapt pricing, and identify local partners.", priority: "high" },
    { title: "Establish board meeting cadence",    description: "Schedule quarterly board meetings with a standing agenda.", priority: "medium" },
  ],
};

// ── Main service function ──────────────────────────────────────────────────────

/**
 * Convert a startup idea into a full project with team, milestones, and tasks.
 *
 * Steps (sequential; throws on first failure):
 *   1. INSERT startup_projects
 *   2. INSERT startup_team_members (founder row, status = 'active')
 *   3. INSERT startup_milestones   (seeded from stage)
 *   4. INSERT startup_tasks        (seeded from stage)
 *
 * @param ideaId   The idea being converted (linked via idea_id FK)
 * @param userId   auth.uid() of the founding user
 * @param form     Form data collected from StartProjectWizard
 * @param sector   Sector inherited from the idea
 */
export async function startProjectFromIdea(
  ideaId: string,
  userId: string,
  form: StartProjectFormData,
  sector: StartupSector
): Promise<StartProjectResult> {

  // Sanitize user-supplied fields before any DB write
  const safeName        = sanitizeText(form.name, 150);
  const safeTagline     = sanitizeText(form.tagline ?? "", 200) || null;
  const safeDescription = sanitizeMultilineText(form.description ?? "", 3000) || null;

  if (safeName.length < 2) throw new Error("اسم المشروع قصير جداً");

  // ── 1. Create project ──────────────────────────────────────────────────────
  const { data: projectData, error: projectErr } = await mysql
    .from("startup_projects")
    .insert({
      owner_id:     userId,
      idea_id:      ideaId,
      name:         safeName,
      tagline:      safeTagline,
      description:  safeDescription,
      sector,
      stage:        form.stage,
      is_public:    form.is_public,
      progress_pct: 0,
      tags:         [],
    })
    .select()
    .single();

  if (projectErr) throw new Error(`Failed to create project: ${projectErr.message}`);
  const project = projectData as StartupProjectRow;

  // ── 2. Add founder as team member ──────────────────────────────────────────
  const { data: memberData, error: memberErr } = await mysql
    .from("startup_team_members")
    .insert({
      project_id:    project.id,
      user_id:       userId,
      role:          "founder",
      status:        "active",
      joined_at:     new Date().toISOString(),
    })
    .select()
    .single();

  if (memberErr) throw new Error(`Failed to add founder to team: ${memberErr.message}`);
  const teamMember = memberData as StartupTeamMemberRow;

  // ── 3. Seed milestones ─────────────────────────────────────────────────────
  const milestoneSeeds = MILESTONE_SEEDS[form.stage] ?? MILESTONE_SEEDS.idea;
  const milestoneInserts = milestoneSeeds.map((m, idx) => ({
    project_id:  project.id,
    created_by:  userId,
    stage:       form.stage,
    title:       m.title,
    description: m.description,
    status:      "not_started" as const,
    sort_order:  idx,
  }));

  const { data: milestonesData, error: milestonesErr } = await mysql
    .from("startup_milestones")
    .insert(milestoneInserts)
    .select();

  if (milestonesErr) throw new Error(`Failed to seed milestones: ${milestonesErr.message}`);
  const milestones = (milestonesData ?? []) as StartupMilestoneRow[];

  // ── 4. Seed tasks ──────────────────────────────────────────────────────────
  const taskSeeds = TASK_SEEDS[form.stage] ?? TASK_SEEDS.idea;
  const taskInserts = taskSeeds.map((t, idx) => ({
    project_id:  project.id,
    created_by:  userId,
    title:       t.title,
    description: t.description,
    status:      "todo" as const,
    priority:    t.priority,
    sort_order:  idx,
    tags:        [],
  }));

  const { data: tasksData, error: tasksErr } = await mysql
    .from("startup_tasks")
    .insert(taskInserts)
    .select();

  if (tasksErr) throw new Error(`Failed to seed tasks: ${tasksErr.message}`);
  const tasks = (tasksData ?? []) as StartupTaskRow[];

  return { project, teamMember, milestones, tasks };
}

// ── Read helpers ───────────────────────────────────────────────────────────────

/** Check if the current user already has a project linked to this idea */
export async function fetchProjectForIdea(
  ideaId: string,
  userId: string
): Promise<StartupProjectRow | null> {
  const { data } = await mysql
    .from("startup_projects")
    .select("*")
    .eq("idea_id", ideaId)
    .eq("owner_id", userId)
    .maybeSingle();
  return data as StartupProjectRow | null;
}
