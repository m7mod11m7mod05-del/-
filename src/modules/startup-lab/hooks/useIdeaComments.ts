// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useIdeaComments.ts
//
// Hook for loading, posting, editing, and deleting comments on a single idea.
// Backed by ideaApiService (real MySQL calls).
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import { ideaApiService } from "../services/ideaApiService";
import type { IdeaComment, CreateCommentPayload } from "../types";

interface UseIdeaCommentsReturn {
  comments: IdeaComment[];
  loading: boolean;
  error: string | null;
  totalCount: number;

  // Actions
  postComment: (content: string, parentId?: string | null) => Promise<void>;
  editComment: (id: string, content: string) => Promise<void>;
  deleteComment: (id: string) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useIdeaComments(
  ideaId: string | null,
  userId?: string,
  authorName?: string
): UseIdeaCommentsReturn {
  const [comments, setComments] = useState<IdeaComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Fetch ───────────────────────────────────────────────────────────────
  const fetchComments = useCallback(async () => {
    if (!ideaId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await ideaApiService.fetchComments(ideaId);
      setComments(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load comments.");
    } finally {
      setLoading(false);
    }
  }, [ideaId]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  // ── Post ────────────────────────────────────────────────────────────────
  const postComment = useCallback(
    async (content: string, parentId?: string | null) => {
      if (!userId || !ideaId) throw new Error("Must be logged in to comment.");

      const payload: CreateCommentPayload = {
        idea_id: ideaId,
        content,
        parent_id: parentId ?? null,
      };

      const newComment = await ideaApiService.postComment(
        payload,
        userId,
        authorName || "Anonymous"
      );

      setComments((prev) => {
        if (!parentId) {
          return [...prev, newComment];
        }
        // Attach reply to parent
        return prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: [...(c.replies || []), newComment] }
            : c
        );
      });
    },
    [userId, ideaId, authorName]
  );

  // ── Edit ────────────────────────────────────────────────────────────────
  const editComment = useCallback(async (id: string, content: string) => {
    const updated = await ideaApiService.updateComment(id, content);

    setComments((prev) =>
      prev.map((c) => {
        if (c.id === id) return { ...updated, replies: c.replies };
        // Check inside replies
        return {
          ...c,
          replies: (c.replies || []).map((r) =>
            r.id === id ? { ...updated, replies: [] } : r
          ),
        };
      })
    );
  }, []);

  // ── Delete ──────────────────────────────────────────────────────────────
  const deleteComment = useCallback(async (id: string) => {
    await ideaApiService.deleteComment(id);

    setComments((prev) =>
      prev
        .filter((c) => c.id !== id)
        .map((c) => ({
          ...c,
          replies: (c.replies || []).filter((r) => r.id !== id),
        }))
    );
  }, []);

  // ── Computed ────────────────────────────────────────────────────────────
  const totalCount =
    comments.length +
    comments.reduce((acc, c) => acc + (c.replies?.length || 0), 0);

  return {
    comments,
    loading,
    error,
    totalCount,
    postComment,
    editComment,
    deleteComment,
    refetch: fetchComments,
  };
}
