import { Link } from "react-router-dom";
import { useI18n } from "@/contexts/I18nContext";

const SiteFooter = () => {
  const { t } = useI18n();

  const quickLinks = [
    { label: t("nav.home"), path: "/" },
    { label: t("nav.projects"), path: "/projects" },
    { label: t("nav.search"), path: "/search" },
    { label: t("nav.community"), path: "/community" },
    { label: t("nav.about"), path: "/about" },
    { label: t("nav.contact"), path: "/contact" },
  ];

  const economyLinks = [
    { label: t("economy.community"), path: "/discussions/community" },
    { label: t("economy.collaborative"), path: "/discussions/collaborative" },
    { label: t("economy.knowledge"), path: "/discussions/knowledge" },
    { label: t("economy.sustainable"), path: "/discussions/circular" },
    { label: t("economy.digital"), path: "/discussions/digital" },
  ];

  return (
    <footer className="bg-foreground text-background py-12" role="contentinfo">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-10">
          <div>
            <h3 className="text-lg font-bold mb-4">{t("footer.title")}</h3>
            <p className="text-background/70 text-sm leading-relaxed">{t("footer.desc")}</p>
          </div>
          <div>
            <h3 className="text-lg font-bold mb-4">{t("footer.quickLinks")}</h3>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.path}>
                  <Link to={link.path} className="text-background/70 hover:text-background text-sm transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-lg font-bold mb-4">{t("footer.economySections")}</h3>
            <ul className="space-y-2">
              {economyLinks.map((link) => (
                <li key={link.path}>
                  <Link to={link.path} className="text-background/70 hover:text-background text-sm transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-background/20 pt-6 text-center">
          <p className="text-background/60 text-sm">
            © {new Date().getFullYear()} {t("footer.copyright")}
          </p>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
