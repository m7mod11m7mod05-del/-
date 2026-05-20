import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, Copy, DollarSign, Link2, Plus, RefreshCw, Target, Users } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useToast } from "@/hooks/use-toast";

type TabKey = "referrals" | "partners" | "abm";

type ReferralLink = Record<string, any> & { id?: string; short_code?: string; share_url?: string; clicks?: number; conversions?: number };
type Campaign = Record<string, any> & { id?: string; name?: string; status?: string; objective?: string };
type PartnerIntegration = Record<string, any> & { id?: string; partner_name?: string; partner_type?: string; integration_status?: string; sync_health?: string };
type AbmAccount = Record<string, any> & { id?: string; account_name?: string; account_type?: string; stage?: string; priority?: string; engagement_score?: number; estimated_value_cents?: number };
type AbmDeal = Record<string, any> & { id?: string; deal_name?: string; stage?: string; amount_cents?: number; currency?: string; probability?: number };

const money = (cents?: number, currency = "USD") => new Intl.NumberFormat("ar", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(cents || 0) / 100);
const pct = (value?: number) => `${Math.max(0, Math.min(100, Number(value || 0)))}%`;

const stageLabels: Record<string, string> = {
  identified: "محدد",
  targeted: "مستهدف",
  engaged: "متفاعل",
  qualified: "مؤهل",
  proposal: "عرض",
  negotiation: "تفاوض",
  won: "مغلق بنجاح",
  lost: "مفقود",
  discovery: "اكتشاف",
};

const typeLabels: Record<string, string> = {
  investor: "مستثمر",
  corporate: "شركة",
  government: "جهة حكومية",
  incubator: "حاضنة",
  financial_partner: "شريك مالي",
  strategic_partner: "شريك استراتيجي",
  financial_platform: "منصة مالية",
  data_provider: "مزود بيانات",
  accelerator: "مسرعة أعمال",
  crm: "CRM",
  analytics: "تحليلات",
  open_banking: "مصرفية مفتوحة",
  other: "أخرى",
};

const statusClass = (status?: string) => {
  if (["active", "healthy", "won", "success"].includes(String(status))) return "bg-emerald-500/10 text-emerald-700 border-emerald-500/20";
  if (["paused", "sandbox", "proposal", "negotiation", "partial"].includes(String(status))) return "bg-amber-500/10 text-amber-700 border-amber-500/20";
  if (["failed", "failing", "lost", "retired"].includes(String(status))) return "bg-destructive/10 text-destructive border-destructive/20";
  return "bg-muted text-muted-foreground border-border";
};

