const { createHash, randomBytes } = require('node:crypto');
const prisma = require('./db');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('./config');
const { isValidEmail } = require('./email.validation');

const hashToken = token => createHash('sha256').update(token).digest('hex');

const listWorkspaces = async (req, res) => {
  try {
    const memberships = await prisma.organizationMembership.findMany({
      where: { user_id: req.user.id },
      include: { organization: { select: { id: true, name: true } } },
      orderBy: { created_at: 'asc' }
    });
    return res.json(memberships.map(m => ({ id: m.organization.id, name: m.organization.name, role: m.role, active: m.organization.id === req.user.orgId })));
  } catch (error) {
    console.error('Workspace listing failed:', error);
    return res.status(500).json({ message: 'Unable to fetch workspaces.' });
  }
};

const listInvitations = async (req, res) => {
  try {
    if (!['OWNER', 'ADMIN'].includes(req.user.role)) return res.status(403).json({ message: 'Only workspace owners and administrators can view invitations.' });
    const invitations = await prisma.organizationInvitation.findMany({
      where: { organization_id: req.user.orgId, accepted_at: null, revoked_at: null, expires_at: { gt: new Date() } },
      select: { id: true, email: true, role: true, expires_at: true, created_at: true },
      orderBy: { created_at: 'desc' },
      take: 100
    });
    return res.json(invitations);
  } catch (error) {
    console.error('Workspace invitation listing failed:', error);
    return res.status(500).json({ message: 'Unable to fetch invitations.' });
  }
};

const revokeInvitation = async (req, res) => {
  try {
    if (!['OWNER', 'ADMIN'].includes(req.user.role)) return res.status(403).json({ message: 'Only workspace owners and administrators can revoke invitations.' });
    const result = await prisma.organizationInvitation.updateMany({
      where: {
        id: req.params.id,
        organization_id: req.user.orgId,
        accepted_at: null,
        revoked_at: null,
        expires_at: { gt: new Date() }
      },
      data: { revoked_at: new Date() }
    });
    if (result.count !== 1) return res.status(404).json({ message: 'Pending invitation not found.' });
    return res.json({ message: 'Invitation revoked.' });
  } catch (error) {
    console.error('Workspace invitation revocation failed:', error);
    return res.status(500).json({ message: 'Unable to revoke invitation.' });
  }
};

const createInvitation = async (req, res) => {
  try {
    if (!['OWNER', 'ADMIN'].includes(req.user.role)) return res.status(403).json({ message: 'Only workspace owners and administrators can invite members.' });
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = String(req.body.role || 'MEMBER').toUpperCase();
    if (!isValidEmail(email) || !['ADMIN', 'ANALYST', 'MEMBER'].includes(role)) return res.status(400).json({ message: 'Provide a valid email and a supported invitation role.' });
    if (req.user.role === 'ADMIN' && role === 'ADMIN') return res.status(403).json({ message: 'Only an owner can invite another administrator.' });
    const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existingUser) {
      const membership = await prisma.organizationMembership.findUnique({
        where: { organization_id_user_id: { organization_id: req.user.orgId, user_id: existingUser.id } },
        select: { id: true }
      });
      if (membership) return res.status(409).json({ message: 'This user is already a member of the workspace.' });
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await prisma.organizationInvitation.create({
      data: {
        organization_id: req.user.orgId,
        email,
        role,
        token_hash: hashToken(token),
        created_by: req.user.id,
        expires_at: expiresAt
      },
      select: { id: true, email: true, role: true, expires_at: true }
    });
    return res.status(201).json({
      message: 'Invitation created. Share this token with the intended recipient through a trusted channel.',
      invitation,
      token
    });
  } catch (error) {
    console.error('Workspace invitation failed:', error);
    return res.status(500).json({ message: 'Unable to create invitation.' });
  }
};

const acceptInvitation = async (req, res) => {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    if (token.length < 32 || token.length > 128) return res.status(400).json({ message: 'A valid invitation token is required.' });
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true } });
    const tokenHash = hashToken(token);
    const invitation = await prisma.organizationInvitation.findUnique({ where: { token_hash: tokenHash } });
    if (!invitation || invitation.accepted_at || invitation.revoked_at || invitation.expires_at <= new Date() || invitation.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
      return res.status(400).json({ message: 'Invitation is invalid, expired, already used, or addressed to another account.' });
    }
    await prisma.$transaction(async tx => {
      const claimed = await tx.organizationInvitation.updateMany({
        where: { id: invitation.id, accepted_at: null, revoked_at: null, expires_at: { gt: new Date() } },
        data: { accepted_at: new Date() }
      });
      if (claimed.count !== 1) throw new Error('INVITATION_ALREADY_CLAIMED');
      await tx.organizationMembership.create({
        data: { organization_id: invitation.organization_id, user_id: user.id, role: invitation.role }
      });
    });
    return res.status(201).json({ message: 'Invitation accepted. Sign in again and select the new workspace.', organizationId: invitation.organization_id });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: 'You are already a member of this workspace.' });
    if (error.message === 'INVITATION_ALREADY_CLAIMED') return res.status(409).json({ message: 'This invitation has already been used.' });
    console.error('Invitation acceptance failed:', error);
    return res.status(500).json({ message: 'Unable to accept invitation.' });
  }
};


const switchWorkspace = async (req, res) => {
  try {
    const organizationId = typeof req.body.organizationId === 'string' ? req.body.organizationId : '';
    if (!organizationId) return res.status(400).json({ message: 'Select a valid workspace.' });
    const membership = await prisma.organizationMembership.findUnique({
      where: { organization_id_user_id: { organization_id: organizationId, user_id: req.user.id } },
      include: { organization: { select: { id: true, name: true } }, user: { select: { id: true, name: true, email: true } } }
    });
    if (!membership) return res.status(403).json({ message: 'You are not a member of the selected workspace.' });
    const token = jwt.sign({ id: req.user.id, orgId: organizationId, role: membership.role }, jwtSecret, {
      expiresIn: '1h', issuer: 'vulntrack', audience: 'vulntrack-web'
    });
    return res.json({
      token,
      user: { ...membership.user, role: membership.role, organization: membership.organization }
    });
  } catch (error) {
    console.error('Workspace switch failed:', error);
    return res.status(500).json({ message: 'Unable to switch workspace.' });
  }
};

module.exports = { listWorkspaces, listInvitations, createInvitation, revokeInvitation, acceptInvitation, switchWorkspace };
