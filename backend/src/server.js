require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');
const { ensureSeedData } = require('./utils/seedData');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    console.warn('[Security Warning] JWT_SECRET is not set in production environment!');
  }
  await connectDB();
  if (process.env.USE_IN_MEMORY_DB === 'true') {
    await ensureSeedData();
  }
  app.listen(PORT, () => {
    console.log(`[Server] INMY Local Restaurant Bill API running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
