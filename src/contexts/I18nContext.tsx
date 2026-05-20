import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type Lang = "ar" | "en" | "fr";
export type FutureLang = "zh" | "hi";
type TranslationLang = Lang | FutureLang;

// Enable Arabic, English and French. Chinese and Hindi remain future languages
export const ENABLED_LANGS: readonly Lang[] = ["ar", "en", "fr"];
export const FUTURE_LANGS: readonly FutureLang[] = ["zh", "hi"];

const isEnabledLang = (value: string | null): value is Lang =>
  value === "ar" || value === "en" || value === "fr";

interface I18nContextType {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const translations: Record<string, Record<TranslationLang, string>> = {
  // Navigation
  "nav.home": { ar: "الرئيسية", en: "Home", fr: "Accueil", zh: "首页", hi: "होम" },
  "nav.projects": { ar: "المشروعات", en: "Projects", fr: "Projets", zh: "项目", hi: "परियोजनाएँ" },
  "nav.search": { ar: "البحث المتقدم", en: "Advanced Search", fr: "Recherche avancée", zh: "高级搜索", hi: "उन्नत खोज" },
  "nav.community": { ar: "المجتمع", en: "Community", fr: "Communauté", zh: "社区", hi: "समुदाय" },
  "nav.leaderboard": { ar: "المتصدرين", en: "Leaderboard", fr: "Classement", zh: "排行榜", hi: "लीडरबोर्ड" },
  "nav.analytics": { ar: "التحليلات", en: "Analytics", fr: "Analytique", zh: "分析", hi: "विश्लेषण" },
  "nav.about": { ar: "حول المنصة", en: "About", fr: "À propos", zh: "关于", hi: "परिचय" },
  "nav.contact": { ar: "اتصل بنا", en: "Contact", fr: "Contact", zh: "联系", hi: "संपर्क" },
  "nav.admin": { ar: "لوحة الإدارة", en: "Admin", fr: "Administration", zh: "管理", hi: "प्रशासन" },
  "nav.messages": { ar: "الرسائل", en: "Messages", fr: "Messages", zh: "消息", hi: "संदेश" },
  "nav.challenges": { ar: "التحديات", en: "Challenges", fr: "Défis", zh: "挑战", hi: "चुनौतियाँ" },
  "nav.investors": { ar: "المستثمرين", en: "Investors", fr: "Investisseurs", zh: "投资者", hi: "निवेशक" },
  "nav.liveRooms": { ar: "بث مباشر", en: "Live Rooms", fr: "Salons en direct", zh: "直播房间", hi: "लाइव कक्ष" },
  "nav.startupLab": { ar: "مختبر الشركات", en: "Startup Lab", fr: "Laboratoire de startups", zh: "创业实验室", hi: "स्टार्टअप लैब" },
  "nav.api": { ar: "API", en: "API", fr: "API", zh: "API", hi: "API" },

  // Auth
  "auth.signup": { ar: "إنشاء حساب", en: "Sign Up", fr: "Créer un compte", zh: "注册", hi: "खाता बनाएँ" },
  "auth.login": { ar: "تسجيل الدخول", en: "Sign In", fr: "Se connecter", zh: "登录", hi: "लॉग इन करें" },
  "auth.logout": { ar: "تسجيل الخروج", en: "Sign Out", fr: "Se déconnecter", zh: "退出登录", hi: "लॉग आउट करें" },

  // Site
  "site.title": { ar: "منصة الابتكار للبحث والتطوير التكنولوجي", en: "Innovation Platform for R&D", fr: "Plateforme d'innovation pour la R&D", zh: "研发创新平台", hi: "अनुसंधान एवं विकास के लिए नवाचार मंच" },
  "site.subtitle": { ar: "تطوير الحلول والتطبيقات التكنولوجية المتكاملة", en: "Developing Integrated Technology Solutions", fr: "Développement de solutions technologiques intégrées", zh: "开发综合技术解决方案", hi: "एकीकृत तकनीकी समाधान विकसित करना" },

  // Hero
  "hero.title": { ar: "منصة الابتكار الشاملة للتنمية المستدامة", en: "The Comprehensive Innovation Platform for Sustainable Development", fr: "La plateforme complète d'innovation pour le développement durable", zh: "面向可持续发展的综合创新平台", hi: "सतत विकास के लिए व्यापक नवाचार मंच" },
  "hero.subtitle": { ar: "منصة متكاملة للبحث والتطوير والتطبيقات التكنولوجية في المجالات المختلفة تحت مظلة الاقتصاد المجتمعي، التشاركي، والمعرفي", en: "An integrated platform for R&D and technology applications across various fields under the umbrella of community, collaborative, and knowledge economies", fr: "Une plateforme intégrée pour la R&D et les applications technologiques dans divers domaines, sous l'égide des économies communautaire, collaborative et de la connaissance", zh: "一个面向多个领域的研发与技术应用综合平台，涵盖社区经济、协作经济和知识经济", hi: "समुदाय, सहयोगी और ज्ञान अर्थव्यवस्थाओं के अंतर्गत विभिन्न क्षेत्रों में अनुसंधान एवं विकास और तकनीकी अनुप्रयोगों के लिए एकीकृत मंच" },
  "hero.search": { ar: "بحث متقدم", en: "Advanced Search", fr: "Recherche avancée", zh: "高级搜索", hi: "उन्नत खोज" },
  "hero.browse": { ar: "استعراض المشروعات", en: "Browse Projects", fr: "Parcourir les projets", zh: "浏览项目", hi: "परियोजनाएँ देखें" },

  // Stats
  "stats.title": { ar: "إحصائيات المنصة", en: "Platform Statistics", fr: "Statistiques de la plateforme", zh: "平台统计", hi: "मंच के आँकड़े" },
  "stats.projects": { ar: "مشروع", en: "Projects", fr: "Projets", zh: "项目", hi: "परियोजनाएँ" },
  "stats.ideas": { ar: "فكرة مبتكرة", en: "Innovative Ideas", fr: "Idées innovantes", zh: "创新想法", hi: "नवाचारी विचार" },
  "stats.users": { ar: "مستخدم نشط", en: "Active Users", fr: "Utilisateurs actifs", zh: "活跃用户", hi: "सक्रिय उपयोगकर्ता" },
  "stats.partnerships": { ar: "شراكة تقنية", en: "Tech Partnerships", fr: "Partenariats technologiques", zh: "技术合作伙伴关系", hi: "तकनीकी साझेदारियाँ" },

  // Economy
  "economy.community": { ar: "الاقتصاد المجتمعي", en: "Community Economy", fr: "Économie communautaire", zh: "社区经济", hi: "समुदाय अर्थव्यवस्था" },
  "economy.collaborative": { ar: "الاقتصاد التشاركي", en: "Collaborative Economy", fr: "Économie collaborative", zh: "协作经济", hi: "सहयोगी अर्थव्यवस्था" },
  "economy.knowledge": { ar: "الاقتصاد المعرفي", en: "Knowledge Economy", fr: "Économie de la connaissance", zh: "知识经济", hi: "ज्ञान अर्थव्यवस्था" },
  "economy.sustainable": { ar: "الاقتصاد المستدام", en: "Sustainable Economy", fr: "Économie durable", zh: "可持续经济", hi: "सतत अर्थव्यवस्था" },
  "economy.digital": { ar: "الاقتصاد الرقمي", en: "Digital Economy", fr: "Économie numérique", zh: "数字经济", hi: "डिजिटल अर्थव्यवस्था" },
  "economy.community.desc": { ar: "يركز على خدمة احتياجات المجتمع الأساسية وتحسين جودة الحياة من خلال التقنيات والابتكارات التي تعزز التلاحم المجتمعي والتنمية المستدامة.", en: "Focuses on serving basic community needs and improving quality of life through technologies and innovations that enhance social cohesion and sustainable development.", fr: "Se concentre sur la réponse aux besoins fondamentaux de la communauté et l'amélioration de la qualité de vie grâce à des technologies et innovations qui renforcent la cohésion sociale et le développement durable.", zh: "专注于通过增强社会凝聚力和可持续发展的技术与创新，服务社区基本需求并提高生活质量。", hi: "सामाजिक एकजुटता और सतत विकास को बढ़ाने वाली तकनीकों और नवाचारों के माध्यम से समुदाय की मूल आवश्यकताओं की पूर्ति और जीवन गुणवत्ता सुधार पर केंद्रित।" },
  "economy.collaborative.desc": { ar: "يركز على تبادل الموارد والمعرفة والخبرات بين مختلف الجهات والأفراد، مما يسهم في تعظيم الاستفادة من الموارد المتاحة.", en: "Focuses on exchanging resources, knowledge and experiences between different entities and individuals, maximizing the utilization of available resources.", fr: "Se concentre sur l'échange de ressources, de connaissances et d'expériences entre les différentes entités et personnes afin de maximiser l'utilisation des ressources disponibles.", zh: "专注于不同机构和个人之间的资源、知识和经验交流，以最大化利用可用资源。", hi: "विभिन्न संस्थाओं और व्यक्तियों के बीच संसाधन, ज्ञान और अनुभव के आदान-प्रदान पर केंद्रित, ताकि उपलब्ध संसाधनों का अधिकतम उपयोग हो सके।" },
  "economy.knowledge.desc": { ar: "يركز على إنتاج المعرفة واستثمارها كمحرك أساسي للنمو الاقتصادي والتنمية المستدامة.", en: "Focuses on producing and investing knowledge as a key driver of economic growth and sustainable development.", fr: "Se concentre sur la production et la valorisation de la connaissance comme moteur clé de la croissance économique et du développement durable.", zh: "专注于生产和投资知识，将其作为经济增长和可持续发展的关键驱动力。", hi: "आर्थिक वृद्धि और सतत विकास के प्रमुख चालक के रूप में ज्ञान के उत्पादन और निवेश पर केंद्रित।" },
  "economy.sustainable.desc": { ar: "يركز على تقليل الهدر وإعادة استخدام الموارد من خلال تصميم أنظمة إنتاج واستهلاك مستدامة.", en: "Focuses on reducing waste and reusing resources through designing sustainable production and consumption systems.", fr: "Se concentre sur la réduction du gaspillage et la réutilisation des ressources grâce à la conception de systèmes de production et de consommation durables.", zh: "专注于通过设计可持续的生产和消费系统来减少浪费并重复利用资源。", hi: "सतत उत्पादन और उपभोग प्रणालियों के डिजाइन के माध्यम से अपशिष्ट घटाने और संसाधनों के पुन: उपयोग पर केंद्रित।" },
  "economy.digital.desc": { ar: "يركز على توظيف التقنيات الرقمية والذكاء الاصطناعي في تحسين العمليات وتطوير خدمات ومنتجات رقمية مبتكرة.", en: "Focuses on leveraging digital technologies and AI to improve processes and develop innovative digital services and products.", fr: "Se concentre sur l'exploitation des technologies numériques et de l'IA pour améliorer les processus et développer des services et produits numériques innovants.", zh: "专注于利用数字技术和人工智能改进流程，并开发创新的数字服务和产品。", hi: "प्रक्रियाओं को बेहतर बनाने और नवाचारी डिजिटल सेवाएँ व उत्पाद विकसित करने के लिए डिजिटल तकनीकों और AI के उपयोग पर केंद्रित।" },

