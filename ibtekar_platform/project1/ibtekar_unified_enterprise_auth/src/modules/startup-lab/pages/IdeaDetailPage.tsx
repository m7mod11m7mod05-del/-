// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/IdeaDetailPage.tsx
//
// Route: /startup-lab/ideas/:ideaId
// Standalone page for a single idea — full layout (not a panel):
//   - Left: idea header, description, tags, author, voting
//   - Right: tabbed analysis + comments
//   - Bottom: "Start Project" CTA for the author
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowUp, Tag, User, Calendar, Flame,
  FlaskConical, MessageCircle, Rocket, ExternalLink,
  Lightbulb, Share2, CheckCircle2, AlertCircle,
  TrendingUp, Clock,
} from "lucide-react";
import { useAuth }              from "@/contexts/AuthContext";
import { useI18n }              from "@/contexts/I18nContext";
import { ideaApiService }       from "../services/ideaApiService";
import { useIdeaAnalysis }      from "../hooks/useIdeaAnalysis";
import { useStartProject }      from "../hooks/useStartProject";
import { IdeaCommentSection }   from "../components/IdeaCommentSection";
import { IdeaAnalysisPanel }    from "../components/IdeaAnalysisPanel";
import { StartProjectWizard }   from "../components/StartProjectWizard";
import type { IdeaWithMeta }    from "../types";
import { STAGE_LABELS, SECTOR_LABELS, STAGE_COLORS } from "../types";

