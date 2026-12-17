const express = require('express');
const rateLimit = require('express-rate-limit');
const { getVulnerabilities, updateVulnerability } = require('./vuln.controller');
const authMiddleware = require('./auth.middleware');

const router = express.Router();
const readLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});
const updateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});

router.get('/', readLimiter, authMiddleware, getVulnerabilities);
router.put('/:id', updateLimiter, authMiddleware, updateVulnerability);

module.exports = router;
