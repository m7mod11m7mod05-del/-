import { useI18n } from "@/contexts/I18nContext";

const AboutSection = () => {
  const { t } = useI18n();

  const goals = [
    { title: t("about.goal1.title"), desc: t("about.goal1.desc") },
    { title: t("about.goal2.title"), desc: t("about.goal2.desc") },
    { title: t("about.goal3.title"), desc: t("about.goal3.desc") },
    { title: t("about.goal4.title"), desc: t("about.goal4.desc") },
  ];

  return (
    <section className="py-12 bg-secondary/50">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-10 section-title">{t("about.title")}</h2>

          <div className="bg-card rounded-lg shadow-md p-8 mb-6">
            <h3 className="text-2xl font-bold mb-4 section-title">{t("about.vision")}</h3>
            <p className="text-muted-foreground text-lg leading-relaxed">{t("about.visionDesc")}</p>
          </div>

          <div className="bg-card rounded-lg shadow-md p-8 mb-6">
            <h3 className="text-2xl font-bold mb-4 section-title">{t("about.mission")}</h3>
            <p className="text-muted-foreground text-lg leading-relaxed">{t("about.missionDesc")}</p>
          </div>

          <div className="bg-card rounded-lg shadow-md p-8">
            <h3 className="text-2xl font-bold mb-6 section-title">{t("about.goals")}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {goals.map((goal, i) => (
                <div key={i}>
                  <h4 className="text-lg font-bold mb-2 text-foreground">{goal.title}</h4>
                  <p className="text-muted-foreground">{goal.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutSection;