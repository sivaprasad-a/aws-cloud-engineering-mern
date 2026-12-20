export function loadConfig(env = process.env, { worker = false } = {}) {
  const production = env.NODE_ENV === 'production';
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  if (!worker && production && (!env.COGNITO_USER_POOL_ID || !env.COGNITO_CLIENT_ID)) {
    throw new Error('Production requires Cognito user pool and app client.');
  }
  if (!production && env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') {
    throw new Error('Set NODE_ENV explicitly to development or production.');
  }
  const origin = env.CORS_ORIGIN || (production ? '' : 'http://localhost:5173');
  if (!worker && (!origin || origin === '*' || !/^https?:\/\//.test(origin))) {
    throw new Error('CORS_ORIGIN must be a specific HTTP(S) origin.');
  }
  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  return {
    production, origin, port, uri: env.MONGODB_URI, dbName: env.DB_NAME || 'cloudtasks',
    poolId: env.COGNITO_USER_POOL_ID, clientId: env.COGNITO_CLIENT_ID,
    region: env.AWS_REGION, uploadBucket: env.UPLOAD_BUCKET, queueUrl: env.QUEUE_URL
  };
}
