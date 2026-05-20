import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2, Smartphone } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";

const sectorDefs = [
  { icon: BookOpen, id: "education" },
  { icon: Sprout, id: "agriculture" },
  { icon: Leaf, id: "environment" },
  { icon: Stethoscope, id: "medical" },
  { icon: FlaskConical, id: "science" },
  { icon: Factory, id: "industry" },
  { icon: Zap, id: "energy" },
  { icon: Building2, id: "urban" },
  { icon: Smartphone, id: "applications" },
];

const economyIds = ["community", "collaborative", "knowledge", "circular", "digital"];
const economyDbMap: Record<string, string> = {
  community: "community", collaborative: "collaborative",
  knowledge: "knowledge", circular: "sustainable", digital: "digital",
};

const useSwipe = (onSwipeLeft: () => void, onSwipeRight: () => void, threshold = 50) => {
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handleTouchStart = (e: TouchEvent) => {
      touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current) return;
      const dx = e.changedTouches[0].clientX - touchStart.current.x;
      const dy = e.changedTouches[0].clientY - touchStart.current.y;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > threshold) {
        if (dx > 0) onSwipeRight();
        else onSwipeLeft();
      }
      touchStart.current = null;
    };
    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchend", handleTouchEnd);
    };
  }, [onSwipeLeft, onSwipeRight, threshold]);

  return ref;
};

const EconomySection = () => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState("community");
  const [sectorCounts, setSectorCounts] = useState<Record<string, Record<string, number>>>({});

  useEffect(() => {
    const fetchCounts = async () => {
      const { data } = await mysql.from("projects").select("economy, sector");
      if (!data) return;
      const counts: Record<string, Record<string, number>> = {};
      data.forEach((p) => {
        if (!counts[p.economy]) counts[p.economy] = {};
        counts[p.economy][p.sector] = (counts[p.economy][p.sector] || 0) + 1;
      });
      setSectorCounts(counts);
    };
    fetchCounts();
  }, []);

  const tabs = economyIds.map((id) => ({
    id,
    label: t(`economy.${id === "circular" ? "sustainable" : id}`),
  }));

  const dbEconomy = economyDbMap[activeTab];
  const economyKey = activeTab === "circular" ? "sustainable" : activeTab;

  const actionButtons = [
    { label: t("action.research"), color: "bg-stat-purple text-white hover:bg-stat-purple/80 hover:shadow-lg hover:scale-105", action: "research" },
    { label: t("action.projects"), color: "bg-primary text-primary-foreground hover:bg-primary/80 hover:shadow-lg hover:scale-105", action: "projects" },
    { label: t("action.addIdea"), color: "bg-stat-yellow text-white hover:bg-stat-yellow/80 hover:shadow-lg hover:scale-105", action: "ideas" },
    { label: t("action.addProject"), color: "bg-destructive text-destructive-foreground hover:bg-destructive/80 hover:shadow-lg hover:scale-105", action: "add-project" },
    { label: t("action.opportunities"), color: "bg-stat-green text-white hover:bg-stat-green/80 hover:shadow-lg hover:scale-105", action: "opportunities" },
  ];

  const swipeRef = useSwipe(
    () => {
      const idx = economyIds.indexOf(activeTab);
      if (idx < economyIds.length - 1) setActiveTab(economyIds[idx + 1]);
    },
    () => {
      const idx = economyIds.indexOf(activeTab);
      if (idx > 0) setActiveTab(economyIds[idx - 1]);
    }
  );

  return (
    <>
      <section className="bg-card py-6 sticky top-0 z-10 shadow-md">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap justify-center gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`economy-btn ${activeTab === tab.id ? "active" : ""}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex justify-center mt-2 gap-1.5 md:hidden">
            {economyIds.map((id) => (
              <div key={id} className={`w-2 h-2 rounded-full transition-colors ${activeTab === id ? "bg-primary" : "bg-muted-foreground/30"}`} />
            ))}
          </div>
        </div>
      </section>

      <section className="py-8" ref={swipeRef}>
        <div className="container mx-auto px-4">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-bold section-title mb-3">{t(`economy.${economyKey}`)}</h2>
            <p className="text-muted-foreground max-w-3xl mx-auto">{t(`economy.${economyKey}.desc`)}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sectorDefs.map((sector, i) => {
              const count = sectorCounts[dbEconomy]?.[sector.id] || 0;
              return (
                <div className="bg-card rounded-lg shadow-md border border-border overflow-hidden hover:shadow-lg transition-shadow" key={i}>
                  <Link to={`/sector/${activeTab}/${sector.id}`} className="block p-6">
                    <div className="flex items-center gap-3 mb-3">
                      <sector.icon className="w-8 h-8 text-primary" />
                      <h3 className="text-xl font-bold text-foreground">{t(`sector.${sector.id}`)}</h3>
                    </div>
                    <p className="text-muted-foreground text-sm mb-4">{t(`sector.${sector.id}.desc`)}</p>
                    <div className="flex gap-4 mb-4">
                      <span className="text-sm font-semibold text-primary">{count} {t("projects.project")}</span>
                    </div>
                  </Link>
                  <div className="border-t border-border px-4 py-3 flex flex-col gap-2">
                    {actionButtons.map((btn, j) => (
                      <Link
                        to={`/sector/${activeTab}/${sector.id}/${btn.action}`}
                        key={j}
                        className={`w-full text-sm font-medium px-4 py-2.5 rounded-lg transition-all duration-200 cursor-pointer text-center block ${btn.color}`}
                      >
                        {btn.label}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
};

export default EconomySection;