  // Sectors
  "sector.education": { ar: "التعليم", en: "Education", fr: "Éducation", zh: "教育", hi: "शिक्षा" },
  "sector.agriculture": { ar: "الزراعة", en: "Agriculture", fr: "Agriculture", zh: "农业", hi: "कृषि" },
  "sector.environment": { ar: "البيئة", en: "Environment", fr: "Environnement", zh: "环境", hi: "पर्यावरण" },
  "sector.medical": { ar: "الطب", en: "Medicine", fr: "Médecine", zh: "医学", hi: "चिकित्सा" },
  "sector.science": { ar: "العلوم", en: "Science", fr: "Sciences", zh: "科学", hi: "विज्ञान" },
  "sector.industry": { ar: "الصناعة", en: "Industry", fr: "Industrie", zh: "工业", hi: "उद्योग" },
  "sector.energy": { ar: "الطاقة", en: "Energy", fr: "Énergie", zh: "能源", hi: "ऊर्जा" },
  "sector.urban": { ar: "التطوير العمراني", en: "Urban Development", fr: "Développement urbain", zh: "城市发展", hi: "शहरी विकास" },
  "sector.applications": { ar: "التطبيقات", en: "Applications", fr: "Applications", zh: "应用", hi: "अनुप्रयोग" },
  "sector.education.desc": { ar: "قطاع التعليم والتدريب والتطوير التعليمي", en: "Education, training and educational development sector", fr: "Secteur de l'éducation, de la formation et du développement pédagogique", zh: "教育、培训和教育发展领域", hi: "शिक्षा, प्रशिक्षण और शैक्षिक विकास क्षेत्र" },
  "sector.agriculture.desc": { ar: "القطاع الزراعي والأمن الغذائي", en: "Agricultural sector and food security", fr: "Secteur agricole et sécurité alimentaire", zh: "农业和粮食安全领域", hi: "कृषि क्षेत्र और खाद्य सुरक्षा" },
  "sector.environment.desc": { ar: "قطاع البيئة والاستدامة", en: "Environment and sustainability sector", fr: "Secteur de l'environnement et de la durabilité", zh: "环境与可持续发展领域", hi: "पर्यावरण और स्थिरता क्षेत्र" },
  "sector.medical.desc": { ar: "القطاع الطبي والصحي", en: "Medical and health sector", fr: "Secteur médical et de la santé", zh: "医疗和健康领域", hi: "चिकित्सा और स्वास्थ्य क्षेत्र" },
  "sector.science.desc": { ar: "قطاع العلوم والأبحاث", en: "Science and research sector", fr: "Secteur des sciences et de la recherche", zh: "科学与研究领域", hi: "विज्ञान और अनुसंधान क्षेत्र" },
  "sector.industry.desc": { ar: "القطاع الصناعي والتصنيع", en: "Industrial and manufacturing sector", fr: "Secteur industriel et manufacturier", zh: "工业和制造领域", hi: "औद्योगिक और विनिर्माण क्षेत्र" },
  "sector.energy.desc": { ar: "قطاع الطاقة والطاقة المتجددة", en: "Energy and renewable energy sector", fr: "Secteur de l'énergie et des énergies renouvelables", zh: "能源和可再生能源领域", hi: "ऊर्जा और नवीकरणीय ऊर्जा क्षेत्र" },
  "sector.urban.desc": { ar: "قطاع التطوير العمراني والبنية التحتية", en: "Urban development and infrastructure sector", fr: "Secteur du développement urbain et des infrastructures", zh: "城市发展和基础设施领域", hi: "शहरी विकास और अवसंरचना क्षेत्र" },
  "sector.applications.desc": { ar: "قطاع التطبيقات والبرمجيات والحلول الرقمية", en: "Applications, software and digital solutions sector", fr: "Secteur des applications, logiciels et solutions numériques", zh: "应用、软件和数字解决方案领域", hi: "अनुप्रयोग, सॉफ्टवेयर और डिजिटल समाधान क्षेत्र" },

  // Action buttons
  "action.research": { ar: "الابتكار والبحث العلمي", en: "Innovation & Research", fr: "Innovation et recherche", zh: "创新与研究", hi: "नवाचार और अनुसंधान" },
  "action.projects": { ar: "المشروعات المطروحة", en: "Listed Projects", fr: "Projets publiés", zh: "已发布项目", hi: "सूचीबद्ध परियोजनाएँ" },
  "action.addIdea": { ar: "اضف فكرتك", en: "Add Your Idea", fr: "Ajouter votre idée", zh: "添加你的想法", hi: "अपना विचार जोड़ें" },
  "action.addProject": { ar: "اضف مشروعك", en: "Add Your Project", fr: "Ajouter votre projet", zh: "添加你的项目", hi: "अपनी परियोजना जोड़ें" },
  "action.opportunities": { ar: "فرص للمشاركة", en: "Opportunities", fr: "Opportunités", zh: "机会", hi: "अवसर" },

  // Projects page
  "projects.title": { ar: "جميع المشروعات", en: "All Projects", fr: "Tous les projets", zh: "所有项目", hi: "सभी परियोजनाएँ" },
  "projects.add": { ar: "إضافة مشروع", en: "Add Project", fr: "Ajouter un projet", zh: "添加项目", hi: "परियोजना जोड़ें" },
  "projects.filters": { ar: "فلاتر المشروعات", en: "Project Filters", fr: "Filtres des projets", zh: "项目筛选", hi: "परियोजना फ़िल्टर" },
  "projects.clearFilters": { ar: "مسح الفلاتر", en: "Clear Filters", fr: "Effacer les filtres", zh: "清除筛选", hi: "फ़िल्टर साफ़ करें" },
  "projects.noResults": { ar: "لا توجد مشروعات تطابق الفلاتر المحددة", en: "No projects match the selected filters", fr: "Aucun projet ne correspond aux filtres sélectionnés", zh: "没有项目符合所选筛选条件", hi: "चुने गए फ़िल्टर से कोई परियोजना मेल नहीं खाती" },
  "projects.project": { ar: "مشروع", en: "project", fr: "projet", zh: "项目", hi: "परियोजना" },
  "projects.idea": { ar: "فكرة", en: "idea", fr: "idée", zh: "想法", hi: "विचार" },
  "projects.unknown": { ar: "مجهول", en: "Unknown", fr: "Inconnu", zh: "未知", hi: "अज्ञात" },

  // Filters
  "filter.allEconomies": { ar: "جميع أنواع الاقتصاد", en: "All Economy Types", fr: "Tous les types d'économie", zh: "所有经济类型", hi: "सभी अर्थव्यवस्था प्रकार" },
  "filter.allSectors": { ar: "جميع القطاعات", en: "All Sectors", fr: "Tous les secteurs", zh: "所有行业", hi: "सभी क्षेत्र" },
  "filter.allStatuses": { ar: "جميع الحالات", en: "All Statuses", fr: "Tous les statuts", zh: "所有状态", hi: "सभी स्थितियाँ" },

  // Statuses
  "status.idea": { ar: "فكرة", en: "Idea", fr: "Idée", zh: "想法", hi: "विचार" },
  "status.planning": { ar: "تخطيط", en: "Planning", fr: "Planification", zh: "规划", hi: "योजना" },
  "status.development": { ar: "تطوير", en: "Development", fr: "Développement", zh: "开发", hi: "विकास" },
  "status.testing": { ar: "اختبار", en: "Testing", fr: "Test", zh: "测试", hi: "परीक्षण" },
  "status.completed": { ar: "مكتمل", en: "Completed", fr: "Terminé", zh: "已完成", hi: "पूर्ण" },

