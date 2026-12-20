import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { ObjectId } from 'mongodb';

async function runWithServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  try { await run('http://127.0.0.1:' + server.address().port); }
  finally { await new Promise(resolve => server.close(resolve)); }
}

const base = { production: false, origin: 'http://localhost:5173' };
test('HTTP routes enforce validation and ownership with a storage double', async () => {
  const id = new ObjectId();
  let readFilter, updateFilter;
  const storage = {
    db: { command: async () => ({ ok: 1 }) },
    tasks: {
      find(filter) {
        readFilter = filter;
        return { sort: () => ({ limit: () => ({ toArray: async () => [{ _id: id, title: 'demo', ownerId: 'local-demo' }] }) }) };
      },
      insertOne: async task => {
        assert.equal(task.ownerId, 'local-demo');
        return { insertedId: id };
      },
      updateOne: async filter => { updateFilter = filter; return { matchedCount: 0 }; }
    }
  };
  await runWithServer(createApp(base, storage), async url => {
    assert.equal((await fetch(url + '/health')).status, 200);
    assert.equal((await fetch(url + '/ready')).status, 200);
    const result = await (await fetch(url + '/api/tasks')).json();
    assert.equal(result[0].ownerId, undefined);
    assert.deepEqual(readFilter, { ownerId: 'local-demo' });
    const post = data => fetch(url + '/api/tasks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    assert.equal((await post({ title: '' })).status, 400);
    assert.equal((await post({ title: 'New', ownerId: 'other' })).status, 201);
    const patch = await fetch(url + '/api/tasks/' + id.toString(), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"completed":true}'
    });
    assert.equal(patch.status, 404);
    assert.equal(updateFilter.ownerId, 'local-demo');
    assert.equal((await fetch(url + '/api/uploads', { method: 'POST' })).status, 503);
  });
});

test('production rejects missing and invalid tokens before reading storage', async () => {
  const config = { ...base, production: true, poolId: 'us-west-2_example', clientId: 'example-client' };
  await runWithServer(createApp(config, { db: {}, tasks: {} }), async url => {
    assert.equal((await fetch(url + '/api/tasks')).status, 401);
    assert.equal((await fetch(url + '/api/tasks', { headers: { Authorization: 'Bearer not-a-jwt' } })).status, 401);
  });
});
