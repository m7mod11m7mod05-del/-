// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/IdeaSubmitForm.tsx
//
// Full-featured idea submission form backed by ideaApiService.
// Renders inline (not in a modal) so it can also be used standalone.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from "react";
import { Lightbulb, Tag, X, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import type { CreateIdeaPayload, StartupStage, StartupSector } from "../types";
import { STAGE_LABELS, SECTOR_LABELS } from "../types";

const STAGES: StartupStage[] = ["idea", "validation", "mvp", "growth", "scale"];
const SECTORS: StartupSector[] = [
  "fintech", "healthtech", "edtech", "agritech",
  "cleantech", "saas", "ecommerce", "other",
];

interface IdeaSubmitFormProps {
  onSubmit: (payload: CreateIdeaPayload) => Promise<void>;
  onCancel?: () => void;
  /** Show a compact single-column layout (default: two-column) */
  compact?: boolean;
}

interface FormState {
  title: string;
  description: string;
  sector: StartupSector;
  stage: StartupStage;
  tagInput: string;
  tags: string[];
}

const INITIAL: FormState = {
  title: "",
  description: "",
  sector: "other",
  stage: "idea",
  tagInput: "",
  tags: [],
};

type SubmitStatus = "idle" | "submitting" | "success" | "error";

export function IdeaSubmitForm({ onSubmit, onCancel, compact }: IdeaSubmitFormProps) {
  const [form, setForm] = useState<FormState>(INITIAL);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  // Tag helpers
  const addTag = (raw: string) => {
    const tag = raw.trim().replace(/,/g, "");
    if (!tag || form.tags.includes(tag) || form.tags.length >= 6) return;
    set({ tags: [...form.tags, tag], tagInput: "" });
  };

  const removeTag = (tag: string) => set({ tags: form.tags.filter((t) => t !== tag) });

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(form.tagInput);
    }
    if (e.key === "Backspace" && !form.tagInput && form.tags.length) {
      set({ tags: form.tags.slice(0, -1) });
    }
  };

  // Validation
  const validate = (): string | null => {
    if (form.title.trim().length < 3) return "Title must be at least 3 characters.";
    if (form.title.length > 200) return "Title must be under 200 characters.";
    if (form.description.trim().length < 10) return "Description must be at least 10 characters.";
    if (form.description.length > 2000) return "Description must be under 2,000 characters.";
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setErrorMsg(err); return; }

    setErrorMsg("");
    setStatus("submitting");
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        sector: form.sector,
        stage: form.stage,
        tags: form.tags,
      });
      setStatus("success");
      setForm(INITIAL);
      setTimeout(() => setStatus("idle"), 2500);
    } catch (e: any) {
      setErrorMsg(e?.message || "Submission failed. Please try again.");
      setStatus("error");
    }
  };

  const inputCls =
    "w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition";
  const selectCls =
    "w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition";
  const labelCls = "block text-sm font-medium text-foreground mb-1.5";

  return (
    <div className="flex flex-col gap-5">
      {/* Success banner */}
      {status === "success" && (
        <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/30 text-green-400 rounded-lg px-4 py-3 text-sm">
          <CheckCircle2 size={16} />
          Your idea has been submitted successfully!
        </div>
      )}

      {/* Error banner */}
      {(status === "error" || errorMsg) && (
        <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg px-4 py-3 text-sm">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Title */}
      <div>
        <label className={labelCls}>
          Title <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          placeholder="e.g. AI-powered supply chain optimizer for SMEs"
          value={form.title}
          onChange={(e) => set({ title: e.target.value })}
          maxLength={200}
          className={inputCls}
        />
        <span className="text-xs text-muted-foreground mt-1 block text-right">
          {form.title.length}/200
        </span>
      </div>

      {/* Description */}
      <div>
        <label className={labelCls}>
          Description <span className="text-red-400">*</span>
        </label>
        <textarea
          placeholder="Describe the problem you're solving, your proposed solution, and why now is the right time…"
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
          rows={5}
          maxLength={2000}
          className={`${inputCls} resize-none leading-relaxed`}
        />
        <span className="text-xs text-muted-foreground mt-1 block text-right">
          {form.description.length}/2,000
        </span>
      </div>

      {/* Sector + Stage */}
      <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-2 gap-4"}>
        <div>
          <label className={labelCls}>Sector</label>
          <select
            value={form.sector}
            onChange={(e) => set({ sector: e.target.value as StartupSector })}
            className={selectCls}
          >
            {SECTORS.map((s) => (
              <option key={s} value={s}>{SECTOR_LABELS[s]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Current Stage</label>
          <select
            value={form.stage}
            onChange={(e) => set({ stage: e.target.value as StartupStage })}
            className={selectCls}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>{STAGE_LABELS[s]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tags */}
      <div>
        <label className={labelCls}>
          Tags{" "}
          <span className="text-muted-foreground font-normal text-xs">(up to 6 — press Enter or comma to add)</span>
        </label>
        <div className="flex flex-wrap gap-1.5 min-h-[40px] bg-background border border-border rounded-lg px-3 py-2 focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary/60 transition">
          {form.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 bg-primary/10 text-primary border border-primary/20 rounded-full px-2.5 py-0.5 text-xs font-medium"
            >
              <Tag size={9} />
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="hover:text-red-400 transition ml-0.5"
                aria-label={`Remove tag ${tag}`}
              >
                <X size={11} />
              </button>
            </span>
          ))}
          {form.tags.length < 6 && (
            <input
              type="text"
              placeholder={form.tags.length === 0 ? "e.g. AI, mobile, B2B" : "Add tag…"}
              value={form.tagInput}
              onChange={(e) => set({ tagInput: e.target.value })}
              onKeyDown={handleTagKeyDown}
              onBlur={() => { if (form.tagInput.trim()) addTag(form.tagInput); }}
              className="flex-1 min-w-[100px] bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={status === "submitting"}
          className="inline-flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm shadow-primary/20"
        >
          {status === "submitting" ? (
            <><Loader2 size={15} className="animate-spin" /> Submitting…</>
          ) : (
            <><Lightbulb size={15} /> Submit Idea</>
          )}
        </button>
      </div>
    </div>
  );
}