  // Admin
  "admin.title": { ar: "لوحة تحكم المسؤول", en: "Admin Dashboard", fr: "Tableau de bord administrateur", zh: "管理员仪表板", hi: "प्रशासन डैशबोर्ड" },
  "admin.projects": { ar: "إدارة المشاريع", en: "Manage Projects", fr: "Gérer les projets", zh: "管理项目", hi: "परियोजनाएँ प्रबंधित करें" },
  "admin.users": { ar: "إدارة المستخدمين", en: "Manage Users", fr: "Gérer les utilisateurs", zh: "管理用户", hi: "उपयोगकर्ता प्रबंधित करें" },
  "admin.stats": { ar: "الإحصائيات", en: "Statistics", fr: "Statistiques", zh: "统计", hi: "आँकड़े" },
  "admin.totalProjects": { ar: "إجمالي المشاريع", en: "Total Projects", fr: "Total des projets", zh: "项目总数", hi: "कुल परियोजनाएँ" },
  "admin.totalUsers": { ar: "إجمالي المستخدمين", en: "Total Users", fr: "Total des utilisateurs", zh: "用户总数", hi: "कुल उपयोगकर्ता" },
  "admin.totalComments": { ar: "إجمالي التعليقات", en: "Total Comments", fr: "Total des commentaires", zh: "评论总数", hi: "कुल टिप्पणियाँ" },
  "admin.totalVotes": { ar: "إجمالي التصويتات", en: "Total Votes", fr: "Total des votes", zh: "投票总数", hi: "कुल वोट" },
  "admin.deleteConfirm": { ar: "هل أنت متأكد من حذف هذا المشروع؟ لا يمكن التراجع عن هذا الإجراء.", en: "Are you sure you want to delete this project? This action cannot be undone.", fr: "Êtes-vous sûr de vouloir supprimer ce projet ? Cette action est irréversible.", zh: "你确定要删除此项目吗？此操作无法撤销。", hi: "क्या आप वाकई इस परियोजना को हटाना चाहते हैं? यह कार्रवाई वापस नहीं की जा सकती।" },
  "admin.deleteTitle": { ar: "تأكيد الحذف", en: "Confirm Deletion", fr: "Confirmer la suppression", zh: "确认删除", hi: "हटाने की पुष्टि करें" },
  "admin.noAccess": { ar: "ليس لديك صلاحية الوصول", en: "Access Denied", fr: "Accès refusé", zh: "拒绝访问", hi: "पहुँच अस्वीकृत" },
  "admin.noAccessDesc": { ar: "هذه الصفحة متاحة فقط للمسؤولين", en: "This page is only available to administrators", fr: "Cette page est réservée aux administrateurs", zh: "此页面仅供管理员访问", hi: "यह पृष्ठ केवल प्रशासकों के लिए उपलब्ध है" },

  // Common
  "common.delete": { ar: "حذف", en: "Delete", fr: "Supprimer", zh: "删除", hi: "हटाएँ" },
  "common.edit": { ar: "تعديل", en: "Edit", fr: "Modifier", zh: "编辑", hi: "संपादित करें" },
  "common.save": { ar: "حفظ", en: "Save", fr: "Enregistrer", zh: "保存", hi: "सहेजें" },
  "common.cancel": { ar: "إلغاء", en: "Cancel", fr: "Annuler", zh: "取消", hi: "रद्द करें" },
  "common.loading": { ar: "جاري التحميل...", en: "Loading...", fr: "Chargement...", zh: "正在加载...", hi: "लोड हो रहा है..." },
  "common.noData": { ar: "لا توجد بيانات", en: "No data available", fr: "Aucune donnée disponible", zh: "暂无数据", hi: "कोई डेटा उपलब्ध नहीं" },
  "common.view": { ar: "عرض", en: "View", fr: "Voir", zh: "查看", hi: "देखें" },
  "common.search": { ar: "بحث", en: "Search", fr: "Recherche", zh: "搜索", hi: "खोजें" },

  // Footer
  "footer.title": { ar: "منصة الابتكار للبحث والتطوير", en: "Innovation Platform for R&D", fr: "Plateforme d'innovation pour la R&D", zh: "研发创新平台", hi: "अनुसंधान एवं विकास के लिए नवाचार मंच" },
  "footer.desc": { ar: "منصة متكاملة للبحث والتطوير والتطبيقات التكنولوجية في المجالات المختلفة تحت مظلة الاقتصاد المجتمعي، التشاركي، والمعرفي.", en: "An integrated platform for R&D and technology applications across various fields under community, collaborative, and knowledge economies.", fr: "Une plateforme intégrée pour la R&D et les applications technologiques dans divers domaines, au sein des économies communautaire, collaborative et de la connaissance.", zh: "一个面向多个领域的研发与技术应用综合平台，涵盖社区经济、协作经济和知识经济。", hi: "समुदाय, सहयोगी और ज्ञान अर्थव्यवस्थाओं के अंतर्गत विभिन्न क्षेत्रों में अनुसंधान एवं विकास और तकनीकी अनुप्रयोगों के लिए एकीकृत मंच।" },
  "footer.quickLinks": { ar: "روابط سريعة", en: "Quick Links", fr: "Liens rapides", zh: "快速链接", hi: "त्वरित लिंक" },
  "footer.economySections": { ar: "أقسام الاقتصاد", en: "Economy Sections", fr: "Sections de l'économie", zh: "经济板块", hi: "अर्थव्यवस्था अनुभाग" },
  "footer.copyright": { ar: "منصة الابتكار للبحث والتطوير التكنولوجي. جميع الحقوق محفوظة.", en: "Innovation Platform for R&D. All rights reserved.", fr: "Plateforme d'innovation pour la R&D. Tous droits réservés.", zh: "研发创新平台。保留所有权利。", hi: "अनुसंधान एवं विकास के लिए नवाचार मंच। सर्वाधिकार सुरक्षित।" },

  // Search
  "search.title": { ar: "البحث المتقدم", en: "Advanced Search", fr: "Recherche avancée", zh: "高级搜索", hi: "उन्नत खोज" },
  "search.filters": { ar: "فلاتر البحث", en: "Search Filters", fr: "Filtres de recherche", zh: "搜索筛选", hi: "खोज फ़िल्टर" },
  "search.placeholder": { ar: "ابحث عن مشروع...", en: "Search for a project...", fr: "Rechercher un projet...", zh: "搜索项目...", hi: "किसी परियोजना की खोज करें..." },
  "search.results": { ar: "نتائج البحث", en: "Search Results", fr: "Résultats de recherche", zh: "搜索结果", hi: "खोज परिणाम" },
  "search.result": { ar: "نتيجة", en: "result", fr: "résultat", zh: "结果", hi: "परिणाम" },
  "search.noResults": { ar: "لا توجد نتائج تطابق معايير البحث", en: "No results match the search criteria", fr: "Aucun résultat ne correspond aux critères de recherche", zh: "没有结果符合搜索条件", hi: "खोज मानदंड से कोई परिणाम मेल नहीं खाता" },
  "search.hint": { ar: "استخدم الفلاتر أعلاه للبحث في قاعدة بيانات المشاريع والأفكار المبتكرة.", en: "Use the filters above to search the database of innovative projects and ideas.", fr: "Utilisez les filtres ci-dessus pour rechercher dans la base de données des projets et idées innovants.", zh: "使用上方筛选条件搜索创新项目和想法数据库。", hi: "नवाचारी परियोजनाओं और विचारों के डेटाबेस में खोजने के लिए ऊपर दिए गए फ़िल्टर का उपयोग करें।" },
  "search.clearAll": { ar: "مسح الكل", en: "Clear All", fr: "Tout effacer", zh: "全部清除", hi: "सब साफ़ करें" },

  // Leaderboard
  "leaderboard.title": { ar: "لوحة المتصدرين", en: "Leaderboard", fr: "Classement", zh: "排行榜", hi: "लीडरबोर्ड" },
  "leaderboard.subtitle": { ar: "ترتيب أكثر الأعضاء مساهمة في المنصة", en: "Ranking of the most active contributors", fr: "Classement des contributeurs les plus actifs", zh: "最活跃贡献者排名", hi: "सबसे सक्रिय योगदानकर्ताओं की रैंकिंग" },
  "leaderboard.points": { ar: "نقطة", en: "points", fr: "points", zh: "积分", hi: "अंक" },
  "leaderboard.project": { ar: "مشروع", en: "project", fr: "projet", zh: "项目", hi: "परियोजना" },
  "leaderboard.vote": { ar: "تصويت", en: "vote", fr: "vote", zh: "投票", hi: "वोट" },

