/**
 * Backlinks & Outreach Templates
 * SEO outreach templates for guest posting, link building, and PR
 */

export interface OutreachTemplate {
  id: string;
  name: string;
  type: "guest_post" | "link_reclamation" | "resource_page" | "pr" | "partnership" | "social";
  subject: string;
  body: string;
  followUp?: string;
  bestPractices: string[];
}

export interface GuestPostPitch {
  articleTitle: string;
  articleDescription: string;
  articleOutline: string[];
  authorBio: string;
  relevantLinks: string[];
}

// Guest Posting Templates
export const guestPostTemplates: Record<string, OutreachTemplate> = {
  // Template 1: Cold Email for Guest Post
  coldEmailGuestPost: {
    id: "guest-cold-1",
    name: "بريد بارد لطلب مقال ضيف",
    type: "guest_post",
    subject: "مساهمة ضيفة: {{article_topic}} - {{platform_name}}",
    body: `مرحباً {{recipient_name}}،

اسمي {{sender_name}} من {{platform_name}}، منصة رائدة لرواد الأعمال في المنطقة العربية.

اكتشفت أنكم تنشرون محتوى متميزاً حول {{related_topic}}، وقد كتبنا مقالة متخصصة بعنوان "{{article_title}}" نعتقد أنها ستضيف قيمة لقرّائكم.

المقالة تتناول:
- {{key_point_1}}
- {{key_point_2}}
- {{key_point_3}}

يمكنكم الاطلاع على المقالة هنا: {{article_preview_url}}

هل يمكنني إرسال المقالة الكاملة للمراجعة؟

مع خالص التقدير،
{{sender_name}}
{{sender_title}}`,
    followUp: `مرحباً {{recipient_name}}،

هل وصلتك رسالتي السابقة بخصوص مقالة "{{article_title}}"؟

إذا كنتم مهتمين، يسعدني إرسال المقالة الكاملة للمراجعة. الموضوع سيكون إضافة قوية لقرّائكم.

أفضل التواصل،
{{sender_name}}`,
    bestPractices: [
      "خصص البريد لكل موقع",
      "اكتب عنواناً جذاباً",
      "قدم قيمة واضحة للقارئ",
      "أرفق رابط لمحتوى سابق",
    ],
  },

  // Template 2: Resource Page Outreach
  resourcePageOutreach: {
    id: "resource-page-1",
    name: "طلب إضافة لموقع موارد",
    type: "resource_page",
    subject: "إضافة مورد قيم لقائمة {{list_name}}",
    body: `مرحباً،

أتمنى أن تكون بخير. اكتشفت صفحتكم للموارد حول {{topic}} - موقع رائع!

لاحظت أنكم تجمعون أفضل الأدوات والموارد للمهتمين بـ {{topic}}. لديكم موقع قد يكون إضافة ممتازة لهذه القائمة.

{{platform_name}} يساعد رواد الأعمال على:
- {{benefit_1}}
- {{benefit_2}}
- {{benefit_3}}

الرابط: {{platform_url}}

هل يمكنكم إضافته إلى قائمتكم؟ سأكون سعيداً بالمساهمة بأي شكل آخر أيضاً.

شكراً,
{{sender_name}}`,
    followUp: `مرحباً،

تابعاً لرسالتي السابقة. فقط للتأكد - هل وصلني البريد؟

هل يمكنني المساعدة في أي شيء؟

مع التقدير,
{{sender_name}}`,
    bestPractices: [
      "ابحث عن صفحات الموارد المناسبة",
      "قدم قيمة مضافة للموقع",
      "كن مهنياً وغير متطفلاً",
      "قدم سبباً واضحاً لماذا أنت مناسب",
    ],
  },

  // Template 3: Link Reclamation
  linkReclamation: {
    id: "link-reclaim-1",
    name: "استرداد روابط قديمة",
    type: "link_reclamation",
    subject: "تحديث رابط - {{page_title}}",
    body: `مرحباً فريق {{website_name}}،

لاحظت أنكم أشرت إلينا في مقالتكم "{{article_title}}" ({{article_url}})، لكن الرابط يشير إلى صفحة قديمة تم تحديثها.

الرابط الجديد هو: {{new_url}}

صفحتنا الجديدة تحتوي على معلومات أكثر تفصيلاً حول {{topic}} وقد تفيد قرّاءكم.

هل يمكنكم تحديث الرابط？谢谢!`,
    followUp: `مرحباً،

فقط أتابع بخصوص تحديث الرابط. الرابط القديم ({{old_url}}) لا يعمل بعد الآن.

الرابط الصحيح: {{new_url}}

شكراً لتعاونكم!`,
    bestPractices: [
      "ابحث عن إشارات قديمة لعلامتك التجارية",
      "تحقق من الروابط المكسورة",
      "قدم المحتوى الجديد كبديل",
      "تابع مرة واحدة فقط",
    ],
  },

  // Template 4: PR Media Request
  prTemplate: {
    id: "pr-1",
    name: "بيان صحفي",
    type: "pr",
    subject: "بيان صحفي: {{announcement_title}}",
    body: `عنوان: {{announcement_title}}

التاريخ: {{date}}

المنصة: {{platform_name}}

النقاط الرئيسية:
1. {{key_point_1}}
2. {{key_point_2}}
3. {{key_point_3}}

 الاقتباس من المؤسس:
"{{founder_quote}}"
— {{founder_name}}، {{founder_title}}

حول {{platform_name}}:
{{platform_description}}

للاستفسارات الصحفية:
{{contact_name}}
{{contact_email}}
{{contact_phone}}

###

عن {{platform_name}}:
{{platform_about}}

---
انتهى البيان`,
    bestPractices: [
      "اجعل العنوان واضحاً ومختصراً",
      "أضف اقتباساً من متحدث رسمي",
      "INCLUDE only relevant facts",
      "أضف معلومات الاتصال بوضوح",
    ],
  },

  // Template 5: Partnership Outreach
  partnershipTemplate: {
    id: "partner-1",
    name: "طلب شراكة",
    type: "partnership",
    subject: "اقتراح شراكة: {{platform_name}} x {{partner_name}}",
    body: `مرحباً {{recipient_name}}،

اسمي {{sender_name}}،{{sender_title}} في {{platform_name}}.

نتابع عمل {{partner_name}} بإعجاب، ونرى فرصة للشراكة mutu beneficial.

اقتراحنا:
- {{proposal_1}}
- {{proposal_2}}
- {{proposal_3}}

الفائدة لكلا الطرفين:
- {{benefit_for_partner}}
- {{benefit_for_us}}

هل يمكننا تحديد موعد لمناقشة التفاصيل؟

مع التقدير,
{{sender_name}}`,
    followUp: `مرحباً {{recipient_name}}،

اتصلت لمعرفة رأيكم في اقتراح الشراكة. هل لديكم وقت لمناقشة الأمر؟

أفضل التواصل,
{{sender_name}}`,
    bestPractices: [
      "ابحث عن شركاء محتملين متوافقين",
      "قدم قيمة واضحة للطرفين",
      "كن مرناً فيProposal",
      "تابع بدون ضغط",
    ],
  },

  // Template 6: Social Media Outreach
  socialTemplate: {
    id: "social-1",
    name: "تواصل على السوشيال",
    type: "social",
    subject: "—" ,
    body: `مرحباً @{{username}}،

قرأت مقالتك حول {{topic}} - معلومات قيمة جداً!

لدينا محتوى متعلق قد يفيد قرّاءك: {{our_content_url}}

نود التعاون - share our content أو ن mention بعضنا؟

{{sender_name}} | {{platform_name}}`,
    bestPractices: [
      "كن طبيعياً وغير رسمي",
      "أضف قيمة للمحادثة",
      "لا تطلب شيئاً مباشرة",
      "بناء العلاقات أولاً",
    ],
  },
};

