import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { useToast } from "@/hooks/use-toast";
import { sanitizeMultilineText } from "@/lib/validation";
import { buildProjectShareUrl } from "@/lib/projectShare";
import { Button } from "@/components/ui/button";
import ProjectJsonLd from "@/components/ProjectJsonLd";
import { PeerReviewForm, PeerReviewSummary } from "@/components/PeerReview";
import FollowButton from "@/components/FollowButton";
import KanbanBoard from "@/components/KanbanBoard";
import {
  ThumbsUp, ThumbsDown, MessageCircle, Share2, ArrowRight,
  BookOpen, Sprout, Leaf, Stethoscope, FlaskConical, Factory, Zap, Building2,
  Twitter, Facebook, Link as LinkIcon, Send, Trash2
} from "lucide-react";

const sectorIcons: Record<string, any> = {
  education: BookOpen, agriculture: Sprout, environment: Leaf,
  medical: Stethoscope, science: FlaskConical, industry: Factory,
  energy: Zap, urban: Building2,
};
const sectorLabels: Record<string, string> = {
  education: "التعليم", agriculture: "الزراعة", environment: "البيئة",
  medical: "الطب", science: "العلوم", industry: "الصناعة",
  energy: "الطاقة", urban: "التطوير العمراني",
};
const statusLabels: Record<string, string> = {
  idea: "فكرة", planning: "تخطيط", development: "تطوير", testing: "اختبار", completed: "مكتمل",
};
const statusColors: Record<string, string> = {
  idea: "bg-stat-yellow/20 text-stat-yellow", planning: "bg-stat-purple/20 text-stat-purple",
  development: "bg-stat-blue/20 text-stat-blue", testing: "bg-primary/10 text-primary",
  completed: "bg-stat-green/20 text-stat-green",
};

