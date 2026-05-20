// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/pages/ReputationPage.tsx
//
// Route: /startup-lab/reputation
//
// Three-panel layout:
//   Left  — Personal reputation card (points breakdown + level progress)
//   Center — Leaderboard table (top-50 builders by total points)
//   Right  — Badges showcase + recent activity feed
//
// Works for logged-out visitors too: leaderboard is always public; personal
// panels show a soft "sign in" prompt.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import { Link }     from "react-router-dom";
import {
  Trophy, Medal, Star, Zap, TrendingUp, Users, Lightbulb,
  Rocket, Award, Shield, ArrowUpRight, Sparkles, Crown,
  ChevronRight, Clock, CheckCircle2, BarChart3,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useReputation, useLeaderboard } from "../hooks/useReputation";
import {
  getLevel, getNextLevel, getLevelProgress,
  LEVEL_TIERS, POINT_VALUES, EVENT_LABELS,
  type UserReputation, type LeaderboardEntry, type LabBadge, type PointEvent,
} from "../services/reputationService";

// ─────────────────────────────────────────────────────────────────────────────
// ── Micro-components
// ─────────────────────────────────────────────────────────────────────────────

function Avatar({
  url, name, size = "md",
}: { url: string | null; name: string | null; size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "w-8 h-8 text-xs" : size === "lg" ? "w-14 h-14 text-xl" : "w-10 h-10 text-sm";
  const initials = (name ?? "?")[0]?.toUpperCase();
  if (url) {
    return (
      <img
        src={url} alt={name ?? ""}
        className={`${dim} rounded-full object-cover border border-border/60 flex-shrink-0`}
      />
    );
  }
  return (
    <div className={`${dim} rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-primary flex-shrink-0`}>
      {initials}
    </div>
  );
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return (
    <span className="flex items-center gap-1">
      <Crown className="w-4 h-4 text-amber-400" />
      <span className="font-black text-amber-400">#1</span>
    </span>
  );
  if (rank === 2) return (
    <span className="flex items-center gap-1">
      <Medal className="w-4 h-4 text-slate-300" />
      <span className="font-bold text-slate-300">#2</span>
    </span>
  );
  if (rank === 3) return (
    <span className="flex items-center gap-1">
      <Medal className="w-4 h-4 text-amber-600" />
      <span className="font-bold text-amber-600">#3</span>
    </span>
  );
  return <span className="text-sm text-muted-foreground font-medium">#{rank}</span>;
}

function ProgressBar({ pct, className = "" }: { pct: number; className?: string }) {
  return (
    <div className={`h-1.5 bg-muted rounded-full overflow-hidden ${className}`}>
      <div
        className="h-full bg-primary rounded-full transition-all duration-700"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function PointPill({
  icon, label, value, color,
}: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl bg-card border border-border px-3 py-2.5">
      <span className={`text-lg ${color}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground leading-none mb-0.5">{label}</p>
        <p className="text-base font-bold text-foreground leading-none">{value}</p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Left panel: Personal reputation card
// ─────────────────────────────────────────────────────────────────────────────

function PersonalCard({ rep, displayName, avatarUrl }: {
  rep:         UserReputation;
  displayName: string | null;
  avatarUrl:   string | null;
}) {
  const level     = getLevel(rep.total_points);
  const nextLevel = getNextLevel(rep.total_points);
  const progress  = getLevelProgress(rep.total_points);

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Header strip */}
      <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent relative">
        <div className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: "radial-gradient(circle at 20% 50%, hsl(var(--primary)/0.4) 0%, transparent 60%)",
          }}
        />
      </div>

      {/* Avatar + name */}
      <div className="px-5 pb-1 -mt-8 flex items-end gap-3">
        <div className="ring-4 ring-background rounded-full">
          <Avatar url={avatarUrl} name={displayName} size="lg" />
        </div>
        <div className="pb-1 min-w-0">
          <p className="font-bold text-foreground truncate">{displayName ?? "Anonymous"}</p>
          {rep.rank && (
            <p className="text-xs text-muted-foreground">
              Rank <span className="text-foreground font-semibold">#{rep.rank}</span> globally
            </p>
          )}
        </div>
      </div>

      {/* Points total + level */}
      <div className="px-5 py-4 border-b border-border">
        <div className="flex items-baseline gap-2 mb-1">
          <span className="text-4xl font-black text-foreground tabular-nums">
            {rep.total_points.toLocaleString()}
          </span>
          <span className="text-sm text-muted-foreground font-medium">Lab points</span>
        </div>

        {/* Level badge */}
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">{level.icon}</span>
          <span className={`text-sm font-bold ${level.color}`}>{level.label}</span>
        </div>

        {/* Progress to next level */}
        {nextLevel && (
          <div>
            <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
              <span>{progress}% to {nextLevel.label}</span>
              <span>{nextLevel.min - rep.total_points} pts needed</span>
            </div>
            <ProgressBar pct={progress} />
          </div>
        )}
        {!nextLevel && (
          <p className="text-xs text-amber-400 font-semibold flex items-center gap-1">
            <Crown className="w-3.5 h-3.5" /> Maximum level reached!
          </p>
        )}
      </div>

      {/* Breakdown */}
      <div className="p-5 grid grid-cols-2 gap-2">
        <PointPill icon="💡" label="From ideas"    value={rep.points_ideas}    color="text-yellow-400" />
        <PointPill icon="👍" label="From votes"    value={rep.points_votes}    color="text-pink-400"   />
        <PointPill icon="🚀" label="From projects" value={rep.points_projects} color="text-blue-400"   />
        <PointPill icon="🤝" label="From teams"    value={rep.points_teams}    color="text-green-400"  />
        {rep.points_badges > 0 && (
          <PointPill icon="🏅" label="Badge bonus" value={rep.points_badges}   color="text-amber-400"  />
        )}
      </div>

      {/* Level ladder */}
      <div className="px-5 pb-5">
        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Level path</p>
        <div className="space-y-2">
          {LEVEL_TIERS.map((tier) => {
            const reached = rep.total_points >= tier.min;
            const isCurrent = tier === getLevel(rep.total_points);
            return (
              <div key={tier.label}
                className={`flex items-center gap-2.5 text-xs transition-opacity
                  ${reached ? "opacity-100" : "opacity-30"}`}
              >
                <span className="text-base w-5 text-center">{tier.icon}</span>
                <span className={`font-semibold ${isCurrent ? tier.color : "text-foreground"}`}>
                  {tier.label}
                </span>
                <span className="text-muted-foreground ml-auto">{tier.min} pts</span>
                {reached && <CheckCircle2 className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SignInPrompt() {
  return (
    <div className="bg-card border border-border rounded-2xl p-8 flex flex-col items-center text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
        <Shield className="w-7 h-7 text-primary" />
      </div>
      <div>
        <p className="font-bold text-foreground mb-1">Track your reputation</p>
        <p className="text-sm text-muted-foreground">
          Sign in to see your points, badges, and rank on the leaderboard.
        </p>
      </div>
      <Link
        to="/auth"
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition"
      >
        Sign in <ArrowUpRight className="w-4 h-4" />
      </Link>

      {/* How to earn points */}
      <div className="w-full mt-2 rounded-xl bg-muted/50 border border-border p-4 text-left">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3">How to earn</p>
        <div className="space-y-2.5">
          {[
            { icon: "💡", label: "Submit an idea",    pts: POINT_VALUES.idea_submitted  },
            { icon: "👍", label: "Receive a vote",    pts: POINT_VALUES.vote_received   },
            { icon: "🚀", label: "Create a project",  pts: POINT_VALUES.project_created },
            { icon: "🤝", label: "Join a team",       pts: POINT_VALUES.team_joined     },
          ].map((r) => (
            <div key={r.label} className="flex items-center gap-2 text-sm">
              <span className="text-base w-5 text-center">{r.icon}</span>
              <span className="text-foreground flex-1">{r.label}</span>
              <span className="text-primary font-bold">+{r.pts}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Centre panel: Leaderboard
// ─────────────────────────────────────────────────────────────────────────────

type LeaderboardTab = "overall" | "ideas" | "projects" | "teams";

const TAB_CONFIG: {
  id: LeaderboardTab;
  label: string;
  icon: React.ReactNode;
  key: keyof LeaderboardEntry;
}[] = [
  { id: "overall",  label: "Overall",  icon: <Trophy className="w-3.5 h-3.5" />,     key: "total_points"    },
  { id: "ideas",    label: "Ideas",    icon: <Lightbulb className="w-3.5 h-3.5" />,  key: "points_ideas"    },
  { id: "projects", label: "Projects", icon: <Rocket className="w-3.5 h-3.5" />,     key: "points_projects" },
  { id: "teams",    label: "Teams",    icon: <Users className="w-3.5 h-3.5" />,      key: "points_teams"    },
];

function LeaderboardPanel({
  entries, loading, currentUserId,
}: { entries: LeaderboardEntry[]; loading: boolean; currentUserId?: string }) {
  const [tab, setTab] = useState<LeaderboardTab>("overall");

  const cfg = TAB_CONFIG.find((t) => t.id === tab)!;

  const sorted = [...entries].sort((a, b) => {
    const av = a[cfg.key] as number;
    const bv = b[cfg.key] as number;
    return bv - av;
  }).slice(0, 50);

  const top3 = sorted.slice(0, 3);
  const rest  = sorted.slice(3);

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b border-border">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-amber-400" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Leaderboard</h2>
          <span className="ms-auto text-xs text-muted-foreground">{entries.length} builders</span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted rounded-xl p-1">
          {TAB_CONFIG.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all
                ${tab === t.id
                  ? "bg-card shadow-sm text-foreground border border-border/60"
                  : "text-muted-foreground hover:text-foreground"
                }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="p-5 space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-muted-foreground text-sm">No activity yet — be the first!</p>
        </div>
      ) : (
        <>
          {/* Top 3 podium */}
          <div className="px-5 py-4 grid grid-cols-3 gap-3 border-b border-border">
            {[top3[1], top3[0], top3[2]].map((entry, i) => {
              if (!entry) return <div key={i} />;
              const podiumRank = i === 0 ? 2 : i === 1 ? 1 : 3;
              const level      = getLevel(entry.total_points);
              const isMe       = entry.user_id === currentUserId;

              return (
                <Link
                  to={`/profile/${entry.user_id}`}
                  key={entry.user_id}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all hover:shadow-md
                    ${podiumRank === 1
                      ? "bg-amber-500/5 border-amber-500/30 order-last md:order-none"
                      : "bg-muted/40 border-border hover:border-primary/30"
                    }
                    ${isMe ? "ring-2 ring-primary/40" : ""}
                  `}
                  style={{ order: podiumRank === 1 ? -1 : 0 }}
                >
                  <RankBadge rank={podiumRank} />
                  <Avatar url={entry.avatar_url} name={entry.display_name} size="sm" />
                  <p className="text-xs font-semibold text-foreground text-center leading-tight line-clamp-1">
                    {entry.display_name ?? "Anonymous"}
                  </p>
                  <p className="text-sm font-black text-primary">
                    {(entry[cfg.key] as number).toLocaleString()}
                  </p>
                  <span className={`text-[10px] font-semibold ${level.color}`}>{level.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Rows 4–50 */}
          <div className="divide-y divide-border/60">
            {rest.map((entry, idx) => {
              const rank   = idx + 4;
              const level  = getLevel(entry.total_points);
              const isMe   = entry.user_id === currentUserId;
              const pts    = entry[cfg.key] as number;

              return (
                <Link
                  to={`/profile/${entry.user_id}`}
                  key={entry.user_id}
                  className={`flex items-center gap-3 px-5 py-3 hover:bg-accent/40 transition-colors
                    ${isMe ? "bg-primary/5 border-l-2 border-primary" : ""}`}
                >
                  <span className="w-7 text-center text-sm text-muted-foreground font-medium flex-shrink-0">
                    {rank}
                  </span>
                  <Avatar url={entry.avatar_url} name={entry.display_name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {entry.display_name ?? "Anonymous"}
                      {isMe && <span className="ms-1.5 text-[10px] text-primary font-medium">(you)</span>}
                    </p>
                    <span className={`text-[11px] font-medium ${level.color}`}>
                      {level.icon} {level.label}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-primary tabular-nums">{pts.toLocaleString()}</span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Right panel: Badges + Activity feed
// ─────────────────────────────────────────────────────────────────────────────

function BadgesPanel({ badges, totalPoints }: { badges: LabBadge[]; totalPoints: number }) {
  const earned = new Set(badges.map((b) => b.key));

  // Grouped catalogue (we reconstruct from the earned list + static config)
  const groups: { label: string; icon: string; keys: string[] }[] = [
    { label: "Ideas",    icon: "💡", keys: ["lab_first_idea", "lab_idea_factory", "lab_visionary"]        },
    { label: "Votes",    icon: "👍", keys: ["lab_first_fan",  "lab_crowd_pleaser","lab_trending"]         },
    { label: "Projects", icon: "🚀", keys: ["lab_launcher",   "lab_serial_founder","lab_studio"]          },
    { label: "Teams",    icon: "🤝", keys: ["lab_team_player","lab_collaborator",  "lab_ecosystem"]       },
  ];

  // Build a lookup from earned badges
  const badgeByKey = Object.fromEntries(badges.map((b) => [b.key, b]));

  // Static fallback display config (matches the migration seed)
  const STATIC: Record<string, { name: string; icon: string; color_class: string }> = {
    lab_first_idea:      { name: "Spark",          icon: "💡", color_class: "bg-yellow-500/20 text-yellow-400"  },
    lab_idea_factory:    { name: "Idea Factory",   icon: "🏭", color_class: "bg-amber-500/20 text-amber-400"   },
    lab_visionary:       { name: "Visionary",      icon: "🔭", color_class: "bg-orange-500/20 text-orange-400" },
    lab_first_fan:       { name: "First Fan",      icon: "👏", color_class: "bg-pink-500/20 text-pink-400"     },
    lab_crowd_pleaser:   { name: "Crowd Pleaser",  icon: "🎉", color_class: "bg-rose-500/20 text-rose-400"     },
    lab_trending:        { name: "Trending",       icon: "🔥", color_class: "bg-red-500/20 text-red-400"       },
    lab_launcher:        { name: "Launcher",       icon: "🚀", color_class: "bg-blue-500/20 text-blue-400"     },
    lab_serial_founder:  { name: "Serial Founder", icon: "🏗️", color_class: "bg-indigo-500/20 text-indigo-400" },
    lab_studio:          { name: "Startup Studio", icon: "🏢", color_class: "bg-violet-500/20 text-violet-400" },
    lab_team_player:     { name: "Team Player",    icon: "🤝", color_class: "bg-green-500/20 text-green-400"   },
    lab_collaborator:    { name: "Collaborator",   icon: "🌐", color_class: "bg-teal-500/20 text-teal-400"     },
    lab_ecosystem:       { name: "Ecosystem",      icon: "🌱", color_class: "bg-emerald-500/20 text-emerald-400" },
  };

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-border flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
          <Award className="w-4 h-4 text-amber-400" />
        </div>
        <h3 className="font-bold text-foreground">Badges</h3>
        <span className="ms-auto text-xs font-semibold text-primary">
          {earned.size} / 12 earned
        </span>
      </div>

      <div className="p-4 space-y-4">
        {groups.map((grp) => (
          <div key={grp.label}>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <span>{grp.icon}</span> {grp.label}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {grp.keys.map((key) => {
                const isEarned = earned.has(key);
                const b        = badgeByKey[key];
                const s        = STATIC[key];
                if (!s) return null;
                return (
                  <div
                    key={key}
                    title={isEarned ? `${s.name} — earned ${b ? new Date(b.earned_at).toLocaleDateString() : ""}` : s.name}
                    className={`relative flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all
                      ${isEarned
                        ? `${s.color_class} border-current/20 shadow-sm`
                        : "bg-muted/40 border-border opacity-30 grayscale"
                      }`}
                  >
                    <span className="text-2xl leading-none">{s.icon}</span>
                    <span className="text-[10px] font-semibold leading-tight">{s.name}</span>
                    {isEarned && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-background flex items-center justify-center">
                        <CheckCircle2 className="w-2.5 h-2.5 text-white" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ActivityFeed({ events }: { events: PointEvent[] }) {
  if (events.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-border flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Clock className="w-4 h-4 text-primary" />
        </div>
        <h3 className="font-bold text-foreground">Recent activity</h3>
      </div>

      <div className="divide-y divide-border/60">
        {events.slice(0, 10).map((ev, i) => {
          const cfg     = EVENT_LABELS[ev.event_type] ?? { label: ev.event_type, icon: "⚡", color: "text-muted-foreground" };
          const isPos   = ev.points > 0;
          const timeAgo = formatTimeAgo(ev.created_at);

          return (
            <div key={i} className="flex items-center gap-3 px-5 py-3">
              <span className="text-lg w-6 text-center flex-shrink-0">{cfg.icon}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground leading-tight truncate">
                  {ev.description ?? cfg.label}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{timeAgo}</p>
              </div>
              <span className={`text-sm font-bold flex-shrink-0 ${isPos ? "text-green-400" : "text-red-400"}`}>
                {isPos ? "+" : ""}{ev.points}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── How-to-earn card (shown when logged in but no activity yet)
// ─────────────────────────────────────────────────────────────────────────────

function EarnGuide() {
  const actions = [
    { icon: "💡", label: "Submit an idea",   pts: POINT_VALUES.idea_submitted,  href: "/startup-lab/ideas",    cta: "Browse Ideas"    },
    { icon: "🚀", label: "Start a project",  pts: POINT_VALUES.project_created, href: "/startup-lab/projects", cta: "View Projects"   },
    { icon: "🤝", label: "Join a team",      pts: POINT_VALUES.team_joined,     href: "/startup-lab/projects", cta: "Find Projects"   },
    { icon: "👍", label: "Get your idea voted", pts: POINT_VALUES.vote_received, href: "/startup-lab/ideas",   cta: "Share an idea"   },
  ];

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-5 pt-5 pb-4 border-b border-border flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" />
        <h3 className="font-bold text-foreground">How to earn points</h3>
      </div>
      <div className="p-4 space-y-2">
        {actions.map((a) => (
          <Link
            to={a.href}
            key={a.label}
            className="flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary/40 hover:bg-accent/40 transition-all group"
          >
            <span className="text-xl w-8 text-center flex-shrink-0">{a.icon}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">{a.label}</p>
            </div>
            <span className="text-primary font-bold text-sm flex-shrink-0">+{a.pts} pts</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Utility
// ─────────────────────────────────────────────────────────────────────────────

function formatTimeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins  = Math.floor(diff / 60_000);
  if (mins < 1)  return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

// ─────────────────────────────────────────────────────────────────────────────
// ── Main page
// ─────────────────────────────────────────────────────────────────────────────

export default function ReputationPage() {
  const { user, profile } = useAuth();
  const isLoggedIn         = !!user;

  const { reputation, loading: repLoading } = useReputation(user?.id);
  const { entries,    loading: lbLoading  } = useLeaderboard(50);

  const hasActivity = reputation && reputation.total_points > 0;

  return (
    <div className="min-h-screen bg-background">

      {/* ── Page header ────────────────────────────────────────────────── */}
      <div className="border-b border-border bg-card/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                <Trophy className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
                  Reputation
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Earn points by contributing to the Startup Lab community
                </p>
              </div>
            </div>

            {/* Global stats pills */}
            {entries.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                {[
                  { icon: <Users className="w-3 h-3" />,     val: entries.length,                              label: "builders"   },
                  { icon: <Zap className="w-3 h-3" />,       val: entries.reduce((s, e) => s + e.total_points,    0).toLocaleString(), label: "pts earned" },
                  { icon: <BarChart3 className="w-3 h-3" />, val: entries.reduce((s, e) => s + e.points_ideas,    0),                  label: "ideas"      },
                ].map(({ icon, val, label }) => (
                  <div key={label}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/60 border border-border text-xs font-semibold text-muted-foreground"
                  >
                    <span className="text-primary">{icon}</span>
                    <span className="text-foreground">{val}</span>
                    {label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Three-column layout ────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr_280px] gap-6 items-start">

          {/* ── LEFT: personal card ──────────────────────────────────── */}
          <div className="space-y-4">
            {isLoggedIn ? (
              repLoading ? (
                <div className="bg-card border border-border rounded-2xl h-96 animate-pulse" />
              ) : reputation ? (
                <PersonalCard
                  rep={reputation}
                  displayName={profile?.display_name ?? user?.email ?? null}
                  avatarUrl={profile?.avatar_url ?? null}
                />
              ) : (
                // Logged in but no points yet
                <div className="bg-card border border-border rounded-2xl p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto">
                    <Star className="w-7 h-7 text-primary" />
                  </div>
                  <p className="font-bold text-foreground">Start earning!</p>
                  <p className="text-sm text-muted-foreground">
                    Submit your first idea or create a project to start building your reputation.
                  </p>
                  <Link
                    to="/startup-lab/ideas"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                  >
                    Go to Idea Feed <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )
            ) : (
              <SignInPrompt />
            )}

            {/* How to earn — always shown */}
            {!hasActivity && isLoggedIn && <EarnGuide />}
          </div>

          {/* ── CENTRE: leaderboard ──────────────────────────────────── */}
          <LeaderboardPanel
            entries={entries}
            loading={lbLoading}
            currentUserId={user?.id}
          />

          {/* ── RIGHT: badges + activity ─────────────────────────────── */}
          <div className="space-y-4">
            {isLoggedIn && reputation ? (
              <>
                <BadgesPanel
                  badges={reputation.badges}
                  totalPoints={reputation.total_points}
                />
                <ActivityFeed events={reputation.recent_events} />
              </>
            ) : isLoggedIn ? (
              /* Logged in, loading or no data */
              repLoading ? (
                <div className="bg-card border border-border rounded-2xl h-64 animate-pulse" />
              ) : (
                <EarnGuide />
              )
            ) : (
              /* Logged-out: show badge catalogue greyed out */
              <BadgesPanel badges={[]} totalPoints={0} />
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
