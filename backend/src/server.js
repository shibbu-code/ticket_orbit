import http from 'http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initFirebase } from './config/firebase.js';
import { initSocket } from './config/socket.js';
import { createApp } from './app.js';
import { seedDatabase } from './seed/seedData.js';

async function bootstrap() {
  await connectDB();
  initFirebase();

  const seedResult = await seedDatabase({ clearExisting: false });
  if (!seedResult.skipped) {
    console.log('[Server] Initial demo railway data seeded.');
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[Server] Ticket Orbit backend listening on http://localhost:${env.port}`);
    console.log(`[Server] API Docs available at http://localhost:${env.port}/api/docs`);
  });
}

bootstrap().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
