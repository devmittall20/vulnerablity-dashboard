const express = require('express');
const { getUsers } = require('./user.controller');
const authMiddleware = require('./auth.middleware');
const router = express.Router();
router.get('/', authMiddleware, getUsers);
module.exports = router;
