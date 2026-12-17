const express = require('express');
const rateLimit = require('express-rate-limit');
const { downloadReport } = require('./report.controller');
const authMiddleware = require('./auth.middleware');
const exportLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
const router = express.Router();
router.get('/download', authMiddleware, exportLimiter, downloadReport);
module.exports = router;
