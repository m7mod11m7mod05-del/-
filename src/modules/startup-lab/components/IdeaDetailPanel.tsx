// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/IdeaDetailPanel.tsx
//
// Slide-in side panel — full idea detail with three tabs:
//   AI Analysis · Comments · (Start Project button always visible in header)
//
// Start Project button is shown only to the idea author.
// It opens StartProjectWizard which writes to startup_projects,
// startup_team_members, startup_milestones, and startup_tasks.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import {
  X, ArrowUp, Tag, User, Calendar, Flame,
  FlaskConical, MessageCircle, Rocket, ExternalLink,
} from "lucide-react";
import type { IdeaWithMeta } from "../types";
import { STAGE_LABELS, SECTOR_LABELS, STAGE_COLORS } from "../types";
import { IdeaCommentSection }  from "./IdeaCommentSection";
import { IdeaAnalysisPanel }   from "./IdeaAnalysisPanel";
import { StartProjectWizard }  from "./StartProjectWizard";
import { useIdeaAnalysis }     from "../hooks/useIdeaAnalysis";
import { useStartProject }     from "../hooks/useStartProject";

// ── Props ──────────────────────────────────────────────────────────────────

interface IdeaDetailPanelProps {
  idea: IdeaWithMeta | null;
  isOpen: boolean;
  onClose: () => void;
  onVote: (ideaId: string) => void;
  userId?: string;
  authorName?: string;
  isLoggedIn: boolean;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
  });
}

type DetailTab = "analysis" | "comments";

// ── Component ──────────────────────────────────────────────────────────────

