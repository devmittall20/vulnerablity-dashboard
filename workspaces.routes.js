const express = require('express');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('./auth.middleware');
const { listWorkspaces, listInvitations, createInvitation, revokeInvitation, acceptInvitation, switchWorkspace } = require('./workspaces.controller');

const router = express.Router();
// Keep the production default conservative; CI can raise this for a full multi-browser suite.
const configuredWorkspaceLimit = Number(process.env.WORKSPACE_RATE_LIMIT_MAX || 40);
const workspaceLimit = Number.isInteger(configuredWorkspaceLimit) && configuredWorkspaceLimit > 0
  ? configuredWorkspaceLimit
  : 40;
const workspaceLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: workspaceLimit, standardHeaders: 'draft-8', legacyHeaders: false });

router.use(workspaceLimiter, authMiddleware);
router.get('/', listWorkspaces);
router.post('/switch', switchWorkspace);
router.get('/invitations', listInvitations);
router.post('/invitations', createInvitation);
router.post('/invitations/:id/revoke', revokeInvitation);
router.post('/invitations/accept', acceptInvitation);

module.exports = router;
