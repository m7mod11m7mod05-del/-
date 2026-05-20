import { useEffect } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";

type BadgeTable = "projects" | "comments" | "votes" | "follows" | "challenge_participants";

const badgeChecks: Array<{ key: string; table: BadgeTable; column: string; threshold: number }> = [
  { key: "first_project",    table: "projects",              column: "author_id",   threshold: 1   },
  { key: "five_projects",    table: "projects",              column: "author_id",   threshold: 5   },
  { key: "ten_projects",     table: "projects",              column: "author_id",   threshold: 10  },
  { key: "first_comment",    table: "comments",              column: "user_id",     threshold: 1   },
  { key: "fifty_comments",   table: "comments",              column: "user_id",     threshold: 50  },
  { key: "first_vote",       table: "votes",                 column: "user_id",     threshold: 1   },
  { key: "hundred_votes",    table: "votes",                 column: "user_id",     threshold: 100 },
  { key: "first_follow",     table: "follows",               column: "follower_id", threshold: 1   },
  { key: "community_builder",table: "follows",               column: "follower_id", threshold: 20  },
  { key: "challenge_joiner", table: "challenge_participants", column: "user_id",    threshold: 1   },
  { key: "five_challenges",  table: "challenge_participants", column: "user_id",    threshold: 5   },
];

// Group checks by table so we only query each table once
const checksByTable = badgeChecks.reduce<Record<string, typeof badgeChecks>>((acc, c) => {
  (acc[c.table] = acc[c.table] || []).push(c);
  return acc;
}, {});

export const useBadgeChecker = () => {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const check = async () => {
      // 1. Fetch badges + already-earned in parallel
      const [{ data: allBadges }, { data: earnedBadges }] = await Promise.all([
        mysql.from("badges").select("id, key"),
        mysql.from("user_badges").select("badge_id, badges(key)").eq("user_id", user.id),
      ]);
      if (!allBadges) return;

      const earnedKeys = new Set(
        (earnedBadges || []).map((eb: { badges?: { key?: string } | null }) => eb.badges?.key)
      );

      // 2. Determine which badges are still candiddate (not earned)
      const pending = badgeChecks.filter((b) => !earnedKeys.has(b.key));
      if (!pending.length) return;

      // 3. Batch-fetch counts: ONE query per table (not per badge)
      const tableCounts: Record<string, number> = {};
      await Promise.all(
        Object.entries(checksByTable).map(async ([table, checks]) => {
          // Only query if at least one check in this table is still pending
          const hasPending = checks.some((c) => !earnedKeys.has(c.key));
          if (!hasPending) return;
          const col = checks[0].column; // all checks in same table use same column
          const { count } = await mysql
            .from(table as BadgeTable)
            .select("id", { count: "exact", head: true })
            .eq(col, user.id);
          tableCounts[table] = count ?? 0;
        })
      );

      // 4. Grant any newly-qualifying badges
      const toGrant = pending.filter(
        (c) => (tableCounts[c.table] ?? 0) >= c.threshold
      );

      if (!toGrant.length) return;

      const inserts = toGrant
        .map((c) => {
          const badge = allBadges.find((b) => b.key === c.key);
          return badge ? { user_id: user.id, badge_id: badge.id } : null;
        })
        .filter(Boolean);

      if (inserts.length) {
        await mysql.from("user_badges").upsert(
          inserts as { user_id: string; badge_id: string }[],
          { onConflict: "user_id,badge_id", ignoreDuplicates: true }
        );
      }
    };

    // Delay to avoid blocking initial render
    const timer = setTimeout(check, 3000);
    return () => clearTimeout(timer);
  }, [user]);
};
