import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { auth } from './auth.js';
import { taskTitle, validId, ownerFilter, uploadSpec, MAX_UPLOAD_BYTES } from './domain.js';

export function createApp(config, { db, tasks }) {
  const app = express();
  const s3 = config.uploadBucket ? new S3Client({ region: config.region }) : null;
  const sqs = config.queueUrl ? new SQSClient({ region: config.region }) : null;
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const requestId = randomUUID();
    const started = Date.now();
    res.set('X-Request-Id', requestId);
    res.on('finish', () => console.log(JSON.stringify({
      requestId, method: req.method, path: req.route?.path || req.path,
      status: res.statusCode, durationMs: Date.now() - started
    })));
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: config.origin, exposedHeaders: ['X-Request-Id'] }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/ready', async (_req, res) => {
    try {
      await db.command({ ping: 1 }, { timeoutMS: 2500 });
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, auth(config));

  app.get('/api/tasks', async (req, res) => {
    const items = await tasks.find({ ownerId: req.ownerId }).sort({ createdAt: -1 }).limit(100).toArray();
    res.json(items.map(({ ownerId, ...task }) => task));
  });

  app.post('/api/tasks', async (req, res) => {
    let title;
    try { title = taskTitle(req.body?.title); }
    catch (err) { return res.status(400).json({ error: err.message }); }
    const task = { title, ownerId: req.ownerId, completed: false, processed: false, createdAt: new Date() };
    const { insertedId } = await tasks.insertOne(task);
    const { ownerId, ...publicTask } = task;
    res.status(201).json({ ...publicTask, _id: insertedId });
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    if (!validId(req.params.id) || typeof req.body?.completed !== 'boolean') {
      return res.status(400).json({ error: 'Valid ID and completed boolean required' });
    }
    const result = await tasks.updateOne(ownerFilter(new ObjectId(req.params.id), req.ownerId),
      { $set: { completed: req.body.completed } });
    if (!result.matchedCount) return res.status(404).json({ error: 'Task not found' });
    res.json({ updated: true });
  });

  app.post('/api/uploads', async (req, res) => {
    if (!s3) return res.status(503).json({ error: 'Upload lab is not configured' });
    let spec;
    try { spec = uploadSpec(req.body, req.ownerId); }
    catch (err) { return res.status(400).json({ error: err.message }); }
    const post = await createPresignedPost(s3, {
      Bucket: config.uploadBucket, Key: spec.key, Expires: 60,
      Fields: { 'Content-Type': spec.contentType },
      Conditions: [
        ['content-length-range', 1, MAX_UPLOAD_BYTES],
        ['eq', '$Content-Type', spec.contentType]
      ]
    });
    res.json({ ...post, key: spec.key });
  });

  app.post('/api/tasks/:id/process', async (req, res) => {
    if (!sqs) return res.status(503).json({ error: 'Queue lab is not configured' });
    if (!validId(req.params.id)) return res.status(400).json({ error: 'Invalid task ID' });
    const task = await tasks.findOne(ownerFilter(new ObjectId(req.params.id), req.ownerId));
    if (!task) return res.status(404).json({ error: 'Task not found' });
    const result = await sqs.send(new SendMessageCommand({
      QueueUrl: config.queueUrl,
      MessageBody: JSON.stringify({ version: 1, taskId: String(task._id), ownerId: req.ownerId })
    }));
    res.status(202).json({ accepted: true, messageId: result.MessageId });
  });

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, _req, res, _next) => {
    const status = err.status === 400 || err.status === 413 ? err.status : 500;
    console.error(JSON.stringify({ event: 'api_error', errorType: err.name, status }));
    res.status(status).json({ error: status === 500 ? 'Internal error' : 'Invalid request body' });
  });
  return app;
}