function MetricCard({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon: any; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-bold text-foreground">{value}</p>
        </div>
        <div className="rounded-xl bg-primary/10 p-3 text-primary"><Icon className="h-5 w-5" /></div>
      </div>
      {hint ? <p className="mt-3 text-xs leading-5 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default function GrowthOperationsDashboard() {
  const { toast } = useToast();
  const [tab, setTab] = useState<TabKey>("referrals");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [referrals, setReferrals] = useState<any>(null);
  const [partners, setPartners] = useState<PartnerIntegration[]>([]);
  const [partnerCatalog, setPartnerCatalog] = useState<any[]>([]);
  const [abm, setAbm] = useState<any>(null);
  const [campaignForm, setCampaignForm] = useState({ name: "", objective: "signup", status: "active", utm_source: "referral", utm_medium: "member_share", utm_campaign: "", target_path: "/" });
  const [linkForm, setLinkForm] = useState({ campaign_id: "", channel: "copy_link", target_path: "/", share_text: "انضم إلى منصة الابتكار عبر رابط دعوتي" });
  const [partnerForm, setPartnerForm] = useState({ partner_key: "", partner_name: "", partner_type: "financial_platform", integration_status: "planned", auth_type: "oauth2", sync_direction: "inbound", api_base_url: "", sector_focus: "", notes: "" });
  const [accountForm, setAccountForm] = useState({ account_name: "", account_type: "investor", stage: "identified", priority: "high", sector: "", domain: "", fit_score: 70, intent_score: 50, estimated_value_cents: 0, next_action: "" });
  const [dealForm, setDealForm] = useState({ account_id: "", deal_name: "", deal_type: "investment", stage: "discovery", amount_cents: 0, currency: "USD", probability: 20 });

  const load = useCallback(async () => {
    setLoading(true);
    const [overviewResult, referralResult, partnerResult, catalogResult, abmResult] = await Promise.all([
      mysql.growth.getOverview(),
      mysql.growth.getReferralAdmin(),
      mysql.growth.getPartnerIntegrations(),
      mysql.growth.getPartnerCatalog(),
      mysql.growth.getAbmDashboard(),
    ]);
    if (!overviewResult.error) setOverview(overviewResult.data);
    if (!referralResult.error) setReferrals(referralResult.data);
    if (!partnerResult.error) setPartners((partnerResult.data || []) as PartnerIntegration[]);
    if (!catalogResult.error) setPartnerCatalog(catalogResult.data || []);
    if (!abmResult.error) setAbm(abmResult.data);
    const firstError = overviewResult.error || referralResult.error || partnerResult.error || catalogResult.error || abmResult.error;
    if (firstError) toast({ title: "تعذر تحميل بعض بيانات النمو", description: firstError.message, variant: "destructive" });
    setLoading(false);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const referralTotals = referrals?.summary?.totals || overview?.referrals?.totals || {};
  const campaigns = (referrals?.campaigns || []) as Campaign[];
  const links = (referrals?.links || []) as ReferralLink[];
  const policies = referrals?.policies || [];
  const accounts = (abm?.accounts || overview?.abm?.accounts || []) as AbmAccount[];
  const deals = (abm?.deals || overview?.abm?.deals || []) as AbmDeal[];

  const pipelineValue = useMemo(() => deals.reduce((sum, deal) => sum + Number(deal.amount_cents || 0) * (Number(deal.probability || 0) / 100), 0), [deals]);
  const wonValue = useMemo(() => deals.filter((deal) => deal.stage === "won").reduce((sum, deal) => sum + Number(deal.amount_cents || 0), 0), [deals]);

  const createCampaign = async () => {
    if (!campaignForm.name.trim()) return toast({ title: "أدخل اسم الحملة", variant: "destructive" });
    setSaving("campaign");
    const { error } = await mysql.growth.createReferralCampaign({ ...campaignForm, utm_campaign: campaignForm.utm_campaign || campaignForm.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") });
    setSaving(null);
    if (error) return toast({ title: "فشل إنشاء الحملة", description: error.message, variant: "destructive" });
    toast({ title: "تم إنشاء حملة الإحالة" });
    setCampaignForm((prev) => ({ ...prev, name: "", utm_campaign: "" }));
    await load();
  };

  const createLink = async () => {
    setSaving("link");
    const { data, error } = await mysql.growth.createReferralLink(linkForm);
    setSaving(null);
    if (error) return toast({ title: "فشل إنشاء رابط المشاركة", description: error.message, variant: "destructive" });
    toast({ title: "تم إنشاء الرابط", description: data?.share_url || "" });
    setLinkForm((prev) => ({ ...prev, campaign_id: "" }));
    await load();
  };

  const copyLink = async (url?: string) => {
    if (!url) return;
    await navigator.clipboard?.writeText(url).catch(() => undefined);
    toast({ title: "تم نسخ الرابط" });
  };

  const savePartner = async () => {
    if (!partnerForm.partner_name.trim() && !partnerForm.partner_key) return toast({ title: "أدخل اسم الشريك أو اختر قالبًا", variant: "destructive" });
    setSaving("partner");
    const catalogItem = partnerCatalog.find((item) => item.partner_key === partnerForm.partner_key);
    const { error } = await mysql.growth.savePartnerIntegration({
      ...partnerForm,
      partner_name: partnerForm.partner_name || catalogItem?.name,
      partner_type: partnerForm.partner_type || catalogItem?.partner_type,
      data_scopes: catalogItem?.default_scopes || [],
      metadata: { template: catalogItem?.partner_key || null },
    });
    setSaving(null);
    if (error) return toast({ title: "فشل حفظ التكامل", description: error.message, variant: "destructive" });
    toast({ title: "تم حفظ تكامل الشريك" });
    setPartnerForm((prev) => ({ ...prev, partner_name: "", api_base_url: "", notes: "" }));
    await load();
  };

  const runPartnerSync = async (integration: PartnerIntegration) => {
    if (!integration.id) return;
    setSaving(`sync:${integration.id}`);
    const { error } = await mysql.growth.createPartnerSyncRun(integration.id, { status: "success", records_in: 0, records_out: 0, metadata: { manual_test: true } });
    setSaving(null);
    if (error) return toast({ title: "فشل تسجيل المزامنة", description: error.message, variant: "destructive" });
    toast({ title: "تم تسجيل اختبار المزامنة" });
    await load();
  };

  const saveAccount = async () => {
    if (!accountForm.account_name.trim()) return toast({ title: "أدخل اسم الحساب المستهدف", variant: "destructive" });
    setSaving("account");
    const { data, error } = await mysql.growth.saveAbmAccount(accountForm);
    setSaving(null);
    if (error) return toast({ title: "فشل حفظ حساب ABM", description: error.message, variant: "destructive" });
    toast({ title: "تم حفظ الحساب المستهدف" });
    setDealForm((prev) => ({ ...prev, account_id: data?.id || prev.account_id }));
    setAccountForm((prev) => ({ ...prev, account_name: "", domain: "", next_action: "" }));
    await load();
  };

  const saveDeal = async () => {
    if (!dealForm.account_id || !dealForm.deal_name.trim()) return toast({ title: "اختر حسابًا واكتب اسم الصفقة", variant: "destructive" });
    setSaving("deal");
    const { error } = await mysql.growth.saveAbmDeal(dealForm);
    setSaving(null);
    if (error) return toast({ title: "فشل حفظ الصفقة", description: error.message, variant: "destructive" });
    toast({ title: "تم حفظ الصفقة" });
    setDealForm((prev) => ({ ...prev, deal_name: "", amount_cents: 0 }));
    await load();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((item) => <div key={item} className="h-28 rounded-2xl border border-border bg-card animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">مركز النمو والصفقات</h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
              يجمع هذا المركز بين برنامج الإحالة المتوازن، تتبع الحملات الإعلانية، تكاملات الشركاء الماليين/البيانيين والحاضنات، وقمع ABM للمستثمرين والشركات.
            </p>
          </div>
          <button onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:bg-accent">
            <RefreshCw className="h-4 w-4" /> تحديث
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="تحويلات الإحالة" value={referralTotals.conversions || 0} icon={Link2} hint="تجميع للتسجيلات، العملاء المؤهلين، الاهتمام الاستثماري والصفقات." />
        <MetricCard label="حملات نشطة" value={campaigns.filter((c) => c.status === "active").length} icon={BarChart3} hint={`إجمالي الحملات: ${campaigns.length}`} />
        <MetricCard label="تكاملات الشركاء" value={partners.length} icon={Building2} hint={`${partners.filter((p) => p.integration_status === "active").length} تكامل نشط`} />
        <MetricCard label="قيمة ABM مرجحة" value={money(pipelineValue)} icon={DollarSign} hint={`صفقات مغلقة: ${money(wonValue)}`} />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        {([
          { key: "referrals" as const, label: "الإحالات والحملات", icon: Link2 },
          { key: "partners" as const, label: "الشراكات والتكاملات", icon: Building2 },
          { key: "abm" as const, label: "ABM والصفقات", icon: Target },
        ]).map((item) => (
          <button key={item.key} onClick={() => setTab(item.key)} className={`inline-flex items-center gap-2 rounded-t-lg px-4 py-2 text-sm font-medium transition ${tab === item.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>
            <item.icon className="h-4 w-4" /> {item.label}
          </button>
        ))}
      </div>

      {tab === "referrals" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-bold text-foreground">إنشاء حملة إحالة قابلة للتتبع</h3>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <input value={campaignForm.name} onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })} placeholder="اسم الحملة" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <select value={campaignForm.objective} onChange={(e) => setCampaignForm({ ...campaignForm, objective: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="signup">تسجيلات</option><option value="project_lead">عملاء مشاريع</option><option value="investor_lead">مستثمرون</option><option value="partner_lead">شركاء</option><option value="deal">صفقات</option>
                </select>
                <input value={campaignForm.utm_source} onChange={(e) => setCampaignForm({ ...campaignForm, utm_source: e.target.value })} placeholder="utm_source" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={campaignForm.utm_medium} onChange={(e) => setCampaignForm({ ...campaignForm, utm_medium: e.target.value })} placeholder="utm_medium" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={campaignForm.utm_campaign} onChange={(e) => setCampaignForm({ ...campaignForm, utm_campaign: e.target.value })} placeholder="utm_campaign اختياري" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={campaignForm.target_path} onChange={(e) => setCampaignForm({ ...campaignForm, target_path: e.target.value })} placeholder="مسار الهبوط" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              </div>
              <button disabled={saving === "campaign"} onClick={createCampaign} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4" /> إنشاء حملة</button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-bold text-foreground">تبسيط مشاركة الروابط</h3>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <select value={linkForm.campaign_id} onChange={(e) => setLinkForm({ ...linkForm, campaign_id: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="">بدون حملة</option>
                  {campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.name}</option>)}
                </select>
                <select value={linkForm.channel} onChange={(e) => setLinkForm({ ...linkForm, channel: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="copy_link">نسخ رابط</option><option value="whatsapp">واتساب</option><option value="linkedin">لينكدإن</option><option value="email">بريد</option><option value="paid_ad">إعلان مدفوع</option><option value="partner">شريك</option>
                </select>
                <input value={linkForm.target_path} onChange={(e) => setLinkForm({ ...linkForm, target_path: e.target.value })} placeholder="مسار الهبوط" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={linkForm.share_text} onChange={(e) => setLinkForm({ ...linkForm, share_text: e.target.value })} placeholder="نص المشاركة" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              </div>
              <button disabled={saving === "link"} onClick={createLink} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Link2 className="h-4 w-4" /> إنشاء رابط ذكي</button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-4"><h3 className="font-bold text-foreground">سياسات المكافآت المتوازنة</h3></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-muted/70"><tr><th className="px-4 py-3 text-right">الحدث</th><th className="px-4 py-3 text-right">نقاط المُحيل</th><th className="px-4 py-3 text-right">نقاط المدعو</th><th className="px-4 py-3 text-right">حد يومي</th><th className="px-4 py-3 text-right">نمط المكافأة</th><th className="px-4 py-3 text-right">ملاحظات توازن</th></tr></thead>
                <tbody>{policies.map((policy: any) => <tr key={`${policy.tenant_id || "default"}:${policy.event_type}`} className="border-t border-border"><td className="px-4 py-3 font-mono text-xs">{policy.event_type}</td><td className="px-4 py-3">{policy.referrer_points}</td><td className="px-4 py-3">{policy.referred_points}</td><td className="px-4 py-3">{policy.max_referrer_awards_per_day}</td><td className="px-4 py-3">{policy.reward_mode}</td><td className="px-4 py-3 text-muted-foreground">{policy.metadata?.balance_note || policy.metadata?.label_ar || "-"}</td></tr>)}</tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-4"><h3 className="font-bold text-foreground">روابط المشاركة الذكية</h3></div>
            <div className="divide-y divide-border">
              {links.length ? links.map((link) => (
                <div key={link.id || link.short_code} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground">{link.title || link.short_code}</div>
                    <div className="mt-1 truncate font-mono text-xs text-muted-foreground">{link.share_url}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground"><span>نقرات: {link.clicks || 0}</span><span>تحويلات: {link.conversions || 0}</span><span>القناة: {link.channel}</span></div>
                  </div>
                  <button onClick={() => copyLink(link.share_url)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-accent"><Copy className="h-4 w-4" /> نسخ</button>
                </div>
              )) : <p className="p-6 text-center text-sm text-muted-foreground">لا توجد روابط بعد.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "partners" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="font-bold text-foreground">إضافة تكامل شريك</h3>
            <div className="mt-4 space-y-3">
              <select value={partnerForm.partner_key} onChange={(e) => {
                const item = partnerCatalog.find((catalog) => catalog.partner_key === e.target.value);
                setPartnerForm({ ...partnerForm, partner_key: e.target.value, partner_name: item?.name || partnerForm.partner_name, partner_type: item?.partner_type || partnerForm.partner_type });
              }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
                <option value="">اختر قالب تكامل أو أدخل يدويًا</option>
                {partnerCatalog.map((item) => <option key={item.partner_key} value={item.partner_key}>{item.name}</option>)}
              </select>
              <input value={partnerForm.partner_name} onChange={(e) => setPartnerForm({ ...partnerForm, partner_name: e.target.value })} placeholder="اسم الشريك" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <select value={partnerForm.partner_type} onChange={(e) => setPartnerForm({ ...partnerForm, partner_type: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  {Object.entries(typeLabels).filter(([key]) => ["financial_platform", "data_provider", "incubator", "accelerator", "crm", "analytics", "open_banking", "other"].includes(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <select value={partnerForm.integration_status} onChange={(e) => setPartnerForm({ ...partnerForm, integration_status: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="planned">مخطط</option><option value="sandbox">Sandbox</option><option value="active">نشط</option><option value="paused">متوقف</option>
                </select>
              </div>
              <input value={partnerForm.api_base_url} onChange={(e) => setPartnerForm({ ...partnerForm, api_base_url: e.target.value })} placeholder="API base URL اختياري" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <input value={partnerForm.sector_focus} onChange={(e) => setPartnerForm({ ...partnerForm, sector_focus: e.target.value })} placeholder="تركيز قطاعي" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <textarea value={partnerForm.notes} onChange={(e) => setPartnerForm({ ...partnerForm, notes: e.target.value })} placeholder="ملاحظات الشراكة أو متطلبات التكامل" className="min-h-[90px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button disabled={saving === "partner"} onClick={savePartner} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Plus className="h-4 w-4" /> حفظ التكامل</button>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-4"><h3 className="font-bold text-foreground">محفظة الشراكات والتكاملات</h3></div>
            <div className="divide-y divide-border">
              {partners.length ? partners.map((partner) => (
                <div key={partner.id} className="p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <h4 className="font-semibold text-foreground">{partner.partner_name}</h4>
                      <p className="text-sm text-muted-foreground">{typeLabels[partner.partner_type || "other"] || partner.partner_type} · {partner.sector_focus || "كل القطاعات"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(partner.integration_status)}`}>{partner.integration_status}</span>
                      <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(partner.sync_health)}`}>{partner.sync_health || "unknown"}</span>
                    </div>
                  </div>
                  {partner.notes ? <p className="mt-3 text-sm leading-6 text-muted-foreground">{partner.notes}</p> : null}
                  <button disabled={saving === `sync:${partner.id}`} onClick={() => runPartnerSync(partner)} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50"><RefreshCw className="h-4 w-4" /> تسجيل اختبار مزامنة</button>
                </div>
              )) : <p className="p-6 text-center text-sm text-muted-foreground">لا توجد تكاملات بعد.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "abm" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-bold text-foreground">إضافة حساب ABM مستهدف</h3>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <input value={accountForm.account_name} onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })} placeholder="اسم المستثمر/الشركة" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <select value={accountForm.account_type} onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="investor">مستثمر</option><option value="corporate">شركة</option><option value="incubator">حاضنة</option><option value="financial_partner">شريك مالي</option><option value="strategic_partner">شريك استراتيجي</option>
                </select>
                <select value={accountForm.stage} onChange={(e) => setAccountForm({ ...accountForm, stage: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="identified">محدد</option><option value="targeted">مستهدف</option><option value="engaged">متفاعل</option><option value="qualified">مؤهل</option><option value="proposal">عرض</option><option value="negotiation">تفاوض</option>
                </select>
                <select value={accountForm.priority} onChange={(e) => setAccountForm({ ...accountForm, priority: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="medium">متوسط</option><option value="high">عالٍ</option><option value="strategic">استراتيجي</option><option value="low">منخفض</option>
                </select>
                <input value={accountForm.domain} onChange={(e) => setAccountForm({ ...accountForm, domain: e.target.value })} placeholder="النطاق / الموقع" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={accountForm.sector} onChange={(e) => setAccountForm({ ...accountForm, sector: e.target.value })} placeholder="القطاع" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input type="number" value={accountForm.fit_score} onChange={(e) => setAccountForm({ ...accountForm, fit_score: Number(e.target.value) })} placeholder="Fit score" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input type="number" value={accountForm.intent_score} onChange={(e) => setAccountForm({ ...accountForm, intent_score: Number(e.target.value) })} placeholder="Intent score" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input value={accountForm.next_action} onChange={(e) => setAccountForm({ ...accountForm, next_action: e.target.value })} placeholder="الإجراء التالي" className="rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2" />
              </div>
              <button disabled={saving === "account"} onClick={saveAccount} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Users className="h-4 w-4" /> حفظ الحساب</button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-bold text-foreground">تحويل الحساب إلى صفقة</h3>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <select value={dealForm.account_id} onChange={(e) => setDealForm({ ...dealForm, account_id: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2">
                  <option value="">اختر الحساب</option>
                  {accounts.map((account) => <option key={account.id} value={account.id}>{account.account_name}</option>)}
                </select>
                <input value={dealForm.deal_name} onChange={(e) => setDealForm({ ...dealForm, deal_name: e.target.value })} placeholder="اسم الصفقة" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <select value={dealForm.deal_type} onChange={(e) => setDealForm({ ...dealForm, deal_type: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="investment">استثمار</option><option value="partnership">شراكة</option><option value="pilot">Pilot</option><option value="subscription">اشتراك</option><option value="data_integration">تكامل بيانات</option><option value="incubator_program">برنامج حاضنة</option>
                </select>
                <select value={dealForm.stage} onChange={(e) => setDealForm({ ...dealForm, stage: e.target.value })} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                  <option value="discovery">اكتشاف</option><option value="qualified">مؤهلة</option><option value="proposal">عرض</option><option value="negotiation">تفاوض</option><option value="won">مغلقة</option><option value="lost">مفقودة</option>
                </select>
                <input type="number" value={dealForm.amount_cents / 100} onChange={(e) => setDealForm({ ...dealForm, amount_cents: Number(e.target.value) * 100 })} placeholder="القيمة" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
                <input type="number" value={dealForm.probability} onChange={(e) => setDealForm({ ...dealForm, probability: Number(e.target.value) })} placeholder="احتمال الإغلاق %" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              </div>
              <button disabled={saving === "deal"} onClick={saveDeal} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><DollarSign className="h-4 w-4" /> حفظ الصفقة</button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <div className="border-b border-border p-4"><h3 className="font-bold text-foreground">حسابات ABM المستهدفة</h3></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-muted/70"><tr><th className="px-4 py-3 text-right">الحساب</th><th className="px-4 py-3 text-right">النوع</th><th className="px-4 py-3 text-right">المرحلة</th><th className="px-4 py-3 text-right">الأولوية</th><th className="px-4 py-3 text-right">Fit / Intent / Engagement</th><th className="px-4 py-3 text-right">الإجراء التالي</th></tr></thead>
                <tbody>{accounts.map((account) => <tr key={account.id} className="border-t border-border"><td className="px-4 py-3 font-semibold text-foreground">{account.account_name}<div className="text-xs text-muted-foreground">{account.domain || account.sector || "-"}</div></td><td className="px-4 py-3">{typeLabels[account.account_type || ""] || account.account_type}</td><td className="px-4 py-3"><span className={`rounded-full border px-2 py-1 text-xs ${statusClass(account.stage)}`}>{stageLabels[account.stage || ""] || account.stage}</span></td><td className="px-4 py-3">{account.priority}</td><td className="px-4 py-3">{pct(account.fit_score)} / {pct(account.intent_score)} / {pct(account.engagement_score)}</td><td className="px-4 py-3 text-muted-foreground">{account.next_action || "-"}</td></tr>)}</tbody>
              </table>
              {!accounts.length ? <p className="p-6 text-center text-sm text-muted-foreground">لا توجد حسابات مستهدفة بعد.</p> : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