  // About
  "about.title": { ar: "حول المنصة", en: "About the Platform", fr: "À propos de la plateforme", zh: "关于平台", hi: "मंच के बारे में" },
  "about.vision": { ar: "رؤيتنا", en: "Our Vision", fr: "Notre vision", zh: "我们的愿景", hi: "हमारी दृष्टि" },
  "about.visionDesc": { ar: "نسعى لأن نكون المنصة الرائدة في مجال الابتكار والبحث والتطوير التكنولوجي في المنطقة العربية، حيث نجمع بين الباحثين والمبتكرين والمطورين لخلق حلول تقنية مبتكرة تخدم المجتمع وتحقق التنمية المستدامة.", en: "We strive to be the leading platform in innovation, R&D in the Arab region, bringing together researchers, innovators and developers to create innovative solutions that serve society and achieve sustainable development.", fr: "Nous aspirons à être la plateforme leader de l'innovation et de la R&D dans la région arabe, en réunissant chercheurs, innovateurs et développeurs pour créer des solutions innovantes au service de la société et du développement durable.", zh: "我们致力于成为阿拉伯地区创新与研发领域的领先平台，汇聚研究人员、创新者和开发者，创造服务社会并实现可持续发展的创新解决方案。", hi: "हम अरब क्षेत्र में नवाचार और अनुसंधान एवं विकास का अग्रणी मंच बनने का प्रयास करते हैं, जहाँ शोधकर्ता, नवप्रवर्तक और डेवलपर समाज की सेवा और सतत विकास के लिए समाधान बनाते हैं।" },
  "about.mission": { ar: "مهمتنا", en: "Our Mission", fr: "Notre mission", zh: "我们的使命", hi: "हमारा मिशन" },
  "about.missionDesc": { ar: "توفير بيئة تفاعلية متكاملة تدعم الابتكار والإبداع في مختلف المجالات التقنية، وتسهل التعاون بين مختلف الأطراف المهتمة بالتطوير التكنولوجي لخدمة احتياجات المجتمع.", en: "Providing a comprehensive interactive environment that supports innovation and creativity across various technical fields, facilitating collaboration between all parties interested in technological development to serve community needs.", fr: "Fournir un environnement interactif complet qui soutient l'innovation et la créativité dans divers domaines techniques, et facilite la collaboration entre toutes les parties intéressées par le développement technologique au service des besoins communautaires.", zh: "提供一个综合互动环境，支持各技术领域的创新与创造力，并促进关注技术发展的各方协作，以服务社区需求。", hi: "विभिन्न तकनीकी क्षेत्रों में नवाचार और रचनात्मकता का समर्थन करने वाला व्यापक इंटरैक्टिव वातावरण प्रदान करना और समुदाय की आवश्यकताओं की सेवा के लिए तकनीकी विकास में रुचि रखने वाले सभी पक्षों के बीच सहयोग को आसान बनाना।" },
  "about.goals": { ar: "أهدافنا", en: "Our Goals", fr: "Nos objectifs", zh: "我们的目标", hi: "हमारे लक्ष्य" },
  "about.goal1.title": { ar: "الاقتصاد المجتمعي", en: "Community Economy", fr: "Économie communautaire", zh: "社区经济", hi: "समुदाय अर्थव्यवस्था" },
  "about.goal1.desc": { ar: "تطوير حلول تقنية تخدم احتياجات المجتمع الأساسية وتحسن جودة الحياة.", en: "Developing technical solutions that serve basic community needs and improve quality of life.", fr: "Développer des solutions techniques répondant aux besoins fondamentaux de la communauté et améliorant la qualité de vie.", zh: "开发服务社区基本需求并提升生活质量的技术解决方案。", hi: "ऐसे तकनीकी समाधान विकसित करना जो समुदाय की मूल आवश्यकताओं की सेवा करें और जीवन गुणवत्ता सुधारें।" },
  "about.goal2.title": { ar: "الاقتصاد التشاركي", en: "Collaborative Economy", fr: "Économie collaborative", zh: "协作经济", hi: "सहयोगी अर्थव्यवस्था" },
  "about.goal2.desc": { ar: "تعزيز التعاون وتبادل الموارد والمعرفة بين مختلف الأطراف.", en: "Enhancing collaboration and exchanging resources and knowledge between different parties.", fr: "Renforcer la collaboration et l'échange de ressources et de connaissances entre les différentes parties.", zh: "加强不同各方之间的协作以及资源和知识交流。", hi: "विभिन्न पक्षों के बीच सहयोग, संसाधन और ज्ञान के आदान-प्रदान को बढ़ाना।" },
  "about.goal3.title": { ar: "الاقتصاد المعرفي", en: "Knowledge Economy", fr: "Économie de la connaissance", zh: "知识经济", hi: "ज्ञान अर्थव्यवस्था" },
  "about.goal3.desc": { ar: "استثمار المعرفة والبيانات كمحرك أساسي للنمو والتنمية.", en: "Investing knowledge and data as a key driver for growth and development.", fr: "Valoriser la connaissance et les données comme moteur clé de croissance et de développement.", zh: "将知识和数据作为增长与发展的关键驱动力进行投入。", hi: "वृद्धि और विकास के प्रमुख चालक के रूप में ज्ञान और डेटा में निवेश करना।" },
  "about.goal4.title": { ar: "التنمية المستدامة", en: "Sustainable Development", fr: "Sustainable Development", zh: "可持续发展", hi: "सतत विकास" },
  "about.goal4.desc": { ar: "ضمان استدامة الحلول التقنية وتوافقها مع البيئة والمجتمع.", en: "Ensuring sustainability of technical solutions and their compatibility with the environment and society.", fr: "Garantir la durabilité des solutions techniques et leur compatibilité avec l'environnement et la société.", zh: "确保技术解决方案的可持续性及其与环境和社会的兼容性。", hi: "तकनीकी समाधानों की स्थिरता और पर्यावरण व समाज के साथ उनकी अनुकूलता सुनिश्चित करना।" },

  // Contact
  "contact.title": { ar: "اتصل بنا", en: "Contact Us", fr: "Contactez-nous", zh: "联系我们", hi: "हमसे संपर्क करें" },
  "contact.email": { ar: "البريد الإلكتروني", en: "Email", fr: "E-mail", zh: "电子邮件", hi: "ईमेल" },
  "contact.phone": { ar: "الهاتف", en: "Phone", fr: "Téléphone", zh: "电话", hi: "फ़ोन" },
  "contact.address": { ar: "العنوان", en: "Address", fr: "Adresse", zh: "地址", hi: "पता" },
  "contact.addressValue": { ar: "القاهرة، جمهورية مصر العربية", en: "Cairo, Egypt", fr: "Le Caire, Égypte", zh: "埃及开罗", hi: "काहिरा, मिस्र" },
  "contact.name": { ar: "الاسم", en: "Name", fr: "Nom", zh: "姓名", hi: "नाम" },
  "contact.subject": { ar: "الموضوع", en: "Subject", fr: "Sujet", zh: "主题", hi: "विषय" },
  "contact.message": { ar: "الرسالة", en: "Message", fr: "Message", zh: "消息", hi: "संदेश" },
  "contact.send": { ar: "إرسال الرسالة", en: "Send Message", fr: "Envoyer le message", zh: "发送消息", hi: "संदेश भेजें" },
  "contact.success": { ar: "تم إرسال الرسالة بنجاح", en: "Message sent successfully", fr: "Message envoyé avec succès", zh: "消息已成功发送", hi: "संदेश सफलतापूर्वक भेजा गया" },
  "contact.successDesc": { ar: "سنتواصل معك قريباً", en: "We'll get back to you soon", fr: "Nous vous répondrons bientôt", zh: "我们会尽快与你联系", hi: "हम जल्द ही आपसे संपर्क करेंगे" },

  // Challenges
  "challenges.title": { ar: "تحديات الابتكار", en: "Innovation Challenges", fr: "Défis d'innovation", zh: "创新挑战", hi: "नवाचार चुनौतियाँ" },
  "challenges.badge": { ar: "التحديات والهاكاثونات", en: "Challenges & Hackathons", fr: "Défis et hackathons", zh: "挑战与黑客松", hi: "चुनौतियाँ और हैकाथॉन" },
  "challenges.subtitle": { ar: "شارك في تحديات دورية لحل مشكلات حقيقية وفز بجوائز قيّمة", en: "Participate in periodic challenges to solve real problems and win valuable prizes", fr: "Participez à des défis périodiques pour résoudre de vrais problèmes et gagner des prix de valeur", zh: "参与定期挑战，解决真实问题并赢取有价值的奖品", hi: "वास्तविक समस्याएँ हल करने और मूल्यवान पुरस्कार जीतने के लिए आवधिक चुनौतियों में भाग लें" },
  "challenges.all": { ar: "الكل", en: "All", fr: "Tous", zh: "全部", hi: "सभी" },
  "challenges.upcoming": { ar: "قادمة", en: "Upcoming", fr: "À venir", zh: "即将开始", hi: "आगामी" },
  "challenges.active": { ar: "نشطة", en: "Active", fr: "Actif", zh: "活跃", hi: "सक्रिय" },
  "challenges.completed": { ar: "منتهية", en: "Completed", fr: "Terminé", zh: "已完成", hi: "पूर्ण" },
  "challenges.statusUpcoming": { ar: "قادم", en: "Upcoming", fr: "À venir", zh: "即将开始", hi: "आगामी" },
  "challenges.statusActive": { ar: "نشط", en: "Active", fr: "Actif", zh: "活跃", hi: "सक्रिय" },
  "challenges.statusCompleted": { ar: "منتهي", en: "Completed", fr: "Terminé", zh: "已完成", hi: "पूर्ण" },
  "challenges.participant": { ar: "مشارك", en: "participant", fr: "participant", zh: "参与者", hi: "प्रतिभागी" },
  "challenges.join": { ar: "انضم للتحدي", en: "Join Challenge", fr: "Rejoindre le défi", zh: "加入挑战", hi: "चुनौती में शामिल हों" },
  "challenges.leave": { ar: "إلغاء الانضمام", en: "Leave Challenge", fr: "Quitter le défi", zh: "退出挑战", hi: "चुनौती छोड़ें" },
  "challenges.ended": { ar: "انتهى التحدي", en: "Challenge Ended", fr: "Défi terminé", zh: "挑战已结束", hi: "चुनौती समाप्त" },
  "challenges.loginRequired": { ar: "تسجيل الدخول مطلوب", en: "Login required", fr: "Connexion requise", zh: "需要登录", hi: "लॉगिन आवश्यक है" },
  "challenges.joined": { ar: "تم الانضمام للتحدي بنجاح ✓", en: "Successfully joined the challenge ✓", fr: "Inscription au défi réussie ✓", zh: "已成功加入挑战 ✓", hi: "चुनौती में सफलतापूर्वक शामिल हुए ✓" },
  "challenges.left": { ar: "تم إلغاء الانضمام", en: "Left the challenge", fr: "Vous avez quitté le défi", zh: "已退出挑战", hi: "चुनौती छोड़ दी" },
  "challenges.noChallenges": { ar: "لا توجد تحديات حالياً", en: "No challenges available", fr: "Aucun défi disponible", zh: "暂无挑战", hi: "कोई चुनौती उपलब्ध नहीं" },
  "challenges.stayTuned": { ar: "ترقب التحديات القادمة!", en: "Stay tuned for upcoming challenges!", fr: "Restez à l'écoute des prochains défis !", zh: "敬请关注即将到来的挑战！", hi: "आगामी चुनौतियों के लिए जुड़े रहें!" },

