import { useState, useEffect } from "react";
import { MessageSquare, Users, Clock, ChevronLeft, ChevronRight, X, Plus, Trash2, Pin, Send, Shield } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeMultilineText, sanitizeText } from "@/lib/validation";

const economySections = [
  { id: "community", dbKey: "community", color: "bg-stat-blue" },
  { id: "collaborative", dbKey: "collaborative", color: "bg-stat-green" },
  { id: "knowledge", dbKey: "knowledge", color: "bg-stat-yellow" },
  { id: "circular", dbKey: "sustainable", color: "bg-stat-purple" },
  { id: "digital", dbKey: "digital", color: "bg-primary" },
];

const sectorIds = ["education", "agriculture", "environment", "medical", "science", "industry", "energy", "urban", "applications"];

const DiscussionRoomsPage = () => {
  const { sectionId, sectorId } = useParams();
  const { user, profile } = useAuth();
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [threads, setThreads] = useState<any[]>([]);
  const [replies, setReplies] = useState<any[]>([]);
  const [threadCounts, setThreadCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedThread, setSelectedThread] = useState<any>(null);
  const [replyText, setReplyText] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formContent, setFormContent] = useState("");
  const [sectorAdmins, setSectorAdmins] = useState<any[]>([]);

  const dbEconomy = economySections.find(e => e.id === sectionId)?.dbKey || sectionId;
  const ChevronIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  useEffect(() => {
    if (sectionId && sectorId) {
      fetchThreads();
      fetchSectorAdmins();
    } else {
      fetchThreadCounts();
    }
  }, [sectionId, sectorId]);

  const fetchThreadCounts = async () => {
    setLoading(true);
    const { data } = await mysql.from("discussion_threads").select("economy, sector");
    const counts: Record<string, number> = {};
    (data || []).forEach((t: any) => {
      const key = `${t.economy}-${t.sector}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    setThreadCounts(counts);
    setLoading(false);
  };

  const fetchThreads = async () => {
    setLoading(true);
    const { data } = await mysql
      .from("discussion_threads")
      .select("*")
      .eq("economy", dbEconomy)
      .eq("sector", sectorId)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });
    setThreads(data || []);

    // Fetch reply counts
    if (data?.length) {
      const ids = data.map((t: any) => t.id);
      const { data: replyData } = await mysql
        .from("discussion_replies")
        .select("thread_id")
        .in("thread_id", ids);
      const replyCounts: Record<string, number> = {};
      (replyData || []).forEach((r: any) => {
        replyCounts[r.thread_id] = (replyCounts[r.thread_id] || 0) + 1;
      });
      setThreads(prev => prev.map(t => ({ ...t, _replyCount: replyCounts[t.id] || 0 })));
    }
    setLoading(false);
  };

  const fetchSectorAdmins = async () => {
    if (!dbEconomy || !sectorId) return;
    const { data } = await mysql
      .from("sector_admins")
      .select("*, profiles:user_id(display_name, avatar_url)")
      .eq("economy", dbEconomy)
      .eq("sector", sectorId);
    setSectorAdmins(data || []);
  };

  const fetchReplies = async (threadId: string) => {
    const { data } = await mysql
      .from("discussion_replies")
      .select("*")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });
    setReplies(data || []);
  };

  const openThread = (thread: any) => {
    setSelectedThread(thread);
    fetchReplies(thread.id);
  };

  const isSectorAdmin = sectorAdmins.some(a => a.user_id === user?.id);

  const createThread = async () => {
    if (!user) { toast({ title: t("challenges.loginRequired"), variant: "destructive" }); return; }
    const title = sanitizeText(formTitle, 160);
    const content = sanitizeMultilineText(formContent, 2000);
    if (!title) return;
    
    const { error } = await mysql.from("discussion_threads").insert({
      economy: dbEconomy,
      sector: sectorId,
      title,
      content: content || null,
      author_id: user.id,
      author_name: profile?.display_name || user.email || "مستخدم",
    });
    
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    setShowForm(false);
    setFormTitle("");
    setFormContent("");
    fetchThreads();
    toast({ title: t("contact.success") });
  };

  const sendReply = async () => {
    const content = sanitizeMultilineText(replyText, 1000);
    if (!user || !selectedThread || !content) return;
    await mysql.from("discussion_replies").insert({
      thread_id: selectedThread.id,
      author_id: user.id,
      author_name: profile?.display_name || user.email || "مستخدم",
      content,
    });
    setReplyText("");
    fetchReplies(selectedThread.id);
  };

  const deleteThread = async (id: string) => {
    await mysql.from("discussion_threads").delete().eq("id", id);
    fetchThreads();
    if (selectedThread?.id === id) setSelectedThread(null);
    toast({ title: "تم الحذف" });
  };

  const togglePin = async (thread: any) => {
    await mysql.from("discussion_threads").update({ is_pinned: !thread.is_pinned }).eq("id", thread.id);
    fetchThreads();
  };

  // Thread detail view
  if (selectedThread) {
    return (
      <div className="container mx-auto px-4 py-8">
        <button onClick={() => setSelectedThread(null)} className="flex items-center gap-2 text-primary hover:underline mb-6 text-sm">
          {lang === "ar" ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          {t("sectorAction.backToSector")}
        </button>
        
        <div className="bg-card rounded-2xl border border-border shadow-md p-6 mb-6">
          {selectedThread.is_pinned && (
            <span className="inline-flex items-center gap-1 text-xs text-primary bg-primary/10 px-2 py-1 rounded-full mb-3">
              <Pin className="w-3 h-3" /> {lang === "ar" ? "مثبت" : "Pinned"}
            </span>
          )}
          <h1 className="text-2xl font-bold text-foreground mb-2">{selectedThread.title}</h1>
          {selectedThread.content && <p className="text-muted-foreground mb-4">{selectedThread.content}</p>}
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span>{selectedThread.author_name}</span>
            <span>{new Date(selectedThread.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
          </div>
        </div>

        {/* Replies */}
        <div className="space-y-3 mb-6">
          {replies.map((r: any) => (
            <div key={r.id} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 bg-primary/10 rounded-full flex items-center justify-center text-xs font-bold text-primary">
                    {(r.author_name || "م")[0]}
                  </div>
                  <span className="text-sm font-medium text-foreground">{r.author_name}</span>
                  <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
                </div>
                {(user?.id === r.author_id || isSectorAdmin) && (
                  <button onClick={async () => { await mysql.from("discussion_replies").delete().eq("id", r.id); fetchReplies(selectedThread.id); }} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-foreground text-sm">{r.content}</p>
            </div>
          ))}
          {replies.length === 0 && <p className="text-center text-muted-foreground py-8">{lang === "ar" ? "لا توجد ردود بعد" : "No replies yet"}</p>}
        </div>

        {/* Reply input */}
        {user && (
          <div className="flex gap-3">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={lang === "ar" ? "اكتب ردك..." : "Write your reply..."}
              className="flex-1 px-4 py-3 border border-border rounded-xl bg-background text-foreground min-h-[80px] resize-none"
            />
            <button onClick={sendReply} className="self-end p-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90">
              <Send className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Sector-specific threads list
  if (sectionId && sectorId) {
    const sectionName = t(`economy.${sectionId === "circular" ? "sustainable" : sectionId}`);
    const sectorName = t(`sector.${sectorId}`);

    return (
      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 mb-6 text-sm text-muted-foreground flex-wrap">
          <Link to="/discussions" className="hover:text-primary">{lang === "ar" ? "غرف النقاش" : "Discussion Rooms"}</Link>
          <ChevronIcon className="w-4 h-4" />
          <Link to={`/discussions/${sectionId}`} className="hover:text-primary">{sectionName}</Link>
          <ChevronIcon className="w-4 h-4" />
          <span className="text-foreground font-medium">{sectorName}</span>
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{lang === "ar" ? `غرفة نقاش: ${sectorName}` : `Discussion: ${sectorName}`}</h1>
            <p className="text-muted-foreground text-sm">{sectionName}</p>
          </div>
          <div className="flex items-center gap-3">
            {sectorAdmins.length > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                <Shield className="w-3.5 h-3.5 text-primary" />
                {lang === "ar" ? "مدير:" : "Manager:"} {sectorAdmins.map((a: { profiles?: { display_name?: string | null } }) => a.profiles?.display_name || "—").join(", ")}
              </div>
            )}
            {user && (
              <button onClick={() => setShowForm(true)} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 font-medium flex items-center gap-2">
                <Plus className="w-4 h-4" />
                {lang === "ar" ? "مناقشة جديدة" : "New Discussion"}
              </button>
            )}
          </div>
        </div>

        {/* New thread form */}
        {showForm && (
          <div className="bg-card rounded-xl border border-border p-6 mb-6 space-y-4">
            <input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={lang === "ar" ? "عنوان المناقشة..." : "Discussion title..."}
              maxLength={200}
              className="w-full px-4 py-3 border border-border rounded-lg bg-background text-foreground"
            />
            <textarea
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              placeholder={lang === "ar" ? "تفاصيل المناقشة..." : "Discussion details..."}
              rows={4}
              maxLength={5000}
              className="w-full px-4 py-3 border border-border rounded-lg bg-background text-foreground resize-none"
            />
            <div className="flex gap-3">
              <button onClick={createThread} className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium">{lang === "ar" ? "نشر" : "Post"}</button>
              <button onClick={() => setShowForm(false)} className="px-6 py-2.5 bg-muted text-muted-foreground rounded-lg">{t("common.cancel")}</button>
            </div>
          </div>
        )}

        {/* Threads list */}
        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-20 bg-card rounded-xl animate-pulse border border-border" />)}</div>
        ) : threads.length === 0 ? (
          <div className="text-center py-16">
            <MessageSquare className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
            <p className="text-muted-foreground">{lang === "ar" ? "لا توجد مناقشات بعد. كن أول من يبدأ!" : "No discussions yet. Be the first!"}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {threads.map((thread: any) => (
              <div
                key={thread.id}
                className={`bg-card rounded-xl border border-border p-5 hover:shadow-md transition-shadow cursor-pointer ${thread.is_pinned ? "border-primary/30 bg-primary/5" : ""}`}
                onClick={() => openThread(thread)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {thread.is_pinned && <Pin className="w-3.5 h-3.5 text-primary" />}
                      <h3 className="font-semibold text-foreground">{thread.title}</h3>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {thread.author_name}</span>
                      <span className="flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {thread._replyCount || 0} {lang === "ar" ? "رد" : "replies"}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {new Date(thread.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</span>
                    </div>
                  </div>
                  {(user?.id === thread.author_id || isSectorAdmin) && (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      {isSectorAdmin && (
                        <button onClick={() => togglePin(thread)} className="p-1.5 hover:bg-accent rounded" title="تثبيت">
                          <Pin className={`w-4 h-4 ${thread.is_pinned ? "text-primary" : "text-muted-foreground"}`} />
                        </button>
                      )}
                      <button onClick={() => deleteThread(thread.id)} className="p-1.5 hover:bg-destructive/10 rounded text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Section view - show sectors
  if (sectionId) {
    const section = economySections.find(s => s.id === sectionId);
    const sectionName = t(`economy.${sectionId === "circular" ? "sustainable" : sectionId}`);
    const dbKey = section?.dbKey || sectionId;

    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-2 mb-6 text-sm text-muted-foreground">
          <Link to="/discussions" className="hover:text-primary">{lang === "ar" ? "غرف النقاش" : "Discussion Rooms"}</Link>
          <ChevronIcon className="w-4 h-4" />
          <span className="text-foreground font-medium">{sectionName}</span>
        </div>

        <h1 className="text-3xl font-bold text-foreground mb-2">{sectionName}</h1>
        <p className="text-muted-foreground mb-8">{lang === "ar" ? "اختر قطاعاً للدخول إلى غرفة النقاش" : "Choose a sector to enter the discussion room"}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sectorIds.map((sid) => {
            const count = threadCounts[`${dbKey}-${sid}`] || 0;
            return (
              <Link
                key={sid}
                to={`/discussions/${sectionId}/${sid}`}
                className="bg-card rounded-xl border border-border p-6 hover:shadow-lg hover:border-primary/30 transition-all group"
              >
                <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">{t(`sector.${sid}`)}</h3>
                <p className="text-sm text-muted-foreground mt-1">{t(`sector.${sid}.desc`)}</p>
                <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
                  <MessageSquare className="w-4 h-4" />
                  <span>{count} {lang === "ar" ? "مناقشة" : "discussions"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  // Main page - all economy sections
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-foreground mb-2">{lang === "ar" ? "غرف النقاش" : "Discussion Rooms"}</h1>
      <p className="text-muted-foreground mb-8">{lang === "ar" ? "شارك في المناقشات حسب القسم والقطاع" : "Join discussions by section and sector"}</p>

      <div className="space-y-6">
        {economySections.map((section) => {
          const sectionName = t(`economy.${section.id === "circular" ? "sustainable" : section.id}`);
          return (
            <div key={section.id} className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
              <div className={`${section.color} px-6 py-4`}>
                <Link to={`/discussions/${section.id}`} className="text-xl font-bold text-white hover:underline">
                  {sectionName}
                </Link>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {sectorIds.map((sid) => {
                  const count = threadCounts[`${section.dbKey}-${sid}`] || 0;
                  return (
                    <Link
                      key={sid}
                      to={`/discussions/${section.id}/${sid}`}
                      className="flex items-center gap-2 p-3 rounded-lg border border-border hover:bg-accent/50 hover:border-primary/30 transition-all text-sm font-medium text-foreground"
                    >
                      <MessageSquare className="w-4 h-4 text-primary shrink-0" />
                      <span className="truncate">{t(`sector.${sid}`)}</span>
                      {count > 0 && <span className="text-xs text-muted-foreground ml-auto">{count}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default DiscussionRoomsPage;
