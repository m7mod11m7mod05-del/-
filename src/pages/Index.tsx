import { useNavigate } from "react-router-dom";
import HeroSection from "@/components/HeroSection";
import StatsSection from "@/components/StatsSection";
import EconomySection from "@/components/EconomySection";
import AboutSection from "@/components/AboutSection";
import ContactSection from "@/components/ContactSection";
import SiteFooter from "@/components/SiteFooter";
import SEOHead from "@/components/seo/SEOHead";
import FAQSection from "@/components/seo/FAQSection";

const Index = () => {
  const navigate = useNavigate();

  const handleNavigate = (page: string) => {
    if (page === "search") navigate("/search");
    else if (page === "projects") navigate("/projects");
  };

  const faqItems = [
    {
      question: "ما هي منصة الابتكار؟",
      answer: "منصة الابتكار هي منصة عربية متكاملة لرواد الأعمال والمبتكرين تتيح لهم عرض مشاريعهم والبحث عن شركاء ومستثمرين.",
    },
    {
      question: "كيف يمكنني التسجيل في المنصة؟",
      answer: "يمكنك التسجيل من خلال الضغط على زر التسجيل في الصفحة الرئيسية وإدخال بياناتك الأساسية.",
    },
    {
      question: "هل المنصة مجانية؟",
      answer: "نعم، التسجيل والاستخدام الأساسي مجاني. نقدم أيضاً باقات مدفوعة لميزات إضافية.",
    },
    {
      question: "كيف يمكنني عرض مشروعي؟",
      answer: "بعد التسجيل، يمكنك إنشاء صفحة مشروع جديدة وإضافة جميع التفاصيل والصور والفيديوهات.",
    },
    {
      question: "هل يمكنني البحث عن مستثمرين؟",
      answer: "نعم، المنصة تتيح لك البحث عن مستثمرين ومètres ومؤسسات دعم.",
    },
  ];

  return (
    <>
      <SEOHead
        title="منصة الابتكار - منصة ريادة الأعمال والابتكار"
        description="منصة الابتكار هي منصة عربية متكاملة لرواد الأعمال والمبتكرين. شارك مشروعك، تواصل مع مستثمرين و mentors، واحصل على الدعم اللازم لنجاح مشروعك."
        keywords={[
          "منصة الابتكار",
          "ريادة الأعمال",
          "المشاريع الناشئة",
          "المستثمرين",
          "الابتكار",
          "ريادة",
          "مشاريع",
          "تمويل",
          "mentors",
          "startups",
        ]}
        type="website"
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
        ]}
      />
      <HeroSection onNavigate={handleNavigate} />
      <StatsSection />
      <EconomySection />
      <AboutSection />
      <FAQSection
        title="الأسئلة الشائعة"
        items={faqItems}
        schemaEnabled={true}
        allowMultipleOpen={true}
        showCategories={false}
      />
      <ContactSection />
      <SiteFooter />
    </>
  );
};

export default Index;
