import type { FeatureDecision, Session, User } from "./types";

type Filter = { column: string; op: "eq" | "neq" | "in" | "ilike" | "or" | "not" | "is" | "textSearch"; value: any; extra?: any };
type OrderSpec = { column: string; ascending?: boolean };
type Listener = (event: string, session: Session | null) => void | Promise<void>;

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const SESSION_KEY = "ibtekar_mysql_session";
const authListeners = new Set<Listener>();

function decodeBase64UrlJson<T = any>(value: string): T | null {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    return JSON.parse(decodeURIComponent(escape(atob(padded)))) as T;
  } catch {
    try {
      const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
      return JSON.parse(atob(padded)) as T;
    } catch {
      return null;
    }
  }
}

function currentRedirectTarget() {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}` || "/";
}

function readSession(): Session | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
}

function writeSession(session: Session | null, event: string) {
  if (typeof window !== "undefined") {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }
  authListeners.forEach((listener) => void listener(event, session));
}

async function refreshSessionFromServer(): Promise<Session | null> {
  if (typeof window === "undefined") return null;
  try {
    const response = await fetch(`${API_BASE_URL}/auth/session`, {
      method: "GET",
      credentials: "include",
      headers: { "Accept": "application/json" },
    });
    if (!response.ok) return null;
    const payload = await response.json().catch(() => null);
    const session = payload?.session || null;
    if (session) writeSession(session as Session, "TOKEN_REFRESHED");
    return session as Session | null;
  } catch {
    return null;
  }
}

async function apiFetch(path: string, init: RequestInit = {}) {
  const session = readSession();
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  if (session?.tenant?.id) headers.set("x-tenant-id", session.tenant.id);
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json().catch(() => ({})) : await response.text();
  if (!response.ok) {
    const message = typeof payload === "object" && payload?.error ? payload.error : "Request failed";
    const error = new Error(message) as Error & { payload?: any; status?: number };
    error.payload = payload;
    error.status = response.status;
    throw error;
  }
  return payload;
}

class DbQueryBuilder<T = any> implements PromiseLike<{ data: T; error: any; count?: number | null }> {
  private action: "select" | "insert" | "update" | "delete" = "select";
  private columns = "*";
  private returnColumns: string | null = null;
  private body: any;
  private filters: Filter[] = [];
  private orders: OrderSpec[] = [];
  private limitValue?: number;
  private offsetValue?: number;
  private singleMode: "none" | "single" | "maybeSingle" = "none";
  private head = false;
  private countMode?: string;

  constructor(private table: string) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    if (this.action === "insert" || this.action === "update" || this.action === "delete") {
      this.returnColumns = columns;
    } else {
      this.action = "select";
      this.columns = columns;
    }
    this.countMode = options?.count;
    this.head = !!options?.head;
    return this;
  }
  insert(payload: any) { this.action = "insert"; this.body = payload; return this; }
  update(payload: any) { this.action = "update"; this.body = payload; return this; }
  delete() { this.action = "delete"; return this; }
  upsert(payload: any, _options?: any) { this.action = "insert"; this.body = payload; return this; }
  ilike(column: string, value: any) { this.filters.push({ column, op: "ilike", value }); return this; }
  or(value: string) { this.filters.push({ column: "_or", op: "or", value }); return this; }
  not(column: string, operator: string, value: any) { this.filters.push({ column, op: "not", value, extra: operator }); return this; }
  is(column: string, value: any) { this.filters.push({ column, op: "is", value }); return this; }
  textSearch(column: string, value: any, _options?: any) { this.filters.push({ column, op: "textSearch", value }); return this; }
  eq(column: string, value: any) { this.filters.push({ column, op: "eq", value }); return this; }
  neq(column: string, value: any) { this.filters.push({ column, op: "neq", value }); return this; }
  in(column: string, value: any[]) { this.filters.push({ column, op: "in", value }); return this; }
  order(column: string, options?: { ascending?: boolean }) { this.orders.push({ column, ascending: options?.ascending }); return this; }
  limit(value: number) { this.limitValue = value; return this; }
  range(from: number, to: number) { this.offsetValue = from; this.limitValue = Math.max(0, to - from + 1); return this; }
  single() { this.singleMode = "single"; return this; }
  maybeSingle() { this.singleMode = "maybeSingle"; return this; }
  throwOnError() { return this; }

  private async execute() {
    try {
      const result = await apiFetch(`/db/${encodeURIComponent(this.table)}/query`, {
        method: "POST",
        body: JSON.stringify({ action: this.action, columns: this.returnColumns || this.columns, payload: this.body, filters: this.filters, order: this.orders, limit: this.limitValue, offset: this.offsetValue, single: this.singleMode, head: this.head, count: this.countMode }),
      });
      return { data: result.data as T, error: null, count: result.count ?? null };
    } catch (error: any) {
      return { data: (this.singleMode === "none" ? [] : null) as T, error, count: null };
    }
  }

  then<TResult1 = { data: T; error: any; count?: number | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: T; error: any; count?: number | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ) { return this.execute().then(onfulfilled, onrejected); }
  catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null) { return this.execute().catch(onrejected); }
}

const auth = {
  async getSession(): Promise<{ data: { session: Session | null }; error: Error | null }> {
    const cachedSession = readSession();
    if (cachedSession) return { data: { session: cachedSession }, error: null };
    const cookieSession = await refreshSessionFromServer();
    return { data: { session: cookieSession }, error: null };
  },
  onAuthStateChange(listener: Listener) {
    authListeners.add(listener);
    return { data: { subscription: { unsubscribe: () => { authListeners.delete(listener); } } } };
  },
  async signUp({ email, password, options }: { email: string; password: string; options?: { data?: Record<string, any>; emailRedirectTo?: string } }) {
    try {
      const data = await apiFetch("/auth/signup", { method: "POST", body: JSON.stringify({ email, password, display_name: options?.data?.display_name }) });
      writeSession(data.session, "SIGNED_IN");
      return { data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    try {
      const data = await apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      if (data.session) writeSession(data.session, "SIGNED_IN");
      return { data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async verifyMfa({ challenge_id, code }: { challenge_id: string; code: string }) {
    try {
      const data = await apiFetch("/auth/mfa/verify", { method: "POST", body: JSON.stringify({ challenge_id, code }) });
      if (data.session) writeSession(data.session, "SIGNED_IN");
      return { data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async listSsoProviders(params: { email?: string; tenant_id?: string; tenant_slug?: string } = {}) {
    try {
      const search = new URLSearchParams();
      if (params.email) search.set("email", params.email);
      if (params.tenant_id) search.set("tenant_id", params.tenant_id);
      if (params.tenant_slug) search.set("tenant_slug", params.tenant_slug);
      const suffix = search.toString() ? `?${search.toString()}` : "";
      const data = await apiFetch(`/auth/sso/providers${suffix}`, { method: "GET" });
      return { data: data.data || [], error: null };
    } catch (error: any) { return { data: [], error }; }
  },
  async signInWithSso(providerId: string, redirectTo = currentRedirectTarget()) {
    try {
      const search = new URLSearchParams({ redirect_to: redirectTo || "/" });
      if (typeof window !== "undefined") window.location.assign(`${API_BASE_URL}/auth/sso/${encodeURIComponent(providerId)}/start?${search.toString()}`);
      return { data: null, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async listSocialProviders() {
    try {
      const data = await apiFetch("/auth/social/providers", { method: "GET" });
      return { data: (data?.data || []) as Array<{ id: string; name: string; configured: boolean }>, error: null };
    } catch (error: any) { return { data: [], error }; }
  },
  async signInWithSocial(providerId: string, redirectTo = currentRedirectTarget()) {
    try {
      const search = new URLSearchParams({ redirect_to: redirectTo || "/" });
      if (typeof window !== "undefined") window.location.assign(`${API_BASE_URL}/auth/social/${encodeURIComponent(providerId)}/start?${search.toString()}`);
      return { data: null, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  completeSsoRedirect(options: { sessionOnly?: boolean } = {}) {
    if (typeof window === "undefined") return { data: null, error: null };
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const encoded = params.get("session");
    if (!encoded) return { data: null, error: null };
    const payload = decodeBase64UrlJson<any>(encoded);
    if (!payload) {
      if (!options.sessionOnly) window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
      return { data: null, error: new Error("Invalid SSO callback payload") };
    }
    if (options.sessionOnly && !payload.access_token) return { data: null, error: null };
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
    if (payload.access_token) writeSession(payload as Session, "SIGNED_IN");
    return { data: payload, error: null };
  },
  async getMfaFactors() {
    try { const data = await apiFetch("/auth/mfa/factors", { method: "GET" }); return { data: data.data || [], error: null }; }
    catch (error: any) { return { data: [], error }; }
  },
  async setupTotp(label?: string) {
    try { const data = await apiFetch("/auth/mfa/totp/setup", { method: "POST", body: JSON.stringify({ label }) }); return { data: data.data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async confirmTotp(factor_id: string, code: string) {
    try { const data = await apiFetch("/auth/mfa/totp/confirm", { method: "POST", body: JSON.stringify({ factor_id, code }) }); return { data: data.data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async signOut() {
    try { await apiFetch("/auth/logout", { method: "POST" }); } catch { /* local sign-out should still complete */ }
    writeSession(null, "SIGNED_OUT");
    return { error: null };
  },
  async resetPasswordForEmail(email: string, _options?: any) { try { await apiFetch("/auth/reset-password", { method: "POST", body: JSON.stringify({ email }) }); return { data: {}, error: null }; } catch (error: any) { return { data: null, error }; } },
  async confirmPasswordReset(token: string, password: string) { try { const data = await apiFetch("/auth/confirm-reset-password", { method: "POST", body: JSON.stringify({ token, password }) }); if (data.session) writeSession(data.session, "SIGNED_IN"); return { data, error: null }; } catch (error: any) { return { data: null, error }; } },
  async updateUser(payload: { password?: string; data?: Record<string, any> }) { try { const data = await apiFetch("/auth/user", { method: "PATCH", body: JSON.stringify(payload) }); if (data.session) writeSession(data.session, "USER_UPDATED"); return { data, error: null }; } catch (error: any) { return { data: null, error }; } },
};

const functions = {
  async invoke(name: string, options: { body?: any; headers?: Record<string, string> } = {}) {
    try {
      const data = await apiFetch(`/functions/${encodeURIComponent(name)}`, { method: "POST", headers: options.headers, body: JSON.stringify(options.body || {}) });
      return { data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
};

const storage = {
  from(bucket: string) {
    return {
      async upload(path: string, file: File, options?: { upsert?: boolean }) {
        try {
          const form = new FormData();
          form.append("file", file);
          form.append("path", path);
          form.append("upsert", String(!!options?.upsert));
          const data = await apiFetch(`/storage/${encodeURIComponent(bucket)}/upload`, { method: "POST", body: form });
          return { data, error: null };
        } catch (error: any) { return { data: null, error }; }
      },
      getPublicUrl(path: string) { return { data: { publicUrl: `${API_BASE_URL}/storage/${encodeURIComponent(bucket)}/public/${encodeURIComponent(path)}` } }; },
    };
  },
};

function channel(name: string) {
  type Handler = { eventType: string; filter: any; callback: (payload: any) => void | Promise<void> };
  const handlers: Handler[] = [];
  let source: EventSource | null = null;
  let closed = false;

  const api = {
    on(eventType: string, filter: any, callback: (payload: any) => void | Promise<void>) {
      handlers.push({ eventType, filter, callback });
      return api;
    },
    subscribe(callback?: (status: string) => void) {
      if (typeof window === "undefined") return api;
      const session = readSession();
      if (!session?.access_token) {
        callback?.("CHANNEL_ERROR");
        return api;
      }
      const firstFilter = handlers.find((handler) => handler.eventType === "postgres_changes")?.filter || {};
      const params = new URLSearchParams({ channel: name, token: session.access_token });
      if (firstFilter.table) params.set("table", firstFilter.table);
      if (firstFilter.event) params.set("event", firstFilter.event);
      if (firstFilter.filter) params.set("filter", firstFilter.filter);
      source = new EventSource(`${API_BASE_URL}/realtime?${params.toString()}`, { withCredentials: true });
      source.addEventListener("connected", () => callback?.("SUBSCRIBED"));
      source.addEventListener("postgres_changes", (message) => {
        if (closed) return;
        const payload = JSON.parse((message as MessageEvent).data);
        handlers.forEach((handler) => {
          if (handler.eventType !== "postgres_changes") return;
          const expected = handler.filter || {};
          if (expected.table && expected.table !== payload.table) return;
          if (expected.event && expected.event !== "*" && String(expected.event).toUpperCase() !== payload.event) return;
          void handler.callback(payload);
        });
      });
      source.onerror = () => callback?.("CHANNEL_ERROR");
      return api;
    },
    unsubscribe() {
      closed = true;
      source?.close();
      source = null;
      return undefined;
    },
  };
  return api;
}

function featureQuery(params: { keys?: string[]; trace?: boolean } = {}) {
  const search = new URLSearchParams();
  if (params.keys?.length) search.set("keys", params.keys.join(","));
  if (params.trace) search.set("trace", "true");
  const suffix = search.toString() ? `?${search.toString()}` : "";
  return suffix;
}

const features = {
  async getCatalog() {
    try {
      const data = await apiFetch("/features/catalog", { method: "GET" });
      return { data: data.data || [], error: null };
    } catch (error: any) { return { data: [], error }; }
  },
  async getEffective(params: { keys?: string[]; trace?: boolean } = {}) {
    try {
      const data = await apiFetch(`/features/effective${featureQuery(params)}`, { method: "GET" });
      return { data: (data.data || {}) as Record<string, FeatureDecision>, error: null };
    } catch (error: any) { return { data: {} as Record<string, FeatureDecision>, error }; }
  },
  async getOne(featureKey: string, trace = false) {
    try {
      const suffix = trace ? "?trace=true" : "";
      const data = await apiFetch(`/features/${encodeURIComponent(featureKey)}${suffix}`, { method: "GET" });
      return { data: data.data as FeatureDecision, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async getAdminConfig() {
    try {
      const data = await apiFetch("/enterprise/features", { method: "GET" });
      return { data: data.data || data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async setTenantOverride(featureKey: string, payload: { enabled: boolean | null; config?: Record<string, any>; limits?: Record<string, any>; rollout_percentage?: number | null; reason?: string | null }) {
    try {
      const data = await apiFetch(`/enterprise/features/overrides/${encodeURIComponent(featureKey)}`, { method: "PUT", body: JSON.stringify(payload) });
      return { data: data.data || data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async clearTenantOverride(featureKey: string) {
    try {
      const data = await apiFetch(`/enterprise/features/overrides/${encodeURIComponent(featureKey)}`, { method: "DELETE" });
      return { data: data.data || data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
  async getPlanEntitlements() {
    try {
      const data = await apiFetch("/admin/features/plan-entitlements", { method: "GET" });
      return { data: data.data || [], error: null };
    } catch (error: any) { return { data: [], error }; }
  },
  async setPlanEntitlement(planCode: string, featureKey: string, payload: { enabled: boolean; config?: Record<string, any>; limits?: Record<string, any> }) {
    try {
      const data = await apiFetch(`/admin/features/plan-entitlements/${encodeURIComponent(planCode)}/${encodeURIComponent(featureKey)}`, { method: "PUT", body: JSON.stringify(payload) });
      return { data: data.data || data, error: null };
    } catch (error: any) { return { data: null, error }; }
  },
};

function searchParams(params: Record<string, string | number | boolean | undefined | null> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  const suffix = search.toString();
  return suffix ? `?${suffix}` : "";
}

const growth = {
  async getOverview() {
    try { const data = await apiFetch("/growth/overview", { method: "GET" }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getReferralConfig() {
    try { const data = await apiFetch("/growth/referrals/config", { method: "GET" }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getMyReferrals() {
    try { const data = await apiFetch("/growth/referrals/me", { method: "GET" }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getReferralAdmin() {
    try { const data = await apiFetch("/growth/referrals/admin", { method: "GET" }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async createReferralCampaign(payload: Record<string, any>) {
    try { const data = await apiFetch("/growth/referrals/campaigns", { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async updateReferralPolicy(eventType: string, payload: Record<string, any>) {
    try { const data = await apiFetch(`/growth/referrals/policies/${encodeURIComponent(eventType)}`, { method: "PUT", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async createReferralLink(payload: Record<string, any>) {
    try { const data = await apiFetch("/growth/referrals/links", { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async trackReferral(payload: Record<string, any>) {
    const eventType = String(payload?.event_type || payload?.eventType || "visit").trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    if (!["impression", "click", "visit"].includes(eventType)) return { data: null, error: new Error("Public referral tracking only accepts impression, click, or visit") };
    try { const data = await apiFetch("/growth/referrals/track", { method: "POST", body: JSON.stringify({ ...payload, event_type: eventType }) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getReferralConversions(status?: string) {
    try { const data = await apiFetch(`/growth/referrals/conversions${searchParams({ status })}`, { method: "GET" }); return { data: data.data || [], error: null }; }
    catch (error: any) { return { data: [], error }; }
  },
  async createReferralConversion(payload: Record<string, any>, idempotencyKey?: string) {
    const headers = idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined;
    try { const data = await apiFetch("/growth/referrals/conversions", { method: "POST", headers, body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async approveReferralConversion(conversionId: string, payload: Record<string, any> = {}) {
    try { const data = await apiFetch(`/growth/referrals/conversions/${encodeURIComponent(conversionId)}/approve`, { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async rejectReferralConversion(conversionId: string, payload: Record<string, any> = {}) {
    try { const data = await apiFetch(`/growth/referrals/conversions/${encodeURIComponent(conversionId)}/reject`, { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getPartnerCatalog() {
    try { const data = await apiFetch("/growth/partners/catalog", { method: "GET" }); return { data: data.data || [], error: null }; }
    catch (error: any) { return { data: [], error }; }
  },
  async getPartnerIntegrations() {
    try { const data = await apiFetch("/growth/partners/integrations", { method: "GET" }); return { data: data.data || [], error: null }; }
    catch (error: any) { return { data: [], error }; }
  },
  async savePartnerIntegration(payload: Record<string, any>) {
    const id = payload.id ? `/${encodeURIComponent(payload.id)}` : "";
    try { const data = await apiFetch(`/growth/partners/integrations${id}`, { method: payload.id ? "PATCH" : "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async createPartnerSyncRun(integrationId: string, payload: Record<string, any> = {}) {
    try { const data = await apiFetch(`/growth/partners/integrations/${encodeURIComponent(integrationId)}/sync-runs`, { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async getAbmDashboard(params: Record<string, any> = {}) {
    try { const data = await apiFetch(`/growth/abm/dashboard${searchParams(params)}`, { method: "GET" }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async saveAbmAccount(payload: Record<string, any>) {
    const id = payload.id ? `/${encodeURIComponent(payload.id)}` : "";
    try { const data = await apiFetch(`/growth/abm/accounts${id}`, { method: payload.id ? "PATCH" : "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async createAbmContact(payload: Record<string, any>) {
    try { const data = await apiFetch("/growth/abm/contacts", { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async createAbmTouchpoint(payload: Record<string, any>) {
    try { const data = await apiFetch("/growth/abm/touchpoints", { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
  async saveAbmDeal(payload: Record<string, any>) {
    try { const data = await apiFetch("/growth/abm/deals", { method: "POST", body: JSON.stringify(payload) }); return { data: data.data || data, error: null }; }
    catch (error: any) { return { data: null, error }; }
  },
};

async function rpc(name: string, args: Record<string, any> = {}) {
  try { const data = await apiFetch(`/rpc/${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(args) }); return { data, error: null }; }
  catch (error: any) { return { data: null, error }; }
}

export const mysql = {
  auth,
  features,
  growth,
  functions,
  storage,
  channel,
  removeChannel: (channelRef: any) => { channelRef?.unsubscribe?.(); },
  rpc,
  from: <T = any>(table: string) => new DbQueryBuilder<T>(table),
};

export type { Session, User };
