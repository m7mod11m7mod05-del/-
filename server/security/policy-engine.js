import { randomUUID } from 'crypto';

export const publicReadTables = new Set([
  'profiles', 'projects', 'votes', 'comments', 'follows',
  'project_stages', 'challenges', 'challenge_participants',
  'discussion_rooms_live', 'room_participants', 'sector_admins',
  'discussion_threads', 'discussion_replies', 'badges', 'user_badges',
  'mentorship_offers', 'marketplace_services', 'peer_reviews',
  'crowdfunding_campaigns', 'crowdfunding_pledges', 'sector_reports',
  'partnerships', 'ideas', 'idea_votes', 'idea_comments',
  'user_points', 'lab_badges', 'user_lab_badges'
]);

export const authOnlyTables = new Set([
  'notifications', 'conversations', 'conversation_participants', 'messages',
  'mentorship_requests', 'service_requests', 'ai_matches', 'idea_analysis',
  'startup_projects', 'startup_team_members', 'startup_tasks', 'startup_milestones',
  'lab_point_events'
]);

export const adminOnlyTables = new Set(['ai_provider_settings']);

const allKnownTables = new Set([...publicReadTables, ...authOnlyTables, ...adminOnlyTables, 'user_roles']);

function tenantIdOf(tenant) {
  return typeof tenant === 'string' ? tenant : tenant?.id || null;
}

function tenantClause(tenant) {
  const tenant_id = tenantIdOf(tenant);
  return {
    tenant_id,
    sql: tenant_id ? ' AND tenant_id = :tenant_id' : '',
    param: tenant_id ? { tenant_id } : {},
  };
}

function withTenant(row, tenantId) {
  if (!row) return row;
  return tenantId && !row.tenant_id ? { ...row, tenant_id: tenantId } : row;
}

export function rowBelongsToTenant(row, tenant) {
  const tenant_id = tenantIdOf(tenant);
  if (!tenant_id) return true;
  return !row?.tenant_id || row.tenant_id === tenant_id;
}

export function safeJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

export function recordToRow(record) {
  const data = safeJson(record.data, {});
  return { id: record.id, tenant_id: record.tenant_id, created_at: record.created_at, updated_at: record.updated_at, ...data };
}

export function maskSensitiveRow(table, row) {
  if (table !== 'ai_provider_settings') return row;
  const apiKey = String(row.api_key || '');
  return {
    ...row,
    api_key: apiKey ? `********${apiKey.slice(-4)}` : '',
    has_api_key: Boolean(apiKey)
  };
}

export function assertKnownTable(table) {
  if (!allKnownTables.has(table)) {
    throw Object.assign(new Error(`Unknown or disabled table: ${table}`), { status: 404 });
  }
}

function assertTenantContext(tenant) {
  const tenant_id = tenantIdOf(tenant);
  if (!tenant_id) throw Object.assign(new Error('Tenant context required'), { status: 400 });
  return tenant_id;
}

export async function listRows(pool, table, tenant = null) {
  assertTenantContext(tenant);
  const t = tenantClause(tenant);
  const [records] = await pool.execute(
    `SELECT id, table_name, tenant_id, user_id, data, created_at, updated_at FROM app_records WHERE table_name = :table${t.sql}`,
    { table, ...t.param }
  );
  return records.map((record) => withTenant(recordToRow(record), record.tenant_id));
}

export async function findRow(pool, table, id, tenant = null) {
  assertTenantContext(tenant);
  const t = tenantClause(tenant);
  const [records] = await pool.execute(
    `SELECT id, table_name, tenant_id, user_id, data, created_at, updated_at FROM app_records WHERE table_name = :table AND id = :id${t.sql} LIMIT 1`,
    { table, id, ...t.param }
  );
  return records[0] ? withTenant(recordToRow(records[0]), records[0].tenant_id) : null;
}

