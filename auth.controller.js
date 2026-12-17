const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('./db');
const { jwtSecret } = require('./config');
const { isValidEmail } = require('./email.validation');

const register = async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    if (!name || name.length > 100 || !isValidEmail(email) || typeof password !== 'string' || password.length < 10 || password.length > 128) return res.status(400).json({ message: 'Provide a valid name, email, and password (10–128 characters).' });
    if (await prisma.user.findUnique({ where: { email } })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const password_hash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({ data: { name, email, password_hash, role: 'MEMBER' } });
    return res.status(201).json({ message: 'Account created successfully. Sign in to continue.', user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ message: 'An account with this email already exists.' });
    console.error('Registration failed:', error);
    return res.status(500).json({ message: 'Unable to create account.' });
  }
};
const login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    if (!isValidEmail(email) || typeof password !== 'string' || password.length > 128) return res.status(400).json({ message: 'A valid email and password are required.' });
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: 'Invalid email or password.' });
    const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: '1h', issuer: 'vulntrack', audience: 'vulntrack-web' });
    return res.json({ message: 'Logged in successfully', token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { console.error('Login failed:', error); return res.status(500).json({ message: 'Unable to sign in.' }); }
};
module.exports = { register, login };
