import test from 'node:test';
import assert from 'node:assert/strict';
import { taskTitle, validId, ownerFilter, uploadSpec, parseJob, MAX_UPLOAD_BYTES } from '../src/domain.js';
import { loadConfig } from '../src/config.js';

test('task input is trimmed and bounded', () => {
  assert.equal(taskTitle('  deploy app  '), 'deploy app');
  for (const v of ['', ' ', undefined, 4, 'x'.repeat(121)]) assert.throws(() => taskTitle(v));
});
test('IDs and ownership enforce filter shape', () => {
  assert.equal(validId('507f1f77bcf86cd799439011'), true);
  assert.equal(validId('bad'), false);
  assert.deepEqual(ownerFilter('task1', 'alice'), { _id: 'task1', ownerId: 'alice' });
  assert.throws(() => ownerFilter('task1', ''));
});
test('upload policy validates type and size and avoids client-chosen keys', () => {
  const a = uploadSpec({ contentType: 'image/jpeg', size: 100, key: 'other-user' }, 'alice');
  const b = uploadSpec({ contentType: 'image/jpeg', size: 100 }, 'alice');
  assert.match(a.key, /^uploads\/alice\//);
  assert.notEqual(a.key, b.key);
  assert.throws(() => uploadSpec({ contentType: 'application/exe', size: 100 }, 'alice'));
  assert.throws(() => uploadSpec({ contentType: 'image/jpeg', size: MAX_UPLOAD_BYTES + 1 }, 'alice'));
});
test('worker validates version and ownership', () => {
  const job = { version: 1, taskId: '507f1f77bcf86cd799439011', ownerId: 'alice' };
  assert.deepEqual(parseJob(JSON.stringify(job)), job);
  assert.throws(() => parseJob(JSON.stringify({ ...job, ownerId: '' })));
  assert.throws(() => parseJob('bad'));
});
test('production fails closed and local mode is explicit', () => {
  const env = { MONGODB_URI: 'mongodb://localhost', NODE_ENV: 'production' };
  assert.throws(() => loadConfig(env));
  assert.throws(() => loadConfig({ ...env, COGNITO_USER_POOL_ID: 'pool', COGNITO_CLIENT_ID: 'client' }));
  assert.equal(loadConfig({ ...env, NODE_ENV: 'development' }).production, false);
  assert.equal(loadConfig({ ...env, COGNITO_USER_POOL_ID: 'pool', COGNITO_CLIENT_ID: 'client',
    CORS_ORIGIN: 'https://example.com' }).production, true);
});
