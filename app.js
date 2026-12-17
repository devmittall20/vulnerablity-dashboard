require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./auth.routes');
const scanRoutes = require('./scan.routes');
const assetsRoutes = require('./assets.routes');
const auditRoutes = require('./audit.routes');
const vulnRoutes = require('./vuln.routes');
const userRoutes = require('./user.routes');
const dashboardRoutes = require('./dashboard.routes');
const reportRoutes = require('./report.routes');
const workspacesRoutes = require('./workspaces.routes');
require('./config');

const app = express();
app.disable('x-powered-by');
app.use(helmet());
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(v => v.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins, credentials: false }));
app.use(express.json({ limit: '100kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }), authRoutes);
app.use('/api/scans', scanRoutes);
app.use('/api/assets', assetsRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/vulnerabilities', vulnRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/workspaces', workspacesRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use((err, _req, res, _next) => {
  console.error('Unhandled request error:', err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Upload exceeds the configured file size limit.' });
  return res.status(err.status || 500).json({ message: err.status && err.status < 500 ? err.message : 'Internal server error.' });
});

module.exports = app;
