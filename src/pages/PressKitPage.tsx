/**
 * Press & Media Kit Page
 * Press resources, brand assets, media coverage, and contact
 */

import { Link } from "react-router-dom";
import {
  Download,
  FileText,
  Image,
  Video,
  ExternalLink,
  Mail,
  Calendar,
  Quote,
  Newspaper,
  CheckCircle
} from "lucide-react";
import SEOHead from "@/components/seo/SEOHead";
import SiteFooter from "@/components/SiteFooter";

const PressKitPage = () => {
  const pageTitle = "Press & Media Kit - منصة الابتكار";
  const pageDescription = "موارد الصحافة والإعلام. حمل الشعار والعلامات التجارية والبيان الصحفي ومعلومات الاتصال للصحفيين.";

  const pressResources = [
    {
      icon: <FileText className="w-8 h-8" />,
      title: "البيان الصحفي",
      description: "بيان صحفي شامل عن منصة الابتكار ومميزاتها",
      file: "/press/press-release-ar.pdf",
      format: "PDF",
      size: "2.4 MB",
    },
    {
      icon: <Image className="w-8 h-8" />,
      title: "حزمة العلامات التجارية",
      description: "الشعارات والألوان والخطوط بصيغ متعددة",
      file: "/press/brand-kit.zip",
      format: "ZIP",
      size: "15.8 MB",
    },
    {
      icon: <Image className="w-8 h-8" />,
      title: "صور المنتج",
      description: "لقطات شاشة عالية الدقة للمنصة",
      file: "/press/product-screenshots.zip",
      format: "ZIP",
      size: "45.2 MB",
    },
    {
      icon: <Video className="w-8 h-8" />,
      title: "فيديو تعريفي",
      description: "فيديو تعريفي قصير عن المنصة (60 ثانية)",
      file: "/press/intro-video.mp4",
      format: "MP4",
      size: "128 MB",
    },
    {
      icon: <FileText className="w-8 h-8" />,
      title: "نظرة عامة على الشركة",
      description: "ملخص تنفيذي عن منصة الابتكار",
      file: "/press/company-overview.pdf",
      format: "PDF",
      size: "1.2 MB",
    },
    {
      icon: <FileText className="w-8 h-8" />,
      title: "حقائق وأرقام",
      description: "إحصائيات وبيانات عن المنصة",
      file: "/press/facts-figures.pdf",
      format: "PDF",
      size: "0.8 MB",
    },
  ];

  const mediaCoverage = [
    {
      outlet: "الشرق الأوسط",
      headline: "منصة الابتكار تطلق برنامجًا جديدًا لريادة الأعمال",
      date: "2024-01-15",
      link: "#",
    },
    {
      outlet: "العربية.نت",
      headline: "مشاريع ناشئة عربية تحصد تمويلات قياسية",
      date: "2024-01-10",
      link: "#",
    },
    {
      outlet: "اريج بيزنس",
      headline: "منصة الابتكار: جسر بين رواد الأعمال والمستثمرين",
      date: "2024-01-05",
      link: "#",
    },
    {
      outlet: "ومضة",
      headline: "كيف تغير منصة الابتكار مشهد ريادة الأعمال في المنطقة",
      date: "2023-12-28",
      link: "#",
    },
  ];

  const leadershipTeam = [
    {
      name: "أحمد المنصوري",
      role: "المؤسس والرئيس التنفيذي",
      bio: "خبرة 15 سنة في ريادة الأعمال والاستثمار",
      image: "/team/ahmed.jpg",
    },
    {
      name: "سارة الأحمد",
      role: "المدير التنفيذي للعمليات",
      bio: "سابقة في شركات تقنية رائدة في المنطقة",
      image: "/team/sara.jpg",
    },
    {
      name: "خالد العمري",
      role: "المدير التقني",
      bio: "مهندس برمجيات بخبرة 12 سنة في بناء منصات تقنية",
      image: "/team/khaled.jpg",
    },
  ];

  const quickFacts = [
    { label: "سنة التأسيس", value: "2024" },
    { label: "المستخدمون", value: "50,000+" },
    { label: "المشاريع", value: "10,000+" },
    { label: "البلدان", value: "22" },
    { label: "التمويل المجمع", value: "$50M+" },
    { label: "المستثمرين", value: "200+" },
  ];

  const pressSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Press Resources - منصة الابتكار",
    description: pageDescription,
    numberOfItems: pressResources.length,
    itemListElement: pressResources.map((resource, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: resource.title,
      description: resource.description,
    })),
  };

  return (
    <>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        keywords={[
          "press kit",
          "media kit",
          "منصة الابتكار",
          "صحافة",
          "إعلام",
          "brand assets",
          "press release",
        ]}
        type="website"
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "Press & Media", url: "/press" },
        ]}
        jsonLd={pressSchema}
      />

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-primary/5 to-background py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary mb-6">
              <Newspaper className="w-5 h-5" />
              <span className="font-medium">Press & Media</span>
            </div>

            <h1 className="text-4xl md:text-5xl font-bold mb-6">
              مركز الصحافة والإعلام
            </h1>

            <p className="text-xl text-muted-foreground mb-8">
              موارد شاملة للصحفيين والمحررين. حمل الشعارات والبيانات الصحفية ومعلومات الاتصال.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="/press/press-kit-complete.zip"
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                <Download className="w-5 h-5" />
                حمل الحزمة الكاملة
              </a>
              <a
                href="mailto:press@ibtekar.com"
                className="inline-flex items-center gap-2 px-6 py-3 border rounded-lg hover:bg-muted transition-colors"
              >
                <Mail className="w-5 h-5" />
                تواصل مع فريق العلاقات العامة
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Facts */}
      <section className="py-12 border-b">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">حقائق سريعة</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {quickFacts.map((fact, index) => (
              <div key={index} className="text-center p-6 bg-card rounded-lg border">
                <div className="text-3xl font-bold text-primary mb-2">{fact.value}</div>
                <div className="text-sm text-muted-foreground">{fact.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Press Resources */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">موارد الصحافة</h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pressResources.map((resource, index) => (
              <div
                key={index}
                className="bg-card border rounded-xl p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 bg-primary/10 rounded-lg flex items-center justify-center text-primary flex-shrink-0">
                    {resource.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold mb-2">{resource.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4">{resource.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {resource.format} • {resource.size}
                      </span>
                      <a
                        href={resource.file}
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                        download
                      >
                        <Download className="w-4 h-4" />
                        تحميل
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold mb-6">عن منصة الابتكار</h2>
              <div className="space-y-4 text-muted-foreground">
                <p>
                  منصة الابتكار هي منصة عربية متكاملة لرواد الأعمال والمبتكرين. تأسست عام 2024
                  برؤية واضحة: ربط رواد الأعمال بالمستثمرين والmentors والموارد اللازمة لنجاح مشاريعهم.
                </p>
                <p>
                  نساعد رواد الأعمال على تحويل أفكارهم إلى مشاريع ناجحة من خلال توفير بيئة متكاملة
                  للتعلم والتواصل والعرض. منصتنا تدعم أكثر من 22 دولة عربية مع محتوى بلغات متعددة.
                </p>
                <p>
                  مهمتنا تمكين جيل جديد من رواد الأعمال العرب وتشجيع ثقافة الابتكار وريادة الأعمال
                  في المنطقة العربية.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-4">
                <a href="/about" className="text-primary hover:underline">اعرف المزيد →</a>
                <a href="/blog" className="text-primary hover:underline">اقرأ المدونة →</a>
              </div>
            </div>

            <div className="bg-card rounded-xl p-8 border">
              <h3 className="font-bold mb-6">قيمنا</h3>
              <ul className="space-y-4">
                {[
                  "تمكين رواد الأعمال العرب",
                  "الشفافية والمصداقية",
                  "الجودة والابتكار",
                  "التعاون والشراكة",
                  "التعلم المستمر",
                ].map((value, index) => (
                  <li key={index} className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
                    <span>{value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Leadership Team */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">الفريق التنفيذي</h2>

          <div className="grid md:grid-cols-3 gap-8">
            {leadershipTeam.map((member, index) => (
              <div key={index} className="text-center">
                <div className="w-32 h-32 mx-auto mb-4 rounded-full bg-muted overflow-hidden">
                  {member.image && (
                    <img
                      src={member.image}
                      alt={member.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <h3 className="font-bold text-lg">{member.name}</h3>
                <p className="text-primary text-sm mb-2">{member.role}</p>
                <p className="text-muted-foreground text-sm">{member.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Media Coverage */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">تغطية إعلامية</h2>

          <div className="space-y-4">
            {mediaCoverage.map((coverage, index) => (
              <a
                key={index}
                href={coverage.link}
                className="block bg-card border rounded-lg p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-block px-2 py-1 bg-primary/10 text-primary text-xs rounded mb-2">
                      {coverage.outlet}
                    </span>
                    <h3 className="font-bold mb-2">{coverage.headline}</h3>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span>{new Date(coverage.date).toLocaleDateString("ar-SA")}</span>
                    </div>
                  </div>
                  <ExternalLink className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                </div>
              </a>
            ))}
          </div>

          <div className="text-center mt-8">
            <a href="/press/coverage" className="text-primary hover:underline">
              عرض جميع التغطيات →
            </a>
          </div>
        </div>
      </section>

      {/* Press Quotes */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-bold mb-8 text-center">ماذا قالوا عنا</h2>

          <div className="grid md:grid-cols-2 gap-8">
            <blockquote className="bg-card border rounded-lg p-6">
              <Quote className="w-8 h-8 text-primary/30 mb-4" />
              <p className="text-lg mb-4">
                منصة الابتكار تمثل نقلة نوعية في مشهد ريادة الأعمال العربي. نرى فيها فرصة حقيقية
                لربط المواهب العربية بالفرص المناسبة.
              </p>
              <footer className="text-sm text-muted-foreground">
                — محلل في شركة استشارية إقليمية
              </footer>
            </blockquote>

            <blockquote className="bg-card border rounded-lg p-6">
              <Quote className="w-8 h-8 text-primary/30 mb-4" />
              <p className="text-lg mb-4">
                المشروع الناجح الأول الذي وجدته عبر منصة الابتكار جمع تمويلا بقيمة 500,000 دولار
                خلال أول شهرين من إطلاقه.
              </p>
              <footer className="text-sm text-muted-foreground">
                — رائد أعمال استخدم المنصة
              </footer>
            </blockquote>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-16 bg-primary/5">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">تواصل معنا</h2>
            <p className="text-muted-foreground mb-8">
              للطلبات الصحفية والشراكات الإعلامية، تواصل معنا مباشرة
            </p>

            <div className="bg-card border rounded-xl p-8">
              <div className="space-y-4">
                <a
                  href="mailto:press@ibtekar.com"
                  className="flex items-center justify-center gap-3 text-lg hover:text-primary"
                >
                  <Mail className="w-6 h-6" />
                  press@ibtekar.com
                </a>

                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground mb-4">
                    أوقات الاستجابة: خلال 24 ساعة في أيام العمل
                  </p>
                  <div className="flex justify-center gap-4">
                    <a href="#" className="p-2 hover:bg-muted rounded-full">
                      <span className="sr-only">Twitter</span>
                      <span>𝕏</span>
                    </a>
                    <a href="#" className="p-2 hover:bg-muted rounded-full">
                      <span className="sr-only">LinkedIn</span>
                      <span>in</span>
                    </a>
                    <a href="#" className="p-2 hover:bg-muted rounded-full">
                      <span className="sr-only">Facebook</span>
                      <span>f</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />

      {/* Schema.org JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pressSchema) }}
      />
    </>
  );
};

export default PressKitPage;