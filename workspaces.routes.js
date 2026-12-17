const express = require('express');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('./auth.middleware');
const { listWorkspaces, createInvitation, acceptInvitation, switchWorkspace } = require('./workspaces.controller');

const router = express.Router();
const workspaceLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false });

router.use(workspaceLimiter, authMiddleware);
router.get('/', listWorkspaces);
router.post('/switch', switchWorkspace);
router.post('/invitations', createInvitation);
router.post('/invitations/accept', acceptInvitation);

module.exports = router;
