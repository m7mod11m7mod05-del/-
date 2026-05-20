// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/IdeaFeedPage.tsx
//
// Route: /startup-lab/ideas
// Full-page idea browsing experience:
//   - Hero header with live stats
//   - Sidebar filters (stage, sector) + top search bar
//   - Masonry-style idea grid
//   - IdeaDetailPanel slide-in on card click
//   - Submit idea inline when logged in
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useCallback, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Lightbulb, Search, Plus, X, SlidersHorizontal,
  TrendingUp, Users, MessageCircle, Flame,
  ArrowUpRight, ChevronDown, LayoutGrid, List,
  Sparkles, Filter,
} from "lucide-react";
import { useAuth }          from "@/contexts/AuthContext";
import { useI18n }          from "@/contexts/I18nContext";
import { useIdeas }         from "../hooks/useIdeas";
import { IdeaCard }         from "../components/IdeaCard";
import { IdeaDetailPanel }  from "../components/IdeaDetailPanel";
import { IdeaSubmitForm }   from "../components/IdeaSubmitForm";
import type { IdeaWithMeta, StartupStage, StartupSector } from "../types";
import {
  STAGE_LABELS, SECTOR_LABELS, STAGE_COLORS,
  type CreateIdeaPayload,
} from "../types";

// ── Constants ──────────────────────────────────────────────────────────────

const STAGES: StartupStage[] = ["idea", "validation", "mvp", "growth", "scale"];
const SECTORS: StartupSector[] = [
  "fintech", "healthtech", "edtech", "agritech",
  "cleantech", "saas", "ecommerce", "other",
];

const SORT_OPTIONS = [
  { value: "newest",  label: "Newest first" },
  { value: "popular", label: "Most upvoted" },
  { value: "discussed", label: "Most discussed" },
] as const;
type SortOption = typeof SORT_OPTIONS[number]["value"];

// ── Micro components ───────────────────────────────────────────────────────

