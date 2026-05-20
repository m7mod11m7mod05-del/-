import { randomUUID } from 'crypto';
import { hasRole } from '../security/policy-engine.js';

function normalizeRows(rows) {
  return Array.isArray(rows) ? rows : [];
}

function parseJson(value, fallback = null) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function fallbackChatMessage(prompt, admin = false) {
  const text = String(prompt || '').trim();
  if (!text) {
    return 'مرحباً! اكتب سؤالك وسأساعدك في تحليل الأفكار، المشاريع، الاتجاهات، أو التقارير داخل المنصة.';
  }
  return [
    `تم استلام طلبك: ${text.slice(0, 500)}`,
    '',
    'هذه استجابة تشغيلية من مساعد المنصة المحلي إلى حين ربط مزود ذكاء اصطناعي خارجي من إعدادات الإدارة.',
    admin ? 'ملاحظة للإدارة: عند حفظ مزود AI نشط بمفتاح صالح سيحاول الخادم استخدامه تلقائياً.' : 'يمكن للإدارة تفعيل الردود المتقدمة من تبويب إعدادات الذكاء الاصطناعي.'
  ].join('\n');
}

function fallbackIdeaAnalysis(description, ideaId = null, analysisId = null) {
  const text = String(description || '').trim();
  const lengthScore = Math.min(30, Math.floor(text.length / 35));
  const keywordScore = [
    /مشكلة|problem|pain/i,
    /عميل|customer|user/i,
    /سوق|market/i,
    /نموذج|business|revenue/i,
    /ميزة|advantage|differenti/i,
    /تقنية|technology|ai|ذكاء/i,
  ].reduce((score, re) => score + (re.test(text) ? 7 : 0), 0);
  const base = clampScore(42 + lengthScore + keywordScore);
  const market = clampScore(base - 4 + (/سوق|market|قطاع|segment/i.test(text) ? 10 : 0));
  const feasibility = clampScore(base - 8 + (/mvp|نموذج أولي|prototype|موارد|team|فريق/i.test(text) ? 12 : 0));
  const innovation = clampScore(base + (/AI|ذكاء|منصة|platform|automation|أتمتة/i.test(text) ? 8 : 0));
  const overall = clampScore((innovation + market + feasibility) / 3);

  return {
    analysis_id: analysisId,
    idea_id: ideaId,
    innovation_score: innovation,
    market_score: market,
    feasibility_score: feasibility,
    overall_score: overall,
    risks: [
      'الحاجة إلى تحقق مباشر من العملاء قبل التوسع.',
      'احتمال وجود منافسين يقدمون حلولاً قريبة.',
      'ضرورة ضبط نموذج الإيرادات والتكلفة مبكراً.'
    ],
    opportunities: [
      'بناء نسخة MVP صغيرة لاختبار الطلب بسرعة.',
      'استخدام المجتمع داخل المنصة لجمع تعليقات وتصويت مبكر.',
      'تحويل الفكرة إلى مشروع لتتبع المهام والمعالم.'
    ],
    strengths: [
      'الفكرة قابلة للتنظيم داخل مسار Startup Lab.',
      'يوجد نطاق واضح يمكن اختباره عبر مقابلات أو صفحة هبوط.'
    ],
    weaknesses: [
      'تحتاج الفرضيات السوقية إلى أرقام أدق.',
      'يجب توضيح الشريحة المستهدفة ومؤشرات النجاح.'
    ],
    market_size_estimate: 'تقدير أولي يحتاج إلى بحث سوقي: ابدأ بحساب حجم الشريحة المحلية ثم قابلية التوسع إقليمياً.',
    competitor_summary: 'يوصى بإعداد قائمة من 3 إلى 5 بدائل مباشرة وغير مباشرة ومقارنة السعر، القنوات، والفجوات.',
    recommendation: overall >= 70
      ? 'المضي إلى مرحلة التحقق وبناء نموذج أولي محدود.'
      : 'تحسين صياغة المشكلة والشريحة المستهدفة قبل الاستثمار في التنفيذ.'
  };
}

