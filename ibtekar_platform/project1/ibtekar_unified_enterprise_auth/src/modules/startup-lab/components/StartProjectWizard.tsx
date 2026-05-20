// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/components/StartProjectWizard.tsx
//
// 3-step wizard modal that converts a startup idea into a project.
//
// Step 1 — Project basics   (name, tagline, stage, visibility)
// Step 2 — Review plan      (milestones + tasks preview based on stage)
// Step 3 — Success screen   (project created, team seeded, next steps)
//
// Calls useStartProject.submit() on Step 2 confirm.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect } from "react";
import {
  X, Rocket, ChevronRight, ChevronLeft, Loader2,
  CheckCircle2, ListChecks, Users, Kanban,
  Globe, Lock, AlertCircle,
} from "lucide-react";
import type {
  StartupStage,
  StartProjectFormData,
  StartProjectResult,
} from "../types";
import { STAGE_LABELS, STAGE_COLORS } from "../types";

// ── Constants ──────────────────────────────────────────────────────────────

const STAGES: StartupStage[] = ["idea", "validation", "mvp", "growth", "scale"];

// Preview copy shown on Step 2 (matches MILESTONE_SEEDS / TASK_SEEDS in service)
const STAGE_PREVIEW: Record<
  StartupStage,
  { milestones: string[]; tasks: string[] }
> = {
  idea: {
    milestones: ["Define problem statement", "Identify target user", "Map existing solutions", "Draft value proposition"],
    tasks:      ["Research top 5 competitors", "Set up project workspace", "Draft one-page business concept", "Find 10 potential interview subjects"],
  },
  validation: {
    milestones: ["Run 10 customer interviews", "Build a landing page", "Define success metrics", "Create pitch deck v1"],
    tasks:      ["Design interview script", "Build landing page", "Set up CRM for leads", "Write summary of learnings"],
  },
  mvp: {
    milestones: ["Ship MVP to 20 users", "Establish feedback loop", "Hit week-2 retention target", "Set up analytics"],
    tasks:      ["Define MVP scope", "Set up CI/CD pipeline", "Onboard first 5 beta users", "Instrument key events in analytics"],
  },
  growth: {
    milestones: ["Identify primary growth channel", "Reach 1,000 active users", "Achieve positive unit economics", "Build growth team"],
    tasks:      ["Run paid acquisition experiment", "Launch referral programme", "Write 4 SEO blog posts", "Set up weekly growth review"],
  },
  scale: {
    milestones: ["Close funding round", "Build leadership team", "Expand to second market", "Establish board & governance"],
    tasks:      ["Prepare Series A data room", "Write job descriptions for VP hires", "Localise product for new market", "Establish board meeting cadence"],
  },
};

// ── Shared UI helpers ──────────────────────────────────────────────────────

const inputCls =
  "w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/60 transition";

const labelCls = "block text-sm font-medium text-foreground mb-1.5";

