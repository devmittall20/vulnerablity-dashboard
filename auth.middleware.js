const jwt = require('jsonwebtoken');
const prisma = require('./db');
const { jwtSecret } = require('./config');

const authMiddleware = async (req, res, next) => {
  const [scheme, token] = String(req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Authentication required.' });
  try {
    const claims = jwt.verify(token, jwtSecret, { issuer: 'vulntrack', audience: 'vulntrack-web' });
    if (typeof claims.id !== 'string' || typeof claims.orgId !== 'string') return res.status(401).json({ message: 'Session is invalid or expired. Please sign in again.' });
    const membership = await prisma.organizationMembership.findUnique({
      where: { organization_id_user_id: { organization_id: claims.orgId, user_id: claims.id } },
      include: { organization: { select: { id: true, name: true } } }
    });
    if (!membership) return res.status(403).json({ message: 'Workspace membership is no longer active.' });
    req.user = { id: claims.id, orgId: membership.organization_id, role: membership.role };
    req.organization = membership.organization;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
      return res.status(401).json({ message: 'Session is invalid or expired. Please sign in again.' });
    }
    console.error('Workspace authentication failed:', error);
    return res.status(500).json({ message: 'Unable to verify workspace access.' });
  }
};
module.exports = authMiddleware;
