const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('replace-')) throw new Error('JWT_SECRET must be set to a random value of at least 32 characters.');
module.exports = { jwtSecret };
