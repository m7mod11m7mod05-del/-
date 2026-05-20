# منصة الابتكار - نسخة MySQL آمنة

تمت إعادة تجهيز المنصة للعمل عبر واجهة خلفية Node.js/Express متصلة بقاعدة MySQL، مع الحفاظ على الشكل العام وتجربة المستخدم في الواجهة.

## المكدس التقني

| الطبقة | التقنية |
|---|---|
| الواجهة | React + Vite + TypeScript + Tailwind |
| الخلفية | Node.js + Express |
| قاعدة البيانات | MySQL 8 |
| المصادقة | JWT + bcrypt + SSO/OIDC/OAuth2/SAML + MFA + SCIM |
| التخزين | تخزين ملفات محلي قابل للاستبدال بـ S3/Nginx |
| الحماية | Helmet + CORS allowlist + rate limiting + تحقق JWT |

## التشغيل المحلي

```bash
npm install
cp .env.example .env.local
# عدل قيم MySQL و JWT_SECRET
npm run migrate
npm run api
npm run dev
```

عند التشغيل عبر Docker Compose، اترك تطبيق كل الهجرات لخدمة `migrate` فقط حتى يبقى جدول `schema_migrations` متسقًا:

```bash
docker compose up -d mysql
docker compose run --rm migrate
```

أهم متغيرات البيئة:

```env
VITE_API_BASE_URL=/api
APP_ORIGIN=http://localhost:5173
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=ibtekar
MYSQL_USER=ibtekar
MYSQL_PASSWORD=change-me
JWT_SECRET=replace-with-at-least-32-random-characters
ENTERPRISE_AUTH_ENCRYPTION_KEY=replace-with-at-least-32-random-characters
API_PUBLIC_URL=http://localhost:8088/api
```


## المصادقة المؤسسية

تدعم هذه النسخة الآن SSO عبر OIDC/OAuth2 وSAML، وMFA عبر TOTP أو email OTP، وSCIM 2.0 لتزويد المستخدمين، وRBAC موسّع عبر ربط مجموعات الهوية الخارجية بالأدوار والصلاحيات. راجع:

```text
docs/ENTERPRISE_AUTH_SSO_MFA_SCIM.md
ENTERPRISE_AUTH_IMPLEMENTATION_REPORT.md
```

## فحوصات الجاهزية

```bash
npm run typecheck
npm run lint
npm run test
npm run build
npm audit --audit-level=high
```

## ملاحظات أمنية

- لا ترفع ملف `.env` أو `.env.local` إلى Git.
- استخدم `JWT_SECRET` قوي بطول 32 حرفًا أو أكثر.
- اربط `APP_ORIGIN` بالنطاقات المسموحة فقط في الإنتاج.
- شغل MySQL بمستخدم محدود الصلاحيات، وليس root.
- ضع الخادم خلف HTTPS reverse proxy.
- فعّل نسخًا احتياطية دورية لقاعدة MySQL ومجلد `uploads`.

## الملفات المهمة

```text
server/index.js                    # API الخلفية الآمنة
migrations/mysql/001_schema.sql    # مخطط MySQL الأساسي
src/integrations/mysql/client.ts   # طبقة توافق الواجهة مع API الجديدة
.env.example                       # قالب متغيرات البيئة بدون أسرار
```
