import { randomUUID } from 'crypto';

export async function createConversation(pool, req, res) {
  const tenantId = req.tenant?.id;
  const conversationId = req.body.conversation_id || randomUUID();
  const participants = Array.from(new Set([req.user.id, ...(req.body.participant_ids || req.body.participants || [])]));
  const conversation = { id: conversationId, tenant_id: tenantId, created_by: req.user.id, created_at: new Date().toISOString() };
  await pool.execute(
    'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, :table, :tenant_id, :user_id, CAST(:data AS JSON)) ON DUPLICATE KEY UPDATE tenant_id = VALUES(tenant_id), data = VALUES(data)',
    { id: conversationId, table: 'conversations', tenant_id: tenantId, user_id: req.user.id, data: JSON.stringify(conversation) }
  );
  for (const userId of participants) {
    const id = randomUUID();
    const row = { id, tenant_id: tenantId, conversation_id: conversationId, user_id: userId, created_at: new Date().toISOString() };
    await pool.execute(
      'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, :table, :tenant_id, :user_id, CAST(:data AS JSON))',
      { id, table: 'conversation_participants', tenant_id: tenantId, user_id: userId, data: JSON.stringify(row) }
    );
  }
  res.json({ conversation_id: conversationId, tenant_id: tenantId, participants });
}
