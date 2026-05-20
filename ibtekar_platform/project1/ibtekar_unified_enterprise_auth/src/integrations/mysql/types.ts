export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type AnyRow = Record<string, any>;
type TableShape = { Row: AnyRow; Insert: AnyRow; Update: AnyRow; Relationships: any[] };

export type Database = {
  public: {
    Tables: Record<string, TableShape>;
    Views: Record<string, TableShape>;
    Functions: Record<string, any>;
    Enums: Record<string, string>;
    CompositeTypes: Record<string, any>;
  };
};

export type User = {
  id: string;
  email?: string;
  user_metadata?: Record<string, any>;
  created_at?: string;
};


export type FeatureDecision = {
  feature_key: string;
  enabled: boolean;
  source?: string;
  reason?: string | null;
  plan_code?: string | null;
  config?: Record<string, any>;
  limits?: Record<string, any>;
  trace?: Array<Record<string, any>>;
};

export type FeatureCatalogItem = {
  feature_key: string;
  display_name?: string;
  description?: string | null;
  category?: string;
  status?: string;
  default_enabled?: boolean;
  default_config?: Record<string, any>;
  default_limits?: Record<string, any>;
};

export type Session = {
  access_token: string;
  token_type: "bearer";
  user: User;
  tenant?: { id?: string; slug?: string; name?: string } | null;
  tenants?: Array<{ id?: string; slug?: string; name?: string; role?: string }>;
  permissions?: string[];
  roles?: { tenant_role?: string | null; app_roles?: string[] } | null;
  features?: Record<string, FeatureDecision>;
  feature_flags?: Record<string, boolean>;
  auth?: { method?: string; amr?: string[]; mfa_verified?: boolean };
  expires_at?: number;
};
