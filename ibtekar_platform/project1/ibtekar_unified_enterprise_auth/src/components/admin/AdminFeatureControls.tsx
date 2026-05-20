import { useCallback, useEffect, useMemo, useState } from "react";
import { mysql } from "@/integrations/mysql/client";
import type { FeatureCatalogItem, FeatureDecision } from "@/integrations/mysql/types";
import { useToast } from "@/hooks/use-toast";

interface TenantFeatureOverride {
  tenant_id: string;
  feature_key: string;
  enabled: boolean | null;
  rollout_percentage?: number | null;
  reason?: string | null;
  expires_at?: string | null;
  config?: Record<string, unknown>;
  limits?: Record<string, unknown>;
}

interface PlanSummary {
  code: string;
  name?: string;
  monthly_price_cents?: number;
  max_members?: number | null;
  max_records?: number | null;
}

interface PlanEntitlement {
  plan_code: string;
  feature_key: string;
  enabled: boolean;
  config?: Record<string, unknown>;
  limits?: Record<string, unknown>;
}

interface EnterpriseFeatureConfig {
  tenant?: { id?: string; slug?: string; name?: string; plan_code?: string } | null;
  catalog?: FeatureCatalogItem[];
  effective?: Record<string, FeatureDecision>;
  tenant_overrides?: TenantFeatureOverride[];
  current_plan_entitlements?: PlanEntitlement[];
  plans?: PlanSummary[];
}

interface PlatformPlanFeatureConfig {
  plans?: PlanSummary[];
  catalog?: FeatureCatalogItem[];
  entitlements?: PlanEntitlement[];
}

const categoryLabels: Record<string, string> = {
  core: "أساسية",
  growth: "النمو",
  analytics: "تحليلات",
  integration: "تكامل",
  innovation: "ابتكار",
  marketplace: "سوق وخدمات",
  funding: "تمويل",
  ai: "ذكاء اصطناعي",
  intelligence: "ذكاء وبيانات",
  enterprise_auth: "مصادقة مؤسسية",
  enterprise: "مؤسسات",
  platform: "منصة",
  sales: "مبيعات وصفقات",
};

const sourceLabels: Record<string, string> = {
  env_force_disabled: "إيقاف طارئ",
  env_force_enabled: "تشغيل طارئ",
  environment_disabled: "إيقاف طارئ",
  environment_enabled: "تشغيل طارئ",
  catalog_default: "القيمة الافتراضية",
  plan_entitlement: "الخطة",
  tenant_override: "الحساب",
  user_override: "المستخدم",
  rollout: "طرح تدريجي",
  not_in_catalog: "غير معرف",
};

const statusBadge = (enabled?: boolean) => enabled
  ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20"
  : "bg-destructive/10 text-destructive border-destructive/20";

const normalizeBoolean = (value: unknown) => value === true || value === 1 || value === "1" || value === "true";