function StepDot({ n, active, done }: { n: number; active: boolean; done: boolean }) {
  return (
    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all
      ${done   ? "bg-primary border-primary text-primary-foreground"
      : active ? "bg-primary/10 border-primary text-primary"
               : "bg-muted border-border text-muted-foreground"}`}
    >
      {done ? <CheckCircle2 size={13} /> : n}
    </div>
  );
}

// ── Step 1: Project basics ─────────────────────────────────────────────────

interface Step1Props {
  ideaTitle: string;
  form: StartProjectFormData;
  onChange: (patch: Partial<StartProjectFormData>) => void;
  error: string;
}

function Step1({ ideaTitle, form, onChange, error }: Step1Props) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted-foreground">
          Converting idea: <span className="font-medium text-foreground">"{ideaTitle}"</span>
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          <AlertCircle size={14} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Project name */}
      <div>
        <label className={labelCls}>
          Project Name <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          placeholder="e.g. AgriSense AI"
          value={form.name}
          onChange={(e) => onChange({ name: e.target.value })}
          maxLength={150}
          className={inputCls}
          autoFocus
        />
        <p className="text-xs text-muted-foreground mt-1">{form.name.length}/150</p>
      </div>

      {/* Tagline */}
      <div>
        <label className={labelCls}>
          Tagline <span className="text-muted-foreground font-normal text-xs">(optional)</span>
        </label>
        <input
          type="text"
          placeholder="e.g. Crop disease detection powered by AI"
          value={form.tagline}
          onChange={(e) => onChange({ tagline: e.target.value })}
          maxLength={160}
          className={inputCls}
        />
      </div>

      {/* Description */}
      <div>
        <label className={labelCls}>
          Project Description <span className="text-muted-foreground font-normal text-xs">(optional)</span>
        </label>
        <textarea
          placeholder="Expand on your vision, goals, and what makes this project unique…"
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={3}
          maxLength={1000}
          className={`${inputCls} resize-none`}
        />
      </div>

      {/* Stage */}
      <div>
        <label className={labelCls}>Current Stage</label>
        <div className="grid grid-cols-5 gap-2">
          {STAGES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange({ stage: s })}
              className={`flex flex-col items-center gap-1.5 px-2 py-2.5 rounded-lg border text-xs font-medium transition-all
                ${form.stage === s
                  ? `${STAGE_COLORS[s]} border-current`
                  : "bg-muted/40 border-border text-muted-foreground hover:border-primary/40"
                }`}
            >
              <span className="text-lg leading-none">
                {s === "idea" ? "💡" : s === "validation" ? "🔬" : s === "mvp" ? "🛠️" : s === "growth" ? "📈" : "🚀"}
              </span>
              {STAGE_LABELS[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Visibility */}
      <div>
        <label className={labelCls}>Visibility</label>
        <div className="grid grid-cols-2 gap-3">
          {[
            { val: true,  icon: <Globe size={15} />,  label: "Public",  sub: "Visible to everyone" },
            { val: false, icon: <Lock size={15} />,   label: "Private", sub: "Only team members" },
          ].map(({ val, icon, label, sub }) => (
            <button
              key={String(val)}
              type="button"
              onClick={() => onChange({ is_public: val })}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left
                ${form.is_public === val
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-muted/30 border-border text-muted-foreground hover:border-primary/40"
                }`}
            >
              {icon}
              <div>
                <p className="text-sm font-semibold">{label}</p>
                <p className="text-xs opacity-70">{sub}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Step 2: Review plan ────────────────────────────────────────────────────

function Step2({ form }: { form: StartProjectFormData }) {
  const preview = STAGE_PREVIEW[form.stage];
  return (
    <div className="flex flex-col gap-6">
      <div className="bg-muted/30 border border-border rounded-xl p-4 flex flex-col gap-1">
        <p className="text-sm font-semibold text-foreground">{form.name}</p>
        {form.tagline && <p className="text-xs text-muted-foreground">{form.tagline}</p>}
        <div className="flex items-center gap-2 mt-1">
          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STAGE_COLORS[form.stage]}`}>
            {STAGE_LABELS[form.stage]}
          </span>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            {form.is_public ? <Globe size={11} /> : <Lock size={11} />}
            {form.is_public ? "Public" : "Private"}
          </span>
        </div>
      </div>

      <p className="text-sm text-muted-foreground -mt-2">
        We'll create the following plan for your <strong className="text-foreground">{STAGE_LABELS[form.stage]}</strong> stage project:
      </p>

      {/* Milestones */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ListChecks size={15} className="text-primary" />
          {preview.milestones.length} Milestones
        </div>
        <ul className="flex flex-col gap-2">
          {preview.milestones.map((m, i) => (
            <li key={i} className="flex items-center gap-2.5 text-sm text-foreground bg-muted/30 rounded-lg px-3 py-2 border border-border">
              <CheckCircle2 size={14} className="text-muted-foreground flex-shrink-0" />
              {m}
            </li>
          ))}
        </ul>
      </div>

      {/* Tasks */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Kanban size={15} className="text-primary" />
          {preview.tasks.length} Starter Tasks
        </div>
        <ul className="flex flex-col gap-2">
          {preview.tasks.map((t, i) => (
            <li key={i} className="flex items-center gap-2.5 text-sm text-foreground bg-muted/30 rounded-lg px-3 py-2 border border-border">
              <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
              {t}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/20 border border-border rounded-lg px-3 py-2">
        <Users size={13} className="flex-shrink-0 text-primary" />
        You'll be added as <strong className="text-foreground">Founder</strong> with active status.
      </div>
    </div>
  );
}

// ── Step 3: Success screen ─────────────────────────────────────────────────

function Step3({ result }: { result: StartProjectResult }) {
  return (
    <div className="flex flex-col items-center gap-6 py-4 text-center">
      <div className="relative">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary/30 to-purple-500/20 border border-primary/30 flex items-center justify-center shadow-lg shadow-primary/10">
          <Rocket size={36} className="text-primary" />
        </div>
        <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
          <CheckCircle2 size={14} className="text-white" />
        </div>
      </div>

      <div>
        <h3 className="text-xl font-bold text-foreground">Project Launched! 🚀</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-xs">
          <strong className="text-foreground">{result.project.name}</strong> is ready. Your plan is set.
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 w-full">
        {[
          { icon: <Users size={18} />,     label: "Team",       value: "You (Founder)", color: "text-blue-400" },
          { icon: <ListChecks size={18} />, label: "Milestones", value: `${result.milestones.length} created`, color: "text-green-400" },
          { icon: <Kanban size={18} />,     label: "Tasks",      value: `${result.tasks.length} created`,      color: "text-purple-400" },
        ].map(({ icon, label, value, color }) => (
          <div key={label} className="flex flex-col items-center gap-2 bg-card border border-border rounded-xl p-3">
            <span className={color}>{icon}</span>
            <p className="text-lg font-bold text-foreground leading-none">{value.split(" ")[0]}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        Head to your project dashboard to manage your team, track milestones, and run your kanban board.
      </p>
    </div>
  );
}

// ── Main wizard component ──────────────────────────────────────────────────

interface StartProjectWizardProps {
  isOpen: boolean;
  ideaTitle: string;
  ideaStage: StartupStage;
  isSubmitting: boolean;
  submitError?: string;
  successResult?: StartProjectResult;
  onSubmit:  (form: StartProjectFormData) => Promise<void>;
  onClose:   () => void;
}

export function StartProjectWizard({
  isOpen,
  ideaTitle,
  ideaStage,
  isSubmitting,
  submitError,
  successResult,
  onSubmit,
  onClose,
}: StartProjectWizardProps) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<StartProjectFormData>({
    name: ideaTitle,
    tagline: "",
    description: "",
    stage: ideaStage,
    is_public: true,
  });
  const [validationError, setValidationError] = useState("");

  // Re-seed name/stage when idea changes
  useEffect(() => {
    if (isOpen) {
      setForm({ name: ideaTitle, tagline: "", description: "", stage: ideaStage, is_public: true });
      setStep(1);
      setValidationError("");
    }
  }, [isOpen, ideaTitle, ideaStage]);

  // Auto-advance to step 3 on success
  useEffect(() => {
    if (successResult) setStep(3);
  }, [successResult]);

  if (!isOpen) return null;

  const totalSteps = 3;

  const handleNext = async () => {
    if (step === 1) {
      if (form.name.trim().length < 2) {
        setValidationError("Project name must be at least 2 characters.");
        return;
      }
      setValidationError("");
      setStep(2);
    } else if (step === 2) {
      await onSubmit(form);
    }
  };

  const handleBack = () => {
    if (step > 1 && step < 3) setStep((s) => s - 1);
  };

  const stepLabel = step === 1 ? "Project Details" : step === 2 ? "Review Plan" : "Done";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/20 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center">
              <Rocket size={16} className="text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Start a Project</p>
              <p className="text-xs text-muted-foreground">{stepLabel}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step indicators */}
        {step < 3 && (
          <div className="flex items-center justify-center gap-3 px-6 py-3 border-b border-border bg-muted/10 flex-shrink-0">
            {[1, 2].map((n) => (
              <div key={n} className="flex items-center gap-2">
                <StepDot n={n} active={step === n} done={step > n} />
                {n < 2 && (
                  <div className={`w-12 h-0.5 rounded-full transition-all ${step > n ? "bg-primary" : "bg-border"}`} />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <Step1
              ideaTitle={ideaTitle}
              form={form}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              error={validationError || submitError || ""}
            />
          )}
          {step === 2 && <Step2 form={form} />}
          {step === 3 && successResult && <Step3 result={successResult} />}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/10 flex-shrink-0">
          {step < 3 ? (
            <>
              <button
                onClick={step === 1 ? onClose : handleBack}
                className="px-4 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition"
              >
                {step === 1 ? "Cancel" : (
                  <span className="flex items-center gap-1.5">
                    <ChevronLeft size={15} /> Back
                  </span>
                )}
              </button>

              <button
                onClick={handleNext}
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm shadow-primary/20"
              >
                {isSubmitting ? (
                  <><Loader2 size={15} className="animate-spin" /> Creating…</>
                ) : step === 2 ? (
                  <><Rocket size={15} /> Launch Project</>
                ) : (
                  <>Continue <ChevronRight size={15} /></>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="ml-auto px-6 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition shadow-sm shadow-primary/20"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
