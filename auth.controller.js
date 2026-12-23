const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const prisma = require('./db');
const { jwtSecret } = require('./config');
const { isValidEmail } = require('./email.validation');

const issueToken = (user, membership) => jwt.sign({
  id: user.id,
  orgId: membership.organization_id,
  role: membership.role
}, jwtSecret, { expiresIn: '1h', issuer: 'vulntrack', audience: 'vulntrack-web' });

const register = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    if (!name || name.length > 100 || !isValidEmail(email) || typeof password !== 'string' || password.length < 10 || password.length > 128) {
      return res.status(400).json({ message: 'Provide a valid name, email, and password (10–128 characters).' });
    }
    if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const password_hash = await bcrypt.hash(password, 12);
    const slug = `workspace-${randomUUID()}`;
    const created = await prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: { name, email, password_hash, role: 'MEMBER' } });
      const organization = await tx.organization.create({ data: { name: `${name}'s Workspace`, slug } });
      const membership = await tx.organizationMembership.create({
        data: { organization_id: organization.id, user_id: user.id, role: 'OWNER' },
        include: { organization: { select: { id: true, name: true } } }
      });
      return { user, membership };
    });
    return res.status(201).json({
      message: 'Workspace created. Sign in to continue.',
      user: { id: created.user.id, name: created.user.name, email: created.user.email, role: 'OWNER', organization: created.membership.organization }
    });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: 'An account with this email already exists.' });
    console.error('Registration failed:', error);
    return res.status(500).json({ message: 'Unable to create account.' });
  }
};

const login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    const requestedOrgId = typeof req.body.organizationId === 'string' ? req.body.organizationId : null;
    if (!isValidEmail(email) || typeof password !== 'string' || password.length > 128) return res.status(400).json({ message: 'A valid email and password are required.' });
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: 'Invalid email or password.' });
    const memberships = await prisma.organizationMembership.findMany({
      where: { user_id: user.id },
      include: { organization: { select: { id: true, name: true } } },
      orderBy: { created_at: 'asc' }
    });
    if (!memberships.length) return res.status(403).json({ message: 'This account is not assigned to a workspace. Ask a workspace administrator for an invitation.' });
    const membership = requestedOrgId
      ? memberships.find(item => item.organization_id === requestedOrgId)
      : memberships[0];
    if (!membership) return res.status(403).json({ message: 'You are not a member of the selected workspace.' });
    const token = issueToken(user, membership);
    return res.json({
      message: 'Logged in successfully',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: membership.role, organization: membership.organization },
      workspaces: memberships.map(item => ({ id: item.organization.id, name: item.organization.name, role: item.role }))
    });
  } catch (error) {
    console.error('Login failed:', error);
    return res.status(500).json({ message: 'Unable to sign in.' });
  }
};

module.exports = { register, login };
