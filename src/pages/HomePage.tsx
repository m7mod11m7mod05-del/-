import { useNavigate } from "react-router-dom";
import HeroSection from "@/components/HeroSection";
import StatsSection from "@/components/StatsSection";
import EconomySection from "@/components/EconomySection";
import AboutSection from "@/components/AboutSection";
import ContactSection from "@/components/ContactSection";
import SiteFooter from "@/components/SiteFooter";

const HomePage = () => {
  const navigate = useNavigate();

  const handleNavigate = (page: string) => {
    if (page === "search") navigate("/search");
    else if (page === "projects") navigate("/projects");
  };

  return (
    <>
      <HeroSection onNavigate={handleNavigate} />
      <StatsSection />
      <EconomySection />
      <AboutSection />
      <ContactSection />
      <SiteFooter />
    </>
  );
};

export default HomePage;
