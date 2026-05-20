import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ProjectQrCodeProps {
  qrCodeUrl?: string;
  downloadQrCodeUrl?: string;
  downloadLabel: string;
  hint: string;
  filename: string;
}

const ProjectQrCode = ({ qrCodeUrl, downloadQrCodeUrl, downloadLabel, hint, filename }: ProjectQrCodeProps) => (
  <div className="space-y-3">
    {qrCodeUrl && (
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-background p-4">
        <img src={qrCodeUrl} alt={downloadLabel} className="h-20 w-20 rounded-xl bg-white p-2" />
        <p className="text-xs leading-6 text-muted-foreground">{hint}</p>
      </div>
    )}
    {downloadQrCodeUrl && (
      <Button asChild variant="outline" className="w-full justify-start gap-2">
        <a href={downloadQrCodeUrl} download={filename} target="_blank" rel="noreferrer">
          <QrCode className="h-4 w-4" />
          {downloadLabel}
        </a>
      </Button>
    )}
  </div>
);

export default ProjectQrCode;
