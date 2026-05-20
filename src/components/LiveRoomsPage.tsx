import { useState, useEffect } from "react";
import { Radio, Users, Mic, MicOff, Video, VideoOff, PhoneOff, Plus, Clock, Calendar } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeMultilineText, sanitizeText } from "@/lib/validation";

const LiveRoomsPage = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rooms, setRooms] = useState<any[]>([]);
  const [participantCounts, setParticipantCounts] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setLoading(true);
    const { data } = await mysql
      .from("discussion_rooms_live")
      .select("*")
      .order("created_at", { ascending: false });

    setRooms(data || []);

    if (data?.length) {
      const roomIds = data.map((room) => room.id);
      const { data: participants } = await mysql
        .from("room_participants")
        .select("room_id")
        .in("room_id", roomIds);

      const counts: Record<string, number> = {};
      (participants || []).forEach((row: { room_id: string }) => {
        counts[row.room_id] = (counts[row.room_id] || 0) + 1;
      });
      setParticipantCounts(counts);
    } else {
      setParticipantCounts({});
    }
    setLoading(false);
  };

  const createRoom = async () => {
    const title = sanitizeText(newTitle, 120);
    if (!user || !title) return;
    await mysql.from("discussion_rooms_live").insert({
      title,
      description: sanitizeMultilineText(newDesc, 500) || null,
      host_id: user.id,
      is_live: true,
    });
    setNewTitle("");
    setNewDesc("");
    setShowCreate(false);
    fetchRooms();
    toast({ title: "تم إنشاء الغرفة ✓" });
  };

  const joinRoom = async (roomId: string) => {
    if (!user) {
      toast({ title: "تسجيل الدخول مطلوب", variant: "destructive" });
      return;
    }
    await mysql.from("room_participants").insert({
      room_id: roomId,
      user_id: user.id,
    });
    setParticipantCounts((p) => ({ ...p, [roomId]: (p[roomId] || 0) + 1 }));
    toast({ title: "تم الانضمام للغرفة ✓" });
  };

  const leaveRoom = async (roomId: string) => {
    if (!user) return;
    await mysql.from("room_participants").delete().eq("room_id", roomId).eq("user_id", user.id);
    setParticipantCounts((p) => ({ ...p, [roomId]: Math.max(0, (p[roomId] || 0) - 1) }));
    toast({ title: "تم مغادرة الغرفة" });
  };

  const toggleLive = async (roomId: string, isLive: boolean) => {
    await mysql.from("discussion_rooms_live").update({
      is_live: !isLive,
      ...(isLive ? { ended_at: new Date().toISOString() } : {}),
    }).eq("id", roomId);
    fetchRooms();
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-destructive/10 text-destructive px-4 py-2 rounded-full text-sm font-medium mb-4">
          <Radio className="w-4 h-4 animate-pulse" />
          غرف النقاش الحية
        </div>
        <h1 className="text-3xl font-bold text-foreground mb-2">البث المباشر والنقاشات</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          انضم لغرف نقاش حية مع خبراء ومبتكرين من مختلف القطاعات
        </p>
      </div>

      {/* Create room */}
      {user && (
        <div className="flex justify-center mb-8">
          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-5 h-5" />
              إنشاء غرفة نقاش
            </button>
          ) : (
            <div className="w-full max-w-md bg-card border border-border rounded-2xl p-5 space-y-3">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="عنوان الغرفة"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none"
              />
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="وصف الغرفة (اختياري)"
                rows={2}
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground outline-none resize-none"
              />
              <div className="flex gap-2">
                <button onClick={createRoom} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium">
                  إنشاء وبدء البث
                </button>
                <button onClick={() => setShowCreate(false)} className="px-4 py-2 border border-border text-foreground rounded-lg text-sm">
                  إلغاء
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">جاري التحميل...</div>
      ) : rooms.length === 0 ? (
        <div className="text-center py-12">
          <Radio className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">لا توجد غرف نقاش حالياً</p>
          <p className="text-xs text-muted-foreground mt-1">أنشئ غرفة لبدء نقاش حي!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms.map((room) => (
            <div key={room.id} className="bg-card rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-shadow">
              <div className={`px-5 py-4 ${room.is_live ? "bg-destructive/10" : "bg-muted"} flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  {room.is_live ? (
                    <span className="flex items-center gap-1.5 text-destructive text-sm font-bold">
                      <span className="w-2.5 h-2.5 bg-destructive rounded-full animate-pulse" />
                      مباشر
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-sm">منتهي</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                  <Users className="w-3.5 h-3.5" />
                  {participantCounts[room.id] || 0} / {room.max_participants}
                </div>
              </div>

              <div className="p-5">
                <h3 className="text-lg font-bold text-foreground mb-2">{room.title}</h3>
                {room.description && (
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{room.description}</p>
                )}

                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(room.created_at).toLocaleDateString("ar-EG")}
                </div>

                {room.is_live && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => joinRoom(room.id)}
                      className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium flex items-center justify-center gap-2"
                    >
                      <Mic className="w-4 h-4" />
                      انضم
                    </button>
                    {user && room.host_id === user.id && (
                      <button
                        onClick={() => toggleLive(room.id, true)}
                        className="px-4 py-2.5 rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors text-sm"
                      >
                        <PhoneOff className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LiveRoomsPage;
