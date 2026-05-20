import { useState, useEffect, useCallback } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AiProviderSettings {
  id: string;
  provider: string;
  model: string;
  api_key: string | null;
  base_url: string | null;
  extra_config: {
    max_tokens?: number;
    extra_params?: Record<string, unknown>;
  };
  is_active: boolean;
}

// ── Provider presets ───────────────────────────────────────────────────────

const PROVIDER_PRESETS: Record<
  string,
  { label: string; defaultBaseUrl: string; modelExamples: string[]; docUrl: string }
> = {
  openai: {
    label: "OpenAI",
    defaultBaseUrl: "https://api.openai.com/v1",
    modelExamples: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    docUrl: "https://platform.openai.com/api-keys",
  },
  anthropic: {
    label: "Anthropic (Claude)",
    defaultBaseUrl: "https://api.anthropic.com",
    modelExamples: [
      "claude-opus-4-6",
      "claude-sonnet-4-6",
      "claude-haiku-4-5-20251001",
      "claude-opus-4-5",
      "claude-sonnet-4-5",
      "claude-3-5-sonnet-20241022",
    ],
    docUrl: "https://console.anthropic.com/settings/keys",
  },
  gemini: {
    label: "Google Gemini",
    defaultBaseUrl: "https://generativelanguage.googleapis.com",
    modelExamples: [
      "gemini-2.0-flash",
      "gemini-1.5-pro",
      "gemini-1.5-flash",
    ],
    docUrl: "https://aistudio.google.com/app/apikey",
  },
  openrouter: {
    label: "OpenRouter",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    modelExamples: [
      "openai/gpt-4o",
      "anthropic/claude-3.5-sonnet",
      "google/gemini-2.0-flash-001",
      "meta-llama/llama-3.3-70b-instruct",
      "deepseek/deepseek-chat",
    ],
    docUrl: "https://openrouter.ai/keys",
  },
  deepseek: {
    label: "DeepSeek",
    defaultBaseUrl: "https://api.deepseek.com/v1",
    modelExamples: ["deepseek-chat", "deepseek-reasoner"],
    docUrl: "https://platform.deepseek.com/api_keys",
  },
  groq: {
    label: "Groq",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    modelExamples: [
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant",
      "mixtral-8x7b-32768",
    ],
    docUrl: "https://console.groq.com/keys",
  },
  mistral: {
    label: "Mistral AI",
    defaultBaseUrl: "https://api.mistral.ai/v1",
    modelExamples: ["mistral-large-latest", "mistral-small-latest", "open-mistral-7b"],
    docUrl: "https://console.mistral.ai/api-keys",
  },
  together: {
    label: "Together AI",
    defaultBaseUrl: "https://api.together.xyz/v1",
    modelExamples: [
      "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
      "mistralai/Mixtral-8x7B-Instruct-v0.1",
    ],
    docUrl: "https://api.together.ai/settings/api-keys",
  },
  custom: {
    label: "مزود مخصص (Custom)",
    defaultBaseUrl: "",
    modelExamples: [],
    docUrl: "",
  },
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function AdminAiSettings() {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [settings, setSettings] = useState<AiProviderSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);

  // Form state
  const [provider, setProvider] = useState("openai");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [maxTokens, setMaxTokens] = useState(1024);

  // ── Load existing settings ─────────────────────────────────────────────

  const loadSettings = useCallback(async () => {
    setLoading(true);
    const { data, error } = await mysql
      .from("ai_provider_settings")
      .select("*")
      .eq("is_active", true)
      .single();

    if (!error && data) {
      const s = data as AiProviderSettings;
      setSettings(s);
      setProvider(s.provider);
      setModel(s.model);
      setApiKey(s.api_key ?? "");
      setBaseUrl(s.base_url ?? "");
      setMaxTokens(s.extra_config?.max_tokens ?? 1024);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // When provider changes, update base URL and model if not customised
  useEffect(() => {
    const preset = PROVIDER_PRESETS[provider];
    if (preset && preset.defaultBaseUrl) {
      setBaseUrl(preset.defaultBaseUrl);
    }
    if (preset && preset.modelExamples.length > 0 && !model) {
      setModel(preset.modelExamples[0]);
    }
  }, [provider]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save ───────────────────────────────────────────────────────────────

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setTestResult(null);

    const payload = {
      provider,
      model: model.trim(),
      api_key: apiKey.trim() || null,
      base_url: baseUrl.trim() || null,
      extra_config: { max_tokens: maxTokens },
      is_active: true,
      updated_at: new Date().toISOString(),
    };

    let error;
    if (settings?.id) {
      ({ error } = await mysql
        .from("ai_provider_settings")
        .update(payload)
        .eq("id", settings.id));
    } else {
      ({ error } = await mysql
        .from("ai_provider_settings")
        .insert(payload));
    }

    if (!error) {
      setSaved(true);
      await loadSettings();
      setTimeout(() => setSaved(false), 3000);
    } else {
      toast({ title: "خطأ في الحفظ", description: error.message, variant: "destructive" });
    }
    setSaving(false);
  };

  // ── Test connection ───────────────────────────────────────────────────

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      const { data: { session } } = await mysql.auth.getSession();
      if (!session) throw new Error("غير مسجل الدخول");

      const response = await mysql.functions.invoke("ai-assistant", {
        body: {
          action: "chat",
          messages: [
            {
              role: "user",
              content: "قل 'تم الاتصال بنجاح' فقط باللغة العربية",
            },
          ],
        },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });

      if (response.error) throw new Error(response.error.message);

      setTestResult({ ok: true, message: "✅ تم الاتصال بنجاح بالنموذج!" });
    } catch (e) {
      setTestResult({
        ok: false,
        message: `❌ فشل الاتصال: ${
          e instanceof Error ? e.message : "خطأ غير معروف"
        }`,
      });
    }
    setTesting(false);
  };

  // ── Guard ─────────────────────────────────────────────────────────────

  if (!hasRole("admin")) {
    return (
      <div className="p-6 text-center text-red-500 font-bold">
        ليس لديك صلاحية الوصول لهذه الصفحة
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 text-center text-gray-500">جاري التحميل...</div>
    );
  }

  const preset = PROVIDER_PRESETS[provider] ?? PROVIDER_PRESETS.custom;

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div
      dir="rtl"
      className="max-w-2xl mx-auto p-6 bg-white rounded-2xl shadow-md space-y-6"
    >
      {/* Header */}
      <div className="flex items-center gap-3 border-b pb-4">
        <span className="text-3xl">🤖</span>
        <div>
          <h2 className="text-xl font-bold text-gray-800">
            إعدادات نموذج الذكاء الاصطناعي
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            اختر أي مزود AI واربطه بالمنصة من هنا
          </p>
        </div>
      </div>

      {/* Provider selector */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          مزود الذكاء الاصطناعي
        </label>
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="w-full border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          {Object.entries(PROVIDER_PRESETS).map(([key, p]) => (
            <option key={key} value={key}>
              {p.label}
            </option>
          ))}
        </select>
        {preset.docUrl && (
          <a
            href={preset.docUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-blue-500 hover:underline"
          >
            🔗 احصل على مفتاح API من {preset.label}
          </a>
        )}
      </div>

      {/* Model */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          اسم النموذج
        </label>
        <input
          type="text"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="مثال: gpt-4o-mini"
          className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
        {preset.modelExamples.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            <span className="text-xs text-gray-400">أمثلة:</span>
            {preset.modelExamples.map((m) => (
              <button
                key={m}
                onClick={() => setModel(m)}
                className="text-xs bg-gray-100 hover:bg-blue-100 text-gray-600 rounded px-2 py-0.5 transition"
              >
                {m}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* API Key */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          مفتاح API
        </label>
        <div className="relative">
          <input
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="sk-..."
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute left-2 top-2 text-gray-400 hover:text-gray-600 text-xs"
          >
            {showKey ? "🙈" : "👁"}
          </button>
        </div>
        <p className="text-xs text-gray-400">
          يُحفظ المفتاح في قاعدة البيانات بصلاحيات الأدمن فقط. لا يظهر
          للمستخدمين.
        </p>
      </div>

      {/* Base URL */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          رابط الـ API (Base URL)
        </label>
        <input
          type="url"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://api.openai.com/v1"
          className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
        <p className="text-xs text-gray-400">
          اتركه كما هو للمزودين المدعومين. غيّره فقط للمزودين المخصصين.
        </p>
      </div>

      {/* Max tokens */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-gray-700">
          الحد الأقصى للـ Tokens ({maxTokens})
        </label>
        <input
          type="range"
          min={256}
          max={8192}
          step={256}
          value={maxTokens}
          onChange={(e) => setMaxTokens(Number(e.target.value))}
          className="w-full accent-blue-500"
        />
        <div className="flex justify-between text-xs text-gray-400">
          <span>256 (سريع)</span>
          <span>8192 (مفصّل)</span>
        </div>
      </div>

      {/* Current status */}
      {settings && (
        <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1 border">
          <p>
            <span className="font-semibold">المزود الحالي:</span>{" "}
            {PROVIDER_PRESETS[settings.provider]?.label ?? settings.provider}
          </p>
          <p>
            <span className="font-semibold">النموذج الحالي:</span>{" "}
            {settings.model}
          </p>
          <p>
            <span className="font-semibold">المفتاح:</span>{" "}
            {settings.api_key
              ? `${settings.api_key.slice(0, 6)}${"•".repeat(14)}`
              : "❌ غير مُعيَّن"}
          </p>
        </div>
      )}

      {/* Test result */}
      {testResult && (
        <div
          className={`rounded-lg p-3 text-sm font-medium ${
            testResult.ok
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {testResult.message}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <button
          onClick={handleSave}
          disabled={saving || !model.trim()}
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-lg py-2.5 text-sm transition"
        >
          {saving ? "جاري الحفظ..." : saved ? "✅ تم الحفظ!" : "💾 حفظ الإعدادات"}
        </button>
        <button
          onClick={handleTest}
          disabled={testing || saving || !apiKey.trim()}
          className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold rounded-lg py-2.5 text-sm transition"
        >
          {testing ? "جاري الاختبار..." : "🧪 اختبار الاتصال"}
        </button>
      </div>

      {/* Supported providers info */}
      <details className="text-xs text-gray-500 border rounded-lg">
        <summary className="cursor-pointer p-3 font-semibold">
          ℹ️ المزودون المدعومون
        </summary>
        <div className="p-3 grid grid-cols-2 gap-1">
          {Object.entries(PROVIDER_PRESETS)
            .filter(([k]) => k !== "custom")
            .map(([key, p]) => (
              <div key={key} className="flex items-center gap-1">
                <span className="text-green-500">✓</span>
                <span>{p.label}</span>
              </div>
            ))}
          <div className="flex items-center gap-1">
            <span className="text-green-500">✓</span>
            <span>أي مزود متوافق مع OpenAI API</span>
          </div>
        </div>
      </details>
    </div>
  );
}
