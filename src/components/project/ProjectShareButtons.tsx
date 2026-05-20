import { Download, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface ProjectShareLink {
  href: string;
  label: string;
  platform?: string;
}

interface ProjectShareButtonsProps {
  links: ProjectShareLink[];
  downloadCardUrl?: string;
  downloadCardLabel: string;
  cardFilename: string;
  onShare?: (platform: string) => void;
}

const ProjectShareButtons = ({ links, downloadCardUrl, downloadCardLabel, cardFilename, onShare }: ProjectShareButtonsProps) => (
  <>
    {links.map((item) => (
      <Button key={item.href} asChild variant="outline" className="justify-start gap-2">
        <a href={item.href} target="_blank" rel="noreferrer" onClick={() => onShare?.(item.platform || item.label)}>
          <Send className="h-4 w-4" />
          {item.label}
        </a>
      </Button>
    ))}
    {downloadCardUrl && (
      <Button asChild variant="outline" className="justify-start gap-2">
        <a href={downloadCardUrl} download={cardFilename} target="_blank" rel="noreferrer" onClick={() => onShare?.("download_card")}>
          <Download className="h-4 w-4" />
          {downloadCardLabel}
        </a>
      </Button>
    )}
  </>
);

export default ProjectShareButtons;