  // Analytics
  "analytics.title": { ar: "التحليلات والإحصائيات", en: "Analytics & Statistics", fr: "Analytique et statistiques", zh: "分析与统计", hi: "विश्लेषण और आँकड़े" },
  "analytics.subtitle": { ar: "نظرة شاملة على أداء المنصة والقطاعات المختلفة", en: "Comprehensive overview of platform performance and sectors", fr: "Vue d'ensemble complète des performances de la plateforme et des secteurs", zh: "平台绩效和各行业的综合概览", hi: "मंच के प्रदर्शन और क्षेत्रों का व्यापक अवलोकन" },
  "analytics.overview": { ar: "نظرة عامة", en: "Overview", fr: "Vue d'ensemble", zh: "概览", hi: "अवलोकन" },
  "analytics.sectors": { ar: "تحليل القطاعات", en: "Sector Analysis", fr: "Analyse sectorielle", zh: "行业分析", hi: "क्षेत्र विश्लेषण" },
  "analytics.geo": { ar: "التوزيع الجغرافي", en: "Geographic Distribution", fr: "Répartition géographique", zh: "地理分布", hi: "भौगोलिक वितरण" },
  "analytics.totalProjects": { ar: "إجمالي المشاريع", en: "Total Projects", fr: "Total des projets", zh: "项目总数", hi: "कुल परियोजनाएँ" },
  "analytics.totalIdeas": { ar: "إجمالي الأفكار", en: "Total Ideas", fr: "Total des idées", zh: "想法总数", hi: "कुल विचार" },
  "analytics.growthRate": { ar: "معدل النمو", en: "Growth Rate", fr: "Taux de croissance", zh: "增长率", hi: "वृद्धि दर" },
  "analytics.activeUsers": { ar: "المستخدمين النشطين", en: "Active Users", fr: "Utilisateurs actifs", zh: "活跃用户", hi: "सक्रिय उपयोगकर्ता" },
  "analytics.monthlyActivity": { ar: "النشاط الشهري", en: "Monthly Activity", fr: "Activité mensuelle", zh: "月度活动", hi: "मासिक गतिविधि" },
  "analytics.byEconomy": { ar: "توزيع المشاريع حسب الاقتصاد", en: "Projects by Economy Type", fr: "Projets par type d'économie", zh: "按经济类型划分的项目", hi: "अर्थव्यवस्था प्रकार के अनुसार परियोजनाएँ" },
  "analytics.byStatus": { ar: "توزيع المشاريع حسب الحالة", en: "Projects by Status", fr: "Projets par statut", zh: "按状态划分的项目", hi: "स्थिति के अनुसार परियोजनाएँ" },
  "analytics.bySector": { ar: "المشاريع والأفكار حسب القطاع", en: "Projects & Ideas by Sector", fr: "Projets et idées par secteur", zh: "按行业划分的项目与想法", hi: "क्षेत्र के अनुसार परियोजनाएँ और विचार" },
  "analytics.sectorPerformance": { ar: "مؤشر أداء القطاعات", en: "Sector Performance Index", fr: "Indice de performance des secteurs", zh: "行业绩效指数", hi: "क्षेत्र प्रदर्शन सूचकांक" },
  "analytics.regionDetails": { ar: "تفاصيل المناطق", en: "Region Details", fr: "Détails des régions", zh: "地区详情", hi: "क्षेत्र विवरण" },
  "analytics.region": { ar: "المنطقة", en: "Region", fr: "Région", zh: "地区", hi: "क्षेत्र" },
  "analytics.projectsCount": { ar: "المشاريع", en: "Projects", fr: "Projets", zh: "项目", hi: "परियोजनाएँ" },
  "analytics.percentage": { ar: "النسبة", en: "Percentage", fr: "Pourcentage", zh: "百分比", hi: "प्रतिशत" },
  "analytics.distribution": { ar: "التوزيع", en: "Distribution", fr: "Répartition", zh: "分布", hi: "वितरण" },

  // Bottom nav
  "bottomNav.home": { ar: "الرئيسية", en: "Home", fr: "Accueil", zh: "首页", hi: "होम" },
  "bottomNav.projects": { ar: "المشروعات", en: "Projects", fr: "Projets", zh: "项目", hi: "परियोजनाएँ" },
  "bottomNav.search": { ar: "البحث", en: "Search", fr: "Recherche", zh: "搜索", hi: "खोजें" },
  "bottomNav.messages": { ar: "الرسائل", en: "Messages", fr: "Messages", zh: "消息", hi: "संदेश" },
  "bottomNav.account": { ar: "حسابي", en: "My Account", fr: "Mon compte", zh: "我的账户", hi: "मेरा खाता" },

  // Add project form
  "form.projectTitle": { ar: "عنوان المشروع", en: "Project Title", fr: "Titre du projet", zh: "项目标题", hi: "परियोजना शीर्षक" },
  "form.description": { ar: "الوصف", en: "Description", fr: "Description", zh: "描述", hi: "विवरण" },
  "form.economyType": { ar: "نوع الاقتصاد", en: "Economy Type", fr: "Type d'économie", zh: "经济类型", hi: "अर्थव्यवस्था प्रकार" },
  "form.sector": { ar: "القطاع", en: "Sector", fr: "Secteur", zh: "行业", hi: "क्षेत्र" },
  "form.status": { ar: "الحالة", en: "Status", fr: "Statut", zh: "状态", hi: "स्थिति" },
  "form.country": { ar: "الدولة", en: "Country", fr: "Pays", zh: "国家", hi: "देश" },
  "form.region": { ar: "المنطقة", en: "Region", fr: "Région", zh: "地区", hi: "क्षेत्र" },
  "form.choose": { ar: "اختر...", en: "Choose...", fr: "Choisir...", zh: "选择...", hi: "चुनें..." },
  "form.chooseRegion": { ar: "اختر المنطقة...", en: "Choose region...", fr: "Choisir une région...", zh: "选择地区...", hi: "क्षेत्र चुनें..." },
  "form.attachments": { ar: "المرفقات (حتى 5 ملفات)", en: "Attachments (up to 5 files)", fr: "Pièces jointes (jusqu'à 5 fichiers)", zh: "附件（最多 5 个文件）", hi: "संलग्नक (अधिकतम 5 फ़ाइलें)" },
  "form.uploadHint": { ar: "اضغط لرفع ملفات أو صور", en: "Click to upload files or images", fr: "Cliquez pour téléverser des fichiers ou des images", zh: "点击上传文件或图片", hi: "फ़ाइलें या चित्र अपलोड करने के लिए क्लिक करें" },
  "form.addProject": { ar: "إضافة المشروع", en: "Add Project", fr: "Ajouter un projet", zh: "添加项目", hi: "परियोजना जोड़ें" },
  "form.adding": { ar: "جارٍ الإضافة...", en: "Adding...", fr: "Ajout...", zh: "正在添加...", hi: "जोड़ा जा रहा है..." },
  "form.newProject": { ar: "إضافة مشروع جديد", en: "Add New Project", fr: "Ajouter un nouveau projet", zh: "添加新项目", hi: "नई परियोजना जोड़ें" },
  "form.required": { ar: "يرجى ملء جميع الحقول المطلوبة", en: "Please fill all required fields", fr: "Veuillez remplir tous les champs obligatoires", zh: "请填写所有必填字段", hi: "कृपया सभी आवश्यक फ़ील्ड भरें" },
  "form.success": { ar: "تمت إضافة المشروع بنجاح", en: "Project added successfully", fr: "Projet ajouté avec succès", zh: "项目添加成功", hi: "परियोजना सफलतापूर्वक जोड़ी गई" },
  "form.error": { ar: "فشل في إضافة المشروع", en: "Failed to add project", fr: "Échec de l'ajout du projet", zh: "添加项目失败", hi: "परियोजना जोड़ने में विफल" },
  "form.enterTitle": { ar: "أدخل عنوان المشروع", en: "Enter project title", fr: "Saisir le titre du projet", zh: "输入项目标题", hi: "परियोजना शीर्षक दर्ज करें" },
  "form.enterDesc": { ar: "وصف مختصر للمشروع أو الفكرة", en: "Brief description of the project or idea", fr: "Brève description du projet ou de l'idée", zh: "项目或想法的简要描述", hi: "परियोजना या विचार का संक्षिप्त विवरण" },

