# إدارة الميزات المتقدمة

تضيف هذه الطبقة نظام تحكم دقيق في الميزات بدل الاعتماد على أعلام بيئية بسيطة أو JSON داخل الخطط فقط. الهدف هو تمكين المؤسسة من تشغيل أو إيقاف ميزة حسب الخطة، الحساب، أو المستخدم، مع وجود مفاتيح إيقاف طارئ على مستوى البيئة.

## نموذج القرار

يتم تقييم كل ميزة وفق الترتيب التالي، من الأعلى أولوية إلى الأقل:

1. `FEATURE_FORCE_DISABLED` أو المفاتيح القديمة مثل `ENABLE_PUBLIC_PROJECT_PAGES=false`: إيقاف طارئ لا يمكن تجاوزه من الخطة أو الحساب.
2. `FEATURE_FORCE_ENABLED`: تشغيل طارئ على مستوى البيئة.
3. `saas_plan_feature_entitlements`: استحقاق الخطة مثل `free`, `team`, `business`, `enterprise`.
4. `tenant_feature_overrides`: استثناء خاص بحساب/tenant محدد.
5. `user_feature_overrides`: استثناء خاص بمستخدم داخل الحساب.

يعيد القرار النهائي مصدر القرار، سبب القرار، إعدادات JSON مدمجة، وحدود usage اختيارية.

## الجداول الجديدة

- `feature_catalog`: كتالوج الميزات، أسماؤها، فئاتها، والقيمة الافتراضية.
- `saas_plan_feature_entitlements`: ما إذا كانت كل خطة تستحق كل ميزة.
- `tenant_feature_overrides`: تشغيل/إيقاف أو تعديل إعدادات ميزة لحساب محدد.
- `user_feature_overrides`: تشغيل/إيقاف أو تعديل إعدادات ميزة لمستخدم محدد.
- `feature_evaluation_audit`: جدول مخصص لتسجيل قرارات التقييم عند الحاجة التشغيلية.

تمت إضافة هذه الجداول في migration:

```text
migrations/mysql/009_advanced_feature_management.sql
```

## مفاتيح البيئة

```env
FEATURE_FORCE_DISABLED=sso,scim
FEATURE_FORCE_ENABLED=public_project_pages
```

يمكن استخدام `*` للتأثير على كل الميزات:

```env
FEATURE_FORCE_DISABLED=*
```

ما زالت المفاتيح القديمة مدعومة كـ kill switches للطبقات العامة:

```env
ENABLE_PUBLIC_PROJECT_PAGES=false
ENABLE_VIRAL_SHARING=false
REWARDS_ENABLED=false
```

## واجهات API

### كتالوج وتقييم عام

- `GET /features/catalog`
- `GET /features/effective?keys=sso,mfa&trace=true`
- `GET /features/:featureKey?trace=true`

### إدارة الحساب الحالي

- `GET /enterprise/features`
- `PUT /enterprise/features/overrides/:featureKey`
- `DELETE /enterprise/features/overrides/:featureKey`

مثال لتشغيل ميزة لحساب محدد:

```json
{
  "enabled": true,
  "reason": "pilot_customer"
}
```

مثال لطرح تدريجي بنسبة 25% حسب المستخدم:

```json
{
  "enabled": true,
  "rollout": {
    "percentage": 25,
    "stickiness": "user"
  },
  "reason": "gradual_rollout"
}
```

### إدارة الخطط

- `GET /admin/features/plan-entitlements`
- `PUT /admin/features/plan-entitlements/:planCode/:featureKey`

هذه المسارات تتطلب دور مسؤول منصة.

## التكامل مع الخادم

تم ربط طبقة الميزات مع مسارات حساسة، منها:

- SSO: `sso`
- MFA: `mfa`
- SCIM: `scim`
- ربط الأدوار المؤسسية: `advanced_rbac`
- Rewards: `rewards`
- Public API: `api`
- AI assistant: `ai_assistant`
- Crowdfunding: `crowdfunding`
- Marketplace: `marketplace`
- Mentorship: `mentorship`
- Startup Lab: `startup_lab`
- Public project pages: `public_project_pages`
- Viral sharing/referrals: `viral_sharing`

كما تم ربط استعلامات `/db/:table/query` بجدول `TABLE_FEATURE_REQUIREMENTS` بحيث يتم منع الوصول إلى جداول ميزة غير مفعلة حتى لو وصل الطلب مباشرة إلى API.

## التكامل مع الواجهة

تحتوي جلسة المستخدم الآن على:

```ts
session.features
session.feature_flags
```

يوفر `AuthContext` دوال:

```ts
hasFeature(featureKey)
featureDecision(featureKey)
```

وتستطيع `ProtectedRoute` استقبال الخاصية:

```tsx
<ProtectedRoute feature="marketplace">...</ProtectedRoute>
```

تمت إضافة تبويب جديد داخل صفحة الإدارة باسم **الميزات** يسمح بتبديل الميزات على مستوى الحساب، ويعرض مصفوفة استحقاقات الخطط لمسؤول المنصة.

## ملاحظات تشغيلية

- استخدم `FEATURE_FORCE_DISABLED` عند وجود حادث أمني أو تعطل ميزة، لأنه يسبق كل الاستثناءات.
- استخدم استثناءات الحساب للصفقات المؤسسية، التجارب التجريبية، أو تفعيل ميزة لعميل قبل ترقية الخطة.
- استخدم استثناءات المستخدم للبيتا الداخلية أو اختبار ميزة على عينة صغيرة.
- أبق تغييرات الخطط في `saas_plan_feature_entitlements` بدل تعديل JSON القديم في `saas_plans.features`، لأن المسارات الجديدة تعتمد على جدول الاستحقاقات.
