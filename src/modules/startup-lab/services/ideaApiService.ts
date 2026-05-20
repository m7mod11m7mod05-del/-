// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/services/ideaApiService.ts
//
// All MySQL API calls for the Idea Submission System.
// Tables: ideas · idea_votes · idea_comments
//
// This file is the single source of truth for all DB interactions in the
// idea sub-system. No existing tables (projects, votes, comments, …) are
// touched here.
// ─────────────────────────────────────────────────────────────────────────────

import { mysql } from "@/integrations/mysql/client";
import { sanitizeText, sanitizeMultilineText, sanitizeStringArray, isUuid } from "@/lib/validation";
import type {
  IdeaRow,
  IdeaWithMeta,
  IdeaComment,
  CreateIdeaPayload,
  CreateCommentPayload,
  StartupStage,
  StartupSector,
} from "../types";

// Escape special LIKE characters so user input cannot break the pattern.
// PostgreSQL LIKE metacharacters: % _ \
const escapeLike = (raw: string) =>
  raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

// ── Helper: resolve display name from profiles ─────────────────────────────

async function resolveDisplayName(userId: string): Promise<string> {
  const { data } = await mysql
    .from("profiles")
    .select("display_name")
    .eq("user_id", userId)
    .single();
  return data?.display_name || "Anonymous";
}

// ── Filters type (mirrors StartupLabFilters but for real DB queries) ────────

export interface IdeaFilters {
  stage: StartupStage | "all";
  sector: StartupSector | "all";
  search: string;
}

// ── Ideas API ──────────────────────────────────────────────────────────────