  // Sector action pages
  "sectorAction.research": { ar: "الابتكار والبحث العلمي", en: "Innovation & Scientific Research", fr: "Innovation et recherche scientifique", zh: "创新与科学研究", hi: "नवाचार और वैज्ञानिक अनुसंधान" },
  "sectorAction.research.desc": { ar: "استعرض أحدث الأبحاث والابتكارات في هذا القطاع", en: "Explore the latest research and innovations in this sector", fr: "Explorer les dernières recherches et innovations dans ce secteur", zh: "探索该行业的最新研究和创新", hi: "इस क्षेत्र में नवीनतम शोध और नवाचार देखें" },
  "sectorAction.projects": { ar: "المشروعات المطروحة", en: "Listed Projects", fr: "Projets publiés", zh: "已发布项目", hi: "सूचीबद्ध परियोजनाएँ" },
  "sectorAction.projects.desc": { ar: "تصفح المشروعات القائمة وشارك فيها", en: "Browse existing projects and participate", fr: "Parcourir les projets existants et participer", zh: "浏览现有项目并参与", hi: "मौजूदा परियोजनाएँ देखें और भाग लें" },
  "sectorAction.addIdea": { ar: "اضف فكرتك", en: "Add Your Idea", fr: "Ajouter votre idée", zh: "添加你的想法", hi: "अपना विचार जोड़ें" },
  "sectorAction.addIdea.desc": { ar: "شارك فكرتك المبتكرة مع المجتمع", en: "Share your innovative idea with the community", fr: "Partagez votre idée innovante avec la communauté", zh: "与社区分享你的创新想法", hi: "अपना नवाचारी विचार समुदाय के साथ साझा करें" },
  "sectorAction.addProject": { ar: "اضف مشروعك", en: "Add Your Project", fr: "Ajouter votre projet", zh: "添加你的项目", hi: "अपनी परियोजना जोड़ें" },
  "sectorAction.addProject.desc": { ar: "أضف مشروعك للمنصة واحصل على الدعم", en: "Add your project to the platform and get support", fr: "Ajoutez votre projet à la plateforme et obtenez du soutien", zh: "将你的项目添加到平台并获得支持", hi: "अपनी परियोजना मंच पर जोड़ें और समर्थन प्राप्त करें" },
  "sectorAction.opportunities": { ar: "فرص للمشاركة", en: "Participation Opportunities", fr: "Opportunités de participation", zh: "参与机会", hi: "भागीदारी के अवसर" },
  "sectorAction.opportunities.desc": { ar: "اكتشف فرص التعاون والشراكة المتاحة", en: "Discover available collaboration and partnership opportunities", fr: "Découvrez les opportunités de collaboration et de partenariat disponibles", zh: "发现可用的协作与合作机会", hi: "उपलब्ध सहयोग और साझेदारी अवसर खोजें" },
  "sectorAction.noItems": { ar: "لا توجد عناصر حالياً في هذا القسم", en: "No items currently in this section", fr: "Aucun élément actuellement dans cette section", zh: "此栏目目前没有内容", hi: "इस अनुभाग में फिलहाल कोई आइटम नहीं है" },
  "sectorAction.addFirst": { ar: "كن أول من يضيف!", en: "Be the first to add!", fr: "Soyez le premier à ajouter !", zh: "成为第一个添加的人！", hi: "सबसे पहले जोड़ें!" },
  "sectorAction.backToSector": { ar: "العودة للقطاع", en: "Back to Sector", fr: "Retour au secteur", zh: "返回行业", hi: "क्षेत्र पर वापस जाएँ" },

  // Country names
  "country.egypt": { ar: "مصر", en: "Egypt", fr: "Égypte", zh: "埃及", hi: "मिस्र" },
  "country.saudi": { ar: "السعودية", en: "Saudi Arabia", fr: "Arabie saoudite", zh: "沙特阿拉伯", hi: "सऊदी अरब" },
  "country.uae": { ar: "الإمارات", en: "UAE", fr: "Émirats arabes unis", zh: "阿联酋", hi: "संयुक्त अरब अमीरात" },
  "country.jordan": { ar: "الأردن", en: "Jordan", fr: "Jordanie", zh: "约旦", hi: "जॉर्डन" },

  // Sector page
  "sectorPage.notFound": { ar: "القطاع غير موجود", en: "Sector not found", fr: "Secteur introuvable", zh: "未找到行业", hi: "क्षेत्र नहीं मिला" },
  "sectorPage.backHome": { ar: "العودة للرئيسية", en: "Back to Home", fr: "Retour à l'accueil", zh: "返回首页", hi: "होम पर वापस जाएँ" },
  "sectorPage.discussion": { ar: "غرفة النقاش", en: "Discussion Room", fr: "Salon de discussion", zh: "讨论室", hi: "चर्चा कक्ष" },
  "sectorPage.discussionDesc": { ar: "انضم إلى المناقشات وشارك أفكارك مع المجتمع", en: "Join discussions and share your ideas with the community", fr: "Rejoignez les discussions et partagez vos idées avec la communauté", zh: "加入讨论并与社区分享你的想法", hi: "चर्चाओं में शामिल हों और अपने विचार समुदाय के साथ साझा करें" },
  "sectorPage.ideas": { ar: "الأفكار والمقترحات", en: "Ideas & Proposals", fr: "Idées et propositions", zh: "想法与提案", hi: "विचार और प्रस्ताव" },
  "sectorPage.ideasCount": { ar: "فكرة مطروحة في هذا القطاع", en: "ideas proposed in this sector", fr: "idées proposées dans ce secteur", zh: "该行业提出的想法", hi: "इस क्षेत्र में प्रस्तावित विचार" },

  // Profile & reputation
  "profile.title": { ar: "الملف الشخصي", en: "Profile", fr: "Profil", zh: "个人资料", hi: "प्रोफ़ाइल" },
  "profile.badges": { ar: "الشارات والإنجازات", en: "Badges & Achievements", fr: "Badges et réalisations", zh: "徽章与成就", hi: "बैज और उपलब्धियाँ" },
  "profile.reputation": { ar: "السمعة والنقاط", en: "Reputation & Points", fr: "Réputation et points", zh: "声誉与积分", hi: "प्रतिष्ठा और अंक" },
  "profile.portfolio": { ar: "المحفظة", en: "Portfolio", fr: "Portfolio", zh: "作品集", hi: "पोर्टफोलियो" },
  "profile.editProfile": { ar: "تعديل الملف الشخصي", en: "Edit Profile", fr: "Modifier le profil", zh: "编辑个人资料", hi: "प्रोफ़ाइल संपादित करें" },
  "profile.level": { ar: "المستوى", en: "Level", fr: "Niveau", zh: "等级", hi: "स्तर" },
  "profile.nextLevel": { ar: "المستوى التالي", en: "Next Level", fr: "Niveau suivant", zh: "下一级", hi: "अगला स्तर" },

  // Smart search
  "smartSearch.title": { ar: "البحث الذكي", en: "Smart Search", fr: "Recherche intelligente", zh: "智能搜索", hi: "स्मार्ट खोज" },
  "smartSearch.subtitle": { ar: "بحث ذكي بالذكاء الاصطناعي", en: "AI-Powered Smart Search", fr: "Recherche intelligente assistée par IA", zh: "AI 驱动的智能搜索", hi: "AI-संचालित स्मार्ट खोज" },
  "smartSearch.similar": { ar: "مشاريع مشابهة", en: "Similar Projects", fr: "Projets similaires", zh: "相似项目", hi: "समान परियोजनाएँ" },
  "smartSearch.users": { ar: "مبتكرون بنفس الاهتمامات", en: "Innovators with Similar Interests", fr: "Innovateurs aux intérêts similaires", zh: "兴趣相似的创新者", hi: "समान रुचियों वाले नवप्रवर्तक" },

  // Nav additions
  "nav.smartSearch": { ar: "بحث ذكي", en: "Smart Search", fr: "Recherche intelligente", zh: "智能搜索", hi: "स्मार्ट खोज" },
  "nav.profile": { ar: "ملفي الشخصي", en: "My Profile", fr: "Mon profil", zh: "我的个人资料", hi: "मेरी प्रोफ़ाइल" },
  "nav.mentorship": { ar: "الإرشاد", en: "Mentorship", fr: "Mentorat", zh: "指导", hi: "मार्गदर्शन" },
  "nav.marketplace": { ar: "سوق الخدمات", en: "Marketplace", fr: "Marché", zh: "服务市场", hi: "बाज़ार" },

