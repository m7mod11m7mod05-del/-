export function normalizeReferralCode(value = '') {
  return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64);
}

export function getReferralPayload(req) {
  return {
    ref: normalizeReferralCode(req.body?.ref || req.body?.referral_code || req.query?.ref),
    visitorId: String(req.body?.visitor_id || req.query?.visitor_id || '').slice(0, 128),
    projectId: req.body?.project_id || req.query?.project_id || null,
    source: String(req.body?.source || req.query?.source || 'project_share').slice(0, 64),
  };
}

export function referralPointsFor(conversionType) {
  if (conversionType === 'project') return 20;
  if (conversionType === 'signup') return 5;
  if (conversionType === 'investor_interest') return 10;
  return 1;
}
