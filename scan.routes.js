const express = require('express');
const multer = require('multer');
const path = require('node:path');
const os = require('node:os');
const { uploadScan, getScanHistory } = require('./scan.controller');
const authMiddleware = require('./auth.middleware');
const roleMiddleware = require('./role.middleware');
const configuredMb = Number(process.env.MAX_UPLOAD_MB) || 10;
const maxBytes = Math.max(1, Math.min(configuredMb, 50)) * 1024 * 1024;
const upload = multer({
  dest: path.join(os.tmpdir(), 'vulntrack-uploads'),
  limits: { fileSize: maxBytes, files: 1, fields: 5, parts: 6 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.xml', '.nessus', '.csv'].includes(ext)) return cb(Object.assign(new Error('Only XML, Nessus, and CSV files are accepted.'), { status: 400 }));
    cb(null, true);
  }
});
const router = express.Router();
router.get('/', authMiddleware, getScanHistory);
router.post('/import', authMiddleware, roleMiddleware(['ADMIN', 'ANALYST']), upload.single('file'), uploadScan);
module.exports = router;
