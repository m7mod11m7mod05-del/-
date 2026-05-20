import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, ShieldCheck, KeyRound, Globe2 } from "lucide-react";

type MfaChallenge = { id: string; methods: string[]; userEmail?: string };
type SocialProviderEntry = { id: string; name: string; configured: boolean };

const STATIC_PROVIDERS: Array<{ id: string; name: string; brand: string; nameAr: string }> = [
  { id: "google", name: "Google", nameAr: "جوجل", brand: "#4285F4" },
  { id: "facebook", name: "Facebook", nameAr: "فيسبوك", brand: "#1877F2" },
  { id: "reddit", name: "Reddit", nameAr: "ريديت", brand: "#FF4500" },
  { id: "linkedin", name: "LinkedIn", nameAr: "لينكدإن", brand: "#0A66C2" },
  { id: "tiktok", name: "TikTok", nameAr: "تيك توك", brand: "#000000" },
];

const BrandIcon = ({ provider }: { provider: string }) => {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  switch (provider) {
    case "google":
      return (
        <svg {...common}>
          <path fill="#4285F4" d="M21.6 12.227c0-.71-.064-1.39-.182-2.045H12v3.868h5.39a4.61 4.61 0 0 1-2 3.024v2.51h3.236c1.894-1.745 2.984-4.31 2.984-7.357Z"/>
          <path fill="#34A853" d="M12 22c2.7 0 4.964-.895 6.625-2.416l-3.236-2.51c-.896.6-2.043.957-3.39.957-2.605 0-4.81-1.76-5.598-4.124H3.057v2.59A10 10 0 0 0 12 22Z"/>
          <path fill="#FBBC05" d="M6.402 13.907A6 6 0 0 1 6.09 12c0-.66.114-1.305.31-1.907V7.503H3.057A10 10 0 0 0 2 12c0 1.614.386 3.14 1.057 4.497l3.345-2.59Z"/>
          <path fill="#EA4335" d="M12 5.97c1.47 0 2.787.504 3.825 1.495l2.866-2.866C16.96 2.99 14.696 2 12 2 8.114 2 4.756 4.235 3.057 7.503l3.345 2.59C7.19 7.73 9.395 5.97 12 5.97Z"/>
        </svg>
      );
    case "facebook":
      return (
        <svg {...common}>
          <path fill="#1877F2" d="M22 12a10 10 0 1 0-11.563 9.876V14.89H7.898V12h2.539V9.797c0-2.506 1.493-3.892 3.776-3.892 1.094 0 2.238.196 2.238.196v2.46h-1.26c-1.243 0-1.63.772-1.63 1.563V12h2.773l-.443 2.89h-2.33v6.987A10 10 0 0 0 22 12Z"/>
          <path fill="#FFFFFF" d="m15.892 14.89.443-2.89H13.56V10.124c0-.79.387-1.563 1.63-1.563h1.26v-2.46s-1.144-.196-2.238-.196c-2.283 0-3.776 1.386-3.776 3.892V12H7.898v2.89h2.539v6.987a10.06 10.06 0 0 0 3.124 0V14.89h2.331Z"/>
        </svg>
      );
    case "reddit":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" fill="#FF4500"/>
          <path fill="#FFFFFF" d="M19.78 12c0-.86-.7-1.55-1.55-1.55-.42 0-.8.17-1.08.43-1.05-.71-2.45-1.16-4-1.21l.84-3.72 2.62.59a1.13 1.13 0 1 0 .13-.7l-2.93-.65a.34.34 0 0 0-.4.26l-.93 4.16c-1.55.07-2.93.51-3.97 1.22-.28-.27-.66-.43-1.08-.43A1.55 1.55 0 0 0 6.21 12c0 .55.29 1.04.73 1.32a2.6 2.6 0 0 0-.04.46c0 2.34 2.73 4.24 6.1 4.24s6.1-1.9 6.1-4.24c0-.16-.01-.31-.04-.46.43-.28.72-.77.72-1.32Zm-10.5 1.07c0-.6.49-1.09 1.09-1.09s1.09.49 1.09 1.09a1.09 1.09 0 0 1-2.18 0Zm6.05 2.85c-.7.7-2.06.76-2.46.76-.4 0-1.75-.06-2.46-.76a.27.27 0 0 1 0-.38.27.27 0 0 1 .38 0c.45.45 1.4.6 2.08.6.68 0 1.63-.16 2.08-.6a.27.27 0 0 1 .38 0c.1.1.1.27 0 .38Zm-.18-1.76c-.6 0-1.09-.49-1.09-1.09 0-.6.49-1.09 1.09-1.09s1.09.49 1.09 1.09c0 .6-.49 1.09-1.09 1.09Z"/>
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path fill="#0A66C2" d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.36-1.85c3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z"/>
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common}>
          <path fill="#000000" d="M16.6 5.82A4.28 4.28 0 0 1 14.7 2h-3.18v12.66a2.5 2.5 0 1 1-1.83-2.41V8.97a5.84 5.84 0 1 0 5 5.78V8.62a7.4 7.4 0 0 0 4.31 1.38V6.84a4.32 4.32 0 0 1-2.4-1.02Z"/>
          <path fill="#25F4EE" d="M14.78 5.82a4.28 4.28 0 0 1-1.9-3.82H10.7v12.66a2.5 2.5 0 0 1-3.86 2.1 2.5 2.5 0 0 0 4.51-1.46V2.74h3.43Z"/>
          <path fill="#FE2C55" d="M16.6 5.82a4.32 4.32 0 0 0 2.4 1.02v-2a4.32 4.32 0 0 1-2.4-1.02 4.28 4.28 0 0 0-1.9 1.18A4.28 4.28 0 0 0 16.6 5.82Z"/>
        </svg>
      );
    default:
      return <ShieldCheck className="h-4 w-4" />;
  }
};

