import { Link, useLocation } from "react-router-dom";
import { useI18n } from "@/contexts/I18nContext";

const SiteNavRouter = () => {
  const location = useLocation();
  const { t } = useI18n();

  const navItems = [
    { path: "/", label: t("nav.home") },
    { path: "/projects", label: t("nav.projects") },
    { path: "/smart-search", label: t("nav.smartSearch") },
    { path: "/search", label: t("nav.search") },
    { path: "/mentorship", label: t("nav.mentorship") },
    { path: "/marketplace", label: t("nav.marketplace") },
    { path: "/crowdfunding", label: t("nav.crowdfunding") },
    { path: "/ai-matching", label: t("nav.aiMatching") },
    { path: "/sector-reports", label: t("nav.sectorReports") },
    { path: "/partnerships", label: t("nav.partnerships") },
    { path: "/startup-lab", label: t("nav.startupLab") },
    { path: "/challenges", label: t("nav.challenges") },
    { path: "/investors", label: t("nav.investors") },
    { path: "/leaderboard", label: t("nav.leaderboard") },
    { path: "/live-rooms", label: t("nav.liveRooms") },
    { path: "/analytics", label: t("nav.analytics") },
    { path: "/community", label: t("nav.community") },
    { path: "/messages", label: t("nav.messages") },
  ];

  return (
    <nav className="bg-primary py-2" role="navigation" aria-label="Main navigation">
      <div className="container mx-auto px-4">
        <div className="flex flex-wrap justify-center gap-1">
          {navItems.map((item) => {
            // /startup-lab should be active for ALL /startup-lab/* child routes
            const isActive =
              item.path === "/startup-lab"
                ? location.pathname === "/startup-lab" || location.pathname.startsWith("/startup-lab/")
                : location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-link ${isActive ? "active" : ""}`}
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default SiteNavRouter;
