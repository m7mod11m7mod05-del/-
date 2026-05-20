import { Users, Handshake, BookOpen, Recycle } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

/**
 * AboutPage renders the platform's vision, mission and strategic goals.
 * All textual content is pulled from the i18n translations to support
 * Arabic, English and French. Each goal is represented with an icon
 * and color-coded background for visual distinction. The Chinese and Hindi
 * translations are present in the language file but are not activated.
 */
const AboutPage = () => {
  const { t } = useI18n();

  const goals = [
    {
      icon: Users,
      bg: "bg-stat-blue/10",
      color: "text-stat-blue",
      title: t("about.goal1.title"),
      desc: t("about.goal1.desc"),
    },
    {
      icon: Handshake,
      bg: "bg-stat-green/10",
      color: "text-stat-green",
      title: t("about.goal2.title"),
      desc: t("about.goal2.desc"),
    },
    {
      icon: BookOpen,
      bg: "bg-stat-yellow/10",
      color: "text-stat-yellow",
      title: t("about.goal3.title"),
      desc: t("about.goal3.desc"),
    },
    {
      icon: Recycle,
      bg: "bg-stat-purple/10",
      color: "text-stat-purple",
      title: t("about.goal4.title"),
      desc: t("about.goal4.desc"),
    },
  ];

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 text-foreground">{t("about.title")}</h1>

        <div className="bg-card rounded-lg shadow-md p-8 mb-8">
          <h2 className="text-2xl font-bold mb-4 section-title">{t("about.visionTitle")}</h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            {t("about.visionDesc")}
          </p>
        </div>

        <div className="bg-card rounded-lg shadow-md p-8 mb-8">
          <h2 className="text-2xl font-bold mb-4 section-title">{t("about.missionTitle")}</h2>
          <p className="text-muted-foreground text-lg leading-relaxed">
            {t("about.missionDesc")}
          </p>
        </div>

        <div className="bg-card rounded-lg shadow-md p-8">
          <h2 className="text-2xl font-bold mb-4 section-title">{t("about.goalsTitle")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {goals.map((goal, i) => (
              <div key={i} className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${goal.bg}`}>
                  <goal.icon className={`w-6 h-6 ${goal.color}`} />
                </div>
                <div>
                  <h3 className="text-lg font-bold mb-1 text-foreground">{goal.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{goal.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;