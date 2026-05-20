// ─────────────────────────────────────────────────────────────────────────────
// startup-lab/hooks/useStartProject.ts
//
// Manages the full Start-Project wizard lifecycle:
//   idle → checking → (already_exists | ready) → submitting → success | error
//
// On mount (when ideaId is provided) it checks whether a project already
// exists so the button can show "View Project" instead of "Start Project".
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from "react";
import {
  startProjectFromIdea,
  fetchProjectForIdea,
} from "../services/startProjectService";
import type {
  StartProjectResult,
  StartProjectFormData,
  StartupProjectRow,
  StartupSector,
} from "../types";

type WizardStatus =
  | { phase: "checking" }
  | { phase: "idle";           existing: StartupProjectRow | null }
  | { phase: "open" }          // wizard form is visible
  | { phase: "submitting" }
  | { phase: "success";        result: StartProjectResult }
  | { phase: "error";          message: string };

interface UseStartProjectReturn {
  status: WizardStatus;
  openWizard:   () => void;
  closeWizard:  () => void;
  submit: (form: StartProjectFormData) => Promise<void>;
  reset:  () => void;
}

export function useStartProject(
  ideaId: string | undefined,
  userId: string | undefined,
  sector: StartupSector | undefined
): UseStartProjectReturn {

  const [status, setStatus] = useState<WizardStatus>({ phase: "checking" });

  // Check for existing project when idea changes
  useEffect(() => {
    if (!ideaId || !userId) {
      setStatus({ phase: "idle", existing: null });
      return;
    }
    let cancelled = false;
    (async () => {
      const existing = await fetchProjectForIdea(ideaId, userId);
      if (!cancelled) setStatus({ phase: "idle", existing });
    })();
    return () => { cancelled = true; };
  }, [ideaId, userId]);

  const openWizard = useCallback(() => {
    setStatus({ phase: "open" });
  }, []);

  const closeWizard = useCallback(() => {
    setStatus((prev) =>
      prev.phase === "open" || prev.phase === "error"
        ? { phase: "idle", existing: null }
        : prev
    );
  }, []);

  const submit = useCallback(
    async (form: StartProjectFormData) => {
      if (!ideaId || !userId || !sector) {
        setStatus({ phase: "error", message: "Missing required context." });
        return;
      }
      setStatus({ phase: "submitting" });
      try {
        const result = await startProjectFromIdea(ideaId, userId, form, sector);
        setStatus({ phase: "success", result });
      } catch (err: any) {
        setStatus({ phase: "error", message: err?.message || "Something went wrong." });
      }
    },
    [ideaId, userId, sector]
  );

  const reset = useCallback(() => {
    setStatus({ phase: "idle", existing: null });
  }, []);

  return { status, openWizard, closeWizard, submit, reset };
}
