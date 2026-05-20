# دليل نشر منصة الابتكار على MySQL

## 1) تجهيز قاعدة البيانات

أنشئ قاعدة ومستخدم محدود الصلاحيات:

```sql
CREATE DATABASE ibtekar CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'ibtekar'@'%' IDENTIFIED BY 'strong-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, ALTER ON ibtekar.* TO 'ibtekar'@'%';
FLUSH PRIVILEGES;
```

ثم طبق كل الهجرات من خلال سكربت الهجرة فقط حتى يتم تسجيلها في جدول `schema_migrations`:

```bash
MYSQL_HOST=<host> MYSQL_DATABASE=ibtekar MYSQL_USER=ibtekar MYSQL_PASSWORD=<strong-password> npm run migrate
```

عند استخدام Docker Compose، لا تركّب ملفات `migrations/mysql` داخل حاوية MySQL. شغّل خدمة `migrate` المرفقة لتكون المصدر الوحيد لتطبيق المخطط:

```bash
docker compose up -d mysql
docker compose run --rm migrate
```

## 2) متغيرات البيئة

انسخ `.env.example` إلى ملف بيئة خاص بالخادم، ولا ترفعه إلى Git:

```bash
cp .env.example .env.production
```

اضبط:

```env
APP_ORIGIN=https://your-domain.com
VITE_API_BASE_URL=https://api.your-domain.com/api
MYSQL_HOST=<mysql-host>
MYSQL_DATABASE=ibtekar
MYSQL_USER=ibtekar
MYSQL_PASSWORD=<strong-password>
JWT_SECRET=<64-random-chars>
```

## 3) بناء الواجهة

```bash
npm ci
npm run check
```

## 4) تشغيل API

```bash
NODE_ENV=production node server/index.js
```

يفضل تشغيله عبر PM2 أو systemd وخلف Nginx/Apache مع HTTPS.

## 5) فحص ما بعد النشر

```bash
curl https://api.your-domain.com/api/health
```

ثم اختبر:

- إنشاء حساب.
- تسجيل الدخول.
- إنشاء مشروع.
- رفع صورة شخصية أو ملف مشروع.
- تصدير Excel/PDF.
- استخدام API العام.

## 6) ضوابط أمان إنتاجية

- استخدم HTTPS فقط.
- غيّر `JWT_SECRET` دوريًا عند الحاجة.
- لا تستخدم مستخدم MySQL بصلاحيات root.
- فعّل rate limiting على proxy أيضًا.
- خذ backup يومي لقاعدة البيانات والملفات.
- راقب سجلات الأخطاء ومحاولات الدخول الفاشلة.