export async function hasRole(pool, userId, role, tenant = null) {
  if (!userId) return false;
  const t = tenantClause(tenant);
  const requestedRole = String(role || '').toLowerCase();
  const [rows] = await pool.execute(
    `SELECT 1 FROM app_records WHERE table_name = 'user_roles'${t.sql} AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.role')) = :role LIMIT 1`,
    { userId, role: requestedRole, ...t.param }
  );
  if (rows[0]) return true;
  const tenant_id = tenantIdOf(tenant);
  if (tenant_id) {
    const [memberships] = await pool.execute(
      `SELECT role FROM saas_tenant_memberships WHERE tenant_id = :tenant_id AND user_id = :userId AND status = 'active' LIMIT 1`,
      { tenant_id, userId }
    ).catch(() => [[]]);
    const membershipRole = String(memberships[0]?.role || '').toLowerCase();
    if (requestedRole === 'admin' && ['owner', 'admin'].includes(membershipRole)) return true;
    if (requestedRole === membershipRole) return true;
    const [assignments] = await pool.execute(
      `SELECT tenant_role, app_role FROM enterprise_role_assignments WHERE tenant_id = :tenant_id AND user_id = :userId AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
      { tenant_id, userId }
    ).catch(() => [[]]);
    if (assignments.some((row) => String(row.app_role || '').toLowerCase() === requestedRole || String(row.tenant_role || '').toLowerCase() === requestedRole)) return true;
    if (requestedRole === 'admin' && assignments.some((row) => ['owner', 'admin'].includes(String(row.tenant_role || '').toLowerCase()) || String(row.app_role || '').toLowerCase() === 'admin')) return true;
  }
  return false;
}

export async function isAdmin(pool, user, tenant = null) {
  return Boolean(user?.id) && (await hasRole(pool, user.id, 'admin', tenant));
}

export async function isSectorAdmin(pool, user, economy, sector, tenant = null) {
  if (!user?.id) return false;
  if (await isAdmin(pool, user, tenant)) return true;
  const t = tenantClause(tenant);
  const [rows] = await pool.execute(
    `SELECT data FROM app_records WHERE table_name = 'sector_admins'${t.sql} AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId`,
    { userId: user.id, ...t.param }
  );
  return rows.map((r) => safeJson(r.data, {})).some((row) => {
    const economyOk = !row.economy || !economy || row.economy === economy;
    const sectorOk = !row.sector || !sector || row.sector === sector;
    return economyOk && sectorOk;
  });
}

async function isConversationParticipant(pool, user, conversationId, tenant = null) {
  if (!user?.id || !conversationId) return false;
  const t = tenantClause(tenant);
  const [rows] = await pool.execute(
    `SELECT 1 FROM app_records WHERE table_name = 'conversation_participants'${t.sql} AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.conversation_id')) = :conversationId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId LIMIT 1`,
    { conversationId, userId: user.id, ...t.param }
  );
  return Boolean(rows[0]);
}

async function isProjectOwner(pool, user, projectId, tenant = null) {
  const project = await findRow(pool, 'projects', projectId, tenant);
  return Boolean(user?.id && project && project.author_id === user.id);
}

async function isStartupOwner(pool, user, projectId, tenant = null) {
  const project = await findRow(pool, 'startup_projects', projectId, tenant);
  return Boolean(user?.id && project && project.owner_id === user.id);
}

async function isStartupMember(pool, user, projectId, tenant = null) {
  if (!user?.id || !projectId) return false;
  if (await isStartupOwner(pool, user, projectId, tenant)) return true;
  const t = tenantClause(tenant);
  const [rows] = await pool.execute(
    `SELECT 1 FROM app_records WHERE table_name = 'startup_team_members'${t.sql} AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.project_id')) = :projectId AND JSON_UNQUOTE(JSON_EXTRACT(data, '$.user_id')) = :userId AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(data, '$.status')), 'active') IN ('active','accepted') LIMIT 1`,
    { projectId, userId: user.id, ...t.param }
  );
  return Boolean(rows[0]);
}

async function ownsOffer(pool, user, offerId, tenant = null) {
  const offer = await findRow(pool, 'mentorship_offers', offerId, tenant);
  return Boolean(user?.id && offer?.mentor_id === user.id);
}

async function ownsService(pool, user, serviceId, tenant = null) {
  const service = await findRow(pool, 'marketplace_services', serviceId, tenant);
  return Boolean(user?.id && service?.user_id === user.id);
}

async function canSelectPrivate(pool, user, table, row, tenant = null) {
  if (!user?.id) return false;
  if (!rowBelongsToTenant(row, tenant)) return false;
  if (await isAdmin(pool, user, tenant)) return true;
  switch (table) {
    case 'notifications': return row.user_id === user.id;
    case 'user_roles': return row.user_id === user.id;
    case 'conversations': return isConversationParticipant(pool, user, row.id, tenant);
    case 'conversation_participants': return row.user_id === user.id || isConversationParticipant(pool, user, row.conversation_id, tenant);
    case 'messages': return isConversationParticipant(pool, user, row.conversation_id, tenant);
    case 'mentorship_requests': return row.mentee_id === user.id || ownsOffer(pool, user, row.offer_id, tenant);
    case 'service_requests': return row.requester_id === user.id || ownsService(pool, user, row.service_id, tenant);
    case 'ai_matches': return row.matched_user_id === user.id || row.project_owner_id === user.id || row.user_id === user.id;
    case 'idea_analysis': {
      const idea = row.idea_id ? await findRow(pool, 'ideas', row.idea_id, tenant) : null;
      return row.requester_id === user.id || idea?.author_id === user.id;
    }
    case 'startup_projects': return row.owner_id === user.id || row.visibility === 'public' || isStartupMember(pool, user, row.id, tenant);
    case 'startup_team_members': return isStartupMember(pool, user, row.project_id, tenant);
    case 'startup_tasks': return isStartupMember(pool, user, row.project_id, tenant);
    case 'startup_milestones': return isStartupMember(pool, user, row.project_id, tenant);
    case 'lab_point_events': return row.user_id === user.id;
    default: return false;
  }
}

export async function canSelect(pool, user, table, row, tenant = null) {
  if (!rowBelongsToTenant(row, tenant)) return false;
  if (adminOnlyTables.has(table)) return isAdmin(pool, user, tenant);
  if (publicReadTables.has(table)) return true;
  return canSelectPrivate(pool, user, table, row, tenant);
}

function userMatchesAny(row, userId, fields) {
  return fields.some((field) => row[field] === userId);
}

export async function canInsert(pool, user, table, row, tenant = null) {
  if (!user?.id) return false;
  if (!rowBelongsToTenant(row, tenant)) return false;
  if (await isAdmin(pool, user, tenant)) return true;
  switch (table) {
    case 'profiles': return row.user_id === user.id;
    case 'user_roles': return false;
    case 'projects': return row.author_id === user.id;
    case 'votes': return row.user_id === user.id;
    case 'comments': return row.user_id === user.id;
    case 'notifications': return row.user_id === user.id || row.actor_id === user.id;
    case 'conversations': return true;
    case 'conversation_participants': return row.user_id === user.id || isConversationParticipant(pool, user, row.conversation_id, tenant);
    case 'messages': return row.sender_id === user.id && await isConversationParticipant(pool, user, row.conversation_id, tenant);
    case 'follows': return row.follower_id === user.id;
    case 'project_stages': return isProjectOwner(pool, user, row.project_id, tenant);
    case 'challenges': return false;
    case 'challenge_participants': return row.user_id === user.id;
    case 'discussion_rooms_live': return row.host_id === user.id;
    case 'room_participants': return row.user_id === user.id;
    case 'sector_admins': return false;
    case 'discussion_threads': return row.author_id === user.id;
    case 'discussion_replies': return row.author_id === user.id;
    case 'badges': return false;
    case 'user_badges': return false;
    case 'mentorship_offers': return row.mentor_id === user.id;
    case 'mentorship_requests': return row.mentee_id === user.id;
    case 'marketplace_services': return row.user_id === user.id;
    case 'service_requests': return row.requester_id === user.id;
    case 'peer_reviews': return row.reviewer_id === user.id && row.reviewed_user_id !== user.id;
    case 'crowdfunding_campaigns': return row.creator_id === user.id;
    case 'crowdfunding_pledges': return row.backer_id === user.id;
    case 'ai_matches': return row.project_owner_id === user.id || row.user_id === user.id;
    case 'sector_reports': return false;
    case 'partnerships': return false;
    case 'ideas': return row.author_id === user.id;
    case 'idea_analysis': return row.requester_id === user.id;
    case 'startup_projects': return row.owner_id === user.id;
    case 'startup_team_members': return isStartupOwner(pool, user, row.project_id, tenant);
    case 'startup_tasks': return isStartupMember(pool, user, row.project_id, tenant);
    case 'startup_milestones': return isStartupMember(pool, user, row.project_id, tenant);
    case 'idea_votes': return row.user_id === user.id;
    case 'idea_comments': return row.user_id === user.id || row.author_id === user.id;
    case 'lab_point_events': return false;
    case 'user_points': return false;
    case 'lab_badges': return false;
    case 'user_lab_badges': return false;
    case 'ai_provider_settings': return false;
    default: return false;
  }
}

export async function canUpdate(pool, user, table, oldRow, nextRow, tenant = null) {
  if (!user?.id) return false;
  if (!rowBelongsToTenant(oldRow, tenant) || !rowBelongsToTenant(nextRow, tenant)) return false;
  if (await isAdmin(pool, user, tenant)) return true;
  switch (table) {
    case 'profiles': return oldRow.user_id === user.id && nextRow.user_id === oldRow.user_id;
    case 'user_roles': return false;
    case 'projects': return oldRow.author_id === user.id && nextRow.author_id === oldRow.author_id;
    case 'votes': return oldRow.user_id === user.id && nextRow.user_id === oldRow.user_id;
    case 'comments': return oldRow.user_id === user.id && nextRow.user_id === oldRow.user_id;
    case 'notifications': return oldRow.user_id === user.id && nextRow.user_id === oldRow.user_id;
    case 'messages': return oldRow.sender_id === user.id || (oldRow.sender_id !== user.id && nextRow.read === true && await isConversationParticipant(pool, user, oldRow.conversation_id, tenant));
    case 'project_stages': return isProjectOwner(pool, user, oldRow.project_id, tenant);
    case 'challenges': return false;
    case 'discussion_rooms_live': return oldRow.host_id === user.id;
    case 'sector_admins': return false;
    case 'discussion_threads': return oldRow.author_id === user.id || isSectorAdmin(pool, user, oldRow.economy, oldRow.sector, tenant);
    case 'discussion_replies': return oldRow.author_id === user.id;
    case 'badges': return false;
    case 'mentorship_offers': return oldRow.mentor_id === user.id;
    case 'mentorship_requests': return ownsOffer(pool, user, oldRow.offer_id, tenant);
    case 'marketplace_services': return oldRow.user_id === user.id;
    case 'service_requests': return ownsService(pool, user, oldRow.service_id, tenant);
    case 'peer_reviews': return oldRow.reviewer_id === user.id;
    case 'crowdfunding_campaigns': return oldRow.creator_id === user.id && ['draft', 'pending', 'active'].includes(String(oldRow.status || ''));
    case 'ai_matches': return oldRow.matched_user_id === user.id;
    case 'partnerships': return false;
    case 'ideas': return oldRow.author_id === user.id;
    case 'idea_analysis': return oldRow.requester_id === user.id;
    case 'startup_projects': return oldRow.owner_id === user.id;
    case 'startup_team_members': return isStartupOwner(pool, user, oldRow.project_id, tenant);
    case 'startup_tasks': return oldRow.created_by === user.id || oldRow.assignee_id === user.id || isStartupOwner(pool, user, oldRow.project_id, tenant);
    case 'startup_milestones': return isStartupMember(pool, user, oldRow.project_id, tenant);
    case 'idea_comments': return userMatchesAny(oldRow, user.id, ['user_id', 'author_id']);
    case 'ai_provider_settings': return false;
    default: return false;
  }
}

export async function canDelete(pool, user, table, row, tenant = null) {
  if (!user?.id) return false;
  if (!rowBelongsToTenant(row, tenant)) return false;
  if (await isAdmin(pool, user, tenant)) return true;
  switch (table) {
    case 'profiles': return false;
    case 'user_roles': return false;
    case 'projects': return row.author_id === user.id;
    case 'votes': return row.user_id === user.id;
    case 'comments': return row.user_id === user.id;
    case 'follows': return row.follower_id === user.id;
    case 'project_stages': return isProjectOwner(pool, user, row.project_id, tenant);
    case 'challenge_participants': return row.user_id === user.id;
    case 'room_participants': return row.user_id === user.id;
    case 'discussion_threads': return row.author_id === user.id || isSectorAdmin(pool, user, row.economy, row.sector, tenant);
    case 'discussion_replies': return row.author_id === user.id || isSectorAdmin(pool, user, row.economy, row.sector, tenant);
    case 'mentorship_offers': return row.mentor_id === user.id;
    case 'marketplace_services': return row.user_id === user.id;
    case 'peer_reviews': return row.reviewer_id === user.id;
    case 'crowdfunding_campaigns': return false;
    case 'ideas': return row.author_id === user.id;
    case 'idea_analysis': return row.requester_id === user.id;
    case 'startup_projects': return row.owner_id === user.id;
    case 'startup_team_members': return isStartupOwner(pool, user, row.project_id, tenant);
    case 'startup_tasks': return row.created_by === user.id || isStartupOwner(pool, user, row.project_id, tenant);
    case 'startup_milestones': return isStartupOwner(pool, user, row.project_id, tenant);
    case 'idea_votes': return row.user_id === user.id;
    case 'idea_comments': return userMatchesAny(row, user.id, ['user_id', 'author_id']);
    default: return false;
  }
}

export function normalizeRecord(table, payload, user, tenant = null) {
  const row = { ...(payload || {}) };
  const tenant_id = tenantIdOf(tenant);
  if (tenant_id) row.tenant_id = tenant_id;
  if (!row.id) row.id = randomUUID();
  if (!row.created_at) row.created_at = new Date().toISOString();
  if (user?.id) {
    if (table === 'profiles' && !row.user_id) row.user_id = user.id;
    if (['projects', 'discussion_threads', 'ideas'].includes(table) && !row.author_id) row.author_id = user.id;
    if (table === 'comments' && !row.user_id) row.user_id = user.id;
    if (table === 'votes' && !row.user_id) row.user_id = user.id;
    if (table === 'notifications' && !row.user_id) row.user_id = user.id;
    if (table === 'messages' && !row.sender_id) row.sender_id = user.id;
    if (table === 'follows' && !row.follower_id) row.follower_id = user.id;
    if (table === 'challenge_participants' && !row.user_id) row.user_id = user.id;
    if (table === 'discussion_rooms_live' && !row.host_id) row.host_id = user.id;
    if (table === 'room_participants' && !row.user_id) row.user_id = user.id;
    if (table === 'discussion_replies' && !row.author_id) row.author_id = user.id;
    if (table === 'mentorship_offers' && !row.mentor_id) row.mentor_id = user.id;
    if (table === 'mentorship_requests' && !row.mentee_id) row.mentee_id = user.id;
    if (table === 'marketplace_services' && !row.user_id) row.user_id = user.id;
    if (table === 'service_requests' && !row.requester_id) row.requester_id = user.id;
    if (table === 'peer_reviews' && !row.reviewer_id) row.reviewer_id = user.id;
    if (table === 'crowdfunding_campaigns' && !row.creator_id) row.creator_id = user.id;
    if (table === 'crowdfunding_pledges' && !row.backer_id) row.backer_id = user.id;
    if (table === 'idea_analysis' && !row.requester_id) row.requester_id = user.id;
    if (table === 'startup_projects' && !row.owner_id) row.owner_id = user.id;
    if (table === 'startup_tasks' && !row.created_by) row.created_by = user.id;
    if (table === 'idea_votes' && !row.user_id) row.user_id = user.id;
    if (table === 'idea_comments' && !row.user_id) row.user_id = user.id;
    if (table === 'idea_comments' && !row.author_id) row.author_id = user.id;
  }
  return row;
}

export async function assertActionAllowed(pool, user, table, action, oldRow, nextRow, tenant = null) {
  let allowed = false;
  if (action === 'select') allowed = await canSelect(pool, user, table, oldRow, tenant);
  if (action === 'insert') allowed = await canInsert(pool, user, table, nextRow, tenant);
  if (action === 'update') allowed = await canUpdate(pool, user, table, oldRow, nextRow, tenant);
  if (action === 'delete') allowed = await canDelete(pool, user, table, oldRow, tenant);
  if (!allowed) {
    const message = user?.id ? 'Forbidden by platform data policy' : 'Authentication required';
    throw Object.assign(new Error(message), { status: user?.id ? 403 : 401 });
  }
}
