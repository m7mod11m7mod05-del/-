import { projectSeoTemplates, renderProjectSeoTemplate } from "@/data/projectSeoTemplates";
import type { ShareLang } from "@/utils/projectSlug";

export const truncateSeoText = (value: string, maxLength = 155) =>
  value && value.length > maxLength ? `${value.slice(0, maxLength - 1).trim()}…` : value;

export const buildProjectSeoTitle = (lang: ShareLang, values: { projectTitle: string; sector?: string }, explicit?: string) =>
  explicit || renderProjectSeoTemplate(projectSeoTemplates[lang].title, values);

export const buildProjectSeoDescription = (lang: ShareLang, values: { projectTitle: string; sector?: string }, explicit?: string) =>
  truncateSeoText(explicit || renderProjectSeoTemplate(projectSeoTemplates[lang].description, values));

export const setMetaContent = (selector: string, attribute: "name" | "property", key: string, content: string) => {
  if (typeof document === "undefined") return;
  let element = document.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
};

export const setLinkHref = (selector: string, rel: string, href: string, extraAttributes: Record<string, string> = {}) => {
  if (typeof document === "undefined") return;
  let element = document.querySelector<HTMLLinkElement>(selector);
  if (!element) {
    element = document.createElement("link");
    element.rel = rel;
    Object.entries(extraAttributes).forEach(([key, value]) => element?.setAttribute(key, value));
    document.head.appendChild(element);
  }
  element.href = href;
  Object.entries(extraAttributes).forEach(([key, value]) => element?.setAttribute(key, value));
};
