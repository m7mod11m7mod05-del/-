import { useState, useEffect } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { toast } from "@/hooks/use-toast";
import { sanitizeMultilineText } from "@/lib/validation";

/** Clamp a score to the valid 1–5 integer range. */
const clampScore = (v: number): number => Math.min(5, Math.max(1, Math.round(v)));
import { Star, Send, ClipboardCheck } from "lucide-react";

interface PeerReviewFormProps {
  projectId: string;
  onReviewSubmitted?: () => void;
}

const criteria = [
  { key: "innovation_score", ar: "الابتكار", en: "Innovation" },
  { key: "feasibility_score", ar: "الجدوى", en: "Feasibility" },
  { key: "impact_score", ar: "التأثير", en: "Impact" },
  { key: "quality_score", ar: "الجودة", en: "Quality" },
];

export const PeerReviewForm = ({ projectId, onReviewSubmitted }: PeerReviewFormProps) => {
  const { user, profile } = useAuth();
  const { lang } = useI18n();
  const [scores, setScores] = useState({ innovation_score: 3, feasibility_score: 3, impact_score: 3, quality_score: 3 });
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);

  useEffect(() => {
    if (!user) return;
    mysql.from("peer_reviews").select("id").eq("project_id", projectId).eq("reviewer_id", user.id).single()
      .then(({ data }) => { if (data) setHasReviewed(true); });
  }, [user, projectId]);

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitting(true);

    // Sanitize and clamp every value before it reaches the DB
    const safeFeedback = sanitizeMultilineText(feedback || "", 1000) || null;
    const safeScores = {
      innovation_score: clampScore(scores.innovation_score),
      feasibility_score: clampScore(scores.feasibility_score),
      impact_score: clampScore(scores.impact_score),
      quality_score: clampScore(scores.quality_score),
    };

    const { error } = await mysql.from("peer_reviews").insert({
      project_id:    projectId,
      reviewer_id:   user.id,
      reviewer_name: profile?.display_name || user.email,
      ...safeScores,
      feedback:      safeFeedback,
    });
    setSubmitting(false);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: lang === "ar" ? "تم إرسال التقييم ✓" : "Review submitted ✓" });
    setHasReviewed(true);
    onReviewSubmitted?.();
  };

  if (!user) return null;
  if (hasReviewed) return <p className="text-xs text-stat-green flex items-center gap-1"><ClipboardCheck className="w-3 h-3" />{lang === "ar" ? "قمت بتقييم هذا المشروع" : "You've reviewed this project"}</p>;

  return (
    <div className="bg-card rounded-xl border border-border p-4 space-y-3">
      <h4 className="font-bold text-foreground text-sm flex items-center gap-2"><Star className="w-4 h-4 text-stat-yellow" />{lang === "ar" ? "تقييم الخبراء" : "Peer Review"}</h4>
      <div className="grid grid-cols-2 gap-3">
        {criteria.map(c => (
          <div key={c.key}>
            <label className="text-xs text-muted-foreground block mb-1">{c[lang]}</label>
            <div className="flex gap-1">
              {[1,2,3,4,5].map(n => (
                <button key={n} onClick={() => setScores(s => ({ ...s, [c.key]: n }))} className="transition">
                  <Star className={`w-5 h-5 ${n <= scores[c.key as keyof typeof scores] ? "text-stat-yellow fill-stat-yellow" : "text-muted-foreground"}`} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <textarea value={feedback} onChange={e => setFeedback(e.target.value)} placeholder={lang === "ar" ? "ملاحظاتك (اختياري)" : "Your feedback (optional)"} className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-sm" rows={2} />
      <button onClick={handleSubmit} disabled={submitting} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm flex items-center gap-1">
        <Send className="w-3 h-3" />{submitting ? "..." : (lang === "ar" ? "إرسال التقييم" : "Submit Review")}
      </button>
    </div>
  );
};

export const PeerReviewSummary = ({ projectId }: { projectId: string }) => {
  const { lang } = useI18n();
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    mysql.from("peer_reviews").select("*").eq("project_id", projectId).then(({ data }) => setReviews(data || []));
  }, [projectId]);

  if (reviews.length === 0) return null;

  const avg = (key: string) => (reviews.reduce((s, r) => s + r[key], 0) / reviews.length).toFixed(1);
  const overall = ((parseFloat(avg("innovation_score")) + parseFloat(avg("feasibility_score")) + parseFloat(avg("impact_score")) + parseFloat(avg("quality_score"))) / 4).toFixed(1);

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-bold text-foreground text-sm flex items-center gap-2"><ClipboardCheck className="w-4 h-4 text-primary" />{lang === "ar" ? "مؤشر الجودة" : "Quality Index"}</h4>
        <div className="flex items-center gap-1">
          <span className="text-2xl font-bold text-primary">{overall}</span>
          <span className="text-xs text-muted-foreground">/5</span>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {criteria.map(c => (
          <div key={c.key} className="text-center">
            <p className="text-lg font-bold text-foreground">{avg(c.key)}</p>
            <p className="text-[10px] text-muted-foreground">{c[lang]}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-2">{reviews.length} {lang === "ar" ? "تقييم" : "reviews"}</p>
    </div>
  );
};

export default PeerReviewForm;
