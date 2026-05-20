// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/MilestoneTracker.tsx
// Checklist-style milestone tracker for each startup stage.
// ─────────────────────────────────────────────────────────────────────────────

import { CheckCircle2, Circle } from "lucide-react";
import type { MilestoneItem, StartupStage } from "../types";
import { STAGE_LABELS } from "../types";

interface MilestoneTrackerProps {
  milestones: MilestoneItem[];
  loading: boolean;
  selectedStage: StartupStage;
  onStageChange: (stage: StartupStage) => void;
  onToggle: (id: string) => void;
}

const STAGES: StartupStage[] = ["idea", "validation", "mvp", "growth", "scale"];

export function MilestoneTracker({
  milestones,
  loading,
  selectedStage,
  onStageChange,
  onToggle,
}: MilestoneTrackerProps) {
  const completed = milestones.filter((m) => m.completed).length;
  const total = milestones.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Stage selector */}
      <div className="flex flex-wrap gap-2">
        {STAGES.map((stage) => (
          <button
            key={stage}
            onClick={() => onStageChange(stage)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-all duration-150
              ${selectedStage === stage
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/50 text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
              }`}
          >
            {STAGE_LABELS[stage]}
          </button>
        ))}
      </div>

      {/* Progress bar */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground font-medium">{STAGE_LABELS[selectedStage]} milestones</span>
          <span className="text-primary font-semibold">{completed}/{total} completed</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
          <div
            className="h-2 rounded-full bg-primary transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Milestones list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted/40 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {milestones.map((milestone) => (
            <li
              key={milestone.id}
              onClick={() => onToggle(milestone.id)}
              className={`group flex items-start gap-4 p-4 rounded-xl border cursor-pointer transition-all duration-150
                ${milestone.completed
                  ? "bg-primary/5 border-primary/30"
                  : "bg-card border-border hover:border-primary/30 hover:bg-primary/5"
                }`}
            >
              <span className={`mt-0.5 flex-shrink-0 transition-colors ${milestone.completed ? "text-primary" : "text-muted-foreground group-hover:text-primary/60"}`}>
                {milestone.completed
                  ? <CheckCircle2 size={20} />
                  : <Circle size={20} />
                }
              </span>
              <div>
                <p className={`text-sm font-semibold leading-snug ${milestone.completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                  {milestone.label}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {milestone.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
