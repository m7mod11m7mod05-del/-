import { Outlet } from "react-router-dom";
import SiteHeader from "./SiteHeader";
import SiteNavRouter from "./SiteNavRouter";
import BottomNav from "./BottomNav";
import AIAssistant from "./AIAssistant";
import { useBadgeChecker } from "@/hooks/useBadgeChecker";

const Layout = () => {
  useBadgeChecker();
  return (
    <div className="min-h-screen bg-background font-tajawal pb-16 md:pb-0">
      <SiteHeader />
      <SiteNavRouter />
      <Outlet />
      <BottomNav />
      <AIAssistant />
    </div>
  );
};

export default Layout;
