// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/services/reputationService.ts
//
// All MySQL API calls for the Startup Lab reputation system.
//
// Tables / views touched:
//   user_points       — materialised totals (read-only from client)
//   user_lab_badges   — earned badges (read-only from client)
//   lab_badges        — badge catalogue (read-only)
//   lab_point_events  — immutable ledger (read-only from client)
//   lab_leaderboard   — postgres view (read-only)
//
// All writes happen via DB triggers; the client only reads.
// The single RPC  get_lab_reputation()  bundles all data for one user.
// ─────────────────────────────────────────────────────────────────────────────

import { mysql } from "@/integrations/mysql/client";

// ── Types ──────────────────────────────────────────────────────────────────

export interface LabBadge {
  badge_id:    string;
  key:         string;
  name:        string;
  description: string;
  icon:        string;
  color_class: string;
  earned_at:   string;
}

export interface PointEvent {
  event_type:  string;
  points:      number;
  description: string | null;
  created_at:  string;
}

export interface UserReputation {
  user_id:         string;
  points_ideas:    number;
  points_votes:    number;
  points_projects: number;
  points_teams:    number;
  points_badges:   number;
  total_points:    number;
  rank:            number | null;
  badges:          LabBadge[];
  recent_events:   PointEvent[];
}

export interface LeaderboardEntry {
  user_id:         string;
  display_name:    string | null;
  avatar_url:      string | null;
  points_ideas:    number;
  points_votes:    number;
  points_projects: number;
  points_teams:    number;
  points_badges:   number;
  total_points:    number;
  rank:            number;
}

// ── Point values (mirrors the trigger constants — for display only) ──────────

export const POINT_VALUES = {
  idea_submitted:  20,
  vote_received:   5,
  project_created: 50,
  team_joined:     30,
} as const;

export type LabEventType = keyof typeof POINT_VALUES | "badge_bonus";

export const EVENT_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  idea_submitted:  { label: "Idea submitted",    icon: "💡", color: "text-yellow-400" },
  vote_received:   { label: "Vote received",     icon: "👍", color: "text-pink-400"   },
  project_created: { label: "Project created",   icon: "🚀", color: "text-blue-400"   },
  team_joined:     { label: "Joined a team",     icon: "🤝", color: "text-green-400"  },
  badge_bonus:     { label: "Badge bonus",       icon: "🏅", color: "text-amber-400"  },
};

// ── Reputation RPC ─────────────────────────────────────────────────────────

/**
 * Fetch the full reputation profile for a single user in one round-trip.
 * Returns null if the user has no points record yet.
 */
export async function fetchUserReputation(
  userId: string
): Promise<UserReputation | null> {
  const { data, error } = await mysql.rpc("get_lab_reputation", {
    p_user_id: userId,
  });

  if (error) throw error;
  if (!data)  return null;

  // The RPC returns a JSON object; cast it
  const raw = data as unknown as UserReputation;
  return {
    ...raw,
    badges:         raw.badges         ?? [],
    recent_events:  raw.recent_events  ?? [],
  };
}

// ── Leaderboard ────────────────────────────────────────────────────────────

/**
 * Fetch the top-N entries from the lab_leaderboard view.
 */
export async function fetchLabLeaderboard(
  limit = 50
): Promise<LeaderboardEntry[]> {
  // The view is ordered by rank ASC (total_points DESC) at DB level
  const { data, error } = await mysql
    .from("lab_leaderboard")
    .select("*")
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as unknown as LeaderboardEntry[];
}

// ── User points (quick read, no badges/events) ─────────────────────────────

/**
 * Lightweight fetch for just the totals — used in profile cards etc.
 */
export async function fetchUserPoints(
  userId: string
): Promise<Omit<UserReputation, "badges" | "recent_events" | "rank"> | null> {
  const { data, error } = await mysql
    .from("user_points")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data)  return null;

  const row = data;
  return {
    user_id:         row.user_id,
    points_ideas:    row.points_ideas    ?? 0,
    points_votes:    row.points_votes    ?? 0,
    points_projects: row.points_projects ?? 0,
    points_teams:    row.points_teams    ?? 0,
    points_badges:   row.points_badges   ?? 0,
    total_points:    row.total_points    ?? 0,
  };
}

// ── Badge catalogue (all available lab badges) ─────────────────────────────

export interface LabBadgeDef {
  id:           string;
  key:          string;
  name:         string;
  description:  string;
  icon:         string;
  color_class:  string;
  event_type:   string;
  threshold:    number;
  points_bonus: number;
}

export async function fetchLabBadgeCatalogue(): Promise<LabBadgeDef[]> {
  const { data, error } = await mysql
    .from("lab_badges")
    .select("*")
    .order("threshold", { ascending: true });

  if (error) throw error;
  return (data ?? []) as unknown as LabBadgeDef[];
}

// ── Point events (recent activity feed for current user) ───────────────────

export async function fetchMyPointEvents(
  userId: string,
  limit = 20
): Promise<PointEvent[]> {
  const { data, error } = await mysql
    .from("lab_point_events")
    .select("event_type, points, description, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as unknown as PointEvent[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Map total_points to a named level tier.
 */
export const LEVEL_TIERS = [
  { min: 0,    label: "Newcomer",   icon: "🌱", color: "text-muted-foreground"          },
  { min: 50,   label: "Builder",    icon: "🔨", color: "text-blue-400"                  },
  { min: 150,  label: "Innovator",  icon: "💡", color: "text-yellow-400"                },
  { min: 350,  label: "Visionary",  icon: "🔭", color: "text-purple-400"                },
  { min: 700,  label: "Founder",    icon: "🚀", color: "text-primary"                   },
  { min: 1200, label: "Legend",     icon: "🏆", color: "text-amber-400"                 },
] as const;

export function getLevel(points: number) {
  for (let i = LEVEL_TIERS.length - 1; i >= 0; i--) {
    if (points >= LEVEL_TIERS[i].min) return LEVEL_TIERS[i];
  }
  return LEVEL_TIERS[0];
}

export function getNextLevel(points: number) {
  for (const tier of LEVEL_TIERS) {
    if (points < tier.min) return tier;
  }
  return null; // already at Legend
}

export function getLevelProgress(points: number): number {
  const current = getLevel(points);
  const next    = getNextLevel(points);
  if (!next) return 100;
  const span  = next.min - current.min;
  const prog  = points   - current.min;
  return Math.min(100, Math.round((prog / span) * 100));
}
