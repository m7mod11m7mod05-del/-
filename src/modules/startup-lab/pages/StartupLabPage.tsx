// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/StartupLabPage.tsx
//
// Route: /startup-lab
// Landing hub for the Startup Lab module.
// Renders:
//   - Full-width hero with animated stats
//   - Quick-access feature cards  (Ideas · Projects · Resources · Milestones)
//   - Trending ideas preview strip (top 3 by upvotes)
//   - "How it works" 4-step guide
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  FlaskConical, Lightbulb, Rocket, BookOpen, CheckSquare,
  ArrowRight, TrendingUp, Users, MessageCircle, Plus,
  Star, Zap, Target, ChevronRight, Sparkles,
} from "lucide-react";
import { useAuth }          from "@/contexts/AuthContext";
import { useI18n }          from "@/contexts/I18nContext";
import { useIdeas }         from "../hooks/useIdeas";
import { useStartupLab }    from "../hooks/useStartupLab";
import { IdeaCard }         from "../components/IdeaCard";
import { IdeaDetailPanel }  from "../components/IdeaDetailPanel";
import { ResourceCard }     from "../components/ResourceCard";
import { MilestoneTracker } from "../components/MilestoneTracker";
import { IdeaSubmitForm }   from "../components/IdeaSubmitForm";
import { StartupLabFiltersBar } from "../components/StartupLabFiltersBar";
import type { IdeaWithMeta, StartupStage, CreateIdeaPayload } from "../types";
import { STAGE_LABELS } from "../types";

// ── Feature cards ──────────────────────────────────────────────────────────

const FEATURE_CARDS = [
  {
    icon: <Lightbulb size={22} />,
    title: "Idea Feed",
    description: "Browse, vote on, and discuss community startup ideas filtered by stage and sector.",
    href: "/startup-lab/ideas",
    color: "text-yellow-400",
    bg:    "bg-yellow-500/10 border-yellow-500/20",
    cta:   "Browse Ideas",
  },
  {
    icon: <Rocket size={22} />,
    title: "Projects",
    description: "Convert ideas into structured projects with team, milestones, and a kanban task board.",
    href: "/startup-lab/projects",
    color: "text-primary",
    bg:    "bg-primary/10 border-primary/20",
    cta:   "View Projects",
  },
  {
    icon: <BookOpen size={22} />,
    title: "Resources",
    description: "Curated articles, tools, templates, and checklists for every startup stage.",
    href: "#resources",
    color: "text-green-400",
    bg:    "bg-green-500/10 border-green-500/20",
    cta:   "Explore Resources",
  },
  {
    icon: <CheckSquare size={22} />,
    title: "Milestones",
    description: "A stage-by-stage milestone tracker to guide your startup from idea to scale.",
    href: "#milestones",
    color: "text-purple-400",
    bg:    "bg-purple-500/10 border-purple-500/20",
    cta:   "Track Progress",
  },
] as const;

// ── How it works steps ─────────────────────────────────────────────────────

const HOW_IT_WORKS = [
  { n: "01", icon: <Lightbulb size={18} />, title: "Share an Idea",   desc: "Submit your startup concept to the community. Add tags, stage, and sector for discovery." },
  { n: "02", icon: <Star size={18} />,      title: "Get Validation",  desc: "The community votes and comments. Run AI analysis to get innovation, market & feasibility scores." },
  { n: "03", icon: <Rocket size={18} />,    title: "Start a Project", desc: "Convert your idea into a project. Get a seeded team, milestone plan, and starter task board." },
  { n: "04", icon: <TrendingUp size={18} />, title: "Track & Grow",   desc: "Hit milestones, close tasks, and build momentum toward launch and beyond." },
] as const;

// ── Stat pill ──────────────────────────────────────────────────────────────