const ProjectDetailPage = () => {
  const { projectId } = useParams();
  const { user, session } = useAuth();
  const { requireAuth } = useRequireAuth();
  const { toast } = useToast();

  const [project, setProject] = useState<any>(null);
  const [votes, setVotes] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const [showShareMenu, setShowShareMenu] = useState(false);

  const fetchProject = async () => {
    const { data } = await mysql.from("projects").select("*").eq("id", projectId).single();
    setProject(data);
  };

  const fetchVotes = async () => {
    const { data } = await mysql.from("votes").select("*").eq("project_id", projectId);
    setVotes(data || []);
  };

  const fetchComments = async () => {
    const { data } = await mysql
      .from("comments")
      .select("*, profiles:user_id(display_name, avatar_url)")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });
    setComments(data || []);
  };

  useEffect(() => {
    if (projectId) {
      Promise.all([fetchProject(), fetchVotes(), fetchComments()]).then(() => setLoading(false));
    }
  }, [projectId]);

  const upVotes = votes.filter((v) => v.vote_type === "up").length;
  const downVotes = votes.filter((v) => v.vote_type === "down").length;
  const userVote = votes.find((v) => v.user_id === user?.id);

  const handleVote = async (type: "up" | "down") => {
    if (!requireAuth("التصويت")) return;

    if (userVote) {
      if (userVote.vote_type === type) {
        await mysql.from("votes").delete().eq("id", userVote.id);
      } else {
        await mysql.from("votes").update({ vote_type: type }).eq("id", userVote.id);
      }
    } else {
      const { data } = await mysql.from("votes").insert({ project_id: projectId, user_id: user!.id, vote_type: type }).select().single();
      if (data) {
        mysql.functions.invoke("notify-activity", {
          body: { type: "vote", project_id: projectId, actor_user_id: user!.id },
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
        });
      }
    }
    fetchVotes();
  };

  const handleComment = async () => {
    if (!requireAuth("التعليق")) return;
    const sanitizedComment = sanitizeMultilineText(commentText, 2000);
    if (!sanitizedComment) return;

    const { data } = await mysql.from("comments").insert({
      project_id: projectId,
      user_id: user!.id,
      content: sanitizedComment,
    }).select().single();
    setCommentText("");
    fetchComments();
    toast({ title: "تم إضافة التعليق" });
    if (data) {
      mysql.functions.invoke("notify-activity", {
        body: { type: "comment", project_id: projectId, actor_user_id: user!.id },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    await mysql.from("comments").delete().eq("id", commentId);
    fetchComments();
    toast({ title: "تم حذف التعليق" });
  };

  const shareUrl = project ? buildProjectShareUrl(project, "ar") : window.location.href;
  const shareTitle = project?.title || "";

  const shareLinks = [
    { icon: Twitter, label: "تويتر", url: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}` },
    { icon: Facebook, label: "فيسبوك", url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}` },
  ];

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    toast({ title: "تم نسخ الرابط" });
    setShowShareMenu(false);
  };

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground">جاري التحميل...</div>;
  if (!project) return <div className="container mx-auto px-4 py-20 text-center text-muted-foreground">المشروع غير موجود</div>;

  const SectorIcon = sectorIcons[project.sector] || BookOpen;

  return (
    <div className="container mx-auto px-4 py-8">
      <ProjectJsonLd
        title={project.title}
        description={project.description}
        author={project.author_name}
        dateCreated={project.created_at}
        dateModified={project.updated_at}
      />
      {/* Back */}
      <Link to="/projects" className="inline-flex items-center gap-2 text-primary hover:underline mb-6 text-sm">
        <ArrowRight className="w-4 h-4" />
        العودة للمشروعات
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Project Card */}
          <div className="bg-card rounded-2xl shadow-md border border-border p-8">
            <div className="flex items-center gap-3 mb-4">
              <SectorIcon className="w-6 h-6 text-primary" />
              <span className="text-sm text-muted-foreground">{sectorLabels[project.sector]}</span>
              <span className={`text-xs px-3 py-1 rounded-full font-medium ${statusColors[project.status]}`}>
                {statusLabels[project.status]}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-4">{project.title}</h1>
            <p className="text-muted-foreground leading-relaxed mb-6">{project.description}</p>
            <div className="flex items-center justify-between text-sm text-muted-foreground border-t border-border pt-4">
              <div className="flex items-center gap-3">
                <span>{project.author_name || "مجهول"}</span>
                <FollowButton targetType="project" targetId={project.id} />
              </div>
              <span>{new Date(project.created_at).toLocaleDateString("ar-SA")}</span>
            </div>
          </div>

          {/* Kanban Board */}
          <KanbanBoard projectId={project.id} isOwner={!!user && user.id === project.author_id} />

          {/* Comments Section */}
          <div className="bg-card rounded-2xl shadow-md border border-border p-6">
            <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" />
              التعليقات ({comments.length})
            </h2>

            {/* Comment Input */}
            <div className="flex gap-3 mb-6">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={user ? "اكتب تعليقك هنا..." : "سجل دخولك للتعليق..."}
                className="flex-1 px-4 py-3 border border-border rounded-xl bg-background text-foreground min-h-[80px] resize-none"
                dir="rtl"
              />
              <Button onClick={handleComment} size="icon" className="self-end h-10 w-10">
                <Send className="w-4 h-4" />
              </Button>
            </div>

            {/* Comments List */}
            <div className="space-y-4">
              {comments.length === 0 ? (
                <p className="text-center text-muted-foreground py-6">لا توجد تعليقات بعد. كن أول من يعلق!</p>
              ) : (
                comments.map((comment: any) => (
                  <div key={comment.id} className="border border-border rounded-xl p-4 hover:bg-accent/30 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                          <span className="text-xs font-bold text-primary">
                            {(comment.profiles?.display_name || "م")[0]}
                          </span>
                        </div>
                        <span className="text-sm font-medium text-foreground">
                          {comment.profiles?.display_name || "مستخدم"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comment.created_at).toLocaleDateString("ar-SA")}
                        </span>
                      </div>
                      {user?.id === comment.user_id && (
                        <button onClick={() => handleDeleteComment(comment.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-foreground text-sm leading-relaxed pr-10">{comment.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Voting */}
          <div className="bg-card rounded-2xl shadow-md border border-border p-6">
            <h3 className="text-lg font-bold text-foreground mb-4">تقييم المشروع</h3>
            <div className="flex items-center justify-center gap-6">
              <button
                onClick={() => handleVote("up")}
                className={`flex flex-col items-center gap-1 p-4 rounded-xl transition-all ${
                  userVote?.vote_type === "up"
                    ? "bg-stat-green/20 text-stat-green scale-110"
                    : "bg-muted text-muted-foreground hover:bg-stat-green/10 hover:text-stat-green"
                }`}
              >
                <ThumbsUp className="w-7 h-7" />
                <span className="text-lg font-bold">{upVotes}</span>
              </button>
              <button
                onClick={() => handleVote("down")}
                className={`flex flex-col items-center gap-1 p-4 rounded-xl transition-all ${
                  userVote?.vote_type === "down"
                    ? "bg-destructive/20 text-destructive scale-110"
                    : "bg-muted text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                }`}
              >
                <ThumbsDown className="w-7 h-7" />
                <span className="text-lg font-bold">{downVotes}</span>
              </button>
            </div>
            <p className="text-center text-xs text-muted-foreground mt-3">
              {user ? "اضغط للتصويت أو إلغاء التصويت" : "سجل دخولك للتصويت"}
            </p>
          </div>

          {/* Share */}
          <div className="bg-card rounded-2xl shadow-md border border-border p-6 relative">
            <h3 className="text-lg font-bold text-foreground mb-4">مشاركة المشروع</h3>
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => setShowShareMenu(!showShareMenu)}
            >
              <Share2 className="w-4 h-4" />
              مشاركة
            </Button>
            {showShareMenu && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg p-3 z-20 space-y-2">
                {shareLinks.map((link, i) => (
                  <a
                    key={i}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-foreground text-sm"
                  >
                    <link.icon className="w-4 h-4" />
                    {link.label}
                  </a>
                ))}
                <button
                  onClick={copyLink}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent transition-colors text-foreground text-sm w-full"
                >
                  <LinkIcon className="w-4 h-4" />
                  نسخ الرابط
                </button>
              </div>
            )}
          </div>

          {/* Peer Review */}
          {projectId && <PeerReviewSummary projectId={projectId} />}
          {projectId && <PeerReviewForm projectId={projectId} />}

          {/* Project Info */}
          <div className="bg-card rounded-2xl shadow-md border border-border p-6">
            <h3 className="text-lg font-bold text-foreground mb-4">معلومات المشروع</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">القطاع</span>
                <span className="text-foreground font-medium">{sectorLabels[project.sector]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">نوع الاقتصاد</span>
                <span className="text-foreground font-medium">{project.economy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">الحالة</span>
                <span className="text-foreground font-medium">{statusLabels[project.status]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">التصويتات</span>
                <span className="text-foreground font-medium">{upVotes - downVotes}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">التعليقات</span>
                <span className="text-foreground font-medium">{comments.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailPage;