export function IdeaDetailPanel({
  idea,
  isOpen,
  onClose,
  onVote,
  userId,
  authorName,
  isLoggedIn,
}: IdeaDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>("analysis");

  // ── Analysis ────────────────────────────────────────────────────────────
  const { state: analysisState, analyse, reset: resetAnalysis } = useIdeaAnalysis(idea?.id);

  // ── Start Project ────────────────────────────────────────────────────────
  const { status: projectStatus, openWizard, closeWizard, submit } =
    useStartProject(idea?.id, userId, idea?.sector);

  const isAuthor = !!userId && !!idea && idea.author_id === userId;

  // ── Side-effects ─────────────────────────────────────────────────────────

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && projectStatus.phase !== "open") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose, projectStatus.phase]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  // Reset state when a different idea is opened
  useEffect(() => {
    resetAnalysis();
    setActiveTab("analysis");
  }, [idea?.id]);

  // ── Helpers ───────────────────────────────────────────────────────────────

  const tabBtn = (tab: DetailTab, icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full border transition-all
        ${activeTab === tab
          ? "bg-primary text-primary-foreground border-primary"
          : "bg-muted/40 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
        }`}
    >
      {icon}
      {label}
    </button>
  );

  // Derive wizard props from hook status
  const wizardOpen      = projectStatus.phase === "open" || projectStatus.phase === "submitting" || projectStatus.phase === "success";
  const wizardSubmitting= projectStatus.phase === "submitting";
  const wizardError     = projectStatus.phase === "error" ? projectStatus.message : undefined;
  const wizardResult    = projectStatus.phase === "success" ? projectStatus.result : undefined;
  const alreadyExists   = projectStatus.phase === "idle" && !!projectStatus.existing;

  return (
    <>
      {/* ── Backdrop ────────────────────────────────────────────────────── */}
      <div
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300
          ${isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* ── Slide-in panel ──────────────────────────────────────────────── */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={idea?.title || "Idea detail"}
        className={`fixed top-0 right-0 h-full z-50 w-full max-w-xl bg-background border-l border-border
          shadow-2xl flex flex-col transition-transform duration-300 ease-out
          ${isOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Panel header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/20 flex-shrink-0">
          <span className="text-sm font-semibold text-foreground">Idea Detail</span>
          <div className="flex items-center gap-2">
            {/* Start Project / View Project button */}
            {isAuthor && isLoggedIn && (
              alreadyExists ? (
                <a
                  href={`/projects/${projectStatus.phase === "idle" && projectStatus.existing ? projectStatus.existing.id : ""}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-500/15 border border-green-500/30 text-green-400 hover:bg-green-500/25 transition"
                >
                  <ExternalLink size={12} />
                  View Project
                </a>
              ) : (
                <button
                  onClick={openWizard}
                  disabled={projectStatus.phase === "checking"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 disabled:opacity-40 transition"
                >
                  <Rocket size={12} />
                  Start Project
                </button>
              )
            )}
            <button
              onClick={onClose}
              aria-label="Close panel"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
          {idea && (
            <>
              {/* ── Idea header ──────────────────────────────────────────── */}
              <div className="flex flex-col gap-4">

                {/* Stage / sector / featured badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${STAGE_COLORS[idea.stage]}`}>
                    {STAGE_LABELS[idea.stage]}
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-secondary/50 border border-border text-secondary-foreground">
                    {SECTOR_LABELS[idea.sector]}
                  </span>
                  {idea.is_featured && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 flex items-center gap-1">
                      <Flame size={11} fill="currentColor" /> Featured
                    </span>
                  )}
                </div>

                {/* Title */}
                <h2 className="text-xl font-bold text-foreground leading-snug">{idea.title}</h2>

                {/* Vote + meta */}
                <div className="flex items-center gap-4 flex-wrap">
                  <button
                    onClick={() => onVote(idea.id)}
                    disabled={!isLoggedIn}
                    aria-label={idea.has_voted ? "Remove vote" : "Upvote this idea"}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold transition-all
                      ${idea.has_voted
                        ? "bg-primary/20 border-primary text-primary"
                        : "bg-muted/50 border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
                      }
                      ${!isLoggedIn ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <ArrowUp size={15} />
                    {idea.upvotes} {idea.upvotes === 1 ? "vote" : "votes"}
                  </button>

                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <User size={13} /> {idea.author_name}
                  </span>
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Calendar size={13} /> {formatDate(idea.created_at)}
                  </span>
                </div>

                {/* Description */}
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                  {idea.description}
                </p>

                {/* Tags */}
                {idea.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {idea.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border"
                      >
                        <Tag size={10} /> {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Start Project CTA banner — visible to author only, below description */}
                {isAuthor && isLoggedIn && !alreadyExists && (
                  <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-primary/10 to-purple-500/10 border border-primary/20 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Ready to build this?</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Convert this idea into a project with team, milestones & tasks.
                      </p>
                    </div>
                    <button
                      onClick={openWizard}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition shadow-sm shadow-primary/20 flex-shrink-0"
                    >
                      <Rocket size={14} />
                      Start Project
                    </button>
                  </div>
                )}
              </div>

              {/* ── Tab row ───────────────────────────────────────────────── */}
              <div className="flex items-center gap-2 border-b border-border pb-4">
                {tabBtn("analysis", <FlaskConical size={14} />, "AI Analysis")}
                {tabBtn("comments", <MessageCircle size={14} />, "Comments")}
              </div>

              {/* ── Analysis tab ──────────────────────────────────────────── */}
              {activeTab === "analysis" && (
                <IdeaAnalysisPanel
                  status={analysisState.status}
                  result={analysisState.status === "success" ? analysisState.result : undefined}
                  error={analysisState.status === "error" ? analysisState.message : undefined}
                  description={idea.description}
                  isLoggedIn={isLoggedIn}
                  onAnalyse={() => analyse(idea.description, idea.id)}
                />
              )}

              {/* ── Comments tab ──────────────────────────────────────────── */}
              {activeTab === "comments" && (
                <IdeaCommentSection
                  ideaId={idea.id}
                  userId={userId}
                  authorName={authorName}
                  isLoggedIn={isLoggedIn}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* ── Start Project Wizard (portal-style, renders above panel) ────── */}
      {idea && wizardOpen && (
        <StartProjectWizard
          isOpen={wizardOpen}
          ideaTitle={idea.title}
          ideaStage={idea.stage}
          isSubmitting={wizardSubmitting}
          submitError={wizardError}
          successResult={wizardResult}
          onSubmit={submit}
          onClose={closeWizard}
        />
      )}
    </>
  );
}
