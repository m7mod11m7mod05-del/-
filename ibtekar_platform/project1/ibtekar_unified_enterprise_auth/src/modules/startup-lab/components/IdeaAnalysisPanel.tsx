// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/IdeaAnalysisPanel.tsx
//
// Displays AI analysis results for an idea:
//   - Three score gauges (innovation, market, feasibility) + overall
//   - Risks & Opportunities columns
//   - Strengths & Weaknesses columns
//   - Market size estimate, competitor summary, recommendation
//
// Also handles the "Run Analysis" trigger state (idle / loading / error).
// ─────────────────────────────────────────────────────────────────────────────

import { Loader2, FlaskConical, AlertCircle, RefreshCw,
  TrendingUp, ShieldAlert, Lightbulb, CheckCircle2, XCircle,
  Users, Swords, Star } from "lucide-react";
import type { IdeaAnalysisResult } from "../types";

// ── Score Gauge ────────────────────────────────────────────────────────────

function ScoreGauge({
  label,
  score,
  color,
}: {
  label: string;
  score: number;
  color: string; // Tailwind colour class (bg-*)
}) {
  const pct = Math.min(100, Math.max(0, score));
  const ringColor =
    pct >= 70 ? "text-green-400" : pct >= 40 ? "text-yellow-400" : "text-red-400";

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Circle */}
      <div className="relative w-20 h-20">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor"
            strokeWidth="2.5" className="text-border" />
          <circle cx="18" cy="18" r="15.9" fill="none"
            stroke="currentColor" strokeWidth="2.5"
            strokeDasharray={`${pct} ${100 - pct}`}
            strokeLinecap="round"
            className={ringColor} />
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center text-lg font-bold ${ringColor}`}>
          {pct}
        </span>
      </div>
      <span className="text-xs font-medium text-muted-foreground text-center leading-tight">
        {label}
      </span>
    </div>
  );
}

// ── Overall Score Badge ────────────────────────────────────────────────────

function OverallBadge({ score }: { score: number }) {
  const grade =
    score >= 80 ? { label: "Excellent", cls: "bg-green-500/20 text-green-400 border-green-500/30" }
    : score >= 60 ? { label: "Good",      cls: "bg-blue-500/20 text-blue-400 border-blue-500/30" }
    : score >= 40 ? { label: "Fair",      cls: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" }
    :               { label: "Weak",      cls: "bg-red-500/20 text-red-400 border-red-500/30" };

  return (
    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-semibold ${grade.cls}`}>
      <Star size={13} fill="currentColor" />
      Overall {score}/100 — {grade.label}
    </div>
  );
}

// ── List Card ──────────────────────────────────────────────────────────────

function ListCard({
  title, items, icon, iconClass,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  iconClass: string;
}) {
  if (!items.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-3">
      <div className={`flex items-center gap-2 text-sm font-semibold ${iconClass}`}>
        {icon}
        {title}
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-foreground leading-relaxed">
            <span className={`mt-1 flex-shrink-0 w-1.5 h-1.5 rounded-full ${iconClass.replace("text-", "bg-")}`} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Text Block ─────────────────────────────────────────────────────────────

function TextBlock({
  label, value, icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  if (!value) return null;
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        {icon}
        {label}
      </div>
      <p className="text-sm text-foreground leading-relaxed">{value}</p>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

type PanelStatus = "idle" | "loading" | "success" | "error";

interface IdeaAnalysisPanelProps {
  status: PanelStatus;
  result?: IdeaAnalysisResult;
  error?: string;
  description: string;         // pre-filled idea text for the run button
  isLoggedIn: boolean;
  onAnalyse: () => void;
  onReset?: () => void;
}

export function IdeaAnalysisPanel({
  status,
  result,
  error,
  description,
  isLoggedIn,
  onAnalyse,
  onReset,
}: IdeaAnalysisPanelProps) {

  // ── Idle / not-logged-in state ─────────────────────────────────────────
  if (status === "idle") {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <FlaskConical size={22} className="text-primary" />
        </div>
        <div>
          <p className="font-semibold text-foreground">AI Idea Analysis</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Get innovation, market, and feasibility scores plus risks and opportunities — powered by AI.
          </p>
        </div>
        {isLoggedIn ? (
          <button
            onClick={onAnalyse}
            disabled={description.trim().length < 10}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm"
          >
            <FlaskConical size={15} />
            Run Analysis
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">
            <a href="/auth" className="text-primary hover:underline font-medium">Sign in</a> to run AI analysis.
          </p>
        )}
      </div>
    );
  }

  // ── Loading state ──────────────────────────────────────────────────────
  if (status === "loading") {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <Loader2 size={32} className="animate-spin text-primary" />
        <div>
          <p className="font-semibold text-foreground">Analysing your idea…</p>
          <p className="text-sm text-muted-foreground mt-1">This usually takes 5–10 seconds.</p>
        </div>
        <div className="flex gap-2 mt-1">
          {["Innovation", "Market", "Feasibility"].map((label) => (
            <span key={label} className="px-3 py-1 rounded-full bg-muted text-xs text-muted-foreground animate-pulse">
              {label}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────
  if (status === "error") {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
          <AlertCircle size={22} className="text-red-400" />
        </div>
        <div>
          <p className="font-semibold text-foreground">Analysis Failed</p>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">{error}</p>
        </div>
        <button
          onClick={onAnalyse}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-muted border border-border text-sm text-foreground hover:border-primary/40 transition"
        >
          <RefreshCw size={14} />
          Try Again
        </button>
      </div>
    );
  }

  // ── Success state ──────────────────────────────────────────────────────
  if (!result) return null;

  return (
    <div className="flex flex-col gap-5">

      {/* Overall badge + re-run button */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <OverallBadge score={result.overall_score} />
        <button
          onClick={onAnalyse}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition"
        >
          <RefreshCw size={12} />
          Re-analyse
        </button>
      </div>

      {/* Score gauges */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-around flex-wrap gap-6">
          <ScoreGauge label="Innovation"   score={result.innovation_score}   color="text-purple-400" />
          <ScoreGauge label="Market"       score={result.market_score}       color="text-blue-400" />
          <ScoreGauge label="Feasibility"  score={result.feasibility_score}  color="text-green-400" />
        </div>
      </div>

      {/* Risks + Opportunities */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ListCard
          title="Risks"
          items={result.risks}
          icon={<ShieldAlert size={14} />}
          iconClass="text-red-400"
        />
        <ListCard
          title="Opportunities"
          items={result.opportunities}
          icon={<TrendingUp size={14} />}
          iconClass="text-green-400"
        />
      </div>

      {/* Strengths + Weaknesses */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ListCard
          title="Strengths"
          items={result.strengths}
          icon={<CheckCircle2 size={14} />}
          iconClass="text-blue-400"
        />
        <ListCard
          title="Weaknesses"
          items={result.weaknesses}
          icon={<XCircle size={14} />}
          iconClass="text-yellow-400"
        />
      </div>

      {/* Text blocks */}
      <TextBlock
        label="Market Size Estimate"
        value={result.market_size_estimate}
        icon={<Users size={14} />}
      />
      <TextBlock
        label="Competitive Landscape"
        value={result.competitor_summary}
        icon={<Swords size={14} />}
      />
      <TextBlock
        label="Recommendation"
        value={result.recommendation}
        icon={<Lightbulb size={14} />}
      />
    </div>
  );
}