export default function AdminFeatureControls() {
  const { toast } = useToast();
  const [config, setConfig] = useState<EnterpriseFeatureConfig | null>(null);
  const [planConfig, setPlanConfig] = useState<PlatformPlanFeatureConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [tenantResult, planResult] = await Promise.all([
      mysql.features.getAdminConfig(),
      mysql.features.getPlanEntitlements(),
    ]);

    if (tenantResult.error) {
      toast({ title: "تعذر تحميل الميزات", description: tenantResult.error.message, variant: "destructive" });
    } else {
      setConfig((tenantResult.data || null) as EnterpriseFeatureConfig | null);
    }

    if (!planResult.error) {
      setPlanConfig((planResult.data || null) as PlatformPlanFeatureConfig | null);
    }

    setLoading(false);
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const catalog = useMemo(() => config?.catalog || planConfig?.catalog || [], [config, planConfig]);
  const overridesByKey = useMemo(() => {
    const map = new Map<string, TenantFeatureOverride>();
    (config?.tenant_overrides || []).forEach((override) => map.set(override.feature_key, override));
    return map;
  }, [config]);
  const planEntitlementByKey = useMemo(() => {
    const map = new Map<string, PlanEntitlement>();
    (config?.current_plan_entitlements || []).forEach((entitlement) => map.set(entitlement.feature_key, entitlement));
    return map;
  }, [config]);
  const platformEntitlements = useMemo(() => {
    const map = new Map<string, PlanEntitlement>();
    (planConfig?.entitlements || []).forEach((entitlement) => map.set(`${entitlement.plan_code}:${entitlement.feature_key}`, entitlement));
    return map;
  }, [planConfig]);

  const filteredCatalog = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((feature) => [feature.feature_key, feature.display_name, feature.description, feature.category]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(q)));
  }, [catalog, filter]);

  const setTenantOverride = async (featureKey: string, enabled: boolean) => {
    setSavingKey(`tenant:${featureKey}`);
    const { error } = await mysql.features.setTenantOverride(featureKey, {
      enabled,
      reason: enabled ? "enabled_by_tenant_admin" : "disabled_by_tenant_admin",
    });
    setSavingKey(null);
    if (error) {
      toast({ title: "فشل تحديث الحساب", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم تحديث ميزة الحساب" });
    await load();
  };

  const clearTenantOverride = async (featureKey: string) => {
    setSavingKey(`tenant:${featureKey}`);
    const { error } = await mysql.features.clearTenantOverride(featureKey);
    setSavingKey(null);
    if (error) {
      toast({ title: "فشل حذف الاستثناء", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "عاد التحكم إلى الخطة" });
    await load();
  };

  const setPlanEntitlement = async (planCode: string, featureKey: string, enabled: boolean) => {
    setSavingKey(`plan:${planCode}:${featureKey}`);
    const { error } = await mysql.features.setPlanEntitlement(planCode, featureKey, { enabled });
    setSavingKey(null);
    if (error) {
      toast({ title: "فشل تحديث الخطة", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم تحديث استحقاق الخطة" });
    await load();
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((item) => <div key={item} className="h-24 rounded-2xl border border-border bg-card animate-pulse" />)}
      </div>
    );
  }

  const currentPlan = config?.tenant?.plan_code || config?.tenant?.slug || "الحساب الحالي";
  const plans = planConfig?.plans || config?.plans || [];
  const canEditPlans = Boolean(planConfig?.entitlements);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-bold text-foreground">إدارة الميزات المتقدمة</h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
              تعرض هذه الصفحة القرار النهائي لكل ميزة بعد دمج استحقاق الخطة، واستثناء الحساب، ومفاتيح الإيقاف الطارئ. يمكن لمسؤول الحساب فرض تشغيل أو إيقاف ميزة محددة، بينما يستطيع مسؤول المنصة تعديل استحقاقات الخطط.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <div>الحساب: <span className="font-semibold text-foreground">{config?.tenant?.name || config?.tenant?.id || "غير محدد"}</span></div>
            <div>الخطة: <span className="font-semibold text-foreground">{currentPlan}</span></div>
          </div>
        </div>
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder="ابحث باسم الميزة أو الفئة..."
          className="mt-5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="font-bold text-foreground">تبديل الميزات لكل حساب</h3>
          <p className="text-sm text-muted-foreground">الاستثناء هنا يسبق استحقاق الخطة، لكنه لا يتجاوز مفاتيح الإيقاف الطارئ في البيئة.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="bg-muted/70">
              <tr>
                <th className="px-4 py-3 text-right font-semibold text-foreground">الميزة</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">الفئة</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">الخطة</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">القرار النهائي</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">المصدر</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">استثناء الحساب</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredCatalog.map((feature) => {
                const decision = config?.effective?.[feature.feature_key];
                const override = overridesByKey.get(feature.feature_key);
                const plan = planEntitlementByKey.get(feature.feature_key);
                const busy = savingKey === `tenant:${feature.feature_key}`;
                return (
                  <tr key={feature.feature_key} className="border-t border-border align-top hover:bg-accent/20">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{feature.display_name || feature.feature_key}</div>
                      <div className="mt-1 font-mono text-xs text-muted-foreground">{feature.feature_key}</div>
                      {feature.description ? <div className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">{feature.description}</div> : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{categoryLabels[feature.category || ""] || feature.category || "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${statusBadge(normalizeBoolean(plan?.enabled))}`}>
                        {normalizeBoolean(plan?.enabled) ? "متاحة" : "غير متاحة"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${statusBadge(decision?.enabled)}`}>
                        {decision?.enabled ? "مفعلة" : "معطلة"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{sourceLabels[decision?.source || ""] || decision?.source || "-"}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {override ? (override.enabled === null ? "توريث" : override.enabled ? "تشغيل مفروض" : "إيقاف مفروض") : "لا يوجد"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button disabled={busy} onClick={() => setTenantOverride(feature.feature_key, true)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50">تشغيل</button>
                        <button disabled={busy} onClick={() => setTenantOverride(feature.feature_key, false)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50">إيقاف</button>
                        <button disabled={busy || !override} onClick={() => clearTenantOverride(feature.feature_key)} className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-50">توريث الخطة</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredCatalog.length === 0 ? <p className="p-8 text-center text-muted-foreground">لا توجد ميزات مطابقة.</p> : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3">
          <h3 className="font-bold text-foreground">استحقاقات الميزات لكل خطة</h3>
          <p className="text-sm text-muted-foreground">
            {canEditPlans ? "هذه المصفوفة تعدل ما يحصل عليه كل حساب حسب خطته قبل تطبيق استثناءات الحساب والمستخدم." : "تظهر هذه المصفوفة لمسؤول المنصة فقط."}
          </p>
        </div>
        {canEditPlans ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="bg-muted/70">
                <tr>
                  <th className="sticky right-0 bg-muted/70 px-4 py-3 text-right font-semibold text-foreground">الميزة</th>
                  {plans.map((plan) => <th key={plan.code} className="px-4 py-3 text-center font-semibold text-foreground">{plan.name || plan.code}</th>)}
                </tr>
              </thead>
              <tbody>
                {filteredCatalog.map((feature) => (
                  <tr key={feature.feature_key} className="border-t border-border hover:bg-accent/20">
                    <td className="sticky right-0 bg-card px-4 py-3">
                      <div className="font-semibold text-foreground">{feature.display_name || feature.feature_key}</div>
                      <div className="font-mono text-xs text-muted-foreground">{feature.feature_key}</div>
                    </td>
                    {plans.map((plan) => {
                      const entitlement = platformEntitlements.get(`${plan.code}:${feature.feature_key}`);
                      const enabled = normalizeBoolean(entitlement?.enabled);
                      const busy = savingKey === `plan:${plan.code}:${feature.feature_key}`;
                      return (
                        <td key={plan.code} className="px-4 py-3 text-center">
                          <button
                            disabled={busy}
                            onClick={() => setPlanEntitlement(plan.code, feature.feature_key, !enabled)}
                            className={`rounded-full border px-3 py-1 text-xs transition disabled:opacity-50 ${statusBadge(enabled)}`}
                          >
                            {enabled ? "متاحة" : "غير متاحة"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 text-sm text-muted-foreground">لا تملك الجلسة الحالية صلاحية مسؤول المنصة لتعديل الخطط.</div>
        )}
      </div>
    </div>
  );
}
