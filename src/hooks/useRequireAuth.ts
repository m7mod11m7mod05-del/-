import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export const useRequireAuth = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const requireAuth = (action?: string): boolean => {
    if (!user) {
      toast({
        title: "تسجيل الدخول مطلوب",
        description: action
          ? `يجب تسجيل الدخول لـ${action}`
          : "يجب تسجيل الدخول للقيام بهذا الإجراء",
        variant: "destructive",
      });
      navigate("/auth");
      return false;
    }
    return true;
  };

  return { requireAuth, isAuthenticated: !!user };
};
