import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";

const checkPasswordStrength = (pw: string) => {
  const checks = {
    length:    pw.length >= 8,
    uppercase: /[A-Z]/.test(pw),
    lowercase: /[a-z]/.test(pw),
    digit:     /[0-9]/.test(pw),
    special:   /[^A-Za-z0-9]/.test(pw),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  return { checks, passed, score: passed };
};

const strengthLabels = ["", "ضعيفة جداً", "ضعيفة", "متوسطة", "جيدة", "قوية"] as const;
const strengthColors = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-blue-500", "bg-green-500"] as const;

const ResetPasswordPage = () => {
  const [password, setPassword]         = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading]       = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const navigate  = useNavigate();
  const { toast } = useToast();

  const pwStrength = checkPasswordStrength(password);

  // MySQL sets the session from the magic link hash automatically.
  // We just need to wait for onAuthStateChange to fire.
  useEffect(() => {
    const { data: { subscription } } = mysql.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setSessionReady(true);
      }
    });
    // Also check if session already exists (e.g. user refreshed the page)
    mysql.auth.getSession().then(({ data: { session } }) => {
      if (session) setSessionReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }
    if (pwStrength.score < 3) {
      setError("كلمة المرور ضعيفة جداً. يجب أن تكون 8 أحرف أو أكثر وتحتوي على أحرف كبيرة وصغيرة وأرقام.");
      return;
    }

    setIsLoading(true);
    const { error: updateError } = await mysql.auth.updateUser({ password });
    setIsLoading(false);

    if (updateError) {
      setError(updateError.message);
    } else {
      toast({
        title: "تم تغيير كلمة المرور بنجاح",
        description: "سيتم توجيهك إلى الصفحة الرئيسية",
      });
      setTimeout(() => navigate("/", { replace: true }), 2000);
    }
  };

  if (!sessionReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-muted-foreground">جارٍ التحقق من رابط الاستعادة…</p>
          <p className="text-xs text-muted-foreground">إذا لم يتم التحميل، يرجى طلب رابط جديد من صفحة تسجيل الدخول.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md bg-card rounded-2xl border border-border shadow-xl p-8 space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">تعيين كلمة مرور جديدة</h1>
          <p className="text-muted-foreground mt-2 text-sm">أدخل كلمة مرور قوية لحماية حسابك</p>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/30 text-destructive text-sm px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="new-password">كلمة المرور الجديدة</Label>
            <div className="relative">
              <Lock className="absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-10 pl-10 h-12 rounded-xl"
                dir="ltr"
                required
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-3 top-3.5 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "إخفاء" : "إظهار"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {password.length > 0 && (
              <div className="space-y-1 pt-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-all ${
                        i <= pwStrength.score ? strengthColors[pwStrength.score] : "bg-muted"
                      }`}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground text-right">
                  القوة: <span className={`font-semibold ${pwStrength.score >= 3 ? "text-green-600 dark:text-green-400" : "text-red-500"}`}>
                    {strengthLabels[pwStrength.score]}
                  </span>
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password">تأكيد كلمة المرور</Label>
            <div className="relative">
              <Lock className="absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pr-10 h-12 rounded-xl"
                dir="ltr"
                required
              />
            </div>
            {confirmPassword.length > 0 && password !== confirmPassword && (
              <p className="text-xs text-destructive">كلمتا المرور غير متطابقتين</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-12 text-base font-bold"
            disabled={isLoading || pwStrength.score < 3 || password !== confirmPassword}
          >
            {isLoading ? "جارٍ الحفظ…" : "حفظ كلمة المرور الجديدة"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
