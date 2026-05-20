import { useState, useRef, useEffect } from "react";
import { mysql } from "@/integrations/mysql/client";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/contexts/I18nContext";
import { Bot, Send, X, Minimize2, Maximize2, Loader } from "lucide-react";
import { cn } from "@/lib/utils";
import { extractAiContent } from "@/lib/aiResponse";

interface Message { role: "user"|"assistant"; content: string; }

export default function AiChat() {
  const { user, session } = useAuth();
  const { lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(()=>{ if(open) setTimeout(()=>bottomRef.current?.scrollIntoView({behavior:"smooth"}),100); },[messages,open]);

  const send = async () => {
    if(!input.trim()||!user) return;
    const userMsg: Message = { role:"user", content:input.trim() };
    setMessages(m=>[...m,userMsg]); setInput(""); setLoading(true);
    try {
      const res = await mysql.functions.invoke("ai-assistant",{
        body:{ action:"chat", messages:[...messages,userMsg] },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });
      if(res.error) throw new Error(res.error.message||"Error");
      const text = extractAiContent(res.data) || res.data?.error || "";
      if(text) setMessages(m=>[...m,{role:"assistant",content:text}]);
    } catch(e:any){ setMessages(m=>[...m,{role:"assistant",content:e?.message||"Error"}]); }
    setLoading(false);
  };

  if(!user) return null;

  return (
    <>
      <button onClick={()=>setOpen(true)} className={cn("fixed bottom-20 end-4 lg:bottom-6 z-50 w-12 h-12 bg-gradient-to-br from-blue-600 to-cyan-500 text-white rounded-2xl shadow-lg flex items-center justify-center hover:scale-110 transition-transform animate-pulse-glow",open&&"hidden")}>
        <Bot className="w-6 h-6" />
      </button>
      {open && (
        <div className={cn("fixed end-4 z-50 bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col transition-all duration-200",minimized?"bottom-20 lg:bottom-6 h-12 w-64":"bottom-20 lg:bottom-6 h-[420px] w-80")}>
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-100 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-t-2xl">
            <div className="flex items-center gap-2"><Bot className="w-4 h-4 text-white" /><span className="text-sm font-bold text-white">{lang==="ar"?"مساعد الابتكار":"Innovation AI"}</span></div>
            <div className="flex items-center gap-1">
              <button onClick={()=>setMinimized(!minimized)} className="p-1 text-white/80 hover:text-white">{minimized?<Maximize2 className="w-3.5 h-3.5"/>:<Minimize2 className="w-3.5 h-3.5"/>}</button>
              <button onClick={()=>setOpen(false)} className="p-1 text-white/80 hover:text-white"><X className="w-3.5 h-3.5"/></button>
            </div>
          </div>
          {!minimized&&(<>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {messages.length===0&&<div className="text-center text-gray-400 text-xs py-6"><Bot className="w-8 h-8 mx-auto mb-2 opacity-40"/><p>{lang==="ar"?"مرحباً! كيف يمكنني مساعدتك؟":"Hi! How can I help you?"}</p></div>}
              {messages.map((m,i)=>(
                <div key={i} className={`flex ${m.role==="user"?"justify-end":"justify-start"}`}>
                  <div className={cn("max-w-[85%] px-3 py-2 rounded-xl text-xs leading-relaxed whitespace-pre-wrap",m.role==="user"?"bg-blue-600 text-white":"bg-gray-100 text-gray-800")}>{m.content}</div>
                </div>
              ))}
              {loading&&<div className="flex justify-start"><div className="bg-gray-100 rounded-xl px-3 py-2"><Loader className="w-4 h-4 animate-spin text-gray-500"/></div></div>}
              <div ref={bottomRef}/>
            </div>
            <div className="p-2 border-t border-gray-100 flex gap-2">
              <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} placeholder={lang==="ar"?"اسألني...":"Ask me..."} className="flex-1 text-xs border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"/>
              <button onClick={send} disabled={loading||!input.trim()} className="px-2 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 transition"><Send className="w-3.5 h-3.5"/></button>
            </div>
          </>)}
        </div>
      )}
    </>
  );
}
