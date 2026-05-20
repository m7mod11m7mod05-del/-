import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { frenchSeoPageBySlug, frenchSeoPages } from "@/data/frenchSeoPages";
import NotFound from "./NotFound";

const buildAbsoluteUrl = (slug: string) => `${window.location.origin}/seo-fr/${slug}`;

const FrenchSeoLandingPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const page = slug ? frenchSeoPageBySlug.get(slug) : undefined;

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

  const relatedPages = frenchSeoPages.filter((item) => item.slug !== page.slug).slice(0, 6);

  return (
    <main className="min-h-screen bg-background" dir="ltr" lang="fr">
      <section className="container mx-auto px-4 py-16 md:py-20">
        <div className="mx-auto max-w-4xl space-y-8">
          <nav className="text-sm text-muted-foreground" aria-label="Fil d Ariane">
            <Link to="/" className="hover:text-primary">Accueil</Link>
            <span className="mx-2">/</span>
            <span>SEO français</span>
          </nav>

          <article className="rounded-3xl border bg-card p-6 shadow-sm md:p-10">
            <p className="mb-3 text-sm font-semibold text-primary">{page.keyword}</p>
            <h1 className="text-3xl font-bold leading-tight text-foreground md:text-5xl">{page.title}</h1>
            <p className="mt-5 text-lg leading-9 text-muted-foreground">{page.description}</p>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Découvrir</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">Une page SEO dédiée améliore l accès organique sans modifier l interface actuelle de la plateforme.</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Connecter</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">Elle relie les visiteurs aux parcours pertinents et aux projets de startups adaptés à leur intention de recherche.</p>
              </div>
              <div className="rounded-2xl bg-muted p-4">
                <h2 className="font-semibold text-foreground">Développer</h2>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">Elle soutient une visibilité organique durable pour des intentions de recherche françaises variées.</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/projects" className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">Explorer les projets</Link>
              <Link to="/contact" className="rounded-full border px-5 py-3 text-sm font-semibold hover:bg-muted">Nous contacter</Link>
            </div>

            <section className="mt-8 rounded-2xl bg-muted/60 p-5" aria-labelledby="french-seo-keyphrases-heading">
              <h2 id="french-seo-keyphrases-heading" className="text-xl font-bold text-foreground">Phrases clés SEO liées</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Un ensemble étendu de phrases clés françaises uniques pour cette page, isolé de l interface principale de la plateforme.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {page.keyPhrases.map((item) => (
                  <span key={item} className="rounded-full border bg-background px-3 py-2 text-xs leading-6 text-muted-foreground">
                    {item}
                  </span>
                ))}
              </div>
            </section>
          </article>

          <section className="rounded-3xl border bg-card p-6 md:p-8" aria-labelledby="related-french-seo-pages">
            <h2 id="related-french-seo-pages" className="text-2xl font-bold text-foreground">Parcours liés</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {relatedPages.map((item) => (
                <Link key={item.slug} to={`/seo-fr/${item.slug}`} className="rounded-2xl border p-4 transition hover:bg-muted">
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

export default FrenchSeoLandingPage;