const AuthPage = () => {
  const {
    verifyMfa,
    signInWithSocial,
    completeSsoRedirect,
    listSocialProviders,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [pendingProviderId, setPendingProviderId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [serverProviders, setServerProviders] = useState<SocialProviderEntry[] | null>(null);

  // Handle the redirect coming back from /auth/social/callback. The server
  // injects the session payload into the URL fragment so the client can pick
  // it up without a CORS round-trip.
  useEffect(() => {
    const { data, error } = completeSsoRedirect();
    if (error) {
      toast({ title: "تعذر إكمال تسجيل الدخول", description: error.message, variant: "destructive" });
      return;
    }
    if (!data) return;
    if (data.error) {
      toast({ title: "تعذر تسجيل الدخول", description: String(data.error), variant: "destructive" });
      return;
    }
    if (data.mfa_required) {
      setMfaChallenge({ id: data.challenge_id, methods: data.methods || [], userEmail: data.user?.email });
      toast({ title: "مطلوب تحقق إضافي", description: "أدخل رمز التحقق لإكمال الدخول." });
      return;
    }
    if (data.access_token) {
      toast({ title: "تم تسجيل الدخول", description: "أهلاً بك في منصة الابتكار." });
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || "/", { replace: true });
    }
    // We intentionally only run this on mount — completeSsoRedirect handles
    // its own URL cleanup so re-running the effect would be a no-op anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh the list of providers actually configured on the backend so we
  // can dim the buttons whose client_id/secret pair is missing.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await listSocialProviders();
      if (!cancelled) setServerProviders(data || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [listSocialProviders]);

  const providers = useMemo(() => {
    const byId = new Map(serverProviders?.map((entry) => [entry.id, entry]) ?? []);
    return STATIC_PROVIDERS.map((provider) => ({
      ...provider,
      configured: byId.get(provider.id)?.configured ?? false,
    }));
  }, [serverProviders]);

  const handleSocialLogin = async (providerId: string) => {
    setIsLoading(true);
    setPendingProviderId(providerId);
    const from = (location.state as { from?: string } | null)?.from;
    const { error } = await signInWithSocial(providerId, from || "/");
    if (error) {
      setIsLoading(false);
      setPendingProviderId(null);
      toast({ title: "تعذر بدء تسجيل الدخول", description: error.message, variant: "destructive" });
    }
    // On success the browser is redirected to the provider, so no further
    // state work is needed here.
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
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
          {/* Hero */}
          <section className="hero-section page-hero-card p-8 md:p-12 text-white">
            <div className="relative z-10 flex h-full flex-col justify-between gap-10">
              <div className="space-y-5">
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-bold backdrop-blur">
                  <Sparkles className="h-4 w-4" />
                  منصة الابتكار
                </span>
                <div className="space-y-4">
                  <h1 className="text-4xl md:text-5xl font-black leading-tight">
                    التصفح مفتوح بالكامل
                    <br />
                    سجّل الدخول فقط للتفاعل
                  </h1>
                  <p className="text-lg md:text-xl text-white/90 leading-8 max-w-2xl">
                    يمكنك استكشاف المشاريع، القراءة في المجتمع، تصفح القطاعات، التقارير والمدوّنة دون
                    أي حساب. ستحتاج إلى تسجيل الدخول فقط عندما ترغب في التفاعل: إضافة مشروع،
                    التعليق، الانضمام إلى غرفة، إرسال رسالة، أو الحصول على مكافآت.
                  </p>
                </div>
                <div>
                  <Button asChild variant="secondary" size="lg" className="bg-white/15 hover:bg-white/25 text-white border-white/20">
                    <Link to="/" className="flex items-center gap-2">
                      <Globe2 className="h-5 w-5" />
                      متابعة التصفح بدون تسجيل دخول
                    </Link>
                  </Button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <ShieldCheck className="mb-3 h-6 w-6" />
                  <h3 className="mb-1 text-lg font-extrabold">دخول سريع وآمن</h3>
                  <p className="text-sm text-white/80 leading-7">
                    استخدم حساب اجتماعي تثق به للدخول بنقرة واحدة. لا نحتفظ بكلمات السر.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                  <Sparkles className="mb-3 h-6 w-6" />
                  <h3 className="mb-1 text-lg font-extrabold">خصوصية افتراضية</h3>
                  <p className="text-sm text-white/80 leading-7">
                    ندعم البريد المخفي من المنصات الاجتماعية ولا نطلب صلاحيات إضافية.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Login section */}
          <section className="section-shell p-6 md:p-8">
            <div className="mx-auto max-w-md">
              <div className="text-center mb-8">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 shadow-sm">
                  <ShieldCheck className="h-8 w-8 text-primary" />
                </div>
                <h2 className="text-3xl font-extrabold text-foreground">تسجيل الدخول للتفاعل</h2>
                <p className="mt-3 text-muted-foreground leading-7">
                  اختر مزوّد الهوية الذي ترغب باستخدامه. التصفح يبقى متاحًا للجميع بدون تسجيل.
                </p>
              </div>

              {mfaChallenge ? (
                <form onSubmit={handleMfaSubmit} className="space-y-5">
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
                </form>
              ) : (
                <div className="space-y-3">
                  {providers.map((provider) => {
                    const disabled = isLoading || (serverProviders !== null && !provider.configured);
                    const isPending = pendingProviderId === provider.id;
                    return (
                      <Button
                        key={provider.id}
                        type="button"
                        variant="outline"
                        className="w-full h-12 rounded-xl justify-between text-base font-bold gap-3"
                        disabled={disabled}
                        onClick={() => handleSocialLogin(provider.id)}
                        title={
                          serverProviders !== null && !provider.configured
                            ? `لتفعيل ${provider.nameAr} يجب ضبط SOCIAL_${provider.id.toUpperCase()}_CLIENT_ID و SOCIAL_${provider.id.toUpperCase()}_CLIENT_SECRET على الخادم.`
                            : undefined
                        }
                      >
                        <span className="flex items-center gap-2">
                          <BrandIcon provider={provider.id} />
                          المتابعة عبر {provider.nameAr}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          {isPending
                            ? "جارٍ التحويل..."
                            : serverProviders === null
                              ? "..."
                              : provider.configured
                                ? provider.name
                                : "غير مفعّل"}
                        </span>
                      </Button>
                    );
                  })}

                  {serverProviders !== null && !providers.some((p) => p.configured) && (
                    <p className="rounded-xl border border-dashed border-muted-foreground/30 bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                      لم يقم مدير الخادم بتهيئة أي مزوّد بعد. راجع متغيّرات البيئة <code>SOCIAL_*_CLIENT_ID</code> و
                      <code> SOCIAL_*_CLIENT_SECRET</code> في ملف <code>.env.example</code>.
                    </p>
                  )}

                  <p className="pt-3 text-center text-xs text-muted-foreground">
                    بالضغط على أحد الأزرار أعلاه، توافق على شروط الاستخدام وسياسة الخصوصية.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
