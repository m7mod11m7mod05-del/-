// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/IdeaCommentSection.tsx
//
// Full comment thread for a single idea: top-level comments + one-level replies.
// Handles post, edit, delete, reply — fully driven by useIdeaComments hook.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import {
  MessageCircle, Send, Loader2, Pencil, Trash2,
  CornerDownRight, ChevronDown, ChevronUp, AlertCircle,
} from "lucide-react";
import { useIdeaComments } from "../hooks/useIdeaComments";
import type { IdeaComment } from "../types";

// ── Helpers ────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// ── Compose Box ────────────────────────────────────────────────────────────

interface ComposeBoxProps {
  placeholder?: string;
  initialValue?: string;
  onSubmit: (content: string) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  autoFocus?: boolean;
}

function ComposeBox({
  placeholder = "Share your thoughts…",
  initialValue = "",
  onSubmit,
  onCancel,
  submitLabel = "Post",
  autoFocus,
}: ComposeBoxProps) {
  const [content, setContent] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const handlePost = async () => {
    if (!content.trim()) return;
    setBusy(true);
    setErr("");
    try {
      await onSubmit(content.trim());
      setContent("");
    } catch (e: any) {
      setErr(e?.message || "Failed to post.");
    } finally {
      setBusy(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handlePost();
  };

  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKey}
        placeholder={placeholder}
        rows={3}
        maxLength={1000}
        autoFocus={autoFocus}
        className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition resize-none"
      />
      {err && (
        <p className="text-xs text-red-400 flex items-center gap-1">
          <AlertCircle size={12} /> {err}
        </p>
      )}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{content.length}/1,000 · Ctrl+Enter to post</span>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handlePost}
            disabled={busy || !content.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Single Comment Row ─────────────────────────────────────────────────────

interface CommentRowProps {
  comment: IdeaComment;
  currentUserId?: string;
  isReply?: boolean;
  onReply: (parentId: string, content: string) => Promise<void>;
  onEdit: (id: string, content: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function CommentRow({
  comment,
  currentUserId,
  isReply,
  onReply,
  onEdit,
  onDelete,
}: CommentRowProps) {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showReplies, setShowReplies] = useState(true);
  const isOwner = currentUserId === comment.user_id;
  const replyCount = comment.replies?.length || 0;

  return (
    <div className={`flex flex-col gap-2 ${isReply ? "pl-6 border-l-2 border-border/50" : ""}`}>
      {/* Comment bubble */}
      <div className="group flex flex-col gap-2 bg-muted/30 rounded-xl px-4 py-3">
        {/* Author row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold select-none">
              {(comment.author_name || "A")[0].toUpperCase()}
            </span>
            <span className="text-sm font-semibold text-foreground">
              {comment.author_name || "Anonymous"}
            </span>
            <span className="text-xs text-muted-foreground">{timeAgo(comment.created_at)}</span>
            {comment.updated_at !== comment.created_at && (
              <span className="text-xs text-muted-foreground italic">(edited)</span>
            )}
          </div>
          {/* Actions */}
          {isOwner && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setEditing(true)}
                aria-label="Edit comment"
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                <Pencil size={13} />
              </button>
              <button
                onClick={() => onDelete(comment.id)}
                aria-label="Delete comment"
                className="p-1 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition"
              >
                <Trash2 size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Content or edit form */}
        {editing ? (
          <ComposeBox
            initialValue={comment.content}
            onSubmit={async (c) => { await onEdit(comment.id, c); setEditing(false); }}
            onCancel={() => setEditing(false)}
            submitLabel="Save"
            autoFocus
          />
        ) : (
          <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{comment.content}</p>
        )}

        {/* Reply button (only on top-level) */}
        {!isReply && !editing && (
          <button
            onClick={() => setReplying((v) => !v)}
            className="self-start inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition mt-0.5"
          >
            <CornerDownRight size={11} />
            Reply
          </button>
        )}
      </div>

      {/* Reply compose */}
      {replying && (
        <div className="pl-6">
          <ComposeBox
            placeholder="Write a reply…"
            onSubmit={async (c) => { await onReply(comment.id, c); setReplying(false); }}
            onCancel={() => setReplying(false)}
            submitLabel="Reply"
            autoFocus
          />
        </div>
      )}

      {/* Replies */}
      {replyCount > 0 && (
        <div className="pl-6 flex flex-col gap-1">
          <button
            onClick={() => setShowReplies((v) => !v)}
            className="self-start inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition mb-1"
          >
            {showReplies ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {showReplies ? "Hide" : "Show"} {replyCount} {replyCount === 1 ? "reply" : "replies"}
          </button>
          {showReplies && (comment.replies || []).map((reply) => (
            <CommentRow
              key={reply.id}
              comment={reply}
              currentUserId={currentUserId}
              isReply
              onReply={onReply}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Public Component ───────────────────────────────────────────────────────

interface IdeaCommentSectionProps {
  ideaId: string;
  userId?: string;
  authorName?: string;
  isLoggedIn: boolean;
}

export function IdeaCommentSection({
  ideaId,
  userId,
  authorName,
  isLoggedIn,
}: IdeaCommentSectionProps) {
  const { comments, loading, error, totalCount, postComment, editComment, deleteComment } =
    useIdeaComments(ideaId, userId, authorName);

  const handleReply = async (parentId: string, content: string) => {
    await postComment(content, parentId);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <MessageCircle size={16} className="text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">
          Comments
          {totalCount > 0 && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground text-xs">
              {totalCount}
            </span>
          )}
        </h3>
      </div>

      {/* New comment box */}
      {isLoggedIn ? (
        <ComposeBox
          placeholder="What do you think about this idea? Share feedback or ask a question…"
          onSubmit={(c) => postComment(c, null)}
        />
      ) : (
        <p className="text-sm text-muted-foreground bg-muted/30 rounded-lg px-4 py-3 border border-border">
          <a href="/auth" className="text-primary hover:underline font-medium">Sign in</a> to leave a comment.
        </p>
      )}

      {/* Error */}
      {error && (
        <p className="text-sm text-red-400 flex items-center gap-1.5">
          <AlertCircle size={14} /> {error}
        </p>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="flex flex-col gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted/40 animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && comments.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <MessageCircle size={28} className="mx-auto mb-2 opacity-25" />
          <p className="text-sm">No comments yet. Be the first to share your thoughts!</p>
        </div>
      )}

      {/* Comment list */}
      {!loading && comments.length > 0 && (
        <div className="flex flex-col gap-4">
          {comments.map((c) => (
            <CommentRow
              key={c.id}
              comment={c}
              currentUserId={userId}
              onReply={handleReply}
              onEdit={editComment}
              onDelete={deleteComment}
            />
          ))}
        </div>
      )}
    </div>
  );
}
