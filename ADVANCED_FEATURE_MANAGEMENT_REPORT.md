# تقرير معالجة إدارة الميزات المتقدمة

تمت معالجة فجوة إدارة الميزات بإضافة نظام Feature Control متقدم يدعم التبديل الدقيق حسب الخطة والحساب، مع قابلية التوسع لاستثناءات المستخدم والطرح التدريجي.

## ما تم تنفيذه

- إضافة كتالوج مركزي للميزات في `feature_catalog`.
- إضافة استحقاقات ميزات لكل خطة في `saas_plan_feature_entitlements`.
- إضافة استثناءات لكل حساب/tenant في `tenant_feature_overrides`.
- إضافة استثناءات لكل مستخدم في `user_feature_overrides`.
- إضافة محرك تقييم موحد في `server/security/feature-control.js`.
- دعم مفاتيح إيقاف/تشغيل طارئة عبر `FEATURE_FORCE_DISABLED` و`FEATURE_FORCE_ENABLED`.
- ربط مسارات SSO وMFA وSCIM وRBAC بالميزات المقابلة لها.
- ربط مسارات AI وPublic API وRewards وReferral/Public project growth بالميزات المقابلة.
- ربط الوصول المباشر إلى الجداول عبر `/db/:table/query` بمتطلبات الميزات حسب الجدول.
- تضمين القرارات الفعالة داخل Session/JWT ليستطيع العميل إخفاء أو منع صفحات غير مستحقة.
- إضافة تبويب إدارة في الواجهة لتبديل الميزات لكل حساب ومصفوفة استحقاقات لكل خطة.
- تحديث `/saas/plans` و`/saas/current` لإرجاع الميزات الفعالة من جدول الاستحقاقات الجديد.

## الملفات الأساسية

- `server/security/feature-control.js`
- `server/index.js`
- `migrations/mysql/009_advanced_feature_management.sql`
- `scripts/migrate-mysql.mjs`
- `src/integrations/mysql/client.ts`
- `src/integrations/mysql/types.ts`
- `src/contexts/AuthContext.tsx`
- `src/components/ProtectedRoute.tsx`
- `src/components/admin/AdminFeatureControls.tsx`
- `src/pages/AdminPage.tsx`
- `src/App.tsx`
- `.env.example`
- `docs/ADVANCED_FEATURE_MANAGEMENT.md`

## السلوك الجديد

أولوية القرار النهائي هي:

1. مفاتيح البيئة الطارئة.
2. استحقاق الخطة.
3. استثناء الحساب.
4. استثناء المستخدم.

إذا كانت الميزة غير مستحقة حسب الخطة، يعيد الخادم حالة `402`. وإذا عُطلت بسياسة أو استثناء، يعيد حالة `403`. بعض المسارات العامة مثل صفحات المشروع العامة تعيد `404` لإخفاء السطح العام عند تعطيله.

## التحقق

يجب تشغيل:

```bash
npm run migrate:check
npm run typecheck
npm run lint
npm run test
npm run build
```

كما أضيفت اختبارات وحدة لمحرك الميزات في `server/test/feature-control.test.ts` للتحقق من أولوية الخطة، استثناء الحساب، استثناء المستخدم، ومفاتيح البيئة.
