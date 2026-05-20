interface ProjectPublicCardProps {
  imageUrl?: string;
  imageAlt: string;
  platformName: string;
  title: string;
  description: string;
  directLinkLabel: string;
  directLink: string;
}

const ProjectPublicCard = ({ imageUrl, imageAlt, platformName, title, description, directLinkLabel, directLink }: ProjectPublicCardProps) => (
  <div className="overflow-hidden rounded-2xl border border-border bg-background">
    {imageUrl && <img src={imageUrl} alt={imageAlt} className="h-40 w-full object-cover" />}
    <div className="p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-primary">{platformName}</div>
      <h3 className="mt-1 line-clamp-2 font-semibold text-foreground">{title}</h3>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{description}</p>
      <p className="mt-3 truncate text-xs text-muted-foreground" title={directLink}>
        {directLinkLabel}: {directLink}
      </p>
    </div>
  </div>
);

export default ProjectPublicCard;
