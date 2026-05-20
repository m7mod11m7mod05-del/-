import { randomUUID } from 'crypto';

export async function notifyActivity(pool, req, res) {
  const notification = {
    id: randomUUID(),
    tenant_id: req.tenant?.id,
    user_id: req.body.user_id || req.body.recipient_id || req.user.id,
    actor_id: req.user.id,
    type: req.body.type || 'activity',
    content: req.body.content || req.body.message || '',
    read: false,
    created_at: new Date().toISOString()
  };
  await pool.execute(
    'INSERT INTO app_records (id, table_name, tenant_id, user_id, data) VALUES (:id, :table, :tenant_id, :user_id, CAST(:data AS JSON))',
    { id: notification.id, table: 'notifications', tenant_id: notification.tenant_id, user_id: notification.user_id, data: JSON.stringify(notification) }
  );
  res.json({ ok: true, notification });
}
