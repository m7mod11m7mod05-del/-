// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/SubmitIdeaModal.tsx
// Modal form to submit a new startup idea.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import { X, Lightbulb } from "lucide-react";
import type { StartupIdea, StartupStage, StartupSector } from "../types";
import { STAGE_LABELS, SECTOR_LABELS } from "../types";

type SubmitPayload = Omit<StartupIdea, "id" | "createdAt" | "upvotes" | "hasUserUpvoted">;

interface SubmitIdeaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: SubmitPayload) => Promise<void>;
  authorId: string;
  authorName: string;
}

const STAGES: StartupStage[] = ["idea", "validation", "mvp", "growth", "scale"];
const SECTORS: StartupSector[] = ["fintech", "healthtech", "edtech", "agritech", "cleantech", "saas", "ecommerce", "other"];

export function SubmitIdeaModal({ isOpen, onClose, onSubmit, authorId, authorName }: SubmitIdeaModalProps) {
  const [form, setForm] = useState({ title: "", description: "", sector: "other" as StartupSector, stage: "idea" as StartupStage, tags: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      setError("Title and description are required.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        sector: form.sector,
        stage: form.stage,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        authorId,
        authorName,
      });
      setForm({ title: "", description: "", sector: "other", stage: "idea", tags: "" });
      onClose();
    } catch {
      setError("Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl flex flex-col gap-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <Lightbulb size={18} className="text-primary" />
            Submit Your Startup Idea
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors rounded-lg p-1 hover:bg-muted">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-5 p-6 overflow-y-auto max-h-[70vh]">
          {error && (
            <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground">Title <span className="text-red-400">*</span></label>
            <input
              type="text"
              placeholder="e.g. AI-powered supply chain optimizer"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              maxLength={100}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground">Description <span className="text-red-400">*</span></label>
            <textarea
              placeholder="Describe the problem you're solving and your proposed solution..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={4}
              maxLength={600}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition resize-none"
            />
            <span className="text-xs text-muted-foreground text-right">{form.description.length}/600</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-foreground">Sector</label>
              <select
                value={form.sector}
                onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value as StartupSector }))}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition"
              >
                {SECTORS.map((s) => <option key={s} value={s}>{SECTOR_LABELS[s]}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-foreground">Stage</label>
              <select
                value={form.stage}
                onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value as StartupStage }))}
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition"
              >
                {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground">Tags <span className="text-muted-foreground font-normal">(comma-separated)</span></label>
            <input
              type="text"
              placeholder="e.g. AI, mobile, B2B"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {submitting ? "Submitting…" : "Submit Idea"}
          </button>
        </div>
      </div>
    </div>
  );
}
