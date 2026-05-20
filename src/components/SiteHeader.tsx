import { User, LogIn, LogOut, LayoutDashboard, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { Link } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";
import LangToggle from "./LangToggle";

const SiteHeader = () => {
  const { user, profile, roles, signOut } = useAuth();
  const { t } = useI18n();
  const isAdmin = roles.some((r) => r.role === "admin");

  return (
    <header className="bg-background py-3 px-4 border-b border-border" role="banner">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
          {user ? (
            <>
              <NotificationBell />
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="outline" size="sm" className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/10">
                    <Shield className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("nav.admin")}</span>
                  </Button>
                </Link>
              )}
              <Link to="/dashboard">
                <Button variant="default" size="sm" className="gap-2">
                  <LayoutDashboard className="w-4 h-4" />
                  <span className="hidden sm:inline">{profile?.display_name || t("auth.login")}</span>
                </Button>
              </Link>
              <Button variant="ghost" size="sm" className="gap-2 text-foreground" onClick={signOut}>
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">{t("auth.logout")}</span>
              </Button>
            </>
          ) : (
            <>
              <Link to="/auth">
                <Button variant="default" size="sm" className="gap-2">
                  <User className="w-4 h-4" />
                  {t("auth.signup")}
                </Button>
              </Link>
              <Link to="/auth">
                <Button variant="ghost" size="sm" className="gap-2 text-foreground">
                  <LogIn className="w-4 h-4" />
                  {t("auth.login")}
                </Button>
              </Link>
            </>
          )}
        </div>
        <div className="text-left">
          <h1 className="text-xl font-bold text-primary">{t("site.title")}</h1>
          <p className="text-sm text-muted-foreground hidden sm:block">{t("site.subtitle")}</p>
        </div>
      </div>
    </header>
  );
};

export default SiteHeader;
