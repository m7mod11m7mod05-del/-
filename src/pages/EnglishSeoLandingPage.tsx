import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { englishSeoPageBySlug, englishSeoPages } from "@/data/englishSeoPages";
import NotFound from "./NotFound";

const buildAbsoluteUrl = (slug: string) => `${window.location.origin}/seo-en/${slug}`;

const EnglishSeoLandingPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const page = slug ? englishSeoPageBySlug.get(slug) : undefined;

  useEffect(() => {
    if (!page) return;

    const previousTitle = document.title;
    const previousDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;
    const previousCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    const previousKeywords = document.querySelector<HTMLMetaElement>('meta[name="keywords"]')?.content;

    document.title = `${page.title} | Ibtekar`;

    let descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionMeta) {
      descriptionMeta = document.createElement("meta");
      descriptionMeta.name = "description";
      document.head.appendChild(descriptionMeta);
    }
    descriptionMeta.content = page.description;

    let keywordsMeta = document.querySelector<HTMLMetaElement>('meta[name="keywords"]');
    if (!keywordsMeta) {
      keywordsMeta = document.createElement("meta");
      keywordsMeta.name = "keywords";
      document.head.appendChild(keywordsMeta);
    }
    keywordsMeta.content = page.keyPhrases.join(", ");

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.rel = "canonical";
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = buildAbsoluteUrl(page.slug);

    return () => {
      document.title = previousTitle;
      if (descriptionMeta && previousDescription !== undefined) {
        descriptionMeta.content = previousDescription;
      }
      if (canonicalLink && previousCanonical) {
        canonicalLink.href = previousCanonical;
      }
      if (keywordsMeta && previousKeywords !== undefined) {
        keywordsMeta.content = previousKeywords;
      }
    };
  }, [page]);

  if (!page) {
    return <NotFound />;
  }

  const relatedPages = englishSeoPages.filter((item) => item.slug !== page.slug).slice(0, 6);

  return (
    <main className="min-h-screen bg-background" dir="ltr" lang="en">
      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="mx-auto max-w-4xl space-y-8">
          <nav className="text-sm text-muted-foreground" aria-label="Page path">
            <Link to="/" className="hover:text-primary">Home</Link>
            <span className="mx-2">/</span>
            <span>English SEO</span>
          </nav>

          <article className="rounded-3xl border bg-card p-6 shadow-sm md:p-10">
            <p className="mb-3 text-sm font-semibold text-primary">{page.keyword}</p>
            <h1 className="text-3xl font-bold leading-tight text-foreground md:text-5xl">{page.title}</h1>
            <p className="mt-5 text-lg leading-9 text-muted-foreground">{page.description}</p>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Discover</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">A dedicated search landing page that improves organic access without changing the current platform interface.</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Connect</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">It connects visitors with relevant platform paths and startup project discovery journeys.</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Grow</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">It supports sustainable organic visibility for diverse English search intents.</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/projects" className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">Explore projects</Link>
              <Link to="/contact" className="rounded-full border px-5 py-3 text-sm font-semibold hover:bg-muted">Contact us</Link>
            </div>

            <section className="mt-8 rounded-2xl bg-muted/60 p-5" aria-labelledby="english-seo-keyphrases-heading">
              <h2 id="english-seo-keyphrases-heading" className="text-xl font-bold text-foreground">Related SEO key phrases</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">An expanded set of unique English SEO key phrases for this page, isolated from the main platform interface.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {page.keyPhrases.map((item) => (
                  <span key={item} className="rounded-full border bg-background px-3 py-2 text-xs leading-6 text-muted-foreground">
                    {item}
                  </span>
                ))}
              </div>
            </section>
          </article>

          <section className="rounded-3xl border bg-card p-6 md:p-8" aria-labelledby="related-english-seo-pages">
            <h2 id="related-english-seo-pages" className="text-2xl font-bold text-foreground">Related paths</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {relatedPages.map((item) => (
                <Link key={item.slug} to={`/seo-en/${item.slug}`} className="rounded-2xl border p-4 transition hover:bg-muted">
                  <span className="block font-semibold text-foreground">{item.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{item.keyword}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
};

export default EnglishSeoLandingPage;
