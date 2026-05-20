import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { assertAllowedBucket, assertAllowedMimeType, assertUserOwnsAvatarPath, sanitizeStoragePath } from '../security/storage.js';

export function createUploadMiddleware(uploadRoot) {
  fs.mkdirSync(uploadRoot, { recursive: true });
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: Number(process.env.MAX_UPLOAD_BYTES || 10 * 1024 * 1024) },
  });
}

export function registerStorageRoutes(app, context) {
  const { requireAuth, uploadRoot, upload = createUploadMiddleware(uploadRoot) } = context;

  app.post('/storage/:bucket/upload', requireAuth, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
      const bucket = assertAllowedBucket(req.params.bucket);
      assertAllowedMimeType(req.file);
      const safePath = sanitizeStoragePath(req.body.path || req.file.originalname);
      assertUserOwnsAvatarPath(bucket, safePath, req.user.id);
      const bucketRoot = path.resolve(uploadRoot, bucket);
      const target = path.resolve(bucketRoot, safePath);
      if (!target.startsWith(`${bucketRoot}${path.sep}`) && target !== bucketRoot) return res.status(400).json({ error: 'Invalid path' });
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (fs.existsSync(target) && req.body.upsert !== 'true') return res.status(409).json({ error: 'File already exists' });
      fs.writeFileSync(target, req.file.buffer);
      return res.json({ path: safePath, fullPath: `${bucket}/${safePath}` });
    } catch (error) { return next(error); }
  });

  app.get('/storage/:bucket/public/:encodedPath', (req, res, next) => {
    try {
      const bucket = assertAllowedBucket(req.params.bucket);
      const safePath = sanitizeStoragePath(decodeURIComponent(req.params.encodedPath));
      const bucketRoot = path.resolve(uploadRoot, bucket);
      const target = path.resolve(bucketRoot, safePath);
      if (!target.startsWith(`${bucketRoot}${path.sep}`) && target !== bucketRoot) return res.status(400).json({ error: 'Invalid path' });
      return res.sendFile(target);
    } catch (error) { return next(error); }
  });
}
