require('dotenv').config();
const { connectDB, disconnectDB } = require('./config/db');
const { ensureSeedData } = require('./utils/seedData');

async function seed() {
  await connectDB();
  await ensureSeedData();
  console.log('[Seed] Done.');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
