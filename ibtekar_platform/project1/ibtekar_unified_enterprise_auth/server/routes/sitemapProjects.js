import express from 'express';

export function createSitemapProjectsRouter({ buildIndex, buildStatic, buildSeo, buildProjects }) {
  const router = express.Router();
  const sendXml = (res, xml) => res.type('application/xml').send(xml);

  router.get(['/sitemap.xml', '/sitemap-index.xml'], async (_req, res, next) => {
    try { sendXml(res, await buildIndex()); } catch (error) { next(error); }
  });
  router.get('/sitemap-static.xml', async (_req, res, next) => {
    try { sendXml(res, await buildStatic()); } catch (error) { next(error); }
  });
  ['ar', 'en', 'fr'].forEach((lang) => {
    router.get(`/sitemap-seo-${lang}.xml`, async (_req, res, next) => {
      try { sendXml(res, await buildSeo(lang)); } catch (error) { next(error); }
    });
    router.get(`/sitemap-projects-${lang}.xml`, async (_req, res, next) => {
      try { sendXml(res, await buildProjects(lang)); } catch (error) { next(error); }
    });
  });

  return router;
}
