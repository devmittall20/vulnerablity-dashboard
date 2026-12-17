const express = require('express');
const { getStats } = require('./dashboard.controller');
const authMiddleware = require('./auth.middleware');
const router = express.Router();
router.get('/stats', authMiddleware, getStats);
module.exports = router;