// Helper functions for templates
export const fillTemplate = (
  template: string,
  variables: Record<string, string>
): string => {
  let filled = template;
  Object.entries(variables).forEach(([key, value]) => {
    filled = filled.replace(new RegExp(`{{${key}}}`, "g"), value);
  });
  return filled;
};

export const createOutreachEmail = (
  templateId: string,
  variables: Record<string, string>
): { subject: string; body: string } => {
  const template = guestPostTemplates[templateId];
  if (!template) {
    throw new Error(`Template ${templateId} not found`);
  }

  return {
    subject: fillTemplate(template.subject, variables),
    body: fillTemplate(template.body, variables),
  };
};

export const generateFollowUp = (
  templateId: string,
  variables: Record<string, string>,
  delay: number = 3 // days
): { body: string; sendAfter: Date } => {
  const template = guestPostTemplates[templateId];
  if (!template?.followUp) {
    throw new Error(`Template ${templateId} has no follow-up`);
  }

  return {
    body: fillTemplate(template.followUp, variables),
    sendAfter: new Date(Date.now() + delay * 24 * 60 * 60 * 1000),
  };
};

// Best practices checklist
export const outreachChecklist = {
  beforeOutreach: [
    "حدد الهدف من التواصل",
    "ابحث عن معلومات المستلم",
    "خصص الرسالة للموقع/الشخص",
    "اكتب subject line جذاب",
    "اختبر الرابط قبل الإرسال",
  ],
  duringOutreach: [
    "كن محترفاً ومهذبا",
    "قدّم قيمة واضحة",
    "اذكر ما ستفعله أنت لهم",
    "اختصر واذكر النقطة الأساسية",
    "تأكد من صحة الروابط",
  ],
  afterOutreach: [
    "سجل كل تواصل",
    "تابع بعد 3-5 أيام",
    "لا تتابع أكثر من مرتين",
    "شكر المستجيبين",
    "ابنِ علاقة مستمرة",
  ],
};

// Tracking metrics
export interface OutreachMetric {
  template: string;
  sent: number;
  opens: number;
  clicks: number;
  responses: number;
  links: number;
}

export const sampleMetrics: OutreachMetric[] = [
  { template: "guest-cold-1", sent: 50, opens: 35, clicks: 15, responses: 5, links: 2 },
  { template: "resource-page-1", sent: 30, opens: 20, clicks: 10, responses: 8, links: 5 },
  { template: "link-reclaim-1", sent: 20, opens: 18, clicks: 12, responses: 10, links: 8 },
];

export default {
  guestPostTemplates,
  fillTemplate,
  createOutreachEmail,
  generateFollowUp,
  outreachChecklist,
  sampleMetrics,
};