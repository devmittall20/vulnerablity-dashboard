const express = require('express');
const { downloadReport } = require('./report.controller');
const authMiddleware = require('./auth.middleware');
const router = express.Router();
router.get('/download', authMiddleware, downloadReport);
module.exports = router;
