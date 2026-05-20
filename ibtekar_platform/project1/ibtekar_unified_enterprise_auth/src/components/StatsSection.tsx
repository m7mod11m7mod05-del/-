import { useEffect, useRef, useState } from "react";
import { GitBranch, Lightbulb, Users, Handshake, type LucideIcon } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useI18n } from "@/contexts/I18nContext";

const useAnimatedCounter = (end: number, duration = 2000) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const animated = useRef(false);

  useEffect(() => {
    animated.current = false;
    setCount(0);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !animated.current) {
          animated.current = true;
          const startTime = performance.now();
          const animate = (now: number) => {
            const progress = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(Math.floor(end * eased));
            if (progress < 1) requestAnimationFrame(animate);
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);

  return { count, ref };
};

const StatsSection = () => {
  const { t } = useI18n();
  const [data, setData] = useState({ projects: 0, ideas: 0, users: 0, partnerships: 0, comments: 0, challenges: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      const [
        { count: projectCount },
        { count: ideaCount },
        { count: userCount },
        { count: commentCount },
        { count: challengeCount },
        { count: followCount },
      ] = await Promise.all([
        mysql.from("projects").select("*", { count: "exact", head: true }).neq("status", "idea"),
        mysql.from("projects").select("*", { count: "exact", head: true }).eq("status", "idea"),
        mysql.from("profiles").select("*", { count: "exact", head: true }),
        mysql.from("comments").select("*", { count: "exact", head: true }),
        mysql.from("challenges").select("*", { count: "exact", head: true }),
        mysql.from("follows").select("*", { count: "exact", head: true }),
      ]);
      setData({
        projects: projectCount || 0,
        ideas: ideaCount || 0,
        users: userCount || 0,
        comments: commentCount || 0,
        challenges: challengeCount || 0,
        partnerships: followCount || 0,
      });
    };
    fetchStats();
  }, []);

  const stats = [
    { icon: GitBranch, value: data.projects, label: t("stats.projects"), colorClass: "text-stat-blue", bg: "bg-stat-blue/10" },
    { icon: Lightbulb, value: data.ideas, label: t("stats.ideas"), colorClass: "text-stat-yellow", bg: "bg-stat-yellow/10" },
    { icon: Users, value: data.users, label: t("stats.users"), colorClass: "text-stat-green", bg: "bg-stat-green/10" },
    { icon: Handshake, value: data.partnerships, label: t("stats.partnerships"), colorClass: "text-stat-purple", bg: "bg-stat-purple/10" },
  ];

  return (
    <section className="py-12 bg-background">
      <div className="container mx-auto px-4">
        <h2 className="text-3xl font-bold text-center mb-8 text-foreground">{t("stats.title")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((stat, i) => (
            <StatCard key={i} stat={stat} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
};

const StatCard = ({ stat, index }: { stat: { icon: LucideIcon; value: number; label: string; colorClass: string; bg: string }; index: number }) => {
  const { count, ref } = useAnimatedCounter(stat.value);
  return (
    <div
      ref={ref}
      className="bg-card rounded-2xl border border-border shadow-sm p-8 text-center transition-all hover:scale-105 hover:shadow-lg opacity-0 animate-[fadeSlideUp_0.6s_ease-out_forwards]"
      style={{ animationDelay: `${index * 150}ms` }}
    >
      <div className={`w-14 h-14 rounded-xl ${stat.bg} flex items-center justify-center mx-auto mb-4`}>
        <stat.icon className={`w-8 h-8 ${stat.colorClass}`} />
      </div>
      <h3 className="text-4xl font-bold text-foreground">{count}</h3>
      <p className="text-muted-foreground mt-2">{stat.label}</p>
    </div>
  );
};

export default StatsSection;
