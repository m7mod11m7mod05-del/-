import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import type { FeatureDecision, User, Session } from "@/integrations/mysql/types";
import { mysql } from "@/integrations/mysql/client";
import { normalizeEmail, sanitizeMultilineText, sanitizeOptionalText, sanitizeText, isValidHttpsUrl } from "@/lib/validation";
import { getStoredReferralCode, recordSignupReferralConversion } from "@/lib/referralLoop";

interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  specialty: string | null;
  bio: string | null;
  points?: number | null;
}

interface UserRole {
  role: "researcher" | "investor" | "innovator" | "admin";
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: UserRole[];
  loading: boolean;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null; data?: any }>;
  verifyMfa: (challengeId: string, code: string) => Promise<{ error: Error | null; data?: any }>;
  signInWithSso: (providerId: string, redirectTo?: string) => Promise<{ error: Error | null }>;
  signInWithSocial: (providerId: string, redirectTo?: string) => Promise<{ error: Error | null }>;
  listSocialProviders: () => Promise<{ data: Array<{ id: string; name: string; configured: boolean }>; error: Error | null }>;
  completeSsoRedirect: () => { data: any; error: Error | null };
  signOut: () => Promise<void>;
  updateProfile: (data: Partial<Profile>) => Promise<{ error: Error | string | null }>;
  requireAuth: () => boolean;
  hasRole: (role: UserRole["role"]) => boolean;
  hasFeature: (featureKey: string, fallback?: boolean) => boolean;
  featureDecision: (featureKey: string) => FeatureDecision | null;
  refreshAuthState: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);
export const useAuth = () => useContext(AuthContext);

const normalizeFeatureLookupKey = (featureKey: string) => featureKey
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9_:.-]/g, "_");


const normalizeProfilePayload = (data: Partial<Profile>) => ({
  display_name: data.display_name !== undefined ? sanitizeOptionalText(data.display_name, 80) : undefined,
  avatar_url: data.avatar_url !== undefined
    ? (data.avatar_url && isValidHttpsUrl(data.avatar_url) ? sanitizeOptionalText(data.avatar_url, 500) : null)
    : undefined,
  specialty: data.specialty !== undefined ? sanitizeOptionalText(data.specialty, 120) : undefined,
  bio: data.bio !== undefined ? sanitizeOptionalText(sanitizeMultilineText(data.bio, 600), 600) : undefined,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const requestVersionRef = useRef(0);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await mysql
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      const { data: fallback, error: fallbackError } = await mysql
        .from("profiles")
        .insert({ user_id: userId, display_name: "مستخدم جديد" })
        .select("*")
        .single();
      if (fallbackError) throw fallbackError;
      return fallback as Profile;
    }
    return data as Profile;
  }, []);

  const fetchRoles = useCallback(async (userId: string) => {
    const { data, error } = await mysql
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (error) throw error;

    const normalized = Array.from(new Set(((data as UserRole[]) || []).map((item) => item.role))).map((role) => ({ role } as UserRole));
    return normalized.length ? normalized : ([{ role: "innovator" }] as UserRole[]);
  }, []);

  const refreshAuthState = useCallback(async () => {
    const version = ++requestVersionRef.current;
    setLoading(true);

    const { data: { session: currentSession } } = await mysql.auth.getSession();
    if (version !== requestVersionRef.current) return;

    setSession(currentSession);
    setUser(currentSession?.user ?? null);

    if (!currentSession?.user) {
      setProfile(null);
      setRoles([]);
      setLoading(false);
      return;
    }

    const [profileResult, rolesResult] = await Promise.allSettled([
      fetchProfile(currentSession.user.id),
      fetchRoles(currentSession.user.id),
    ]);

    if (version !== requestVersionRef.current) return;

    setProfile(profileResult.status === "fulfilled" ? profileResult.value : null);
    setRoles(rolesResult.status === "fulfilled" ? rolesResult.value : []);
    setLoading(false);
  }, [fetchProfile, fetchRoles]);

  useEffect(() => {
    mysql.auth.completeSsoRedirect({ sessionOnly: true });
    refreshAuthState();

    const { data: { subscription } } = mysql.auth.onAuthStateChange(async (_event, nextSession) => {
      const version = ++requestVersionRef.current;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (!nextSession?.user) {
        setProfile(null);
        setRoles([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      const [profileResult, rolesResult] = await Promise.allSettled([
        fetchProfile(nextSession.user.id),
        fetchRoles(nextSession.user.id),
      ]);

      if (version !== requestVersionRef.current) return;

      setProfile(profileResult.status === "fulfilled" ? profileResult.value : null);
      setRoles(rolesResult.status === "fulfilled" ? rolesResult.value : []);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [fetchProfile, fetchRoles, refreshAuthState]);

  const signUp = async (email: string, password: string, displayName: string) => {
    const normalizedEmail = normalizeEmail(email);
    const safeDisplayName = sanitizeText(displayName, 80);
    const { error } = await mysql.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: { display_name: safeDisplayName || normalizedEmail, referral_code: getStoredReferralCode() },
        emailRedirectTo: window.location.origin,
      },
    });
    if (!error) void recordSignupReferralConversion();
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await mysql.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
    });
    return { data, error };
  };

  const verifyMfa = async (challengeId: string, code: string) => {
    const { data, error } = await mysql.auth.verifyMfa({ challenge_id: challengeId, code });
    return { data, error };
  };

  const signInWithSso = async (providerId: string, redirectTo?: string) => {
    const { error } = await mysql.auth.signInWithSso(providerId, redirectTo);
    return { error };
  };

  const signInWithSocial = async (providerId: string, redirectTo?: string) => {
    const { error } = await mysql.auth.signInWithSocial(providerId, redirectTo);
    return { error };
  };

  const listSocialProviders = async () => mysql.auth.listSocialProviders();

  const completeSsoRedirect = () => mysql.auth.completeSsoRedirect();

  const signOut = async () => {
    await mysql.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
  };

  const updateProfile = async (data: Partial<Profile>) => {
    if (!user) return { error: "Not authenticated" };
    const payload = normalizeProfilePayload(data);
    const { error } = await mysql
      .from("profiles")
      .update(payload)
      .eq("user_id", user.id);

    if (!error) {
      await refreshAuthState();
    }

    return { error };
  };

  const requireAuth = () => !!user;
  const hasRole = (role: UserRole["role"]) => roles.some((userRole) => userRole.role === role);

  const featureDecision = useCallback((featureKey: string) => {
    const normalized = normalizeFeatureLookupKey(featureKey);
    return session?.features?.[normalized] || null;
  }, [session]);

  const hasFeature = useCallback((featureKey: string, fallback = false) => {
    const normalized = normalizeFeatureLookupKey(featureKey);
    const decision = session?.features?.[normalized];
    if (decision) return Boolean(decision.enabled);
    if (session?.feature_flags && normalized in session.feature_flags) return Boolean(session.feature_flags[normalized]);
    return fallback;
  }, [session]);


  const value = useMemo(() => ({
    user,
    session,
    profile,
    roles,
    loading,
    signUp,
    signIn,
    verifyMfa,
    signInWithSso,
    signInWithSocial,
    listSocialProviders,
    completeSsoRedirect,
    signOut,
    updateProfile,
    requireAuth,
    hasRole,
    hasFeature,
    featureDecision,
    refreshAuthState,
  }), [user, session, profile, roles, loading, hasFeature, featureDecision, refreshAuthState]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
