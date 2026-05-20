const DEFAULT_BUCKETS = ['avatars', 'project-files'];
const DEFAULT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

function splitEnvList(value, fallback) {
  const items = String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length ? items : fallback;
}

export function normalizeBucketName(rawBucket) {
  const bucket = String(rawBucket || '').trim().replace(/_/g, '-').toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(bucket)) {
    throw Object.assign(new Error('Invalid storage bucket'), { status: 400 });
  }
  return bucket;
}

export function assertAllowedBucket(rawBucket) {
  const bucket = normalizeBucketName(rawBucket);
  const allowed = new Set(splitEnvList(process.env.ALLOWED_UPLOAD_BUCKETS, DEFAULT_BUCKETS));
  if (!allowed.has(bucket)) throw Object.assign(new Error('Storage bucket is not allowed'), { status: 403 });
  return bucket;
}

export function sanitizeStoragePath(rawPath) {
  const normalized = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const segments = normalized.split('/').filter((segment) => segment && segment !== '.');
  if (!segments.length || segments.some((segment) => segment === '..' || segment.includes('..'))) {
    throw Object.assign(new Error('Invalid storage path'), { status: 400 });
  }
  return segments.join('/');
}

export function assertAllowedMimeType(file) {
  const allowed = new Set(splitEnvList(process.env.ALLOWED_UPLOAD_MIME_TYPES, DEFAULT_MIME_TYPES));
  const mime = String(file?.mimetype || 'application/octet-stream').toLowerCase();
  if (!allowed.has(mime)) throw Object.assign(new Error('File type is not allowed'), { status: 415 });
  return mime;
}

export function assertUserOwnsAvatarPath(bucket, safePath, userId) {
  const firstSegment = safePath.split('/')[0];
  if (bucket === 'avatars' && firstSegment !== userId) {
    throw Object.assign(new Error('Users can only manage their own avatar folder'), { status: 403 });
  }
}