function FilterChip({
  label, active, onClick,
}: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-150 whitespace-nowrap
        ${active
          ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20"
          : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
        }`}
    >
      {label}
    </button>
  );
}

function EmptyState({ hasFilters, onClear, onSubmit, isLoggedIn }: {
  hasFilters: boolean; onClear: () => void; onSubmit: () => void; isLoggedIn: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-5 text-center">
      <div className="relative">
        <div className="w-20 h-20 rounded-3xl bg-muted flex items-center justify-center">
          <Lightbulb size={36} className="text-muted-foreground/40" />
        </div>
        <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Sparkles size={14} className="text-primary" />
        </div>
      </div>
      <div>
        <p className="text-lg font-bold text-foreground">
          {hasFilters ? "No ideas match these filters" : "No ideas yet"}
        </p>
        <p className="text-sm text-muted-foreground mt-1 max-w-xs">
          {hasFilters
            ? "Try widening your search or clearing the filters."
            : "Be the first to share a startup idea with the community."}
        </p>
      </div>
      {hasFilters ? (
        <button onClick={onClear}
          className="px-5 py-2 rounded-full text-sm font-semibold bg-muted border border-border text-foreground hover:border-primary/40 transition">
          Clear filters
        </button>
      ) : isLoggedIn ? (
        <button onClick={onSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition">
          <Plus size={15} /> Submit an idea
        </button>
      ) : (
        <Link to="/auth"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition">
          Sign in to contribute <ArrowUpRight size={15} />
        </Link>
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="flex-1 flex flex-col gap-2">
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-full" />
          <div className="h-3 bg-muted rounded w-5/6" />
        </div>
        <div className="w-12 h-12 bg-muted rounded-lg flex-shrink-0" />
      </div>
      <div className="flex gap-2">
        <div className="h-5 w-16 bg-muted rounded-full" />
        <div className="h-5 w-20 bg-muted rounded-full" />
      </div>
      <div className="h-px bg-border" />
      <div className="flex justify-between">
        <div className="h-3 w-20 bg-muted rounded" />
        <div className="h-3 w-16 bg-muted rounded" />
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

export default function IdeaFeedPage() {
  const { user, profile } = useAuth();
  const { dir } = useI18n();
  const isLoggedIn = !!user;
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    ideas, loading, error,
    filters, setFilterStage, setFilterSector, setSearch, resetFilters,
    createIdea, voteOnIdea,
  } = useIdeas(user?.id);

  // UI state
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [selectedIdea, setSelectedIdea] = useState<IdeaWithMeta | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Sync search from URL on mount
  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setSearch(q);
  }, []);

  // Sort ideas client-side
  const sorted = [...ideas].sort((a, b) => {
    if (sortBy === "popular")   return b.upvotes - a.upvotes;
    if (sortBy === "discussed") return b.comment_count - a.comment_count;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const hasFilters =
    filters.stage !== "all" || filters.sector !== "all" || filters.search.trim() !== "";

  // Handlers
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
      return {
        ...prev, has_voted: willVote,
        upvotes: willVote ? prev.upvotes + 1 : Math.max(prev.upvotes - 1, 0),
      };
    });
  }, [voteOnIdea]);

  const handleSubmitIdea = useCallback(async (payload: CreateIdeaPayload) => {
    await createIdea(payload);
    setShowSubmitForm(false);
  }, [createIdea]);

  const handleSearch = (q: string) => {
    setSearch(q);
    if (q) setSearchParams({ q });
    else setSearchParams({});
  };

  // Stats
  const totalUpvotes  = ideas.reduce((s, i) => s + i.upvotes, 0);
  const totalComments = ideas.reduce((s, i) => s + i.comment_count, 0);
  const contributors  = [...new Set(ideas.map((i) => i.author_id))].length;

  return (
    <div className="min-h-screen bg-background" dir={dir}>

      {/* ── Page Header ─────────────────────────────────────────────────── */}
      <div className="border-b border-border bg-card/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Lightbulb size={20} className="text-primary" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-foreground tracking-tight">Idea Feed</h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Community startup ideas — vote, discuss, build
                </p>
              </div>
            </div>

            {/* Stats pills */}
            <div className="flex items-center gap-3 flex-wrap">
              {[
                { icon: <Lightbulb size={13} />, val: ideas.length, label: "ideas" },
                { icon: <TrendingUp size={13} />, val: totalUpvotes, label: "votes" },
                { icon: <MessageCircle size={13} />, val: totalComments, label: "comments" },
                { icon: <Users size={13} />, val: contributors, label: "builders" },
              ].map(({ icon, val, label }) => (
                <div key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border text-xs font-semibold text-muted-foreground">
                  <span className="text-primary">{icon}</span>
                  <span className="text-foreground">{val}</span>
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex gap-6">

        {/* ── Sidebar filters (desktop) ──────────────────────────────────── */}
        <aside className="hidden lg:flex flex-col gap-5 w-56 flex-shrink-0 sticky top-4 h-fit">

          {/* Stage filter */}
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Stage</p>
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => setFilterStage("all")}
                className={`text-start px-3 py-2 rounded-lg text-sm font-medium transition-all
                  ${filters.stage === "all"
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
              >
                All Stages
              </button>
              {STAGES.map((s) => (
                <button key={s} onClick={() => setFilterStage(s)}
                  className={`text-start px-3 py-2 rounded-lg text-sm font-medium transition-all
                    ${filters.stage === s
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                >
                  <span className={`inline-flex items-center gap-2`}>
                    <span className={`w-2 h-2 rounded-full ${
                      s === "idea"       ? "bg-yellow-400" :
                      s === "validation" ? "bg-blue-400" :
                      s === "mvp"        ? "bg-purple-400" :
                      s === "growth"     ? "bg-green-400" : "bg-orange-400"
                    }`} />
                    {STAGE_LABELS[s]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Sector filter */}
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">Sector</p>
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => setFilterSector("all")}
                className={`text-start px-3 py-2 rounded-lg text-sm font-medium transition-all
                  ${filters.sector === "all"
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
              >
                All Sectors
              </button>
              {SECTORS.map((s) => (
                <button key={s} onClick={() => setFilterSector(s)}
                  className={`text-start px-3 py-2 rounded-lg text-sm font-medium transition-all
                    ${filters.sector === s
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                >
                  {SECTOR_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          {hasFilters && (
            <button onClick={resetFilters}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-border text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition">
              <X size={13} /> Clear filters
            </button>
          )}
        </aside>

        {/* ── Main content ───────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 flex flex-col gap-5">

          {/* Toolbar */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Search ideas…"
                value={filters.search}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full bg-card border border-border rounded-xl ps-9 pe-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition"
              />
              {filters.search && (
                <button onClick={() => handleSearch("")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Mobile filter toggle */}
            <button
              onClick={() => setShowMobileFilters((v) => !v)}
              className="lg:hidden flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border text-sm text-muted-foreground hover:text-foreground transition"
            >
              <Filter size={14} />
              Filters
              {hasFilters && <span className="w-2 h-2 rounded-full bg-primary" />}
            </button>

            {/* Sort */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="appearance-none bg-card border border-border rounded-xl px-4 py-2.5 pe-8 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>

            {/* View toggle */}
            <div className="flex items-center bg-card border border-border rounded-xl p-1 gap-0.5">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg transition-all ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg transition-all ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                <List size={14} />
              </button>
            </div>

            {/* Submit button */}
            {isLoggedIn ? (
              <button
                onClick={() => setShowSubmitForm((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition
                  ${showSubmitForm
                    ? "bg-muted border border-border text-foreground"
                    : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm shadow-primary/20"
                  }`}
              >
                {showSubmitForm ? <X size={14} /> : <Plus size={14} />}
                {showSubmitForm ? "Cancel" : "New Idea"}
              </button>
            ) : (
              <Link to="/auth"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition">
                <Plus size={14} /> Submit idea
              </Link>
            )}
          </div>

          {/* Mobile filters */}
          {showMobileFilters && (
            <div className="lg:hidden bg-card border border-border rounded-xl p-4 flex flex-col gap-4">
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Stage</p>
                <div className="flex flex-wrap gap-2">
                  <FilterChip label="All" active={filters.stage === "all"} onClick={() => setFilterStage("all")} />
                  {STAGES.map((s) => (
                    <FilterChip key={s} label={STAGE_LABELS[s]} active={filters.stage === s} onClick={() => setFilterStage(s)} />
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Sector</p>
                <div className="flex flex-wrap gap-2">
                  <FilterChip label="All" active={filters.sector === "all"} onClick={() => setFilterSector("all")} />
                  {SECTORS.map((s) => (
                    <FilterChip key={s} label={SECTOR_LABELS[s]} active={filters.sector === s} onClick={() => setFilterSector(s)} />
                  ))}
                </div>
              </div>
              {hasFilters && (
                <button onClick={() => { resetFilters(); setShowMobileFilters(false); }}
                  className="self-start px-4 py-1.5 text-sm text-muted-foreground border border-border rounded-lg hover:text-foreground transition">
                  Clear all
                </button>
              )}
            </div>
          )}

          {/* Active filters row */}
          {hasFilters && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Active filters:</span>
              {filters.stage !== "all" && (
                <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border font-medium ${STAGE_COLORS[filters.stage as StartupStage]}`}>
                  {STAGE_LABELS[filters.stage as StartupStage]}
                  <button onClick={() => setFilterStage("all")} className="opacity-70 hover:opacity-100">
                    <X size={11} />
                  </button>
                </span>
              )}
              {filters.sector !== "all" && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-secondary border border-border text-secondary-foreground font-medium">
                  {SECTOR_LABELS[filters.sector as StartupSector]}
                  <button onClick={() => setFilterSector("all")} className="opacity-70 hover:opacity-100">
                    <X size={11} />
                  </button>
                </span>
              )}
              {filters.search && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-muted border border-border text-muted-foreground font-medium">
                  "{filters.search}"
                  <button onClick={() => handleSearch("")} className="opacity-70 hover:opacity-100">
                    <X size={11} />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Submit form */}
          {showSubmitForm && isLoggedIn && (
            <div className="bg-card border border-primary/20 rounded-2xl p-6 shadow-sm ring-1 ring-primary/10">
              <div className="flex items-center gap-2 mb-5 pb-4 border-b border-border">
                <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Lightbulb size={14} className="text-primary" />
                </div>
                <h3 className="font-bold text-foreground">Share a New Idea</h3>
              </div>
              <IdeaSubmitForm onSubmit={handleSubmitIdea} onCancel={() => setShowSubmitForm(false)} />
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {/* Result count */}
          {!loading && ideas.length > 0 && (
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{sorted.length}</span> idea{sorted.length !== 1 ? "s" : ""}
              {hasFilters ? " matching filters" : ""}
            </p>
          )}

          {/* Grid / List */}
          {loading ? (
            <div className={viewMode === "grid"
              ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
              : "flex flex-col gap-3"}>
              {Array.from({ length: 9 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : sorted.length === 0 ? (
            <EmptyState
              hasFilters={hasFilters}
              onClear={resetFilters}
              onSubmit={() => setShowSubmitForm(true)}
              isLoggedIn={isLoggedIn}
            />
          ) : (
            <div className={viewMode === "grid"
              ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
              : "flex flex-col gap-3"}>
              {sorted.map((idea) => (
                <IdeaCard
                  key={idea.id}
                  idea={idea}
                  onUpvote={handleVote}
                  onClick={handleOpenIdea}
                  isLoggedIn={isLoggedIn}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Detail Panel ─────────────────────────────────────────────────── */}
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
