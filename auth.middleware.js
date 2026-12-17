const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');
const authMiddleware = (req, res, next) => {
  const [scheme, token] = String(req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Authentication required.' });
  try { req.user = jwt.verify(token, jwtSecret, { issuer: 'vulntrack', audience: 'vulntrack-web' }); return next(); }
  catch { return res.status(401).json({ message: 'Session is invalid or expired. Please sign in again.' }); }
};
module.exports = authMiddleware;
