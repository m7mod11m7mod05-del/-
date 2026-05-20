import { useI18n } from "@/contexts/I18nContext";
import { Globe } from "lucide-react";

const LangToggle = () => {
  const { lang, setLang } = useI18n();

  return (
    <button
      onClick={() => setLang(lang === "ar" ? "en" : "ar")}
      className="p-2 rounded-lg hover:bg-accent transition-colors text-foreground flex items-center gap-1.5"
      title={lang === "ar" ? "English" : "العربية"}
      aria-label={lang === "ar" ? "Switch to English" : "التبديل للعربية"}
    >
      <Globe className="w-4 h-4" />
      <span className="text-xs font-medium">{lang === "ar" ? "EN" : "ع"}</span>
    </button>
  );
};

export default LangToggle;
