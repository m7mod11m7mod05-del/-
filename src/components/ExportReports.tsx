import { useState } from "react";
import { FileDown, FileSpreadsheet, Loader2 } from "lucide-react";
import { mysql } from "@/integrations/mysql/client";
import { useToast } from "@/hooks/use-toast";

const ExportReports = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  const fetchProjectsData = async () => {
    const { data } = await mysql
      .from("projects")
      .select("title, sector, economy, status, author_name, created_at")
      .order("created_at", { ascending: false });
    return data || [];
  };

  const exportExcel = async () => {
    setLoading("excel");
    try {
      const data = await fetchProjectsData();
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Ibtekar";
      workbook.created = new Date();
      const worksheet = workbook.addWorksheet("المشاريع", { views: [{ rightToLeft: true }] });
      worksheet.columns = [
        { header: "العنوان", key: "title", width: 32 },
        { header: "القطاع", key: "sector", width: 20 },
        { header: "الاقتصاد", key: "economy", width: 20 },
        { header: "الحالة", key: "status", width: 18 },
        { header: "المؤلف", key: "author", width: 24 },
        { header: "التاريخ", key: "date", width: 18 },
      ];
      data.forEach((p) => worksheet.addRow({
        title: p.title,
        sector: p.sector,
        economy: p.economy,
        status: p.status,
        author: p.author_name || "غير محدد",
        date: new Date(p.created_at).toLocaleDateString("ar-EG"),
      }));
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "projects-report.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "تم تصدير التقرير بنجاح ✓" });
    } catch (e) {
      toast({ title: "فشل التصدير", variant: "destructive" });
    }
    setLoading(null);
  };

  const exportPDF = async () => {
    setLoading("pdf");
    try {
      const data = await fetchProjectsData();
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape" });
      
      // Title
      doc.setFontSize(18);
      doc.text("Projects Report - Innovation Platform", 14, 22);
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleDateString("en-US")}`, 14, 30);

      // Table
      autoTable(doc, {
        startY: 35,
        head: [["Title", "Sector", "Economy", "Status", "Author", "Date"]],
        body: data.map((p) => [
          p.title,
          p.sector,
          p.economy,
          p.status,
          p.author_name || "N/A",
          new Date(p.created_at).toLocaleDateString("en-US"),
        ]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [41, 98, 255] },
      });

      doc.save("projects-report.pdf");
      toast({ title: "تم تصدير التقرير بنجاح ✓" });
    } catch (e) {
      toast({ title: "فشل التصدير", variant: "destructive" });
    }
    setLoading(null);
  };

  return (
    <div className="flex gap-2">
      <button
        onClick={exportExcel}
        disabled={!!loading}
        className="inline-flex items-center gap-2 px-4 py-2 bg-stat-green text-white rounded-lg hover:bg-stat-green/90 transition-colors text-sm font-medium disabled:opacity-50"
      >
        {loading === "excel" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
        Excel
      </button>
      <button
        onClick={exportPDF}
        disabled={!!loading}
        className="inline-flex items-center gap-2 px-4 py-2 bg-destructive text-destructive-foreground rounded-lg hover:bg-destructive/90 transition-colors text-sm font-medium disabled:opacity-50"
      >
        {loading === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
        PDF
      </button>
    </div>
  );
};

export default ExportReports;
