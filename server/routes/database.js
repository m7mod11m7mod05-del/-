import { randomUUID } from 'crypto';
import { applyFilters, applySelect } from '../query-utils.js';
import { assertActionAllowed, assertKnownTable, canSelect, findRow, hasRole, listRows, maskSensitiveRow, normalizeRecord } from '../security/policy-engine.js';
import { featureForTable } from '../security/feature-control.js';
import { safeRecordMutationReward } from '../rewards/reward-engine.js';

function assertIdentifier(name) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(String(name || ''))) throw Object.assign(new Error('Invalid identifier'), { status: 400 });
  return String(name);
}

async function defaultPersistRow(pool, table, row, req) {
  const tenantId = req.tenant?.id || row.tenant_id || null;
  await pool.execute(
    `INSERT INTO app_records (id, tenant_id, table_name, owner_id, data, created_at, updated_at)
     VALUES (:id, :tenant_id, :table, :owner_id, CAST(:data AS JSON), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON DUPLICATE KEY UPDATE data = VALUES(data), updated_at = CURRENT_TIMESTAMP`,
    { id: row.id || randomUUID(), tenant_id: tenantId, table, owner_id: row.user_id || row.owner_id || req.user?.id || null, data: JSON.stringify(row) }
  );
}

export function registerDatabaseRoutes(app, context) {
  const { pool, requireAuth, optionalAuth, requireRequestFeature, sendFeatureDisabled, persistRow = defaultPersistRow, broadcastRealtime = async () => undefined, audit = async () => undefined } = context;

  app.post('/db/:table/query', optionalAuth, async (req, res, next) => {
    try {
      const table = assertIdentifier(req.params.table);
      assertKnownTable(table);
      const requiredFeature = featureForTable(table);
      if (requiredFeature && requireRequestFeature) {
        try { await requireRequestFeature(req, requiredFeature); } catch (error) { if (error.feature && sendFeatureDisabled) return sendFeatureDisabled(res, error.feature); throw error; }
      }
      const action = req.body.action || 'select';

      if (action === 'select') {
        let rows = await listRows(pool, table, req.tenant);
        const allowedRows = [];
        for (const row of rows) if (await canSelect(pool, req.user, table, row, req.tenant)) allowedRows.push(maskSensitiveRow(table, row));
        rows = applyFilters(allowedRows, req.body.filters || []);
        for (const order of req.body.order || []) {
          rows.sort((a, b) => {
            const av = a[order.column] ?? '';
            const bv = b[order.column] ?? '';
            return (order.ascending === false ? -1 : 1) * String(av).localeCompare(String(bv), 'en', { numeric: true });
          });
        }
        const count = rows.length;
        if (typeof req.body.offset === 'number') rows = rows.slice(req.body.offset);
        if (typeof req.body.limit === 'number') rows = rows.slice(0, req.body.limit);
        rows = applySelect(rows, req.body.columns);
        if (req.body.head) return res.json({ data: null, count });
        if (req.body.single === 'single') return rows[0] ? res.json({ data: rows[0], count }) : res.status(404).json({ error: 'No row found' });
        if (req.body.single === 'maybeSingle') return res.json({ data: rows[0] || null, count });
        return res.json({ data: rows, count });
      }

      if (action === 'insert') {
        const payloads = Array.isArray(req.body.payload) ? req.body.payload : [req.body.payload];
        const inserted = [];
        for (const raw of payloads) {
          const row = normalizeRecord(table, raw, req.user, req.tenant);
          await assertActionAllowed(pool, req.user, table, 'insert', null, row, req.tenant);
          await persistRow(pool, table, row, req);
          await broadcastRealtime(table, 'INSERT', row, null);
          await audit(req, table, 'insert', row.id, 'allowed');
          await safeRecordMutationReward(pool, req, table, 'insert', row, null);
          inserted.push(maskSensitiveRow(table, row));
        }
        return res.json({ data: req.body.single === 'single' ? inserted[0] : inserted, count: inserted.length });
      }

      let rows = await listRows(pool, table, req.tenant);
      rows = applyFilters(rows, req.body.filters || []);

      if (action === 'update') {
        const updated = [];
        for (const row of rows) {
          const nextRow = { ...row, ...(req.body.payload || {}), id: row.id, updated_at: new Date().toISOString() };
          await assertActionAllowed(pool, req.user, table, 'update', row, nextRow, req.tenant);
          await persistRow(pool, table, nextRow, req);
          await broadcastRealtime(table, 'UPDATE', nextRow, row);
          await audit(req, table, 'update', row.id, 'allowed');
          await safeRecordMutationReward(pool, req, table, 'update', nextRow, row);
          updated.push(maskSensitiveRow(table, nextRow));
        }
        return res.json({ data: req.body.single === 'single' ? updated[0] || null : updated, count: updated.length });
      }

      if (action === 'delete') {
        for (const row of rows) {
          await assertActionAllowed(pool, req.user, table, 'delete', row, null, req.tenant);
          await pool.execute('DELETE FROM app_records WHERE id = :id AND table_name = :table AND tenant_id = :tenant_id', { id: row.id, table, tenant_id: req.tenant?.id || row.tenant_id });
          await broadcastRealtime(table, 'DELETE', null, row);
          await audit(req, table, 'delete', row.id, 'allowed');
        }
        return res.json({ data: rows.map((row) => maskSensitiveRow(table, row)), count: rows.length });
      }

      return res.status(400).json({ error: 'Unsupported action' });
    } catch (error) { return next(error); }
  });

  app.post('/rpc/:name', requireAuth, async (req, res, next) => {
    try {
      const name = assertIdentifier(req.params.name);
      if (name === 'increment_campaign_amount') {
        if (requireRequestFeature) await requireRequestFeature(req, 'crowdfunding');
        const id = req.body.campaign_id || req.body.p_campaign_id;
        const amount = Number(req.body.amount || req.body.p_amount || 0);
        const campaign = await findRow(pool, 'crowdfunding_campaigns', id, req.tenant);
        if (!campaign) return res.status(404).json({ error: 'Campaign not found' });
        const pledge = { id: randomUUID(), campaign_id: id, backer_id: req.user.id, amount, created_at: new Date().toISOString(), tenant_id: req.tenant?.id };
        await assertActionAllowed(pool, req.user, 'crowdfunding_pledges', 'insert', null, pledge, req.tenant);
        await persistRow(pool, 'crowdfunding_pledges', pledge, req);
        campaign.current_amount = Number(campaign.current_amount || 0) + amount;
        await persistRow(pool, 'crowdfunding_campaigns', campaign, req);
        return res.json({ data: true });
      }
      if (name === 'get_user_conversations') {
        const participations = await listRows(pool, 'conversation_participants', req.tenant);
        const own = participations.filter((row) => row.user_id === req.user.id).map((row) => row.conversation_id);
        const conversations = [];
        for (const id of own) {
          const conversation = await findRow(pool, 'conversations', id, req.tenant);
          if (conversation && await canSelect(pool, req.user, 'conversations', conversation, req.tenant)) conversations.push(conversation);
        }
        return res.json({ data: conversations });
      }
      if (name === 'get_lab_reputation') {
        // Bundle Startup Lab reputation data for a single user.
        try {
          // Ensure the startup_lab feature is enabled (if feature gating is used)
          if (requireRequestFeature) await requireRequestFeature(req, 'startup_lab');
        } catch (error) {
          // If the feature is disabled, return the appropriate response
          if (error.feature && sendFeatureDisabled) return sendFeatureDisabled(res, error.feature);
          throw error;
        }
        // Determine the subject user – explicit parameter takes precedence, otherwise the authenticated user
        const userId = req.body.p_user_id || req.body.user_id || req.user.id;
        // Fetch the user_points record for this user
        const allPoints = await listRows(pool, 'user_points', req.tenant);
        let userPoints = allPoints.find((row) => row.user_id === userId);
        // If no points record exists yet, return null (client handles this gracefully)
        if (!userPoints) {
          return res.json({ data: null });
        }
        // Enforce read permission for user_points row
        if (!(await canSelect(pool, req.user, 'user_points', userPoints, req.tenant))) {
          return res.status(403).json({ error: 'Access denied' });
        }
        // Normalize numeric fields and set defaults
        const reputation = {
          user_id:        userPoints.user_id,
          points_ideas:   Number(userPoints.points_ideas   ?? 0),
          points_votes:   Number(userPoints.points_votes   ?? 0),
          points_projects:Number(userPoints.points_projects?? 0),
          points_teams:   Number(userPoints.points_teams   ?? 0),
          points_badges:  Number(userPoints.points_badges  ?? 0),
          total_points:   Number(userPoints.total_points   ?? 0),
          rank:           userPoints.rank ?? null,
          badges:         [],
          recent_events:  [],
        };
        // Gather badge definitions and earned badges for this user
        const allUserBadges = await listRows(pool, 'user_lab_badges', req.tenant);
        const userBadgeRows = allUserBadges.filter((row) => row.user_id === userId);
        const allBadgeDefs   = await listRows(pool, 'lab_badges', req.tenant);
        const badges = [];
        for (const earned of userBadgeRows) {
          // Enforce read permission per row
          if (!(await canSelect(pool, req.user, 'user_lab_badges', earned, req.tenant))) continue;
          // Attempt to match by badge_id; fall back to key if available
          let def = null;
          if (earned.badge_id) def = allBadgeDefs.find((b) => b.id === earned.badge_id);
          if (!def && earned.badge_key) def = allBadgeDefs.find((b) => b.key === earned.badge_key);
          if (!def) continue;
          badges.push({
            badge_id:   def.id,
            key:        def.key,
            name:       def.name,
            description:def.description,
            icon:       def.icon,
            color_class:def.color_class,
            earned_at:  earned.earned_at,
          });
        }
        reputation.badges = badges;
        // Compile recent point events for the user
        const allEvents = await listRows(pool, 'lab_point_events', req.tenant);
        const userEvents = [];
        for (const evt of allEvents) {
          if (evt.user_id !== userId) continue;
          // Enforce read permission per row
          if (!(await canSelect(pool, req.user, 'lab_point_events', evt, req.tenant))) continue;
          userEvents.push(evt);
        }
        // Sort descending by created_at and take latest 20 events
        userEvents.sort((a, b) => {
          const ta = new Date(a.created_at).getTime();
          const tb = new Date(b.created_at).getTime();
          return tb - ta;
        });
        const recent = userEvents.slice(0, 20).map((evt) => ({
          event_type:  evt.event_type,
          points:      Number(evt.points ?? 0),
          description: evt.description ?? null,
          created_at:  evt.created_at,
        }));
        reputation.recent_events = recent;
        return res.json({ data: reputation });
      }
      if (name === 'admin_delete_project') {
        if (requireRequestFeature) await requireRequestFeature(req, 'projects');
        if (!(await hasRole(pool, req.user.id, 'admin', req.tenant))) return res.status(403).json({ error: 'Admin role required' });
        const id = req.body.project_id || req.body.p_project_id;
        await pool.execute("DELETE FROM app_records WHERE table_name = 'projects' AND id = :id AND tenant_id = :tenant_id", { id, tenant_id: req.tenant?.id });
        return res.json({ data: true });
      }
      return res.status(404).json({ error: 'RPC not implemented' });
    } catch (error) { return next(error); }
  });
}