function StatPill({ icon, val, label }: { icon: React.ReactNode; val: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-5 py-3 bg-card/60 border border-border rounded-xl backdrop-blur-sm">
      <span className="text-primary">{icon}</span>
      <span className="text-2xl font-extrabold text-foreground tabular-nums">{val}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

const RESOURCE_STAGES: (StartupStage | "all")[] = ["all", "idea", "validation", "mvp", "growth", "scale"];

export default function StartupLabPage() {
  const { user, profile } = useAuth();
  const { dir } = useI18n();
  const isLoggedIn = !!user;

  // Ideas (real MySQL)
  const {
    ideas, loading: ideasLoading, error: ideasError,
    filters, setFilterStage, setFilterSector, setSearch,
    createIdea, voteOnIdea,
  } = useIdeas(user?.id);

  // Resources + milestones (mock service)
  const {
    resources, resourcesLoading, resourceStageFilter, setResourceStageFilter,
    milestones, milestonesLoading, selectedMilestoneStage, setSelectedMilestoneStage,
    toggleMilestone,
  } = useStartupLab();

  // Sub-section tab (for resources / milestones anchors below the fold)
  const [activeSection, setActiveSection] = useState<"ideas" | "resources" | "milestones">("ideas");
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [selectedIdea, setSelectedIdea]   = useState<IdeaWithMeta | null>(null);
  const [panelOpen, setPanelOpen]         = useState(false);

  // Top 3 trending ideas
  const trending = [...ideas]
    .sort((a, b) => b.upvotes - a.upvotes)
    .slice(0, 3);

  // Stats
  const totalUpvotes   = ideas.reduce((s, i) => s + i.upvotes, 0);
  const totalComments  = ideas.reduce((s, i) => s + i.comment_count, 0);
  const contributors   = [...new Set(ideas.map((i) => i.author_id))].length;

  const handleOpenIdea = useCallback((idea: IdeaWithMeta) => {
    setSelectedIdea(idea);
    setPanelOpen(true);
  }, []);

  const handleClosePanel = useCallback(() => {
    setPanelOpen(false);
    setTimeout(() => setSelectedIdea(null), 300);
  }, []);

  const handleVote = useCallback(async (ideaId: string) => {
    await voteOnIdea(ideaId);
    setSelectedIdea((prev) => {
      if (!prev || prev.id !== ideaId) return prev;
      const willVote = !prev.has_voted;
      return { ...prev, has_voted: willVote, upvotes: willVote ? prev.upvotes + 1 : Math.max(prev.upvotes - 1, 0) };
    });
  }, [voteOnIdea]);

  const handleSubmitIdea = useCallback(async (payload: CreateIdeaPayload) => {
    await createIdea(payload);
    setShowSubmitForm(false);
  }, [createIdea]);

  return (
    <div className="min-h-screen bg-background" dir={dir}>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden border-b border-border">
        {/* background layers */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-background to-purple-900/8 pointer-events-none" />
        <div className="absolute top-0 start-1/4 w-80 h-80 bg-primary/6 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 end-1/4 w-64 h-64 bg-purple-500/6 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="flex flex-col items-center text-center gap-6 max-w-3xl mx-auto">

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest">
              <FlaskConical size={13} />
              Startup Lab
              <Sparkles size={13} />
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-foreground leading-tight tracking-tight">
              Where Ideas Become{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-blue-400 to-purple-400">
                Ventures
              </span>
            </h1>

            <p className="text-lg text-muted-foreground leading-relaxed max-w-xl">
              Share your startup idea, get community validation, run AI analysis, and launch
              a structured project — all in one place.
            </p>

            {/* CTAs */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {isLoggedIn ? (
                <button
                  onClick={() => { setActiveSection("ideas"); setShowSubmitForm(true); }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition shadow-lg shadow-primary/25"
                >
                  <Plus size={16} /> Submit an Idea
                </button>
              ) : (
                <Link to="/auth"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition shadow-lg shadow-primary/25">
                  Get started <ArrowRight size={15} />
                </Link>
              )}
              <Link to="/startup-lab/ideas"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-card border border-border text-foreground font-semibold text-sm hover:border-primary/50 transition">
                Browse Ideas <ChevronRight size={15} />
              </Link>
            </div>

            {/* Live stats */}
            {!ideasLoading && (
              <div className="flex flex-wrap justify-center gap-3 mt-2">
                <StatPill icon={<Lightbulb size={16} />}      val={ideas.length}     label="ideas shared" />
                <StatPill icon={<TrendingUp size={16} />}     val={totalUpvotes}     label="upvotes" />
                <StatPill icon={<MessageCircle size={16} />}  val={totalComments}    label="comments" />
                <StatPill icon={<Users size={16} />}          val={contributors}     label="builders" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── FEATURE CARDS ──────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURE_CARDS.map(({ icon, title, description, href, color, bg, cta }) => (
            <Link key={title} to={href.startsWith("#") ? "#" : href}
              onClick={href.startsWith("#") ? (e) => {
                e.preventDefault();
                const section = href.slice(1) as "resources" | "milestones";
                setActiveSection(section);
                document.getElementById("lab-sections")?.scrollIntoView({ behavior: "smooth" });
              } : undefined}
              className="group flex flex-col gap-4 bg-card border border-border rounded-2xl p-5 hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 transition-all duration-200"
            >
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${bg} ${color}`}>
                {icon}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-foreground text-sm">{title}</h3>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{description}</p>
              </div>
              <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${color} group-hover:gap-2.5 transition-all`}>
                {cta} <ChevronRight size={12} />
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── TRENDING IDEAS STRIP ────────────────────────────────────────────── */}
      {!ideasLoading && trending.length > 0 && (
        <div className="border-y border-border bg-muted/20 py-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-yellow-400" />
                <h2 className="text-lg font-extrabold text-foreground">Trending Ideas</h2>
              </div>
              <Link to="/startup-lab/ideas?sort=popular"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-semibold">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {trending.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  onUpvote={handleVote}
                  onClick={handleOpenIdea}
                  isLoggedIn={isLoggedIn}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── HOW IT WORKS ────────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">
            <Target size={13} /> How it works
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">From Idea to Launch in 4 Steps</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {HOW_IT_WORKS.map(({ n, icon, title, desc }, idx) => (
            <div key={n} className="relative flex flex-col gap-3">
              {/* Connector line */}
              {idx < HOW_IT_WORKS.length - 1 && (
                <div className="hidden lg:block absolute top-5 start-full w-full h-px bg-gradient-to-r from-border to-transparent z-10 -ms-2" />
              )}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary flex-shrink-0">
                  {icon}
                </div>
                <span className="text-3xl font-black text-border select-none">{n}</span>
              </div>
              <div>
                <h3 className="font-bold text-foreground">{title}</h3>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── SECTIONS (Ideas / Resources / Milestones) ───────────────────────── */}
      <div id="lab-sections" className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

          {/* Section tab nav */}
          <div className="flex gap-2 border-b border-border pb-5 mb-8 flex-wrap">
            {([
              { id: "ideas"      as const, icon: <Lightbulb size={15} />,   label: "Ideas" },
              { id: "resources"  as const, icon: <BookOpen size={15} />,    label: "Resources" },
              { id: "milestones" as const, icon: <CheckSquare size={15} />, label: "Milestones" },
            ] as const).map(({ id, icon, label }) => (
              <button key={id} onClick={() => setActiveSection(id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold border transition-all
                  ${activeSection === id
                    ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20"
                    : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                  }`}
              >
                {icon} {label}
              </button>
            ))}
          </div>

          {/* ── IDEAS section ─────────────────────────────────────────────── */}
          {activeSection === "ideas" && (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-xl font-extrabold text-foreground">Community Ideas</h2>
                <div className="flex items-center gap-2">
                  {isLoggedIn && (
                    <button onClick={() => setShowSubmitForm((v) => !v)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition
                        ${showSubmitForm
                          ? "bg-muted border border-border text-foreground"
                          : "bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                        }`}
                    >
                      <Plus size={14} /> {showSubmitForm ? "Cancel" : "New Idea"}
                    </button>
                  )}
                  <Link to="/startup-lab/ideas"
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-semibold">
                    Full page <ArrowRight size={14} />
                  </Link>
                </div>
              </div>

              {showSubmitForm && isLoggedIn && (
                <div className="bg-card border border-primary/20 rounded-2xl p-6 shadow-sm ring-1 ring-primary/10">
                  <div className="flex items-center gap-2 mb-5 pb-4 border-b border-border">
                    <Lightbulb size={16} className="text-primary" />
                    <h3 className="font-bold text-foreground">Share a New Idea</h3>
                  </div>
                  <IdeaSubmitForm onSubmit={handleSubmitIdea} onCancel={() => setShowSubmitForm(false)} />
                </div>
              )}

              <StartupLabFiltersBar
                filters={filters}
                onStageChange={setFilterStage}
                onSectorChange={setFilterSector}
                onSearch={setSearch}
              />

              {ideasError && (
                <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3">
                  {ideasError}
                </div>
              )}

              {ideasLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-52 bg-muted/40 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : ideas.length === 0 ? (
                <div className="text-center py-16 flex flex-col items-center gap-3 text-muted-foreground">
                  <Lightbulb size={36} className="opacity-30" />
                  <p className="font-semibold">No ideas yet — be the first!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ideas.map((idea) => (
                    <IdeaCard key={idea.id} idea={idea} onUpvote={handleVote} onClick={handleOpenIdea} isLoggedIn={isLoggedIn} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── RESOURCES section ─────────────────────────────────────────── */}
          {activeSection === "resources" && (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-xl font-extrabold text-foreground">Learning Resources</h2>
                <span className="text-sm text-muted-foreground">{resources.length} resources</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {RESOURCE_STAGES.map((stage) => (
                  <button key={stage} onClick={() => setResourceStageFilter(stage)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all
                      ${resourceStageFilter === stage
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                      }`}
                  >
                    {stage === "all" ? "All Stages" : STAGE_LABELS[stage as StartupStage]}
                  </button>
                ))}
              </div>
              {resourcesLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[1, 2, 3].map(i => <div key={i} className="h-44 bg-muted/40 rounded-xl animate-pulse" />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {resources.map((r) => <ResourceCard key={r.id} resource={r} />)}
                </div>
              )}
            </div>
          )}

          {/* ── MILESTONES section ────────────────────────────────────────── */}
          {activeSection === "milestones" && (
            <div className="flex flex-col gap-6 max-w-2xl">
              <div>
                <h2 className="text-xl font-extrabold text-foreground">Milestone Tracker</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Check off milestones as you progress through each stage of your startup journey.
                </p>
              </div>
              <MilestoneTracker
                milestones={milestones}
                loading={milestonesLoading}
                selectedStage={selectedMilestoneStage}
                onStageChange={setSelectedMilestoneStage}
                onToggle={toggleMilestone}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Idea Detail Panel ──────────────────────────────────────────────── */}
      <IdeaDetailPanel
        idea={selectedIdea}
        isOpen={panelOpen}
        onClose={handleClosePanel}
        onVote={handleVote}
        userId={user?.id}
        authorName={profile?.display_name || user?.email || "Anonymous"}
        isLoggedIn={isLoggedIn}
      />
    </div>
  );
}
