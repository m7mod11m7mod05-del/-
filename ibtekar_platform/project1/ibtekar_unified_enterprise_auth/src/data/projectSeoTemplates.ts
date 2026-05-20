import type { ShareLang } from "@/utils/projectSlug";

export const projectSeoTemplates: Record<ShareLang, { title: string; description: string; shareCta: string }> = {
  ar: {
    title: "{projectTitle} | صفحة مشروع عامة | ابتكار",
    description: "اكتشف مشروع {projectTitle} في قطاع {sector}. صفحة عامة قابلة للمشاركة مع المستثمرين والحاضنات وجهات التمويل.",
    shareCta: "شارك رابط مشروعك مع المستثمرين لزيادة فرص ظهوره.",
  },
  en: {
    title: "{projectTitle} | Public project page | Ibtekar",
    description: "Discover {projectTitle} in {sector}. A public project page ready to share with investors, incubators and funders.",
    shareCta: "Share your project link with investors to increase its visibility.",
  },
  fr: {
    title: "{projectTitle} | Page publique du projet | Ibtekar",
    description: "Découvrez {projectTitle} dans le secteur {sector}. Une page publique prête à être partagée avec investisseurs et incubateurs.",
    shareCta: "Partagez le lien de votre projet avec les investisseurs pour augmenter sa visibilité.",
  },
};

export const renderProjectSeoTemplate = (template: string, values: Record<string, string | undefined>) =>
  template.replace(/\{([^}]+)\}/g, (_match, key) => values[key] || "").replace(/\s+/g, " ").trim();
