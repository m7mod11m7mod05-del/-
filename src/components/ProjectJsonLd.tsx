type ShareLang = "ar" | "en" | "fr";

type SchemaType = "CreativeWork" | "SoftwareApplication" | "Product" | "Organization" | "Offer" | "Article";

interface ProjectJsonLdProps {
  title: string;
  description?: string;
  author?: string;
  dateCreated?: string;
  dateModified?: string;
  url?: string;
  image?: string;
  sector?: string;
  country?: string;
  city?: string;
  stage?: string;
  fundingType?: string;
  status?: string;
  projectType?: string;
  project?: Record<string, unknown>;
  lang?: ShareLang;
  alternateUrls?: Partial<Record<ShareLang | "x-default", string>>;
  breadcrumbs?: Array<{ name: string; url: string }>;
  relatedProjects?: Array<{ name: string; url: string; description?: string }>;
}

const stripUndefined = <T extends Record<string, unknown>>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== "" && item !== null));

const getString = (project: Record<string, unknown> | undefined, keys: string[]) => {
  if (!project) return "";
  for (const key of keys) {
    const value = project[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
};

const normalize = (value = "") =>
  value
    .toLowerCase()
    .replace(/[\s_-]+/g, "-")
    .trim();

const detectSchemaTypes = (project: Record<string, unknown> | undefined, sector?: string, projectType?: string): SchemaType[] => {
  const explicitType = getString(project, ["schema_type", "structured_data_type", "project_schema_type", "project_type", "type"]);
  const source = normalize([explicitType, projectType, sector, getString(project, ["sector", "category", "industry"])].filter(Boolean).join(" "));
  const types = new Set<SchemaType>(["CreativeWork"]);

  if (/software|application|app|mobile|saas|platform|technology|tech|digital/.test(source)) {
    types.add("SoftwareApplication");
  }

  if (/product|commerce|marketplace|device|hardware|manufacturing/.test(source)) {
    types.add("Product");
  }

  if (/organization|company|startup|business|venture/.test(source) || getString(project, ["company_name", "organization_name", "startup_name"])) {
    types.add("Organization");
  }

  if (/fund|invest|seed|pre-seed|series|grant|loan|offer/.test(source) || getString(project, ["funding_type", "required_funding_type", "funding_need", "investment_type", "finance_type"])) {
    types.add("Offer");
  }

  if (/article|research|study|paper|report/.test(source)) {
    types.add("Article");
  }

  return Array.from(types);
};

const ProjectJsonLd = ({
  title,
  description,
  author,
  dateCreated,
  dateModified,
  url,
  image,
  sector,
  country,
  city,
  stage,
  fundingType,
  status,
  projectType,
  project,
  lang = "ar",
  alternateUrls,
  breadcrumbs = [],
  relatedProjects = [],
}: ProjectJsonLdProps) => {
  const pageUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const origin = pageUrl ? new URL(pageUrl).origin : typeof window !== "undefined" ? window.location.origin : "";
  const languageMap: Record<ShareLang, string> = { ar: "ar", en: "en", fr: "fr" };
  const schemaTypes = detectSchemaTypes(project, sector, projectType);
  const publisherName = getString(project, ["publisher_name", "platform_name"]) || "Ibtekar";
  const publisherUrl = getString(project, ["publisher_url", "platform_url"]) || origin;
  const organizationName = getString(project, ["company_name", "organization_name", "startup_name", "owner_company"]);
  const applicationCategory = getString(project, ["application_category", "app_category"]) || sector;
  const operatingSystem = getString(project, ["operating_system", "platforms", "supported_platforms"]);
  const projectStatus = status || getString(project, ["status", "project_status"]);
  const projectStage = stage || getString(project, ["stage", "project_stage", "phase", "development_stage"]);
  const requiredFunding = fundingType || getString(project, ["funding_type", "required_funding_type", "funding_need", "investment_type", "finance_type"]);
  const targetAudience = getString(project, ["target_audience", "audience", "customers", "beneficiaries", "market_segment"]);
  const revenueModel = getString(project, ["revenue_model", "business_model", "monetization_model", "profit_model"]);
  const sameAs = [
    getString(project, ["website", "website_url", "external_url"]),
    getString(project, ["linkedin_url"]),
    getString(project, ["facebook_url"]),
    getString(project, ["twitter_url", "x_url"]),
  ].filter(Boolean);

  const publisherNode = stripUndefined({
    "@type": "Organization",
    "@id": `${origin || pageUrl}#publisher`,
    name: publisherName,
    url: publisherUrl || undefined,
    logo: getString(project, ["publisher_logo", "platform_logo"]) || undefined,
  });

  const baseEntity = stripUndefined({
    "@type": "CreativeWork",
    "@id": `${pageUrl}#project`,
    name: title,
    headline: title,
    description: description || "",
    url: pageUrl,
    image: image || undefined,
    inLanguage: languageMap[lang],
    author: author ? { "@type": "Person", name: author } : undefined,
    creator: author ? { "@type": "Person", name: author } : undefined,
    publisher: { "@id": `${origin || pageUrl}#publisher` },
    dateCreated,
    dateModified,
    about: sector,
    keywords: [sector, country, city, projectStage, requiredFunding, projectStatus].filter(Boolean).join(", ") || undefined,
    genre: sector || undefined,
    audience: targetAudience ? { "@type": "Audience", audienceType: targetAudience } : undefined,
    contentLocation: country || city ? stripUndefined({ "@type": "Place", name: [country, city].filter(Boolean).join(" / ") }) : undefined,
    additionalType: schemaTypes.filter((item) => item !== "CreativeWork").map((item) => `https://schema.org/${item}`),
    sameAs: sameAs.length ? sameAs : undefined,
    isRelatedTo: relatedProjects.map((item) =>
      stripUndefined({
        "@type": "CreativeWork",
        name: item.name,
        url: item.url,
        description: item.description,
      }),
    ),
  });

  const optionalEntityNodes = schemaTypes
    .filter((type) => type !== "CreativeWork")
    .map((type) => {
      if (type === "SoftwareApplication") {
        return stripUndefined({
          "@type": "SoftwareApplication",
          "@id": `${pageUrl}#software-application`,
          name: title,
          description: description || "",
          url: pageUrl,
          image: image || undefined,
          inLanguage: languageMap[lang],
          applicationCategory: applicationCategory || undefined,
          operatingSystem: operatingSystem || "Web",
          publisher: { "@id": `${origin || pageUrl}#publisher` },
          offers: requiredFunding ? { "@id": `${pageUrl}#funding-offer` } : undefined,
        });
      }

      if (type === "Product") {
        return stripUndefined({
          "@type": "Product",
          "@id": `${pageUrl}#product`,
          name: title,
          description: description || "",
          url: pageUrl,
          image: image || undefined,
          brand: organizationName ? { "@type": "Organization", name: organizationName } : { "@id": `${origin || pageUrl}#publisher` },
          category: sector || undefined,
          offers: requiredFunding ? { "@id": `${pageUrl}#funding-offer` } : undefined,
        });
      }

      if (type === "Organization") {
        return stripUndefined({
          "@type": "Organization",
          "@id": `${pageUrl}#organization`,
          name: organizationName || title,
          description: description || "",
          url: pageUrl,
          logo: image || undefined,
          foundingLocation: country || city ? stripUndefined({ "@type": "Place", name: [country, city].filter(Boolean).join(" / ") }) : undefined,
          sameAs: sameAs.length ? sameAs : undefined,
        });
      }

      if (type === "Offer") {
        return stripUndefined({
          "@type": "Offer",
          "@id": `${pageUrl}#funding-offer`,
          name: requiredFunding || title,
          description: requiredFunding ? `${title} - ${requiredFunding}` : description || "",
          url: pageUrl,
          availability: projectStatus ? `https://schema.org/${projectStatus === "active" ? "InStock" : "PreOrder"}` : undefined,
          itemOffered: { "@id": `${pageUrl}#project` },
          seller: { "@id": `${origin || pageUrl}#publisher` },
          businessFunction: "https://schema.org/InvestAction",
        });
      }

      return stripUndefined({
        "@type": "Article",
        "@id": `${pageUrl}#article`,
        headline: title,
        name: title,
        description: description || "",
        url: pageUrl,
        image: image || undefined,
        inLanguage: languageMap[lang],
        author: author ? { "@type": "Person", name: author } : { "@id": `${origin || pageUrl}#publisher` },
        publisher: { "@id": `${origin || pageUrl}#publisher` },
        datePublished: dateCreated,
        dateModified,
        mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      });
    });

  const webPageNode = stripUndefined({
    "@type": "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: title,
    description: description || "",
    inLanguage: languageMap[lang],
    primaryImageOfPage: image ? { "@type": "ImageObject", url: image } : undefined,
    publisher: { "@id": `${origin || pageUrl}#publisher` },
    mainEntity: { "@id": `${pageUrl}#project` },
    breadcrumb: breadcrumbs.length > 0 ? { "@id": `${pageUrl}#breadcrumb` } : undefined,
    relatedLink: relatedProjects.map((item) => item.url),
    alternateName: alternateUrls
      ? Object.entries(alternateUrls).map(([language, href]) => `${language}: ${href}`)
      : undefined,
  });

  const breadcrumbNode = breadcrumbs.length
    ? {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: breadcrumbs.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      }
    : null;

  const relatedListNode = relatedProjects.length
    ? {
        "@type": "ItemList",
        "@id": `${pageUrl}#related-projects`,
        name: "Related projects",
        itemListElement: relatedProjects.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: item.url,
          name: item.name,
        })),
      }
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [publisherNode, webPageNode, baseEntity, ...optionalEntityNodes, breadcrumbNode, relatedListNode].filter(Boolean),
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />;
};

export default ProjectJsonLd;
