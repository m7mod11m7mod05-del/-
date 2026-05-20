import { useState } from "react";
import { Mail, Phone, MapPin } from "lucide-react";
import { z } from "zod";
import { toast } from "@/hooks/use-toast";
import { useI18n } from "@/contexts/I18nContext";

const ContactSection = () => {
  const { t, lang } = useI18n();

  const contactSchema = z.object({
    name: z.string().trim().min(2, lang === "ar" ? "الاسم مطلوب" : "Name is required").max(100),
    email: z.string().trim().email(lang === "ar" ? "بريد إلكتروني غير صالح" : "Invalid email").max(255),
    subject: z.string().trim().min(3, lang === "ar" ? "الموضوع مطلوب" : "Subject is required").max(200),
    message: z.string().trim().min(10, lang === "ar" ? "الرسالة يجب أن تكون 10 أحرف على الأقل" : "Message must be at least 10 characters").max(2000),
  });

  const contactInfo = [
    { icon: Mail, title: t("contact.email"), value: "info@innovation-platform.com" },
    { icon: Phone, title: t("contact.phone"), value: "+20 2 1234 5678" },
    { icon: MapPin, title: t("contact.address"), value: t("contact.addressValue") },
  ];
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    const result = contactSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        fieldErrors[err.path[0] as string] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }
    toast({ title: t("contact.success"), description: t("contact.successDesc") });
    setForm({ name: "", email: "", subject: "", message: "" });
  };

  return (
    <section className="py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-8 section-title">{t("contact.title")}</h2>

          <div className="bg-card rounded-lg shadow-md p-8">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>{t("contact.name")}:</label>
                <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} />
                {errors.name && <p className="text-destructive text-sm mt-1">{errors.name}</p>}
              </div>
              <div className="form-group">
                <label>{t("contact.email")}:</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={255} />
                {errors.email && <p className="text-destructive text-sm mt-1">{errors.email}</p>}
              </div>
              <div className="form-group">
                <label>{t("contact.subject")}:</label>
                <input type="text" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} maxLength={200} />
                {errors.subject && <p className="text-destructive text-sm mt-1">{errors.subject}</p>}
              </div>
              <div className="form-group">
                <label>{t("contact.message")}:</label>
                <textarea rows={6} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={2000} />
                {errors.message && <p className="text-destructive text-sm mt-1">{errors.message}</p>}
              </div>
              <button type="submit" className="w-full py-3 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition font-medium">
                {t("contact.send")}
              </button>
            </form>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            {contactInfo.map((info, i) => (
              <div key={i} className="text-center">
                <info.icon className="w-8 h-8 mx-auto mb-3 text-primary" />
                <h4 className="font-bold text-foreground">{info.title}</h4>
                <p className="text-muted-foreground">{info.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactSection;