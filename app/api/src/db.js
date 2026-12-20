import { MongoClient } from 'mongodb';

export async function connect(config) {
  const client = new MongoClient(config.uri, {
    maxPoolSize: 10, serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000
  });
  await client.connect();
  const db = client.db(config.dbName);
  const tasks = db.collection('tasks');
  await tasks.createIndex({ ownerId: 1, createdAt: -1 });
  return { client, db, tasks };
}