// ── Skeleton ───────────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 animate-pulse">
      <div className="h-5 w-32 bg-muted rounded mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 flex flex-col gap-5">
          <div className="flex gap-2">
            <div className="h-6 w-16 bg-muted rounded-full" />
            <div className="h-6 w-20 bg-muted rounded-full" />
          </div>
          <div className="h-8 bg-muted rounded w-4/5" />
          <div className="h-8 bg-muted rounded w-3/5" />
          <div className="space-y-2 mt-2">
            {[1,2,3,4,5].map(i => <div key={i} className={`h-4 bg-muted rounded ${i === 5 ? "w-2/3" : "w-full"}`} />)}
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className="h-64 bg-muted rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function IdeaDetailPage() {
  const { ideaId } = useParams<{ ideaId: string }>();
  const navigate   = useNavigate();
  const { user, profile } = useAuth();
  const { dir } = useI18n();
  const isLoggedIn = !!user;

  const [idea, setIdea]       = useState<IdeaWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<"analysis" | "comments">("analysis");
  const [copied, setCopied] = useState(false);

  // ── Data fetching ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!ideaId) return;
    setLoading(true);
    ideaApiService.fetchIdeaById(ideaId, user?.id).then((data) => {
      if (!data) setNotFound(true);
      else setIdea(data);
      setLoading(false);
    });
  }, [ideaId, user?.id]);

  // ── Analysis & project hooks ─────────────────────────────────────────────
  const { state: analysisState, analyse } = useIdeaAnalysis(ideaId);
  const { status: projectStatus, openWizard, closeWizard, submit } =
    useStartProject(ideaId, user?.id, idea?.sector);

  const isAuthor = !!user && !!idea && idea.author_id === user.id;

  // ── Voting ───────────────────────────────────────────────────────────────
  const handleVote = useCallback(async () => {
    if (!ideaId || !user) return;
    await ideaApiService.voteOnIdea(ideaId, user.id);
    setIdea((prev) => {
      if (!prev) return prev;
      const willVote = !prev.has_voted;
      return {
        ...prev, has_voted: willVote,
        upvotes: willVote ? prev.upvotes + 1 : Math.max(prev.upvotes - 1, 0),
      };
    });
  }, [ideaId, user]);

  // ── Share ────────────────────────────────────────────────────────────────
  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // ── Wizard state ─────────────────────────────────────────────────────────
  const wizardOpen       = ["open", "submitting", "success"].includes(projectStatus.phase);
  const wizardSubmitting = projectStatus.phase === "submitting";
  const wizardError      = projectStatus.phase === "error" ? projectStatus.message : undefined;
  const wizardResult     = projectStatus.phase === "success" ? projectStatus.result : undefined;
  const alreadyExists    = projectStatus.phase === "idle" && !!projectStatus.existing;

  if (loading) return <div className="min-h-screen bg-background"><PageSkeleton /></div>;

  if (notFound) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center py-20 flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center">
          <AlertCircle size={28} className="text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Idea not found</h2>
          <p className="text-sm text-muted-foreground mt-1">This idea may have been removed or doesn't exist.</p>
        </div>
        <Link to="/startup-lab/ideas"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition">
          <ArrowLeft size={15} /> Browse Ideas
        </Link>
      </div>
    </div>
  );

  if (!idea) return null;

  const formattedDate = new Date(idea.created_at).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
  });

  return (
    <div className="min-h-screen bg-background" dir={dir}>

      {/* ── Breadcrumb / back nav ─────────────────────────────────────── */}
      <div className="border-b border-border bg-card/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link to="/startup-lab" className="hover:text-foreground transition">Startup Lab</Link>
            <span className="opacity-40">/</span>
            <Link to="/startup-lab/ideas" className="hover:text-foreground transition">Ideas</Link>
            <span className="opacity-40">/</span>
            <span className="text-foreground font-medium line-clamp-1 max-w-[200px]">{idea.title}</span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">

        {/* ── Start Project CTA banner (author only) ────────────────────── */}
        {isAuthor && !alreadyExists && (
          <div className="mb-8 flex items-center justify-between gap-4 bg-gradient-to-r from-primary/10 via-primary/5 to-purple-500/10 border border-primary/20 rounded-2xl px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
                <Rocket size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Ready to build this?</p>
                <p className="text-xs text-muted-foreground mt-0.5">Convert this idea into a structured project with team, tasks & milestones.</p>
              </div>
            </div>
            <button onClick={openWizard}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition shadow-md shadow-primary/20 flex-shrink-0">
              <Rocket size={14} /> Start Project
            </button>
          </div>
        )}

        {alreadyExists && projectStatus.phase === "idle" && projectStatus.existing && (
          <div className="mb-8 flex items-center justify-between gap-4 bg-green-500/5 border border-green-500/20 rounded-2xl px-5 py-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={20} className="text-green-400 flex-shrink-0" />
              <div>
                <p className="text-sm font-bold text-foreground">Project already launched</p>
                <p className="text-xs text-muted-foreground mt-0.5">{projectStatus.existing.name}</p>
              </div>
            </div>
            <Link to={`/startup-lab/projects/${projectStatus.existing.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-green-500/15 border border-green-500/30 text-green-400 hover:bg-green-500/25 transition flex-shrink-0">
              <ExternalLink size={13} /> View Project
            </Link>
          </div>
        )}

        {/* ── Main two-column layout ────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">

          {/* Left: idea content */}
          <div className="lg:col-span-3 flex flex-col gap-6">

            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${STAGE_COLORS[idea.stage]}`}>
                {STAGE_LABELS[idea.stage]}
              </span>
              <span className="text-xs px-3 py-1 rounded-full bg-secondary border border-border text-secondary-foreground font-medium">
                {SECTOR_LABELS[idea.sector]}
              </span>
              {idea.is_featured && (
                <span className="text-xs px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 font-semibold flex items-center gap-1">
                  <Flame size={11} fill="currentColor" /> Featured
                </span>
              )}
            </div>

            {/* Title */}
            <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground leading-tight tracking-tight">
              {idea.title}
            </h1>

            {/* Meta row */}
            <div className="flex items-center gap-5 flex-wrap text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <User size={14} className="text-primary" />
                <span className="font-medium text-foreground">{idea.author_name}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={14} />
                {formattedDate}
              </span>
              <span className="flex items-center gap-1.5">
                <TrendingUp size={14} />
                {idea.upvotes} vote{idea.upvotes !== 1 ? "s" : ""}
              </span>
              <span className="flex items-center gap-1.5">
                <MessageCircle size={14} />
                {idea.comment_count} comment{idea.comment_count !== 1 ? "s" : ""}
              </span>
            </div>

            {/* Divider */}
            <div className="h-px bg-border" />

            {/* Description */}
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <p className="text-base text-foreground leading-relaxed whitespace-pre-wrap">
                {idea.description}
              </p>
            </div>

            {/* Tags */}
            {idea.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {idea.tags.map((tag) => (
                  <span key={tag}
                    className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full bg-muted border border-border text-muted-foreground font-medium">
                    <Tag size={12} /> {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Action bar */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleVote}
                disabled={!isLoggedIn}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border font-semibold text-sm transition-all
                  ${idea.has_voted
                    ? "bg-primary/15 border-primary text-primary"
                    : "bg-card border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
                  }
                  ${!isLoggedIn ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <ArrowUp size={16} className={idea.has_voted ? "fill-primary" : ""} />
                {idea.has_voted ? "Voted" : "Upvote"} · {idea.upvotes}
              </button>

              <button onClick={handleShare}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground hover:border-primary/40 text-sm font-medium transition">
                {copied ? <CheckCircle2 size={15} className="text-green-400" /> : <Share2 size={15} />}
                {copied ? "Copied!" : "Share"}
              </button>

              {isAuthor && !alreadyExists && (
                <button onClick={openWizard}
                  className="ms-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition shadow-sm shadow-primary/20">
                  <Rocket size={15} /> Start Project
                </button>
              )}
            </div>
          </div>

          {/* Right: analysis + comments */}
          <div className="lg:col-span-2 flex flex-col gap-4">

            {/* Tab nav */}
            <div className="flex gap-2 bg-card border border-border rounded-xl p-1">
              {[
                { id: "analysis" as const, icon: <FlaskConical size={14} />, label: "AI Analysis" },
                { id: "comments" as const, icon: <MessageCircle size={14} />, label: `Comments (${idea.comment_count})` },
              ].map(({ id, icon, label }) => (
                <button key={id} onClick={() => setActiveTab(id)}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all
                    ${activeTab === id
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  {icon} {label}
                </button>
              ))}
            </div>

            {/* Tab content */}
            <div className="bg-card border border-border rounded-2xl p-5">
              {activeTab === "analysis" ? (
                <IdeaAnalysisPanel
                  status={analysisState.status}
                  result={analysisState.status === "success" ? analysisState.result : undefined}
                  error={analysisState.status === "error" ? analysisState.message : undefined}
                  description={idea.description}
                  isLoggedIn={isLoggedIn}
                  onAnalyse={() => analyse(idea.description, idea.id)}
                />
              ) : (
                <IdeaCommentSection
                  ideaId={idea.id}
                  userId={user?.id}
                  authorName={profile?.display_name || user?.email || "Anonymous"}
                  isLoggedIn={isLoggedIn}
                />
              )}
            </div>

            {/* Author card */}
            <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/20 flex items-center justify-center flex-shrink-0">
                <User size={18} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">{idea.author_name}</p>
                <p className="text-xs text-muted-foreground">Idea author</p>
              </div>
              <Link to={`/startup-lab/ideas?q=${encodeURIComponent(idea.author_name)}`}
                className="ms-auto text-xs text-primary hover:underline font-medium whitespace-nowrap">
                More ideas →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Start Project Wizard ──────────────────────────────────────────── */}
      {wizardOpen && (
        <StartProjectWizard
          isOpen={wizardOpen}
          ideaTitle={idea.title}
          ideaStage={idea.stage}
          isSubmitting={wizardSubmitting}
          submitError={wizardError}
          successResult={wizardResult}
          onSubmit={(form) => submit(form).then(() => {
            if (projectStatus.phase === "success") {
              navigate(`/startup-lab/projects/${projectStatus.result?.project.id}`);
            }
          })}
          onClose={closeWizard}
        />
      )}
    </div>
  );
}
