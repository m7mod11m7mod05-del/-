import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, FlaskConical, FolderOpen, Lightbulb, Plus, Handshake, Search, BookOpen, Sprout, Leaf, Stethoscope, Factory, Zap, Building2, Smartphone, ExternalLink, ThumbsUp, type LucideIcon } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import AddProjectDialog from "./AddProjectDialog";

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2, applications: Smartphone,
};

const SectorActionPage = () => {
  const { sectionId, sectorId, actionType } = useParams();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const economyDbMap: Record<string, string> = {
    community: "community", collaborative: "collaborative",
    knowledge: "knowledge", circular: "sustainable", digital: "digital",
  };
  const dbEconomy = economyDbMap[sectionId || ""] || sectionId;
  const economyKey = sectionId === "circular" ? "sustainable" : sectionId;

  const sectionName = t(`economy.${economyKey}`);
  const sectorName = t(`sector.${sectorId}`);
  const SectorIcon = sectorIcons[sectorId || ""] || BookOpen;
  const ChevronIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  const actionConfig: Record<string, { title: string; desc: string; icon: LucideIcon; color: string; statusFilter?: string }> = {
    research: { title: t("sectorAction.research"), desc: t("sectorAction.research.desc"), icon: FlaskConical, color: "from-stat-purple to-stat-purple/70" },
    projects: { title: t("sectorAction.projects"), desc: t("sectorAction.projects.desc"), icon: FolderOpen, color: "from-primary to-primary/70", statusFilter: "!idea" },
    ideas: { title: t("sectorAction.addIdea"), desc: t("sectorAction.addIdea.desc"), icon: Lightbulb, color: "from-stat-yellow to-stat-yellow/70", statusFilter: "idea" },
    "add-project": { title: t("sectorAction.addProject"), desc: t("sectorAction.addProject.desc"), icon: Plus, color: "from-destructive to-destructive/70" },
    opportunities: { title: t("sectorAction.opportunities"), desc: t("sectorAction.opportunities.desc"), icon: Handshake, color: "from-stat-green to-stat-green/70" },
  };

  const refetchItems = () => {
    setLoading(true);
    mysql
      .from("projects")
      .select("*")
      .eq("economy", dbEconomy)
      .eq("sector", sectorId ?? "")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setItems(data || []);
        setLoading(false);
      });
  };

  const config = actionConfig[actionType || ""] || actionConfig.research;
  const ActionIcon = config.icon;

  useEffect(() => {
    const fetchItems = async () => {
      setLoading(true);
      let query = mysql
        .from("projects")
        .select("*")
        .eq("economy", dbEconomy)
        .eq("sector", sectorId)
        .order("created_at", { ascending: false });

      if (actionType === "ideas") {
        query = query.eq("status", "idea");
      } else if (actionType === "projects") {
        query = query.neq("status", "idea");
      } else if (actionType === "research") {
        // Show all projects as research items
      } else if (actionType === "opportunities") {
        query = query.in("status", ["idea", "planning"]);
      }
      // add-project page shows form, still fetch recent ones

      const { data } = await query;
      setItems(data || []);
      setLoading(false);
    };
    fetchItems();
  }, [dbEconomy, sectorId, actionType]);

  const statusColors: Record<string, string> = {
    idea: "bg-stat-yellow/20 text-stat-yellow",
    planning: "bg-stat-purple/20 text-stat-purple",
    development: "bg-stat-blue/20 text-stat-blue",
    testing: "bg-primary/10 text-primary",
    completed: "bg-stat-green/20 text-stat-green",
  };

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-6 text-sm text-muted-foreground flex-wrap">
        <Link to="/" className="hover:text-primary transition-colors">{t("nav.home")}</Link>
        <ChevronIcon className="w-4 h-4" />
        <Link to={`/sector/${sectionId}/${sectorId}`} className="hover:text-primary transition-colors">{sectorName}</Link>
        <ChevronIcon className="w-4 h-4" />
        <span className="text-foreground font-medium">{config.title}</span>
      </div>

      {/* Hero Header */}
      <div className={`bg-gradient-to-br ${config.color} rounded-2xl p-8 mb-8 text-white relative overflow-hidden`}>
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-12 translate-x-12" />
        <div className="absolute bottom-0 left-0 w-20 h-20 bg-white/5 rounded-full translate-y-8 -translate-x-8" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center">
              <ActionIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-white/70 text-sm">{sectionName} · {sectorName}</p>
              <h1 className="text-2xl md:text-3xl font-bold">{config.title}</h1>
            </div>
          </div>
          <p className="text-white/80 text-lg max-w-2xl">{config.desc}</p>
        </div>
      </div>

      {/* Add Project Form for add-project action */}
      {actionType === "add-project" && (
        <div className="mb-8 text-center">
          <AddProjectDialog onProjectAdded={refetchItems} defaultEconomy={dbEconomy} defaultSector={sectorId} />
        </div>
      )}

      {/* Add Idea - same as add project but with idea status */}
      {actionType === "ideas" && (
        <div className="mb-8 text-center">
          <AddProjectDialog onProjectAdded={refetchItems} defaultEconomy={dbEconomy} defaultSector={sectorId} />
        </div>
      )}

      {/* Items List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-card rounded-xl border border-border p-6 animate-pulse">
              <div className="h-5 bg-muted rounded w-3/4 mb-3" />
              <div className="h-4 bg-muted rounded w-full mb-2" />
              <div className="h-4 bg-muted rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <ActionIcon className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">{t("sectorAction.noItems")}</p>
          <p className="text-sm text-muted-foreground mt-1">{t("sectorAction.addFirst")}</p>
          {(actionType === "add-project" || actionType === "ideas") && (
            <div className="mt-6">
              <AddProjectDialog onProjectAdded={refetchItems} defaultEconomy={dbEconomy} defaultSector={sectorId} />
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item, i) => (
            <Link
              to={`/project/${item.id}`}
              key={item.id}
              className="bg-card rounded-xl border border-border p-6 hover:shadow-lg hover:border-primary/30 transition-all group opacity-0 animate-[fadeSlideUp_0.5s_ease-out_forwards]"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <SectorIcon className="w-4 h-4 text-primary" />
                  <span className="text-xs text-muted-foreground">{sectorName}</span>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[item.status] || ""}`}>
                  {t(`status.${item.status}`)}
                </span>
              </div>
              <h3 className="font-bold text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-2">{item.title}</h3>
              {item.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{item.description}</p>}
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{item.author_name || t("projects.unknown")}</span>
                <span>{new Date(item.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
              </div>
              {item.region && (
                <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                  <span>📍</span>
                  <span>{item.region}{item.country ? ` · ${t(`country.${item.country}`)}` : ""}</span>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}

      {/* Back button */}
      <div className="mt-10 text-center">
        <Link to={`/sector/${sectionId}/${sectorId}`} className="inline-flex items-center gap-2 text-primary hover:underline font-medium">
          {lang === "ar" ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          {t("sectorAction.backToSector")}
        </Link>
      </div>
    </div>
  );
};

export default SectorActionPage;