import express from 'express';
import { getReferralPayload, referralPointsFor } from '../services/referralService.js';

export function createShareTrackingRouter({ requireAuth, optionalAuth, handlers = {} }) {
  const router = express.Router();

  router.get('/code', requireAuth, async (req, res, next) => {
    try {
      if (!handlers.getCode) return res.status(501).json({ error: 'referral_code_handler_not_configured' });
      const data = await handlers.getCode(req);
      res.json({ data });
    } catch (error) {
      next(error);
    }
  });

  router.post('/visit', optionalAuth, async (req, res, next) => {
    try {
      const payload = getReferralPayload(req);
      if (!handlers.recordVisit) return res.status(501).json({ error: 'referral_visit_handler_not_configured' });
      const data = await handlers.recordVisit(req, payload);
      res.status(201).json({ data, points: referralPointsFor('visit') });
    } catch (error) {
      next(error);
    }
  });

  router.post('/convert/:type', requireAuth, async (req, res, next) => {
    try {
      const payload = getReferralPayload(req);
      const conversionType = req.params.type === 'project' ? 'project' : 'signup';
      if (!handlers.recordConversion) return res.status(501).json({ error: 'referral_conversion_handler_not_configured' });
      const data = await handlers.recordConversion(req, payload, conversionType);
      res.status(201).json({ data, points: referralPointsFor(conversionType) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
