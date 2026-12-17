const express = require('express');
const { getVulnerabilities, updateVulnerability } = require('./vuln.controller');
const authMiddleware = require('./auth.middleware');
const router = express.Router();
router.get('/', authMiddleware, getVulnerabilities);
router.put('/:id', authMiddleware, updateVulnerability);
module.exports = router;
