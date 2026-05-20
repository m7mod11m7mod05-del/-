// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useReputation.ts
//
// Manages loading and live-updating a user's Startup Lab reputation.
//
// Realtime:
//   Subscribes to INSERT on user_points and user_lab_badges so the UI
//   refreshes automatically the instant a trigger fires (e.g. when the user
//   submits an idea in another tab).
//
// Usage:
//   const { reputation, loading, error, refetch } = useReputation(userId);
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import { mysql } from "@/integrations/mysql/client";
import {
  fetchUserReputation,
  fetchLabLeaderboard,
  type UserReputation,
  type LeaderboardEntry,
} from "../services/reputationService";

// ── Types ──────────────────────────────────────────────────────────────────

interface UseReputationReturn {
  reputation:  UserReputation | null;
  loading:     boolean;
  error:       string | null;
  refetch:     () => Promise<void>;
}

interface UseLeaderboardReturn {
  entries:  LeaderboardEntry[];
  loading:  boolean;
  error:    string | null;
  refetch:  () => Promise<void>;
}

// ── useReputation ──────────────────────────────────────────────────────────

export function useReputation(userId: string | undefined): UseReputationReturn {
  const [reputation, setReputation] = useState<UserReputation | null>(null);
  const [loading,    setLoading   ] = useState(false);
  const [error,      setError     ] = useState<string | null>(null);
  const channelRef                  = useRef<ReturnType<typeof mysql.channel> | null>(null);

  const load = useCallback(async () => {
    if (!userId) { setReputation(null); return; }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUserReputation(userId);
      setReputation(data);
    } catch (err: any) {
      setError(err?.message ?? "Failed to load reputation.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  // Initial load
  useEffect(() => {
    load();
  }, [load]);

  // Realtime: refresh whenever user_points or user_lab_badges changes for
  // this user — covers both points updates and badge grants.
  useEffect(() => {
    if (!userId) return;

    // Tear down previous channel
    if (channelRef.current) {
      mysql.removeChannel(channelRef.current);
    }

    const channel = mysql
      .channel(`lab_reputation_${userId}`)
      .on(
        "postgres_changes",
        {
          event:  "*",
          schema: "public",
          table:  "user_points",
          filter: `user_id=eq.${userId}`,
        },
        () => { load(); }
      )
      .on(
        "postgres_changes",
        {
          event:  "INSERT",
          schema: "public",
          table:  "user_lab_badges",
          filter: `user_id=eq.${userId}`,
        },
        () => { load(); }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      mysql.removeChannel(channel);
      channelRef.current = null;
    };
  }, [userId, load]);

  return { reputation, loading, error, refetch: load };
}

// ── useLeaderboard ─────────────────────────────────────────────────────────

export function useLeaderboard(limit = 50): UseLeaderboardReturn {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError  ] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLabLeaderboard(limit);
      setEntries(data);
    } catch (err: any) {
      setError(err?.message ?? "Failed to load leaderboard.");
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => { load(); }, [load]);

  // Refresh leaderboard when any user_points row changes
  useEffect(() => {
    const channel = mysql
      .channel("lab_leaderboard_changes")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "user_points" },
        () => { load(); }
      )
      .subscribe();

    return () => { mysql.removeChannel(channel); };
  }, [load]);

  return { entries, loading, error, refetch: load };
}
