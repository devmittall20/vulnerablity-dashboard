const express = require('express');
const multer = require('multer');
const path = require('node:path');
const { uploadScan, getScanHistory } = require('./scan.controller');
const authMiddleware = require('./auth.middleware');
const roleMiddleware = require('./role.middleware');
const rateLimit = require('express-rate-limit');
const configuredMb = Number(process.env.MAX_UPLOAD_MB) || 10;
const maxBytes = Math.max(1, Math.min(configuredMb, 50)) * 1024 * 1024;
const readLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false });
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1, fields: 5, parts: 6 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.xml', '.nessus', '.csv'].includes(ext)) return cb(Object.assign(new Error('Only XML, Nessus, and CSV files are accepted.'), { status: 400 }));
    cb(null, true);
  }
});
const router = express.Router();
router.get('/', readLimiter, authMiddleware, getScanHistory);
router.post('/import', uploadLimiter, authMiddleware, roleMiddleware(['OWNER', 'ADMIN', 'ANALYST']), upload.single('file'), uploadScan);
module.exports = router;
