import { applyFilters } from '../query-utils.js';
import { listRows, canSelect } from '../security/policy-engine.js';

async function selectPublic(pool, user, tenant, table, filters = [], limit = 20, offset = 0) {
  let rows = await listRows(pool, table, tenant);
  const allowed = [];
  for (const row of rows) if (await canSelect(pool, user, table, row, tenant)) allowed.push(row);
  rows = applyFilters(allowed, filters);
  rows.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  return { rows: rows.slice(offset, offset + limit), count: rows.length };
}

export function registerPublicApi(app, pool, optionalAuth) {
  app.get('/functions/public-api/projects', optionalAuth, async (req, res) => {
    const filters = Object.entries(req.query)
      .filter(([k]) => ['sector', 'economy', 'status'].includes(k))
      .map(([column, value]) => ({ column, op: 'eq', value }));
    const { rows, count } = await selectPublic(pool, req.user, req.tenant, 'projects', filters, Math.min(Number(req.query.limit || 20), 100), Number(req.query.offset || 0));
    res.json({ data: rows, count, pagination: { total: count, limit: Math.min(Number(req.query.limit || 20), 100), offset: Number(req.query.offset || 0) } });
  });

  app.get('/functions/public-api/projects/:id', optionalAuth, async (req, res) => {
    const { rows } = await selectPublic(pool, req.user, req.tenant, 'projects', [{ column: 'id', op: 'eq', value: req.params.id }], 1, 0);
    if (!rows[0]) return res.status(404).json({ error: 'Project not found' });
    return res.json({ data: rows[0] });
  });

  app.get('/functions/public-api/stats', optionalAuth, async (req, res) => {
    const tables = ['projects', 'profiles', 'comments', 'votes'];
    const stats = {};
    for (const table of tables) {
      const { count } = await selectPublic(pool, req.user, req.tenant, table, [], 0, 0);
      stats[table] = count;
    }
    res.json({ data: stats, ...stats });
  });

  app.get('/functions/public-api/sectors', optionalAuth, async (req, res) => {
    const { rows } = await selectPublic(pool, req.user, req.tenant, 'projects', [], 10000, 0);
    const sectors = rows.reduce((acc, row) => {
      const key = row.sector || 'unknown';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
    res.json({ data: sectors });
  });

  app.get('/functions/public-api/challenges', optionalAuth, async (req, res) => {
    const { rows, count } = await selectPublic(pool, req.user, req.tenant, 'challenges', [], 100, 0);
    res.json({ data: rows, count, pagination: { total: count, limit: 100, offset: 0 } });
  });
}
