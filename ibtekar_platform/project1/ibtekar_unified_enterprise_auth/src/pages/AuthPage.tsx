import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, ShieldCheck, KeyRound } from "lucide-react";

// Define types for SSO providers and MFA challenge responses.
type SsoProvider = { id: string; name: string; type: string };
type MfaChallenge = { id: string; methods: string[]; userEmail?: string };

/**
 * AuthPage provides a simplified authentication flow that relies solely on
 * third‑party identity providers (Google, Facebook, GitHub, LinkedIn).
 * Traditional email/password login and sign‑up flows are intentionally removed.
 * A multi‑factor challenge will still be presented when required by the backend.
 */
const AuthPage = () => {
  const { verifyMfa, signInWithSso, completeSsoRedirect } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  // Track MFA challenge state.
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const [mfaCode, setMfaCode] = useState("");

  // Loading indicator to disable buttons while requests are pending.
  const [isLoading, setIsLoading] = useState(false);

  // Handle a completed SSO redirect. If the backend returns an MFA
  // requirement, preserve the challenge; otherwise redirect the user.
  useEffect(() => {
    const { data, error } = completeSsoRedirect();
    if (error) {
      toast({ title: "تعذر إكمال SSO", description: error.message, variant: "destructive" });
      return;
    }
    if (!data) return;
    if (data.error) {
      toast({ title: "تعذر تسجيل الدخول المؤسسي", description: String(data.error), variant: "destructive" });
      return;
    }
    if (data.mfa_required) {
      setMfaChallenge({ id: data.challenge_id, methods: data.methods || [], userEmail: data.user?.email });
      toast({ title: "مطلوب تحقق إضافي", description: "أدخل رمز MFA لإكمال الدخول." });
      return;
    }
    if (data.access_token) {
      toast({ title: "تم تسجيل الدخول", description: "تم إكمال الدخول المؤسسي بنجاح." });
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || "/", { replace: true });
    }
  }, []);

  // List of supported SSO providers. IDs must match backend provider IDs.
  const staticProviders: SsoProvider[] = [
    { id: "google", name: "Google", type: "oauth" },
    { id: "facebook", name: "Facebook", type: "oauth" },
    { id: "github", name: "GitHub", type: "oauth" },
    { id: "linkedin", name: "LinkedIn", type: "oauth" },
  ];

  /**
   * Initiate a login with the given identity provider. The redirect target
   * is derived from the route state (if provided) or defaults to "/".
   */
  const handleSsoLogin = async (providerId: string) => {
    setIsLoading(true);
    const from = (location.state as { from?: string } | null)?.from;
    const redirectTo = from || "/";
    const { error } = await signInWithSso(providerId, redirectTo);
    if (error) {
      setIsLoading(false);
      toast({ title: "تعذر بدء SSO", description: error.message, variant: "destructive" });
    }
  };

  /**
   * Verify an MFA code if a challenge is active. On success, the user is
   * redirected back to the original route or home.
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    setIsLoading(true);
    const { error } = await verifyMfa(mfaChallenge.id, mfaCode);
    setIsLoading(false);
    if (error) {
      toast({ title: "رمز تحقق غير صحيح", description: error.message, variant: "destructive" });
      return;
    }
    setMfaChallenge(null);
    setMfaCode("");
    toast({ title: "تم التحقق", description: "تم تسجيل الدخول بنجاح." });
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from || "/", { replace: true });
  };

  return (
    <div className="app-shell">
      <div className="container mx-auto px-4 py-10 md:py-16">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] items-stretch">
          {/* Hero section */}
          <section className="hero-section page-hero-card p-8 md:p-12 text-white">
            <div className="relative z-10 flex h-full flex-col justify-between gap-10">
              <div className="space-y-5">
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold backdrop-blur">
                  <Sparkles className="h-4 w-4" />
                  منصة الابتكار
                </span>
                <div className="space-y-4">
                  <h1 className="text-4xl md:text-5xl font-black leading-tight">
                    تسجيل الدخول إلى منصة الابتكار
                  </h1>
                  <p className="text-lg md:text-xl text-white/90 leading-8 max-w-2xl">
                    استخدم أحد حساباتك الاجتماعية للوصول إلى المشاريع، الرسائل، المجتمع، وأدوات التفاعل المتقدمة.
                  </p>
                </div>
              </div>
              {/* Highlight cards preserved from the original design */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <ShieldCheck className="mb-3 h-6 w-6" />
                  <h3 className="mb-1 text-lg font-extrabold">وصول آمن ومنظم</h3>
                  <p className="text-sm text-white/80 leading-7">دخول واضح للمستخدمين مع الحفاظ على مسارات المنصة ومزاياها الحالية بالكامل.</p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <Sparkles className="mb-3 h-6 w-6" />
                  <h3 className="mb-1 text-lg font-extrabold">هوية مرئية أقوى</h3>
                  <p className="text-sm text-white/80 leading-7">واجهة دخول تمنح انطباعًا أوليًا أكثر احترافية واتساقًا مع واجهة بيكسل بيرفكت.</p>
                </div>
              </div>
            </div>
          </section>

          {/* Authentication section */}
          <section className="section-shell p-6 md:p-8">
            <div className="mx-auto max-w-md">
              <div className="text-center mb-8">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 shadow-sm">
                  <ShieldCheck className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-3xl font-extrabold text-foreground">تسجيل الدخول</h2>
                <p className="mt-3 text-muted-foreground leading-7">
                  اختر مزود الهوية الذي ترغب باستخدامه.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {mfaChallenge ? (
                  <>
                    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-right">
                      <div className="mb-2 flex items-center justify-end gap-2 font-extrabold text-foreground">
                        تحقق متعدد العوامل
                        <KeyRound className="h-5 w-5 text-primary" />
                      </div>
                      <p className="text-sm leading-7 text-muted-foreground">
                        {mfaChallenge.methods.includes("totp")
                          ? "أدخل الرمز المكوّن من 6 أرقام من تطبيق المصادقة."
                          : `أدخل الرمز المرسل إلى ${mfaChallenge.userEmail || "بريدك الإلكتروني"}.`}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="mfa-code" className="text-foreground">رمز التحقق</Label>
                      <Input
                        id="mfa-code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="123456"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="h-12 rounded-xl text-center tracking-[0.4em]"
                        dir="ltr"
                        required
                      />
                    </div>
                    <Button type="submit" className="w-full app-page-action" size="lg" disabled={isLoading || mfaCode.length < 6}>
                      {isLoading ? "جارٍ التحقق..." : "تأكيد الدخول"}
                    </Button>
                    <Button type="button" variant="outline" className="w-full" onClick={() => { setMfaChallenge(null); setMfaCode(""); }}>
                      العودة
                    </Button>
                  </>
                ) : (
                  <div className="space-y-3">
                    {staticProviders.map((provider) => (
                      <Button
                        key={provider.id}
                        type="button"
                        variant="outline"
                        className="w-full h-11 rounded-xl"
                        disabled={isLoading}
                        onClick={() => handleSsoLogin(provider.id)}
                      >
                        <ShieldCheck className="ml-2 h-4 w-4" />
                        المتابعة عبر {provider.name}
                      </Button>
                    ))}
                  </div>
                )}
              </form>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
