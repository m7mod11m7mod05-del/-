import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Mail, Rocket, Search, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getReferralVisitorId } from "@/lib/referralLoop";
import { recordInvestorInterest, recordProjectShare, submitProjectLead } from "@/lib/visibilityScore";

export type VisitorJourneyLang = "ar" | "en" | "fr";

const copy = {
  ar: {
    title: "ماذا يمكن أن تفعل بعد مشاهدة المشروع؟",
    description: "هذه الصفحة ليست للقراءة فقط. يمكن للزائر أن يتحول إلى lead، مستثمر، مستخدم جديد، أو صاحب مشروع جديد.",
    contact: "تواصل مع صاحب المشروع",
    browse: "استعرض مشاريع أخرى",
    addProject: "أضف مشروعك",
    joinInvestor: "انضم كمستثمر",
    leadTitle: "أرسل اهتمامك بالمشروع",
    leadDescription: "اترك بياناتك ليتمكن صاحب المشروع من التواصل معك كمهتم أو مستثمر محتمل.",
    name: "الاسم",
    email: "البريد الإلكتروني",
    phone: "الهاتف",
    message: "رسالتك",
    submit: "إرسال الاهتمام",
    sent: "تم تسجيل اهتمامك بالمشروع",
    failed: "تعذر إرسال الاهتمام الآن",
  },
  en: {
    title: "What can you do after viewing this project?",
    description: "This page is not just for reading. A visitor can become a lead, investor, new user, or new project owner.",
    contact: "Contact the project owner",
    browse: "Browse other projects",
    addProject: "Add your project",
    joinInvestor: "Join as investor",
    leadTitle: "Send your interest",
    leadDescription: "Leave your details so the project owner can follow up with you as a potential backer or investor.",
    name: "Name",
    email: "Email",
    phone: "Phone",
    message: "Message",
    submit: "Send interest",
    sent: "Your interest has been recorded",
    failed: "Could not submit your interest right now",
  },
  fr: {
    title: "Que faire après avoir consulté ce projet ?",
    description: "Cette page n’est pas seulement informative. Un visiteur peut devenir lead, investisseur, nouvel utilisateur ou porteur d’un nouveau projet.",
    contact: "Contacter le porteur du projet",
    browse: "Voir d’autres projets",
    addProject: "Ajouter votre projet",
    joinInvestor: "Rejoindre comme investisseur",
    leadTitle: "Envoyer votre intérêt",
    leadDescription: "Laissez vos coordonnées pour que le porteur du projet puisse vous recontacter comme soutien ou investisseur potentiel.",
    name: "Nom",
    email: "E-mail",
    phone: "Téléphone",
    message: "Message",
    submit: "Envoyer l’intérêt",
    sent: "Votre intérêt a été enregistré",
    failed: "Impossible d’envoyer votre intérêt maintenant",
  },
} satisfies Record<VisitorJourneyLang, Record<string, string>>;

const trendingPathForLang = (lang: VisitorJourneyLang) => {
  if (lang === "en") return "/en/trending-projects";
  if (lang === "fr") return "/fr/projets-tendance";
  return "/trending-projects";
};

interface ProjectVisitorJourneyProps {
  projectId: string;
  lang: VisitorJourneyLang;
  contactHref: string;
  projectTitle: string;
  onLeadSubmitted?: () => void;
}

const ProjectVisitorJourney = ({ projectId, lang, contactHref, projectTitle, onLeadSubmitted }: ProjectVisitorJourneyProps) => {
  const text = copy[lang];
  const { toast } = useToast();
  const [leadForm, setLeadForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const recordJourneyClick = (action: string) => {
    void recordProjectShare({ projectId, platform: `journey_${action}` });
  };

  const handleContactClick = () => {
    recordJourneyClick("contact_owner");
    void recordInvestorInterest({ projectId, visitorId: getReferralVisitorId() });
  };

  const handleLeadSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    const result = await submitProjectLead({
      projectId,
      visitorId: getReferralVisitorId(),
      name: leadForm.name,
      email: leadForm.email,
      phone: leadForm.phone,
      message: leadForm.message || `${text.contact}: ${projectTitle}`,
      leadType: "investor_interest",
      source: "public_project_journey",
    });
    setSubmitting(false);
    if (result) {
      toast({ title: text.sent });
      setLeadForm({ name: "", email: "", phone: "", message: "" });
      onLeadSubmitted?.();
    } else {
      toast({ title: text.failed, variant: "destructive" });
    }
  };

  return (
    <section className="mt-6 rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background p-6 shadow-sm">
      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background px-3 py-1 text-xs font-medium text-primary">
            <Rocket className="h-4 w-4" />
            Viral journey
          </div>
          <h2 className="text-2xl font-bold text-foreground">{text.title}</h2>
          <p className="mt-3 leading-7 text-muted-foreground">{text.description}</p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Button asChild className="justify-start gap-2">
              <a href={contactHref} onClick={handleContactClick}>
                <Mail className="h-4 w-4" />
                {text.contact}
              </a>
            </Button>
            <Button asChild variant="outline" className="justify-start gap-2">
              <Link to={trendingPathForLang(lang)} onClick={() => recordJourneyClick("browse_other_projects")}>
                <Search className="h-4 w-4" />
                {text.browse}
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start gap-2">
              <Link to="/projects?source=public_project_journey" onClick={() => recordJourneyClick("add_project") }>
                <UserPlus className="h-4 w-4" />
                {text.addProject}
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start gap-2">
              <Link to="/auth?role=investor&source=public_project_journey" onClick={() => recordJourneyClick("join_investor") }>
                <Users className="h-4 w-4" />
                {text.joinInvestor}
              </Link>
            </Button>
          </div>
        </div>

        <form onSubmit={handleLeadSubmit} className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground">{text.leadTitle}</h3>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{text.leadDescription}</p>
            </div>
            <ExternalLink className="h-5 w-5 text-primary" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} placeholder={text.name} maxLength={120} />
            <Input value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} placeholder={text.email} type="email" maxLength={160} />
            <Input value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} placeholder={text.phone} maxLength={60} />
            <Textarea value={leadForm.message} onChange={(e) => setLeadForm({ ...leadForm, message: e.target.value })} placeholder={text.message} maxLength={800} className="sm:col-span-2" />
          </div>
          <Button type="submit" className="mt-4 w-full" disabled={submitting || (!leadForm.email && !leadForm.phone)}>
            {submitting ? "…" : text.submit}
          </Button>
        </form>
      </div>
    </section>
  );
};

export default ProjectVisitorJourney;
