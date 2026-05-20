// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/ResourceCard.tsx
// Displays a learning resource card with type icon and stage badge.
// ─────────────────────────────────────────────────────────────────────────────

import { ExternalLink, FileText, Video, Wrench, Layout, CheckSquare, Star } from "lucide-react";
import type { LabResource, ResourceType } from "../types";
import { STAGE_LABELS, STAGE_COLORS } from "../types";

interface ResourceCardProps {
  resource: LabResource;
}

const TYPE_ICON: Record<ResourceType, React.ReactNode> = {
  article:   <FileText  size={16} className="text-blue-400" />,
  video:     <Video     size={16} className="text-red-400" />,
  tool:      <Wrench    size={16} className="text-yellow-400" />,
  template:  <Layout    size={16} className="text-purple-400" />,
  checklist: <CheckSquare size={16} className="text-green-400" />,
};

const TYPE_LABEL: Record<ResourceType, string> = {
  article:   "Article",
  video:     "Video",
  tool:      "Tool",
  template:  "Template",
  checklist: "Checklist",
};

export function ResourceCard({ resource }: ResourceCardProps) {
  return (
    <div className="group relative bg-card border border-border rounded-xl p-5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-200 flex flex-col gap-3">
      {resource.isFeatured && (
        <span className="absolute top-3 right-3 flex items-center gap-1 text-xs font-medium text-yellow-400">
          <Star size={11} fill="currentColor" />
          Featured
        </span>
      )}

      {/* Type + Stage */}
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
          {TYPE_ICON[resource.type]}
          {TYPE_LABEL[resource.type]}
        </span>
        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STAGE_COLORS[resource.stage]}`}>
          {STAGE_LABELS[resource.stage]}
        </span>
      </div>

      {/* Title & Description */}
      <div>
        <h3 className="font-semibold text-foreground leading-snug group-hover:text-primary transition-colors">
          {resource.title}
        </h3>
        <p className="text-sm text-muted-foreground mt-1 leading-relaxed line-clamp-2">
          {resource.description}
        </p>
      </div>

      {/* CTA */}
      <a
        href={resource.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-medium self-start"
      >
        Open resource <ExternalLink size={13} />
      </a>
    </div>
  );
}