async function loadActiveProvider(pool, req) {
  const tenantId = req.tenant?.id || null;
  try {
    const [rows] = await pool.execute(
      `SELECT id, data FROM app_records
       WHERE table_name = 'ai_provider_settings'
         AND (:tenant_id IS NULL OR tenant_id = :tenant_id)
         AND COALESCE(JSON_EXTRACT(data, '$.is_active'), false) = true
       ORDER BY updated_at DESC
       LIMIT 1`,
      { tenant_id: tenantId }
    );
    const row = normalizeRows(rows)[0];
    if (!row) return null;
    const data = parseJson(row.data, {});
    return { id: row.id, ...data };
  } catch {
    return null;
  }
}

function asOpenAiMessages(messages, fallbackPrompt) {
  const clean = Array.isArray(messages) ? messages : [];
  const mapped = clean
    .filter((m) => ['system', 'user', 'assistant'].includes(m?.role) && typeof m?.content === 'string')
    .slice(-40)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (mapped.length) return mapped;
  return [{ role: 'user', content: String(fallbackPrompt || '').slice(0, 6000) }];
}

function openAiCompatible(provider) {
  return ['openai', 'openrouter', 'deepseek', 'groq', 'mistral', 'together', 'custom'].includes(provider?.provider);
}

async function callOpenAiCompatible(provider, messages) {
  if (!provider?.api_key || !provider?.model || !openAiCompatible(provider)) return null;
  const base = String(provider.base_url || 'https://api.openai.com/v1').replace(/\/$/, '');
  const response = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${provider.api_key}`,
      ...(provider.provider === 'openrouter' ? { 'HTTP-Referer': 'https://ibtekar.local', 'X-Title': 'Ibtekar Platform' } : {})
    },
    body: JSON.stringify({
      model: provider.model,
      messages,
      temperature: provider.extra_config?.temperature ?? 0.4,
      max_tokens: provider.extra_config?.max_tokens ?? 1024,
      ...(provider.extra_config?.extra_params || {})
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || payload?.message || 'AI provider request failed');
  return payload?.choices?.[0]?.message?.content || '';
}

async function persistAnalysis(pool, req, result) {
  if (!result.idea_id) return result;
  const id = result.analysis_id || randomUUID();
  const tenantId = req.tenant?.id || null;
  const now = new Date().toISOString();
  const row = {
    id,
    idea_id: result.idea_id,
    requested_by: req.user.id,
    status: 'completed',
    innovation_score: result.innovation_score,
    market_score: result.market_score,
    feasibility_score: result.feasibility_score,
    overall_score: result.overall_score,
    strengths: result.strengths,
    weaknesses: result.weaknesses,
    opportunities: result.opportunities,
    threats: result.risks,
    market_size_estimate: result.market_size_estimate,
    competitor_summary: result.competitor_summary,
    recommendation: result.recommendation,
    raw_ai_response: result,
    created_at: now,
    updated_at: now
  };

  try {
    await pool.execute(
      `INSERT INTO app_records (id, table_name, tenant_id, user_id, owner_id, data, created_at, updated_at)
       VALUES (:id, 'idea_analysis', :tenant_id, :user_id, :owner_id, CAST(:data AS JSON), NOW(), NOW())
       ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = NOW()`,
      {
        id,
        tenant_id: tenantId,
        user_id: req.user.id,
        owner_id: req.user.id,
        data: JSON.stringify(row)
      }
    );
  } catch {
    // Analysis should still be useful to the UI even if persistence fails.
  }
  return { ...result, analysis_id: id };
}

export async function aiAssistant(pool, req, res) {
  try {
    const action = req.body?.action || 'chat';
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const last = messages[messages.length - 1]?.content || req.body?.prompt || req.body?.idea_description || '';
    const admin = await hasRole(pool, req.user.id, 'admin', req.tenant);

    if (action === 'analyze_idea') {
      const fallback = fallbackIdeaAnalysis(req.body?.idea_description || last, req.body?.idea_id || null, randomUUID());
      return res.json(await persistAnalysis(pool, req, fallback));
    }

    const provider = await loadActiveProvider(pool, req);
    let message = '';
    if (provider) {
      try {
        message = await callOpenAiCompatible(provider, asOpenAiMessages(messages, last));
      } catch (error) {
        if (admin) {
          message = `تعذر الاتصال بمزود الذكاء الحالي: ${error.message}\n\n${fallbackChatMessage(last, admin)}`;
        }
      }
    }
    if (!message) message = fallbackChatMessage(last, admin);

    return res.json({
      message,
      response: message,
      choices: [{ message: { content: message } }]
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'AI assistant failed' });
  }
}
