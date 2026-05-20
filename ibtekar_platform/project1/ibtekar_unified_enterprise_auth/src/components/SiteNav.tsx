import { useI18n } from "@/contexts/I18nContext";

interface SiteNavProps {
  activePage: string;
  onNavigate: (page: string) => void;
}

const SiteNav = ({ activePage, onNavigate }: SiteNavProps) => {
  const { t } = useI18n();
  const navItems = [
    { id: "home", label: t("nav.home") },
    { id: "projects", label: t("nav.projects") },
    { id: "smart-search", label: t("nav.smartSearch") },
    { id: "search", label: t("nav.search") },
    { id: "community", label: t("nav.community") },
    { id: "mentorship", label: t("nav.mentorship") },
    { id: "marketplace", label: t("nav.marketplace") },
    { id: "crowdfunding", label: t("nav.crowdfunding") },
    { id: "ai-matching", label: t("nav.aiMatching") },
    { id: "sector-reports", label: t("nav.sectorReports") },
    { id: "partnerships", label: t("nav.partnerships") },
    { id: "leaderboard", label: t("nav.leaderboard") },
    { id: "analytics", label: t("nav.analytics") },
    { id: "about", label: t("nav.about") },
    { id: "contact", label: t("nav.contact") },
  ];

  return (
    <nav className="bg-primary py-2">
      <div className="container mx-auto px-4">
        <div className="flex flex-wrap justify-center gap-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-link ${activePage === item.id ? "active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default SiteNav;
