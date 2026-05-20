// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/IdeaCard.tsx
//
// Displays a single startup idea card.
// Works with the real IdeaWithMeta type from MySQL.
// onClick opens the IdeaDetailPanel; onUpvote handles voting.
// ─────────────────────────────────────────────────────────────────────────────

import { ArrowUp, Tag, User, Calendar, MessageCircle } from "lucide-react";
import type { IdeaWithMeta } from "../types";
import { STAGE_LABELS, SECTOR_LABELS, STAGE_COLORS } from "../types";

interface IdeaCardProps {
  idea: IdeaWithMeta;
  onUpvote: (id: string) => void;
  onClick?: (idea: IdeaWithMeta) => void;
  isLoggedIn: boolean;
}

export function IdeaCard({ idea, onUpvote, onClick, isLoggedIn }: IdeaCardProps) {
  const stageClass = STAGE_COLORS[idea.stage];
  const formattedDate = new Date(idea.created_at).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });

  const handleUpvoteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLoggedIn) onUpvote(idea.id);
  };

  return (
    <div
      className="group relative bg-card border border-border rounded-xl p-5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200 flex flex-col gap-4 cursor-pointer"
      onClick={() => onClick?.(idea)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onClick?.(idea); }}
      aria-label={`View idea: ${idea.title}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
            {idea.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-3 leading-relaxed">
            {idea.description}
          </p>
        </div>

        {/* Upvote button */}
        <button
          onClick={handleUpvoteClick}
          disabled={!isLoggedIn}
          aria-label={idea.has_voted ? "Remove vote" : `Upvote ${idea.title}`}
          className={`flex flex-col items-center justify-center min-w-[52px] px-3 py-2 rounded-lg border transition-all duration-150 text-sm font-medium flex-shrink-0
            ${idea.has_voted
              ? "bg-primary/20 border-primary text-primary"
              : "bg-muted/50 border-border text-muted-foreground hover:border-primary/50 hover:text-primary"
            }
            ${!isLoggedIn ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
        >
          <ArrowUp size={15} className="mb-0.5" />
          <span>{idea.upvotes}</span>
        </button>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${stageClass}`}>
          {STAGE_LABELS[idea.stage]}
        </span>
        <span className="text-xs px-2 py-0.5 rounded-full bg-secondary/50 text-secondary-foreground border border-border">
          {SECTOR_LABELS[idea.sector]}
        </span>
        {idea.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground flex items-center gap-1"
          >
            <Tag size={10} />
            {tag}
          </span>
        ))}
        {idea.tags.length > 3 && (
          <span className="text-xs text-muted-foreground">+{idea.tags.length - 3}</span>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
        <span className="flex items-center gap-1.5">
          <User size={11} />
          {idea.author_name}
        </span>
        <div className="flex items-center gap-3">
          {idea.comment_count > 0 && (
            <span className="flex items-center gap-1">
              <MessageCircle size={11} />
              {idea.comment_count}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Calendar size={11} />
            {formattedDate}
          </span>
        </div>
      </div>
    </div>
  );
}
