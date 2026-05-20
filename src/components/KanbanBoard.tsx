import { useState, useEffect } from "react";
import { GripVertical, Plus, Check, Clock, Play, Trash2, Edit2 } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeText, sanitizeMultilineText } from "@/lib/validation";

// Allowed stage status values — must match the DB enum / CHECK constraint
const ALLOWED_STAGE_STATUSES = ["pending", "in_progress", "completed"] as const;
type StageStatus = typeof ALLOWED_STAGE_STATUSES[number];

interface Stage {
  id: string;
  title: string;
  description: string | null;
  stage_order: number;
  status: "pending" | "in_progress" | "completed";
  due_date: string | null;
}

const statusConfig = {
  pending: { label: "قيد الانتظار", icon: Clock, color: "bg-muted border-border", dot: "bg-muted-foreground" },
  in_progress: { label: "قيد التنفيذ", icon: Play, color: "bg-primary/10 border-primary/30", dot: "bg-primary" },
  completed: { label: "مكتمل", icon: Check, color: "bg-stat-green/10 border-stat-green/30", dot: "bg-stat-green" },
};

const KanbanBoard = ({ projectId, isOwner }: { projectId: string; isOwner: boolean }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [stages, setStages] = useState<Stage[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");

  useEffect(() => {
    fetchStages();
  }, [projectId]);

  const fetchStages = async () => {
    const { data } = await mysql
      .from("project_stages")
      .select("*")
      .eq("project_id", projectId)
      .order("stage_order", { ascending: true });
    setStages((data as Stage[]) || []);
  };

  const addStage = async () => {
    const safeTitle = sanitizeText(newTitle, 160);
    const safeDesc  = sanitizeMultilineText(newDesc, 500);
    if (!safeTitle) return;
    await mysql.from("project_stages").insert({
      project_id: projectId,
      title:       safeTitle,
      description: safeDesc || null,
      stage_order: stages.length,
    });
    setNewTitle("");
    setNewDesc("");
    setShowAdd(false);
    fetchStages();
    toast({ title: "تمت إضافة المرحلة ✓" });
  };

  const updateStatus = async (stageId: string, status: string) => {
    // Validate against allowed enum values before writing to DB
    if (!ALLOWED_STAGE_STATUSES.includes(status as StageStatus)) return;
    await mysql.from("project_stages").update({ status }).eq("id", stageId);
    fetchStages();
  };

  const deleteStage = async (stageId: string) => {
    await mysql.from("project_stages").delete().eq("id", stageId);
    fetchStages();
    toast({ title: "تم حذف المرحلة" });
  };

  const columns = ["pending", "in_progress", "completed"] as const;

  return (
    <div className="bg-card rounded-2xl border border-border p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-bold text-foreground">مراحل المشروع</h3>
        {isOwner && (
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            إضافة مرحلة
          </button>
        )}
      </div>

      {/* Add stage form */}
      {showAdd && (
        <div className="mb-6 p-4 bg-muted rounded-xl space-y-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان المرحلة"
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none"
          />
          <textarea
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="الوصف (اختياري)"
            rows={2}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none resize-none"
          />
          <div className="flex gap-2">
            <button onClick={addStage} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium">
              إضافة
            </button>
            <button onClick={() => setShowAdd(false)} className="px-4 py-2 bg-muted border border-border text-foreground rounded-lg text-sm">
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Kanban Columns */}
      {stages.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          لا توجد مراحل بعد {isOwner && "— أضف مراحل لتتبع تقدم المشروع"}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map((col) => {
            const config = statusConfig[col];
            const colStages = stages.filter((s) => s.status === col);
            return (
              <div key={col} className={`rounded-xl border-2 ${config.color} p-3 min-h-[150px]`}>
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border/50">
                  <div className={`w-2.5 h-2.5 rounded-full ${config.dot}`} />
                  <span className="text-sm font-bold text-foreground">{config.label}</span>
                  <span className="text-xs text-muted-foreground">({colStages.length})</span>
                </div>
                <div className="space-y-2">
                  {colStages.map((stage) => (
                    <div key={stage.id} className="bg-card rounded-lg border border-border p-3 shadow-sm hover:shadow transition-shadow">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">{stage.title}</p>
                          {stage.description && (
                            <p className="text-xs text-muted-foreground mt-1">{stage.description}</p>
                          )}
                        </div>
                        {isOwner && (
                          <button onClick={() => deleteStage(stage.id)} className="text-muted-foreground hover:text-destructive p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {isOwner && (
                        <div className="flex gap-1 mt-2">
                          {columns.filter((c) => c !== stage.status).map((c) => (
                            <button
                              key={c}
                              onClick={() => updateStatus(stage.id, c)}
                              className="text-[10px] px-2 py-0.5 rounded bg-muted hover:bg-accent text-muted-foreground transition-colors"
                            >
                              {statusConfig[c].label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default KanbanBoard;
