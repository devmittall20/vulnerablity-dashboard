const express = require('express');
const rateLimit = require('express-rate-limit');
const { getUsers } = require('./user.controller');
const authMiddleware = require('./auth.middleware');
const readLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false });
const router = express.Router();
router.get('/', authMiddleware, readLimiter, getUsers);
module.exports = router;
