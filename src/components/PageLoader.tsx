interface PageLoaderProps {
  label?: string;
}

const PageLoader = ({ label = "جاري تحميل الصفحة…" }: PageLoaderProps) => (
  <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true" aria-live="polite">
    <div className="flex flex-col items-center gap-3 text-muted-foreground">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  </div>
);

export default PageLoader;
