import { useState, useEffect, useRef } from "react";
import { MessageCircle, Send, Search, User } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeText } from "@/lib/validation";

interface Conversation {
  id: string;
  other_user_id: string;
  other_user_name: string;
  last_message?: string;
  last_message_at?: string;
  unread_count: number;
}

interface Message {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read: boolean;
}

const MessagesPage = () => {
  const { user, session } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [searchUser, setSearchUser] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    loadConversations();
  }, [user]);

  useEffect(() => {
    if (!activeConv) return;
    loadMessages(activeConv);

    const channel = mysql
      .channel(`messages-${activeConv}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${activeConv}`,
      }, async (payload) => {
        const newMsg = payload.new as Message;
        setMessages((prev) => prev.some((msg) => msg.id === newMsg.id) ? prev : [...prev, newMsg]);
        if (newMsg.sender_id !== user?.id) {
          await mysql.from("messages").update({ read: true }).eq("id", newMsg.id);
        }
        await loadConversations();
      })
      .subscribe();

    return () => { mysql.removeChannel(channel); };
  }, [activeConv, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadConversations = async () => {
    if (!user) return;
    setLoading(true);

    const { data: rpcData, error: rpcError } = await mysql.rpc("get_user_conversations", {
      p_user_id: user.id,
    });

    if (!rpcError && Array.isArray(rpcData)) {
      setConversations(
        rpcData.map((row: any) => ({
          id: row.id,
          other_user_id: row.other_user_id,
          other_user_name: row.other_user_name || "مستخدم",
          last_message: row.last_message || undefined,
          last_message_at: row.last_message_at || undefined,
          unread_count: row.unread_count || 0,
        }))
      );
      setLoading(false);
      return;
    }

    const { data: participations, error: participationError } = await mysql
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    if (participationError) {
      setConversations([]);
      setLoading(false);
      return;
    }

    if (!participations?.length) { setConversations([]); setLoading(false); return; }

    const convIds = participations.map((p) => p.conversation_id);
    const convList: Conversation[] = [];

    await Promise.all(convIds.map(async (convId) => {
      const { data: participants } = await mysql
        .from("conversation_participants")
        .select("user_id")
        .eq("conversation_id", convId)
        .neq("user_id", user.id);

      if (!participants?.length) return;
      const otherId = participants[0].user_id;

      const [{ data: profile }, { data: lastMsg }, { count }] = await Promise.all([
        mysql.from("profiles").select("display_name").eq("user_id", otherId).maybeSingle(),
        mysql.from("messages").select("content, created_at").eq("conversation_id", convId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        mysql.from("messages").select("*", { count: "exact", head: true }).eq("conversation_id", convId).eq("read", false).neq("sender_id", user.id),
      ]);

      convList.push({
        id: convId,
        other_user_id: otherId,
        other_user_name: profile?.display_name || "مستخدم",
        last_message: lastMsg?.content,
        last_message_at: lastMsg?.created_at,
        unread_count: count || 0,
      });
    }));

    convList.sort((a, b) => (b.last_message_at || "").localeCompare(a.last_message_at || ""));
    setConversations(convList);
    setLoading(false);
  };

  const loadMessages = async (convId: string) => {
    const { data } = await mysql
      .from("messages")
      .select("*")
      .eq("conversation_id", convId)
      .order("created_at", { ascending: true });

    setMessages(data || []);

    // Mark all as read
    if (user) {
      await mysql
        .from("messages")
        .update({ read: true })
        .eq("conversation_id", convId)
        .neq("sender_id", user.id)
        .eq("read", false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !activeConv || !user) return;
    const content = sanitizeText(newMessage, 1000);
    if (!content) return;

    setSending(true);
    setNewMessage("");

    const { error } = await mysql.from("messages").insert({
      conversation_id: activeConv,
      sender_id: user.id,
      content,
    });

    setSending(false);

    if (error) {
      setNewMessage(content);
      toast({
        title: "تعذر إرسال الرسالة",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    await loadConversations();
  };

  const searchUsers = async (query: string) => {
    const normalizedQuery = sanitizeText(query, 80);
    setSearchUser(normalizedQuery);
    if (normalizedQuery.length < 2) { setSearchResults([]); return; }
    const { data } = await mysql
      .from("profiles")
      .select("user_id, display_name")
      .ilike("display_name", `%${normalizedQuery}%`)
      .neq("user_id", user?.id || "")
      .limit(5);
    setSearchResults(data || []);
  };

  const startConversation = async (otherUserId: string) => {
    if (!user) return;
    // Check if conversation already exists
    const existing = conversations.find((c) => c.other_user_id === otherUserId);
    if (existing) {
      setActiveConv(existing.id);
      setSearchUser("");
      setSearchResults([]);
      return;
    }

    if (otherUserId === user.id) {
      toast({
        title: "إجراء غير صالح",
        description: "لا يمكنك بدء محادثة مع نفسك.",
        variant: "destructive",
      });
      return;
    }

    const convId = crypto.randomUUID();

    const { error: convError } = await mysql.from("conversations").insert({ id: convId });
    if (convError) {
      toast({
        title: "تعذر إنشاء المحادثة",
        description: convError.message,
        variant: "destructive",
      });
      return;
    }

    const { error: selfParticipantError } = await mysql
      .from("conversation_participants")
      .insert({ conversation_id: convId, user_id: user.id });

    if (selfParticipantError) {
      await mysql.from("conversations").delete().eq("id", convId);
      toast({
        title: "تعذر تهيئة المحادثة",
        description: selfParticipantError.message,
        variant: "destructive",
      });
      return;
    }

    const { error: functionError } = await mysql.functions.invoke("create-conversation", {
      body: { conversation_id: convId, other_user_id: otherUserId },
      headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
    });

    if (functionError) {
      await mysql.from("conversation_participants").delete().eq("conversation_id", convId);
      await mysql.from("conversations").delete().eq("id", convId);
      toast({
        title: "تعذر إضافة الطرف الآخر",
        description: functionError.message,
        variant: "destructive",
      });
      return;
    }

    setActiveConv(convId);
    setSearchUser("");
    setSearchResults([]);
    await loadConversations();
  };

  if (!user) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <MessageCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-foreground mb-2">{t("auth.login")}</h2>
        <p className="text-muted-foreground">يجب تسجيل الدخول لاستخدام الرسائل</p>
      </div>
    );
  }

  const activeConvData = conversations.find((c) => c.id === activeConv);

  return (
    <div className="container mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
        <MessageCircle className="w-6 h-6 text-primary" />
        الرسائل الخاصة
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px]">
        {/* Conversations List */}
        <div className="bg-card rounded-2xl border border-border overflow-hidden flex flex-col">
          {/* Search */}
          <div className="p-3 border-b border-border">
            <div className="relative">
              <Search className="absolute right-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <input
                value={searchUser}
                onChange={(e) => searchUsers(e.target.value)}
                placeholder="ابحث عن مستخدم..."
                className="w-full bg-muted rounded-lg py-2 px-4 pr-10 text-sm text-foreground placeholder:text-muted-foreground outline-none"
              />
            </div>
            {searchResults.length > 0 && (
              <div className="mt-2 bg-background border border-border rounded-lg overflow-hidden">
                {searchResults.map((u) => (
                  <button
                    key={u.user_id}
                    onClick={() => startConversation(u.user_id)}
                    className="w-full text-right px-4 py-2.5 hover:bg-accent transition-colors flex items-center gap-2 text-sm"
                  >
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span className="text-foreground">{u.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading && <div className="p-3 text-xs text-muted-foreground">جاري التحميل...</div>}
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                لا توجد محادثات بعد
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => setActiveConv(conv.id)}
                  className={`w-full text-right px-4 py-3 border-b border-border/50 hover:bg-accent/50 transition-colors ${
                    activeConv === conv.id ? "bg-accent" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-foreground">{conv.other_user_name}</span>
                    {conv.unread_count > 0 && (
                      <span className="bg-primary text-primary-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                  {conv.last_message && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">{conv.last_message}</p>
                  )}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="md:col-span-2 bg-card rounded-2xl border border-border overflow-hidden flex flex-col">
          {activeConv ? (
            <>
              {/* Header */}
              <div className="px-4 py-3 border-b border-border bg-muted/30">
                <h3 className="font-bold text-foreground">{activeConvData?.other_user_name}</h3>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg) => {
                  const isMine = msg.sender_id === user.id;
                  return (
                    <div key={msg.id} className={`flex ${isMine ? "justify-start" : "justify-end"}`}>
                      <div
                        className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-sm ${
                          isMine
                            ? "bg-primary text-primary-foreground rounded-bl-sm"
                            : "bg-muted text-foreground rounded-br-sm"
                        }`}
                      >
                        <p>{msg.content}</p>
                        <span className={`text-[10px] mt-1 block ${isMine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                          {new Date(msg.created_at).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <div className="p-3 border-t border-border">
                <div className="flex gap-2">
                  <input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    maxLength={1000}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                    placeholder="اكتب رسالتك..."
                    className="flex-1 bg-muted rounded-xl py-2.5 px-4 text-sm text-foreground placeholder:text-muted-foreground outline-none"
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!newMessage.trim() || sending}
                    className="bg-primary text-primary-foreground p-2.5 rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-sm">اختر محادثة أو ابحث عن مستخدم لبدء محادثة جديدة</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessagesPage;