  // Mentorship
  "mentorship.title": { ar: "نظام الإرشاد والتوجيه", en: "Mentorship System", fr: "Système de mentorat", zh: "指导系统", hi: "मार्गदर्शन प्रणाली" },
  "mentorship.subtitle": { ar: "تواصل مع خبراء القطاع", en: "Connect with sector experts", fr: "Connectez-vous avec des experts du secteur", zh: "联系行业专家", hi: "क्षेत्र विशेषज्ञों से जुड़ें" },

  // Marketplace
  "marketplace.title": { ar: "سوق الخدمات والمهارات", en: "Services Marketplace", fr: "Marché des services", zh: "服务市场", hi: "सेवा बाज़ार" },
  "marketplace.subtitle": { ar: "اعرض مهاراتك أو ابحث عن متعاونين", en: "Offer skills or find collaborators", fr: "Proposez vos compétences ou trouvez des collaborateurs", zh: "展示技能或寻找合作者", hi: "कौशल प्रस्तुत करें या सहयोगी खोजें" },

  // Peer review
  "peerReview.title": { ar: "تقييم الخبراء", en: "Peer Review", fr: "Évaluation par les pairs", zh: "同行评审", hi: "सहकर्मी समीक्षा" },
  "peerReview.qualityIndex": { ar: "مؤشر الجودة", en: "Quality Index", fr: "Indice de qualité", zh: "质量指数", hi: "गुणवत्ता सूचकांक" },

  // Level 3 features
  "nav.crowdfunding": { ar: "التمويل الجماعي", en: "Crowdfunding", fr: "Financement participatif", zh: "众筹", hi: "क्राउडफंडिंग" },
  "nav.aiMatching": { ar: "ربط ذكي", en: "AI Matching", fr: "Mise en relation IA", zh: "AI 智能匹配", hi: "AI मिलान" },
  "nav.sectorReports": { ar: "تقارير قطاعية", en: "Sector Reports", fr: "Rapports sectoriels", zh: "行业报告", hi: "क्षेत्रीय रिपोर्ट" },
  "nav.partnerships": { ar: "الشراكات", en: "Partnerships", fr: "Partenariats", zh: "合作伙伴关系", hi: "साझेदारियाँ" },

  "crowdfunding.title": { ar: "التمويل الجماعي", en: "Crowdfunding", fr: "Financement participatif", zh: "众筹", hi: "क्राउडफंडिंग" },
  "crowdfunding.subtitle": { ar: "موّل المشاريع الواعدة", en: "Fund promising projects", fr: "Financez des projets prometteurs", zh: "资助有前景的项目", hi: "आशाजनक परियोजनाओं को वित्त दें" },

  "aiMatching.title": { ar: "التوصيات الذكية", en: "AI Matchmaking", fr: "Mise en relation par IA", zh: "AI 智能撮合", hi: "AI मैचमेकिंग" },
  "aiMatching.subtitle": { ar: "ربط مشاريع بمستثمرين وباحثين", en: "Match projects with investors and researchers", fr: "Mettre en relation les projets avec des investisseurs et chercheurs", zh: "将项目与投资者和研究人员匹配", hi: "परियोजनाओं को निवेशकों और शोधकर्ताओं से मिलाएँ" },

  "sectorReports.title": { ar: "تقارير قطاعية", en: "Sector Reports", fr: "Rapports sectoriels", zh: "行业报告", hi: "क्षेत्रीय रिपोर्ट" },
  "sectorReports.subtitle": { ar: "تقارير AI عن اتجاهات كل قطاع", en: "AI reports on sector trends", fr: "Rapports IA sur les tendances de chaque secteur", zh: "关于各行业趋势的 AI 报告", hi: "क्षेत्रीय रुझानों पर AI रिपोर्ट" },

  "partnerships.title": { ar: "الشراكات المؤسسية", en: "Partnerships", fr: "Partenariats", zh: "合作伙伴关系", hi: "साझेदारियाँ" },
  "partnerships.subtitle": { ar: "شبكة الجامعات والشركات", en: "University and company network", fr: "Réseau d'universités et d'entreprises", zh: "大学和企业网络", hi: "विश्वविद्यालय और कंपनियों का नेटवर्क" },

  // Community page
  "community.title": { ar: "مجتمع المنصة", en: "Platform Community", fr: "Communauté de la plateforme", zh: "平台社区", hi: "प्लेटफ़ॉर्म समुदाय" },
  "community.activeMembers": { ar: "الأعضاء النشطون", en: "Active Members", fr: "Membres actifs", zh: "活跃成员", hi: "सक्रिय सदस्य" },
  "community.discussions": { ar: "المناقشات", en: "Discussions", fr: "Discussions", zh: "讨论", hi: "चर्चाएँ" },
  "community.ideas": { ar: "الأفكار المطروحة", en: "Ideas", fr: "Idées", zh: "想法", hi: "विचार" },
  "community.completedProjects": { ar: "المشاريع المنجزة", en: "Completed Projects", fr: "Projets terminés", zh: "已完成的项目", hi: "पूर्ण परियोजनाएँ" },
  "community.latestDiscussions": { ar: "أحدث المناقشات", en: "Latest Discussions", fr: "Discussions récentes", zh: "最新讨论", hi: "नवीनतम चर्चाएँ" },
  "community.viewAllDiscussions": { ar: "عرض الكل", en: "View All", fr: "Tout voir", zh: "查看全部", hi: "सभी देखें" },
  "community.noDiscussions": { ar: "لا توجد مناقشات", en: "No discussions found", fr: "Aucune discussion", zh: "没有讨论", hi: "कोई चर्चा नहीं" },
  "community.topContributors": { ar: "المساهمون الأكثر نشاطاً", en: "Top Contributors", fr: "Meilleurs contributeurs", zh: "顶级贡献者", hi: "शीर्ष योगदानकर्ता" },
  "community.noTopContributors": { ar: "لا يوجد مساهمون", en: "No contributors yet", fr: "Pas encore de contributeurs", zh: "暂无贡献者", hi: "कोई योगदानकर्ता नहीं" },
  "community.browseRooms": { ar: "تصفح جميع غرف النقاش", en: "Browse Discussion Rooms", fr: "Parcourir les salles de discussion", zh: "浏览讨论室", hi: "चर्चा कक्ष देखें" },
  "community.replies": { ar: "رد", en: "replies", fr: "réponses", zh: "回复", hi: "प्रतिक्रिया" },

  // About page
  "about.title": { ar: "حول منصة الابتكار", en: "About the Innovation Platform", fr: "À propos de la plateforme d'innovation", zh: "关于创新平台", hi: "इनnovation प्लेटफ़ॉर्म के बारे में" },
  "about.visionTitle": { ar: "رؤيتنا", en: "Our Vision", fr: "Notre vision", zh: "我们的愿景", hi: "हमारी दृष्टि" },
  "about.visionDesc": { ar: "نسعى لأن نكون المنصة الرائدة في مجال الابتكار والبحث والتطوير التكنولوجي في المنطقة العربية، حيث نجمع بين الباحثين والمبتكرين والمطورين لخلق حلول تقنية مبتكرة تخدم المجتمع وتحقق التنمية المستدامة.", en: "We aim to be the leading platform for innovation, research and technological development in the Arab region, bringing together researchers, innovators and developers to create innovative technology solutions that serve society and achieve sustainable development.", fr: "Nous visons à être la plateforme de référence en matière d'innovation, de recherche et de développement technologique dans la région arabe, en réunissant chercheurs, innovateurs et développeurs pour créer des solutions technologiques innovantes au service de la société et du développement durable.", zh: "我们致力于成为阿拉伯地区创新、研究和技术开发的领先平台，汇集研究人员、创新者和开发者，创造服务社会并实现可持续发展的创新技术解决方案。", hi: "हम अरब क्षेत्र में नवाचार, अनुसंधान और तकनीकी विकास के लिए अग्रणी मंच बनने का लक्ष्य रखते हैं, जहां शोधकर्ताओं, नवप्रवर्तकों और डेवलपर्स को एक साथ लाकर समाज की सेवा करने और सतत विकास प्राप्त करने के लिए नवाचारी तकनीकी समाधान बनाए जाते हैं।" },
  "about.missionTitle": { ar: "مهمتنا", en: "Our Mission", fr: "Notre mission", zh: "我们的使命", hi: "हमारा मिशन" },
  "about.missionDesc": { ar: "توفير بيئة تفاعلية متكاملة تدعم الابتكار والإبداع في مختلف المجالات التقنية، وتسهل التعاون بين مختلف الأطراف المهتمة بالتطوير التكنولوجي لخدمة احتياجات المجتمع.", en: "Provide an integrated interactive environment that supports innovation and creativity across different technical fields, facilitating collaboration between various parties interested in technological development to serve community needs.", fr: "Fournir un environnement interactif intégré qui soutient l'innovation et la créativité dans différents domaines techniques, facilitant la collaboration entre les différentes parties intéressées par le développement technologique pour répondre aux besoins de la communauté.", zh: "提供一个综合互动环境，支持不同技术领域的创新和创造，促进各方在技术发展方面的合作，以服务社区需求。", hi: "एक एकीकृत इंटरएक्टिव वातावरण प्रदान करना जो विभिन्न तकनीकी क्षेत्रों में नवाचार और रचनात्मकता का समर्थन करता है, और समुदाय की जरूरतों की सेवा के लिए तकनीकी विकास में रुचि रखने वाले विभिन्न पक्षों के बीच सहयोग को सुविधाजनक बनाता है।" },
  "about.goalsTitle": { ar: "أهدافنا", en: "Our Goals", fr: "Nos objectifs", zh: "我们的目标", hi: "हमारे लक्ष्य" },
  "about.goal1.title": { ar: "الاقتصاد المجتمعي", en: "Community Economy", fr: "Économie communautaire", zh: "社区经济", hi: "समुदाय अर्थव्यवस्था" },
  "about.goal1.desc": { ar: "تطوير حلول تقنية تخدم احتياجات المجتمع الأساسية وتحسن جودة الحياة.", en: "Develop technical solutions that serve basic community needs and improve quality of life.", fr: "Développer des solutions techniques répondant aux besoins fondamentaux de la communauté et améliorant la qualité de vie.", zh: "开发技术解决方案，以满足社区基本需求并提高生活质量。", hi: "समुदाय की मूल आवश्यकताओं की सेवा करने और जीवन की गुणवत्ता में सुधार के लिए तकनीकी समाधान विकसित करना।" },
  "about.goal2.title": { ar: "الاقتصاد التشاركي", en: "Collaborative Economy", fr: "Économie collaborative", zh: "协作经济", hi: "सहयोगी अर्थव्यवस्था" },
  "about.goal2.desc": { ar: "تعزيز التعاون وتبادل الموارد والمعرفة بين مختلف الأطراف.", en: "Promote cooperation and the exchange of resources and knowledge between different parties.", fr: "Promouvoir la coopération et l'échange de ressources et de connaissances entre les différentes parties.", zh: "促进不同方之间的合作和资源、知识的交流。", hi: "विभिन्न पक्षों के बीच सहयोग और संसाधनों तथा ज्ञान के आदान-प्रदान को बढ़ावा देना।" },
  "about.goal3.title": { ar: "الاقتصاد المعرفي", en: "Knowledge Economy", fr: "Économie de la connaissance", zh: "知识经济", hi: "ज्ञान अर्थव्यवस्था" },
  "about.goal3.desc": { ar: "استثمار المعرفة والبيانات كمحرك أساسي للنمو والتنمية.", en: "Invest knowledge and data as a fundamental driver for growth and development.", fr: "Investir la connaissance et les données comme moteur fondamental de la croissance et du développement.", zh: "将知识和数据作为增长和发展的基本驱动力进行投资。", hi: "ज्ञान और डेटा को विकास और वृद्धि के मूल चालक के रूप में निवेश करना।" },
  "about.goal4.title": { ar: "التنمية المستدامة", en: "Sustainable Development", fr: "Développement durable", zh: "可持续发展", hi: "सतत विकास" },
  "about.goal4.desc": { ar: "ضمان استدامة الحلول التقنية وتوافقها مع البيئة والمجتمع.", en: "Ensure the sustainability of technical solutions and their alignment with the environment and society.", fr: "Assurer la durabilité des solutions techniques et leur compatibilité avec l'environnement et la société.", zh: "确保技术解决方案的可持续性及其与环境和社会的协调。", hi: "तकनीकी समाधानों की स्थिरता सुनिश्चित करना और उन्हें पर्यावरण और समाज के अनुरूप बनाना।" },

