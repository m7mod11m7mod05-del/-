import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, Lightbulb, Plus, Handshake, FlaskConical, FolderOpen, BookOpen, Sprout, Leaf, Stethoscope, Factory, Zap, Building2, Smartphone, ThumbsUp, MessageSquare } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import AddProjectDialog from "./AddProjectDialog";

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2, applications: Smartphone,
};

const SectorPage = () => {
  const { sectionId, sectorId } = useParams();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [projects, setProjects] = useState<any[]>([]);
  const [ideas, setIdeas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const economyDbMap: Record<string, string> = {
    community: "community", collaborative: "collaborative",
    knowledge: "knowledge", circular: "sustainable", digital: "digital",
  };
  const dbEconomy = economyDbMap[sectionId || ""] || sectionId;
  const economyKey = sectionId === "circular" ? "sustainable" : sectionId;

  const sectionName = t(`economy.${economyKey}`);
  const sectorName = t(`sector.${sectorId}`);
  const sectorDesc = t(`sector.${sectorId}.desc`);
  const SectorIcon = sectorIcons[sectorId || ""] || BookOpen;
  const ChevronIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const { data } = await mysql
        .from("projects")
        .select("*")
        .eq("economy", dbEconomy)
        .eq("sector", sectorId)
        .order("created_at", { ascending: false });

      const allProjects = data || [];
      setProjects(allProjects.filter(p => p.status !== "idea"));
      setIdeas(allProjects.filter(p => p.status === "idea"));
      setLoading(false);
    };
    fetch();
  }, [dbEconomy, sectorId]);

  if (!sectorId || sectorName === `sector.${sectorId}`) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold text-foreground">{t("sectorPage.notFound")}</h1>
        <Link to="/" className="text-primary hover:underline mt-4 inline-block">{t("sectorPage.backHome")}</Link>
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    idea: "bg-stat-yellow/20 text-stat-yellow",
    planning: "bg-stat-purple/20 text-stat-purple",
    development: "bg-stat-blue/20 text-stat-blue",
    testing: "bg-primary/10 text-primary",
    completed: "bg-stat-green/20 text-stat-green",
  };

  const ProjectCard = ({ project }: { project: any }) => (
    <Link to={`/project/${project.id}`} className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 transition-all group">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <SectorIcon className="w-4 h-4 text-primary" />
          <span className="text-xs text-muted-foreground">{sectorName}</span>
        </div>
        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[project.status] || ""}`}>
          {t(`status.${project.status}`)}
        </span>
      </div>
      <h3 className="font-bold text-foreground mb-2 group-hover:text-primary transition-colors">{project.title}</h3>
      {project.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{project.description}</p>}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{project.author_name || t("projects.unknown")}</span>
        <span>{new Date(project.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
      </div>
    </Link>
  );

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-6 text-sm text-muted-foreground flex-wrap">
        <Link to="/" className="hover:text-primary transition-colors">{t("nav.home")}</Link>
        <ChevronIcon className="w-4 h-4" />
        <span>{sectionName}</span>
        <ChevronIcon className="w-4 h-4" />
        <span className="text-foreground font-medium">{sectorName}</span>
      </div>

      {/* Sector Header */}
      <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-8 mb-8 border border-primary/20">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center">
            <SectorIcon className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">{sectorName}</h1>
            <p className="text-muted-foreground">{sectionName}</p>
          </div>
        </div>
        <p className="text-muted-foreground text-lg mb-6">{sectorDesc}</p>
        <div className="flex gap-6 flex-wrap">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-primary" />
            <span className="text-lg font-bold text-primary">{projects.length}</span>
            <span className="text-muted-foreground">{t("projects.project")}</span>
          </div>
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-stat-yellow" />
            <span className="text-lg font-bold text-stat-yellow">{ideas.length}</span>
            <span className="text-muted-foreground">{t("projects.idea")}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
        <Link to={`/sector/${sectionId}/${sectorId}/research`} className="bg-stat-purple text-white rounded-xl p-5 hover:shadow-lg hover:scale-[1.02] transition-all text-center">
          <FlaskConical className="w-8 h-8 mx-auto mb-2" />
          <span className="font-semibold text-sm">{t("action.research")}</span>
        </Link>
        <Link to={`/sector/${sectionId}/${sectorId}/projects`} className="bg-primary text-primary-foreground rounded-xl p-5 hover:shadow-lg hover:scale-[1.02] transition-all text-center">
          <FolderOpen className="w-8 h-8 mx-auto mb-2" />
          <span className="font-semibold text-sm">{t("action.projects")}</span>
        </Link>
        <Link to={`/sector/${sectionId}/${sectorId}/ideas`} className="bg-stat-yellow text-white rounded-xl p-5 hover:shadow-lg hover:scale-[1.02] transition-all text-center">
          <Lightbulb className="w-8 h-8 mx-auto mb-2" />
          <span className="font-semibold text-sm">{t("action.addIdea")}</span>
        </Link>
        <Link to={`/sector/${sectionId}/${sectorId}/add-project`} className="bg-destructive text-destructive-foreground rounded-xl p-5 hover:shadow-lg hover:scale-[1.02] transition-all text-center">
          <Plus className="w-8 h-8 mx-auto mb-2" />
          <span className="font-semibold text-sm">{t("action.addProject")}</span>
        </Link>
        <Link to={`/sector/${sectionId}/${sectorId}/opportunities`} className="bg-stat-green text-white rounded-xl p-5 hover:shadow-lg hover:scale-[1.02] transition-all text-center">
          <Handshake className="w-8 h-8 mx-auto mb-2" />
          <span className="font-semibold text-sm">{t("action.opportunities")}</span>
        </Link>
      </div>

      {/* Quick sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
        <Link to={`/discussions/${sectionId}/${sectorId}`} className="bg-card rounded-xl shadow-md p-6 border border-border hover:shadow-lg hover:border-primary/30 transition-all group">
          <MessageSquare className="w-10 h-10 text-primary mb-3" />
          <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">{t("sectorPage.discussion")}</h3>
          <p className="text-muted-foreground mt-2">{t("sectorPage.discussionDesc")}</p>
        </Link>
        <div className="bg-card rounded-xl shadow-md p-6 border border-border">
          <Lightbulb className="w-10 h-10 text-stat-yellow mb-3" />
          <h3 className="text-xl font-bold text-foreground">{t("sectorPage.ideas")}</h3>
          <p className="text-muted-foreground mt-2">{ideas.length} {t("sectorPage.ideasCount")}</p>
        </div>
      </div>

      {/* Recent Projects */}
      {loading ? (
        <div className="text-center py-8 text-muted-foreground">{t("common.loading")}</div>
      ) : (
        <>
          {projects.length > 0 && (
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">{t("sectorAction.projects")}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {projects.slice(0, 6).map((p) => <ProjectCard key={p.id} project={p} />)}
              </div>
            </div>
          )}
          {ideas.length > 0 && (
            <div>
              <h2 className="text-2xl font-bold text-foreground mb-4">{t("sectorPage.ideas")}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {ideas.slice(0, 6).map((p) => <ProjectCard key={p.id} project={p} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SectorPage;