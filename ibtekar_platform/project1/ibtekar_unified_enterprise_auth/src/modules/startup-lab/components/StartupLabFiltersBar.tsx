// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/StartupLabFiltersBar.tsx
// Search + stage + sector filter bar for the Ideas tab.
// ─────────────────────────────────────────────────────────────────────────────

import { Search, Filter } from "lucide-react";
import type { StartupLabFilters, StartupStage, StartupSector } from "../types";
import { STAGE_LABELS, SECTOR_LABELS } from "../types";

const STAGES: (StartupStage | "all")[] = ["all", "idea", "validation", "mvp", "growth", "scale"];
const SECTORS: (StartupSector | "all")[] = ["all", "fintech", "healthtech", "edtech", "agritech", "cleantech", "saas", "ecommerce", "other"];

interface StartupLabFiltersBarProps {
  filters: StartupLabFilters;
  onStageChange: (stage: StartupStage | "all") => void;
  onSectorChange: (sector: StartupSector | "all") => void;
  onSearch: (q: string) => void;
}

export function StartupLabFiltersBar({ filters, onStageChange, onSectorChange, onSearch }: StartupLabFiltersBarProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          placeholder="Search ideas by title, description, or tag…"
          value={filters.search}
          onChange={(e) => onSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition"
        />
      </div>

      {/* Stage + Sector filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mr-1">
          <Filter size={12} /> Stage:
        </span>
        {STAGES.map((stage) => (
          <button
            key={stage}
            onClick={() => onStageChange(stage)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-all duration-150
              ${filters.stage === stage
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
              }`}
          >
            {stage === "all" ? "All Stages" : STAGE_LABELS[stage as StartupStage]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mr-1">
          <Filter size={12} /> Sector:
        </span>
        {SECTORS.map((sector) => (
          <button
            key={sector}
            onClick={() => onSectorChange(sector)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-all duration-150
              ${filters.sector === sector
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
              }`}
          >
            {sector === "all" ? "All Sectors" : SECTOR_LABELS[sector as StartupSector]}
          </button>
        ))}
      </div>
    </div>
  );
}
