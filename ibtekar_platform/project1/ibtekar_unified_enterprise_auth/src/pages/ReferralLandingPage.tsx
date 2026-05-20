/**
 * Referral Landing Page
 * Landing page for referral program with SEO optimization
 */

import { Link } from "react-router-dom";
import { Gift, Users, DollarSign, TrendingUp, Award, ArrowRight, Check } from "lucide-react";
import SEOHead from "@/components/seo/SEOHead";
import SiteFooter from "@/components/SiteFooter";
import ShareButtons from "@/components/seo/ShareButtons";
import FAQSection from "@/components/seo/FAQSection";

const ReferralLandingPage = () => {
  const referralLink = "https://ibtekar.com/register?ref=user123";
  const pageTitle = "برنامج الإحالة - اربح مكافآت دعوة أصدقائك";
  const pageDescription = "شارك منصة الابتكار مع أصدقائك واربح مكافآت حصرية. كل صديق يسجل عبر رابطك تحصل على نقاط ومزايا حصرية.";

  const benefits = [
    {
      icon: <Gift className="w-8 h-8" />,
      title: "مكافآت فورية",
      description: "احصل على نقاط فوراً عند تسجيل كل صديق",
    },
    {
      icon: <Users className="w-8 h-8" />,
      title: "دعوة غير محدودة",
      description: "ادعُ أكبر عدد من الأصدقاء واحصل على المزيد",
    },
    {
      icon: <DollarSign className="w-8 h-8" />,
      title: "خصومات حصرية",
      description: "احصل على خصومات على الباقات المدفوعة",
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      title: "ترقيات أسرع",
      description: "اكسب نقاط إضافية للترقي في الترتيب",
    },
    {
      icon: <Award className="w-8 h-8" />,
      title: "شريك معتمد",
      description: "احصل على شارة شريك معتمد في ملفك",
    },
  ];

  const howItWorks = [
    {
      step: 1,
      title: "شارك رابطك",
      description: "احصل على رابط الإحالة الخاص بك من لوحة التحكم",
    },
    {
      step: 2,
      title: "ادعُ أصدقاءك",
      description: "شارك الرابط مع أصدقائك عبر السوشيال ميديا أو البريد",
    },
    {
      step: 3,
      title: "سجلوا في المنصة",
      description: "عندما يسجل صديقك، يحسب ذلك تلقائياً",
    },
    {
      step: 4,
      title: "احصل على مكافآتك",
      description: "اكسب نقاط وخصومات مع كل تسجيل ناجح",
    },
  ];

  const faqItems = [
    {
      question: "كيف أحصل على رابط الإحالة؟",
      answer: "يمكنك الحصول على رابط الإحالة الخاص بك من لوحة التحكم في حسابك. اضغط على أيقونة الإحالة في القائمة الجانبية.",
    },
    {
      question: "متى أحصل على مكافآتي؟",
      answer: "تحصل على المكافآت فوراً عندما يسجل صديقك ويؤكد بريده الإلكتروني. ستظهر المكافآت في حسابك مباشرة.",
    },
    {
      question: "هل المكافآت محدودة؟",
      answer: "لا، يمكنك دعوة عدد غير محدود من الأصدقاء والحصول على مكافآت لكل تسجيل.",
    },
    {
      question: "ما نوع المكافآت؟",
      answer: "تشمل المكافآت: نقاط للترتيب، خصومات على الباقات، وصول مبكر لميزات جديدة، وشارة شريك معتمد.",
    },
    {
      question: "هل صديقي يعرف أنني أحيلته؟",
      answer: "نعم، صديقك سيرى أنك أحلته عندما يسجل، ويمكنك متابعة ذلك من لوحة تحكم الإحالات.",
    },
  ];

  const referralSchema = {
    "@context": "https://schema.org",
    "@type": "PromotionCard",
    name: "برنامج الإحالة - منصة الابتكار",
    description: "اربح مكافآت عند دعوة أصدقائك للتسجيل في منصة الابتكار",
    termsOfService: "https://ibtekar.com/terms",
    promoCode: "REFERRAL2024",
  };

  return (
    <>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        keywords={[
          "برنامج الإحالة",
          "دعوة أصدقاء",
          "مكافآت",
          "IBTEKAR",
          " referral",
          " rewards",
        ]}
        type="website"
        image="/referral-og.jpg"
        breadcrumbs={[
          { name: "الرئيسية", url: "/" },
          { name: "برنامج الإحالة", url: "/referral" },
        ]}
        jsonLd={referralSchema}
      />

      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-primary/10 via-primary/5 to-background py-20 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-primary rounded-full blur-3xl" />
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary mb-6">
              <Gift className="w-5 h-5" />
              <span className="font-medium">برنامج الإحالة</span>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6">
              ادعُ أصدقاءك واحصل على{" "}
              <span className="text-primary">مكافآت حصرية</span>
            </h1>

            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              شارك منصة الابتكار مع أصدقائك رواد الأعمال. كل صديق يسجل يحصلك على نقاط ومزايا حصرية
            </p>

            {/* Referral Link Box */}
            <div className="bg-card border rounded-2xl p-6 max-w-2xl mx-auto mb-8">
              <label className="text-sm font-medium text-muted-foreground mb-2 block">
                رابط الإحالة الخاص بك
              </label>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-muted rounded-lg px-4 py-3 font-mono text-sm overflow-x-auto">
                  {referralLink}
                </div>
                <button
                  onClick={() => navigator.clipboard.writeText(referralLink)}
                  className="px-4 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  نسخ
                </button>
              </div>
            </div>

            {/* Share Buttons */}
            <div className="flex justify-center">
              <ShareButtons
                url={referralLink}
                title="انضم إلى منصة الابتكار - منصة ريادة الأعمال والابتكار"
                description="منصة عربية متكاملة لرواد الأعمال والمبتكرين"
                variant="expanded"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 border-b">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="text-4xl font-bold text-primary mb-2">1,250+</div>
              <div className="text-muted-foreground">إحالة ناجحة</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-primary mb-2">500+</div>
              <div className="text-muted-foreground">شريك معتمد</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-primary mb-2">10,000+</div>
              <div className="text-muted-foreground">نقطة موزعة</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-primary mb-2">25%</div>
              <div className="text-muted-foreground">نسبة التحويل</div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">مميزات البرنامج</h2>
            <p className="text-muted-foreground">اكتشف كل المزايا التي تحصل عليها</p>
          </div>

          <div className="grid md:grid-cols-3 lg:grid-cols-5 gap-6">
            {benefits.map((benefit, index) => (
              <div
                key={index}
                className="bg-card border rounded-xl p-6 text-center hover:shadow-lg transition-shadow"
              >
                <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full text-primary mb-4">
                  {benefit.icon}
                </div>
                <h3 className="font-bold mb-2">{benefit.title}</h3>
                <p className="text-sm text-muted-foreground">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">كيف يعمل؟</h2>
            <p className="text-muted-foreground">4 خطوات بسيطة للبدء</p>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            {howItWorks.map((item, index) => (
              <div key={index} className="relative">
                <div className="bg-card border rounded-xl p-6 text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-primary text-primary-foreground rounded-full font-bold text-xl mb-4">
                    {item.step}
                  </div>
                  <h3 className="font-bold mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>

                {index < howItWorks.length - 1 && (
                  <div className="hidden md:block absolute top-1/2 -right-4 transform -translate-y-1/2">
                    <ArrowRight className="w-8 h-8 text-primary/30" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rewards Tiers */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">مستويات المكافآت</h2>
            <p className="text-muted-foreground">كلما دعوت أكثر، حصلت على المزيد</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="bg-card border rounded-xl p-6">
              <div className="text-sm text-primary font-medium mb-2">برونزي</div>
              <h3 className="text-2xl font-bold mb-4">1-5 إحالات</h3>
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>100 نقطة لكل إحالة</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>شارة برونزية</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>تقارير الإحالات</span>
                </li>
              </ul>
            </div>

            <div className="bg-primary/5 border-2 border-primary rounded-xl p-6 relative">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 px-3 py-1 bg-primary text-primary-foreground text-xs rounded-full">
                الأكثر شعبية
              </div>
              <div className="text-sm text-primary font-medium mb-2">فضي</div>
              <h3 className="text-2xl font-bold mb-4">6-15 إحالة</h3>
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>150 نقطة لكل إحالة</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>شارة فضية</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>خصم 15% على الباقات</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>دعم أولوي</span>
                </li>
              </ul>
            </div>

            <div className="bg-card border rounded-xl p-6">
              <div className="text-sm text-primary font-medium mb-2">ذهبي</div>
              <h3 className="text-2xl font-bold mb-4">+15 إحالة</h3>
              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>200 نقطة لكل إحالة</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>شارة ذهبية</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>خصم 30% على الباقات</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>وصول مبكر للميزات</span>
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>مدعو لحفلات حصرية</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto">
            <FAQSection
              title="أسئلة شائعة"
              items={faqItems}
              schemaEnabled={true}
              allowMultipleOpen={true}
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="bg-gradient-to-r from-primary to-primary/80 rounded-2xl p-8 md:p-12 text-center text-primary-foreground">
            <h2 className="text-3xl font-bold mb-4">ابدأ الآن</h2>
            <p className="text-xl opacity-90 mb-8">
              ادعُ أصدقاءك وابدأ في جمع المكافآت اليوم
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/dashboard/referral"
                className="px-8 py-4 bg-white text-primary font-bold rounded-lg hover:bg-white/90 transition-colors"
              >
                لوحة الإحالات
              </Link>
              <Link
                to="/register"
                className="px-8 py-4 bg-primary-foreground/20 font-bold rounded-lg hover:bg-primary-foreground/30 transition-colors"
              >
                إنشاء حساب
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
};

export default ReferralLandingPage;