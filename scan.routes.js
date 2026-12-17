const express = require('express');
const multer = require('multer');
const path = require('node:path');
const os = require('node:os');
const { uploadScan } = require('./scan.controller');
const authMiddleware = require('./auth.middleware');
const roleMiddleware = require('./role.middleware');
const maxBytes = (Number(process.env.MAX_UPLOAD_MB) || 10) * 1024 * 1024;
const upload = multer({
  dest: path.join(os.tmpdir(), 'vulntrack-uploads'),
  limits: { fileSize: maxBytes, files: 1, fields: 5, parts: 6 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!['.xml', '.nessus', '.csv'].includes(ext)) return cb(new Error('Only XML, Nessus, and CSV files are accepted.'));
    cb(null, true);
  }
});
const router = express.Router();
router.post('/import', authMiddleware, roleMiddleware(['ADMIN', 'ANALYST']), upload.single('file'), uploadScan);
module.exports = router;
