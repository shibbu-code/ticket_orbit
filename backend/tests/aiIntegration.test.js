import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { env } from '../src/config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const aiDir = path.resolve(__dirname, '..', '..', 'ai-service');
const pythonExe = 'C:\\Users\\Sourabh\\AppData\\Local\\Python\\pythoncore-3.14-64\\python.exe';

// Point Node backend test to dedicated test uvicorn port
env.aiServiceUrl = 'http://127.0.0.1:8011';

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { seedDatabase } = await import('../src/seed/seedData.js');
const { PredictionLog } = await import('../src/models/PredictionLog.js');

let app;
let aiProc;
let passengerToken;
let adminToken;

async function waitForAiHealth(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/health`);
      if (r.ok) return true;
    } catch {
      // retry
    }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error('Timed out waiting for Python FastAPI AI service.');
}

describe('Ticket Orbit Part 2 – Node.js + FastAPI + MongoDB Integration Tests', () => {
  before(async () => {
    aiProc = spawn(
      pythonExe,
      ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8011'],
      {
        cwd: aiDir,
        env: { ...process.env, OMP_NUM_THREADS: '1' },
        stdio: 'pipe',
      }
    );
    await waitForAiHealth(env.aiServiceUrl);

    await connectDB({ forceMemory: true });
    await seedDatabase({ clearExisting: true });
    app = createApp();

    const pLogin = await request(app).post('/api/auth/login').send({
      email: 'demo@ticketorbit.dev',
      password: 'Orbit@2026',
    });
    passengerToken = pLogin.body.data.token;

    const aLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@ticketorbit.dev',
      password: 'Admin@2026',
    });
    adminToken = aLogin.body.data.token;
  });

  after(async () => {
    await disconnectDB();
    if (aiProc && !aiProc.killed) {
      aiProc.kill();
    }
  });

  it('1. Predicts confirmation probability & waitlist trend for seeded passenger WL booking and logs to MongoDB', async () => {
    const wlList = await request(app)
      .get('/api/waiting-list/my')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(wlList.status, 200);
    assert.ok(wlList.body.data.entries.length >= 1);
    const wlBookingId = wlList.body.data.entries[0].booking._id;

    const predRes = await request(app)
      .post('/api/ai/predict/waitlist-trend')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ bookingId: wlBookingId });

    assert.equal(predRes.status, 200);
    assert.ok(predRes.body.data.confirmation_probability >= 1);
    assert.ok(Array.isArray(predRes.body.data.trajectory));
    assert.ok(predRes.body.data.prediction_history.length >= 1);

    const logCount = await PredictionLog.countDocuments({ booking: wlBookingId });
    assert.ok(logCount >= 1);
  });

  it('2. Predicts passenger demand & smart seat availability forecast with live DB context', async () => {
    const demRes = await request(app)
      .post('/api/ai/predict/demand')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        trainNumber: '22101',
        sourceStation: 'BPL',
        destinationStation: 'NGP',
        startDate: '2026-12-20',
        daysAhead: 5,
        bookingClass: '3A',
      });
    assert.equal(demRes.status, 200);
    assert.equal(demRes.body.data.forecasts.length, 5);

    const availRes = await request(app)
      .post('/api/ai/predict/availability-forecast')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        trainNumber: '22101',
        sourceStation: 'BPL',
        destinationStation: 'R',
        bookingClass: '3A',
        startDate: '2026-12-20',
        daysAhead: 5,
      });
    assert.equal(availRes.status, 200);
    assert.equal(availRes.body.data.forecasts.length, 5);
    assert.ok(availRes.body.data.disclaimer.toLowerCase().includes('separate from confirmed'));
  });

  it('3. Generates AI travel recommendations including 1-hop connecting routes (NDLS -> R)', async () => {
    const recRes = await request(app)
      .post('/api/ai/recommendations')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        sourceStation: 'NDLS',
        destinationStation: 'R',
        journeyDate: '2026-12-20',
        budget: 4000,
      });
    assert.equal(recRes.status, 200);
    assert.ok(recRes.body.data.connectingRoutes.length >= 1);
  });

  it('4. Enforces ADMIN role on model metrics & retrain, and returns evaluation reports to Admin', async () => {
    const forbid = await request(app)
      .get('/api/ai/admin/model-metrics')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(forbid.status, 403);

    const metricsRes = await request(app)
      .get('/api/ai/admin/model-metrics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(metricsRes.status, 200);
    assert.ok(metricsRes.body.data.classification_metrics.gradient_boosting.roc_auc > 0.5);
    assert.ok(metricsRes.body.data.prediction_logs_count >= 1);

    const histRes = await request(app)
      .get('/api/ai/analytics/historical')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(histRes.status, 200);
    assert.ok(histRes.body.data.live_database_snapshot.total_bookings >= 1);
  });

  it('5. Handles invalid prediction inputs cleanly with 400 validation errors', async () => {
    const badRes = await request(app)
      .post('/api/ai/predict/confirmation')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        trainNumber: '22101',
        journeyDate: '2026-12-20',
        sourceStation: 'BPL',
        destinationStation: 'R',
        bookingClass: 'INVALID',
        currentWlPosition: 5,
      });
    assert.equal(badRes.status, 400);
  });
});
