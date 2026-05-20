import { useState, useEffect } from "react";
import { UserPlus, UserMinus, Bell } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeText } from "@/lib/validation";

interface FollowButtonProps {
  targetType: "user" | "project";
  targetId: string;
  className?: string;
}

const FollowButton = ({ targetType, targetId, className }: FollowButtonProps) => {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    checkFollowing();
  }, [user, targetId]);

  const checkFollowing = async () => {
    if (!user) return;
    const { data } = await mysql
      .from("follows")
      .select("id")
      .eq("follower_id", user.id)
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .maybeSingle();
    setFollowing(!!data);
  };

  const toggleFollow = async () => {
    if (!user) {
      toast({ title: "تسجيل الدخول مطلوب", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      if (following) {
        await mysql
          .from("follows")
          .delete()
          .eq("follower_id", user.id)
          .eq("target_type", targetType)
          .eq("target_id", targetId);
        setFollowing(false);
        toast({ title: "تم إلغاء المتابعة" });
      } else {
        await mysql.from("follows").insert({
          follower_id: user.id,
          target_type: sanitizeText(targetType, 40),
          target_id: targetId,
        });
        setFollowing(true);
        toast({ title: "تم المتابعة بنجاح ✓" });
        // Send follow notification
        if (targetType === "user") {
          mysql.functions.invoke("notify-activity", {
            body: { type: "follow", actor_user_id: user.id, target_user_id: targetId },
            headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
          });
        }
      }
    } catch (e) {
      toast({ title: "حدث خطأ", variant: "destructive" });
    }
    setLoading(false);
  };

  if (!user || (targetType === "user" && targetId === user.id)) return null;

  return (
    <button
      onClick={toggleFollow}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
        following
          ? "bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      } disabled:opacity-50 ${className || ""}`}
    >
      {following ? <UserMinus className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
      {following ? "إلغاء المتابعة" : "متابعة"}
    </button>
  );
};

export default FollowButton;