export const ideaApiService = {
  // ── fetchIdeas ────────────────────────────────────────────────────────────
  /**
   * Fetch published ideas with optional stage / sector / search filters.
   * Enriches each row with author_name, comment_count, and has_voted.
   *
   * @param filters  Stage / sector / search filters
   * @param userId   Current user's auth.uid() — used to compute has_voted
   */
  async fetchIdeas(
    filters: IdeaFilters,
    userId?: string
  ): Promise<IdeaWithMeta[]> {
    // 1. Build ideas query
    let query = mysql
      .from("ideas")
      .select("*")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (filters.stage !== "all") {
      query = query.eq("stage", filters.stage);
    }
    if (filters.sector !== "all") {
      query = query.eq("sector", filters.sector);
    }
    if (filters.search.trim()) {
      const q = `%${escapeLike(filters.search.trim())}%`;
      query = query.or(`title.ilike.${q},description.ilike.${q}`);
    }

    const { data: rows, error } = await query;
    if (error) throw error;
    if (!rows || rows.length === 0) return [];

    const ideaRows = rows as IdeaRow[];
    const ideaIds = ideaRows.map((r) => r.id);
    const authorIds = [...new Set(ideaRows.map((r) => r.author_id))];

    // 2. Batch-fetch author display names
    const { data: profiles } = await mysql
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", authorIds);

    const nameMap: Record<string, string> = {};
    (profiles || []).forEach((p) => {
      nameMap[p.user_id] = p.display_name || "Anonymous";
    });

    // 3. Batch-fetch comment counts
    const { data: commentCounts } = await mysql
      .from("idea_comments")
      .select("idea_id")
      .in("idea_id", ideaIds)
      .is("parent_id", null); // count top-level only for the card badge

    const countMap: Record<string, number> = {};
    (commentCounts || []).forEach((c) => {
      countMap[c.idea_id] = (countMap[c.idea_id] || 0) + 1;
    });

    // 4. Batch-fetch current user's votes (empty set if not logged in)
    const votedSet = new Set<string>();
    if (userId) {
      const { data: userVotes } = await mysql
        .from("idea_votes")
        .select("idea_id")
        .eq("user_id", userId)
        .in("idea_id", ideaIds);
      (userVotes || []).forEach((v) => votedSet.add(v.idea_id));
    }

    // 5. Assemble IdeaWithMeta
    return ideaRows.map((row) => ({
      ...row,
      author_name: nameMap[row.author_id] || "Anonymous",
      comment_count: countMap[row.id] || 0,
      has_voted: votedSet.has(row.id),
    }));
  },

  // ── fetchIdeaById ─────────────────────────────────────────────────────────
  /**
   * Fetch a single idea by id, enriched with meta.
   */
  async fetchIdeaById(id: string, userId?: string): Promise<IdeaWithMeta | null> {
    const { data: row, error } = await mysql
      .from("ideas")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !row) return null;
    const ideaRow = row as IdeaRow;

    const authorName = await resolveDisplayName(ideaRow.author_id);

    const { count: commentCount } = await mysql
      .from("idea_comments")
      .select("*", { count: "exact", head: true })
      .eq("idea_id", id)
      .is("parent_id", null);

    let hasVoted = false;
    if (userId) {
      const { data: vote } = await mysql
        .from("idea_votes")
        .select("id")
        .eq("idea_id", id)
        .eq("user_id", userId)
        .single();
      hasVoted = !!vote;
    }

    return {
      ...ideaRow,
      author_name: authorName,
      comment_count: commentCount || 0,
      has_voted: hasVoted,
    };
  },

  // ── createIdea ────────────────────────────────────────────────────────────
  /**
   * Insert a new idea row. Returns the created IdeaRow.
   * author_id is injected server-side from auth.uid() via RLS;
   * we still pass it explicitly so the JS type is complete.
   */
  async createIdea(
    payload: CreateIdeaPayload,
    userId: string
  ): Promise<IdeaRow> {
    const safeTitle       = sanitizeText(payload.title, 200);
    const safeDescription = sanitizeMultilineText(payload.description, 2000);
    const safeTags        = sanitizeStringArray(payload.tags ?? [], 10, 50);

    if (safeTitle.length < 3)       throw new Error("العنوان قصير جداً");
    if (safeDescription.length < 10) throw new Error("الوصف قصير جداً");

    const { data, error } = await mysql
      .from("ideas")
      .insert({
        author_id:   userId,
        title:       safeTitle,
        description: safeDescription,
        sector:      payload.sector,
        stage:       payload.stage,
        tags:        safeTags,
        status:      payload.status ?? "published",
      })
      .select()
      .single();

    if (error) throw error;
    return data as IdeaRow;
  },

  // ── updateIdea ────────────────────────────────────────────────────────────
  /**
   * Update mutable fields on an idea the current user owns.
   */
  async updateIdea(
    id: string,
    patch: Partial<Pick<IdeaRow, "title" | "description" | "sector" | "stage" | "tags" | "status">>
  ): Promise<IdeaRow> {
    const { data, error } = await mysql
      .from("ideas")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as IdeaRow;
  },

  // ── deleteIdea ────────────────────────────────────────────────────────────
  /**
   * Soft-delete by setting status = 'archived', or hard-delete if admin.
   */
  async archiveIdea(id: string): Promise<void> {
    const { error } = await mysql
      .from("ideas")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
  },

  // ── Votes API ──────────────────────────────────────────────────────────────

  // ── voteOnIdea ────────────────────────────────────────────────────────────
  /**
   * Toggle vote on an idea.
   * - If the user has NOT voted → INSERT a vote row (trigger increments ideas.upvotes)
   * - If the user HAS voted    → DELETE the vote row (trigger decrements ideas.upvotes)
   *
   * Returns { upvotes, has_voted } after the operation.
   */
  async voteOnIdea(
    ideaId: string,
    userId: string
  ): Promise<{ upvotes: number; has_voted: boolean }> {
    // Check existing vote
    const { data: existing } = await mysql
      .from("idea_votes")
      .select("id")
      .eq("idea_id", ideaId)
      .eq("user_id", userId)
      .single();

    if (existing) {
      // Remove vote
      const { error } = await mysql
        .from("idea_votes")
        .delete()
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      // Add vote
      const { error } = await mysql
        .from("idea_votes")
        .insert({ idea_id: ideaId, user_id: userId });
      if (error) throw error;
    }

    // Re-fetch authoritative upvote count
    const { data: idea } = await mysql
      .from("ideas")
      .select("upvotes")
      .eq("id", ideaId)
      .single();

    return {
      upvotes: idea?.upvotes ?? 0,
      has_voted: !existing,
    };
  },

  // ── fetchVoterIds ─────────────────────────────────────────────────────────
  /**
   * Returns user IDs of everyone who voted on an idea (for analytics / display).
   */
  async fetchVoterIds(ideaId: string): Promise<string[]> {
    const { data, error } = await mysql
      .from("idea_votes")
      .select("user_id")
      .eq("idea_id", ideaId);
    if (error) throw error;
    return (data || []).map((v) => v.user_id);
  },

  // ── Comments API ───────────────────────────────────────────────────────────

  // ── fetchComments ─────────────────────────────────────────────────────────
  /**
   * Fetch all comments for an idea, ordered oldest-first.
   * Nests replies under their parent client-side.
   */
  async fetchComments(ideaId: string): Promise<IdeaComment[]> {
    const { data, error } = await mysql
      .from("idea_comments")
      .select("*")
      .eq("idea_id", ideaId)
      .order("created_at", { ascending: true });

    if (error) throw error;
    const rows = (data || []) as IdeaComment[];

    // Build nested tree (top-level first, replies attached)
    const topLevel: IdeaComment[] = [];
    const replyMap: Record<string, IdeaComment[]> = {};

    rows.forEach((row) => {
      if (row.parent_id) {
        if (!replyMap[row.parent_id]) replyMap[row.parent_id] = [];
        replyMap[row.parent_id].push(row);
      } else {
        topLevel.push(row);
      }
    });

    return topLevel.map((c) => ({
      ...c,
      replies: replyMap[c.id] || [],
    }));
  },

  // ── postComment ───────────────────────────────────────────────────────────
  /**
   * Insert a comment (or reply) on an idea.
   * author_name is denormalised at write-time so reads are join-free.
   */
  async postComment(
    payload: CreateCommentPayload,
    userId: string,
    authorName: string
  ): Promise<IdeaComment> {
    const safeContent    = sanitizeText(payload.content, 1000);
    const safeAuthorName = sanitizeText(authorName, 80);

    if (!safeContent) throw new Error("التعليق لا يمكن أن يكون فارغاً");

    const { data, error } = await mysql
      .from("idea_comments")
      .insert({
        idea_id:     payload.idea_id,
        user_id:     userId,
        parent_id:   payload.parent_id ?? null,
        content:     safeContent,
        author_name: safeAuthorName,
      })
      .select()
      .single();

    if (error) throw error;
    return { ...(data as IdeaComment), replies: [] };
  },

  // ── updateComment ─────────────────────────────────────────────────────────
  /**
   * Update the content of a comment the current user owns.
   */
  async updateComment(id: string, content: string): Promise<IdeaComment> {
    const safeContent = sanitizeText(content, 1000);
    if (!safeContent) throw new Error("التعليق لا يمكن أن يكون فارغاً");

    const { data, error } = await mysql
      .from("idea_comments")
      .update({ content: safeContent, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as IdeaComment;
  },

  // ── deleteComment ─────────────────────────────────────────────────────────
  /**
   * Hard-delete a comment. Cascades to replies via DB FK.
   */
  async deleteComment(id: string): Promise<void> {
    const { error } = await mysql
      .from("idea_comments")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
};