  // Contact page validation errors
  "contact.errors.nameRequired": { ar: "الاسم مطلوب", en: "Name is required", fr: "Le nom est requis", zh: "姓名为必填项", hi: "नाम आवश्यक है" },
  "contact.errors.invalidEmail": { ar: "بريد إلكتروني غير صالح", en: "Invalid email", fr: "E-mail invalide", zh: "无效的电子邮件", hi: "अमान्य ईमेल" },
  "contact.errors.subjectRequired": { ar: "الموضوع مطلوب", en: "Subject is required", fr: "Le sujet est requis", zh: "主题为必填项", hi: "विषय आवश्यक है" },
  "contact.errors.messageMin": { ar: "الرسالة يجب أن تكون 10 أحرف على الأقل", en: "Message must be at least 10 characters", fr: "Le message doit comporter au moins 10 caractères", zh: "消息至少应有 10 个字符", hi: "संदेश में कम से कम 10 अक्षर होने चाहिए" },

  // Investor dashboard
  "investor.badge": { ar: "لوحة المستثمرين", en: "Investors Board", fr: "Tableau des investisseurs", zh: "投资者板", hi: "निवेशक बोर्ड" },
  "investor.title": { ar: "مؤشرات الاستثمار", en: "Investment Indicators", fr: "Indicateurs d'investissement", zh: "投资指标", hi: "निवेश सूचकांक" },
  "investor.subtitle": { ar: "نظرة شاملة على فرص الاستثمار في المنصة", en: "Comprehensive overview of investment opportunities on the platform", fr: "Vue d'ensemble des opportunités d'investissement sur la plateforme", zh: "平台投资机会的综合概览", hi: "मंच पर निवेश अवसरों का व्यापक अवलोकन" },
  "investor.kpi.total": { ar: "إجمالي الفرص", en: "Total Opportunities", fr: "Total des opportunités", zh: "总机会", hi: "कुल अवसर" },
  "investor.kpi.active": { ar: "فرص نشطة", en: "Active Opportunities", fr: "Opportunités actives", zh: "活跃机会", hi: "सक्रिय अवसर" },
  "investor.kpi.completed": { ar: "مكتملة", en: "Completed", fr: "Terminées", zh: "已完成", hi: "पूर्ण" },
  "investor.kpi.successRate": { ar: "معدل النجاح", en: "Success Rate", fr: "Taux de réussite", zh: "成功率", hi: "सफलता दर" },
  "investor.sectorDistribution": { ar: "توزيع الفرص حسب القطاع", en: "Opportunities by Sector", fr: "Opportunités par secteur", zh: "按行业划分的机会", hi: "क्षेत्र के अनुसार अवसर" },
  "investor.economyDistribution": { ar: "الفرص حسب نوع الاقتصاد", en: "Opportunities by Economy Type", fr: "Opportunités par type d'économie", zh: "按经济类型划分的机会", hi: "अर्थव्यवस्था प्रकार के अनुसार अवसर" },
  "investor.trend": { ar: "اتجاه فرص الاستثمار", en: "Investment Trend", fr: "Tendance des investissements", zh: "投资趋势", hi: "निवेश प्रवृत्ति" },
  "investor.topOpportunities": { ar: "أبرز فرص الاستثمار", en: "Top Investment Opportunities", fr: "Principales opportunités d'investissement", zh: "顶级投资机会", hi: "शीर्ष निवेश अवसर" },
  "investor.filter.all": { ar: "الكل", en: "All", fr: "Tous", zh: "全部", hi: "सभी" },
  "investor.table.project": { ar: "المشروع", en: "Project", fr: "Projet", zh: "项目", hi: "परियोजना" },
  "investor.table.sector": { ar: "القطاع", en: "Sector", fr: "Secteur", zh: "行业", hi: "क्षेत्र" },
  "investor.table.economy": { ar: "الاقتصاد", en: "Economy", fr: "Économie", zh: "经济", hi: "अर्थव्यवस्था" },
  "investor.table.status": { ar: "الحالة", en: "Status", fr: "Statut", zh: "状态", hi: "स्थिति" },

  // Month names (for timeline)
  "month.1": { ar: "يناير", en: "Jan", fr: "Janv.", zh: "一月", hi: "जनवरी" },
  "month.2": { ar: "فبراير", en: "Feb", fr: "Févr.", zh: "二月", hi: "फ़रवरी" },
  "month.3": { ar: "مارس", en: "Mar", fr: "Mars", zh: "三月", hi: "मार्च" },
  "month.4": { ar: "أبريل", en: "Apr", fr: "Avr.", zh: "四月", hi: "अप्रैल" },
  "month.5": { ar: "مايو", en: "May", fr: "Mai", zh: "五月", hi: "मई" },
  "month.6": { ar: "يونيو", en: "Jun", fr: "Juin", zh: "六月", hi: "जून" },
  "month.7": { ar: "يوليو", en: "Jul", fr: "Juil.", zh: "七月", hi: "जुलाई" },
  "month.8": { ar: "أغسطس", en: "Aug", fr: "Août", zh: "八月", hi: "अगस्त" },
  "month.9": { ar: "سبتمبر", en: "Sep", fr: "Sept.", zh: "九月", hi: "सितंबर" },
  "month.10": { ar: "أكتوبر", en: "Oct", fr: "Oct.", zh: "十月", hi: "अक्तूबर" },
  "month.11": { ar: "نوفمبر", en: "Nov", fr: "Nov.", zh: "十一月", hi: "नवंबर" },
  "month.12": { ar: "ديسمبر", en: "Dec", fr: "Déc.", zh: "十二月", hi: "दिसंबर" },
};

const I18nContext = createContext<I18nContextType>({} as I18nContextType);

export const useI18n = () => useContext(I18nContext);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("lang");
      // If a saved language is enabled, use it
      if (isEnabledLang(saved)) return saved;
      // If the saved language is a future language (Chinese or Hindi) reset to Arabic
      if (saved === "zh" || saved === "hi") localStorage.setItem("lang", "ar");
      return "ar";
    }
    return "ar";
  });

  const dir = lang === "ar" ? "rtl" : "ltr";

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("lang", l);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const t = (key: string) => translations[key]?.[lang] || key;

  return (
    <I18nContext.Provider value={{ lang, dir, setLang, t }}>
      {children}
    </I18nContext.Provider>
  );
};