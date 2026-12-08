import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

async function run() {
  await connectDB();
  const res = await seedDatabase({ clearExisting: true });
  console.log('Seed completed:', res);
  await disconnectDB();
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
