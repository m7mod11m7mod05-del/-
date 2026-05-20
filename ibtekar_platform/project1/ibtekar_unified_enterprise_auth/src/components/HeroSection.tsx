import { Search, LayoutGrid } from "lucide-react";
import { useI18n } from "@/contexts/I18nContext";

interface HeroSectionProps {
  onNavigate: (page: string) => void;
}

const HeroSection = ({ onNavigate }: HeroSectionProps) => {
  const { t } = useI18n();

  return (
    <section className="hero-section py-20">
      <div className="container mx-auto px-4 text-center">
        <h2 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
          {t("hero.title")}
        </h2>
        <p className="text-xl mb-10 max-w-3xl mx-auto opacity-90 leading-relaxed">
          {t("hero.subtitle")}
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <button
            onClick={() => onNavigate("search")}
            className="px-8 py-3.5 bg-card text-primary font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2 text-lg"
          >
            <Search className="w-5 h-5" />
            {t("hero.search")}
          </button>
          <button
            onClick={() => onNavigate("projects")}
            className="px-8 py-3.5 bg-card text-primary font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center gap-2 text-lg border border-border"
          >
            <LayoutGrid className="w-5 h-5" />
            {t("hero.browse")}
          </button>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
