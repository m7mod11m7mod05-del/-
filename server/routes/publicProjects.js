import express from 'express';

export function createPublicProjectsRouter({ listProjects, findProjectBySlug }) {
  const router = express.Router();

  router.get('/projects', async (req, res, next) => {
    try {
      const lang = ['ar', 'en', 'fr'].includes(req.query.lang) ? req.query.lang : 'ar';
      const projects = await listProjects({ lang, limit: Number(req.query.limit || 100) });
      res.json({ data: projects });
    } catch (error) {
      next(error);
    }
  });

  router.get('/projects/:slug', async (req, res, next) => {
    try {
      const lang = ['ar', 'en', 'fr'].includes(req.query.lang) ? req.query.lang : 'ar';
      const project = await findProjectBySlug(req.params.slug, { lang });
      if (!project) return res.status(404).json({ error: 'project_not_found' });
      res.json({ data: project });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
