require('dotenv').config();

const app = require('./app');
const PORT = Number(process.env.PORT) || 5000;

if (require.main === module) {
  const server = app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
  const shutdown = async () => {
    server.close(async () => {
      await require('./db').$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = app;
