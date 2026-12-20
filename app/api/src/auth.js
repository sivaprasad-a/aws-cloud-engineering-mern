import { CognitoJwtVerifier } from 'aws-jwt-verify';

export function auth(config) {
  // Development mode is served only on loopback in index.js.
  const verifier = config.poolId && config.clientId ? CognitoJwtVerifier.create({
    userPoolId: config.poolId, tokenUse: 'access', clientId: config.clientId
  }) : null;

  return async (req, res, next) => {
    if (!verifier && !config.production) {
      req.ownerId = 'local-demo';
      return next();
    }
    const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
    if (!match) return res.status(401).json({ error: 'Access token required' });
    try {
      const claims = await verifier.verify(match[1]);
      if (!claims.sub) return res.status(401).json({ error: 'Invalid identity' });
      req.ownerId = claims.sub;
      next();
    } catch {
      res.status(401).json({ error: 'Invalid or expired access token' });
    }
  };
}
