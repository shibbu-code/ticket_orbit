import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { initSocket } from '../src/config/socket.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seedData.js';
import { Train } from '../src/models/Train.js';
import { Booking } from '../src/models/Booking.js';

let app;
let httpServer;
let baseUrl;
let passengerToken;
let staffToken;
let deccanTrain;
let rajdhaniTrain;
let testDate;

describe('Ticket Orbit Part 3 – Real-Time Journey Management Integration Tests', () => {
  before(async () => {
    await connectDB({ forceMemory: true });
    await seedDatabase({ clearExisting: true });
    app = createApp();
    httpServer = http.createServer(app);
    initSocket(httpServer);

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    deccanTrain = await Train.findOne({ trainNumber: '22101' }).lean();
    rajdhaniTrain = await Train.findOne({ trainNumber: '12952' }).lean();

    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 1);
    testDate = d.toISOString().slice(0, 10);

    const pLogin = await request(app).post('/api/auth/login').send({
      email: 'demo@ticketorbit.dev',
      password: 'Orbit@2026',
    });
    passengerToken = pLogin.body.data.token;

    const sLogin = await request(app).post('/api/auth/login').send({
      email: 'staff@ticketorbit.dev',
      password: 'Staff@2026',
    });
    staffToken = sLogin.body.data.token;
  });

  after(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
    await disconnectDB();
  });

  it('1. Retrieves live train status, status history, and emits Socket.IO delay alerts', async () => {
    const stRes = await request(app)
      .get(`/api/journey/train-status/${deccanTrain._id}`)
      .query({ date: testDate })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(stRes.status, 200);
    assert.equal(stRes.body.data.status.isSimulated, true);

    const histRes = await request(app)
      .get(`/api/journey/train-status/${deccanTrain._id}/history`)
      .query({ date: testDate })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(histRes.status, 200);
    assert.ok(histRes.body.data.history.length >= 1);

    // Connect Socket.IO client as passenger & verify trainStatusUpdated event arrives
    const socket = ioClient(baseUrl, {
      auth: { token: passengerToken },
      transports: ['websocket'],
    });
    await new Promise((resolve) => socket.on('connect', resolve));
    socket.emit('join:train', { trainId: String(deccanTrain._id), journeyDate: testDate });

    const eventPromise = new Promise((resolve) => {
      socket.once('trainStatusUpdated', (payload) => resolve(payload));
    });

    const simRes = await request(app)
      .post(`/api/journey/train-status/${deccanTrain._id}/simulate`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        journeyDate: testDate,
        delayMinutes: 40,
        delayReason: 'Test Socket.IO delay alert',
      });
    assert.equal(simRes.status, 200);
    assert.equal(simRes.body.data.status.delayMinutes, 40);

    const received = await eventPromise;
    assert.equal(received.delayMinutes, 40);
    socket.disconnect();
  });

  it('2. Calculates connecting journey risk and updates when Leg 1 is delayed', async () => {
    const connCreate = await request(app)
      .post('/api/journey/connections')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        firstTrainId: rajdhaniTrain._id,
        secondTrainId: deccanTrain._id,
        transferStationCode: 'BPL',
        journeyDate: testDate,
        fromCode: 'NDLS',
        toCode: 'R',
      });
    assert.equal(connCreate.status, 201);
    const connId = connCreate.body.data.connection._id;
    assert.ok(['LOW', 'MEDIUM', 'HIGH'].includes(connCreate.body.data.connection.riskLevel));

    // Delay Leg 1 (12952) heavily -> connection risk must escalate to HIGH
    await request(app)
      .post(`/api/journey/train-status/${rajdhaniTrain._id}/simulate`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        journeyDate: testDate,
        delayMinutes: 350,
        delayReason: 'Heavy fog delay on northern corridor',
      });

    const connDetail = await request(app)
      .get(`/api/journey/connections/${connId}`)
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(connDetail.status, 200);
    assert.equal(connDetail.body.data.connection.riskLevel, 'HIGH');
    assert.ok(connDetail.body.data.alternativeSuggestions.length >= 1);
  });

  it('3. Provides Platform & Coach Finder with visual coach sequence and passenger highlight', async () => {
    const myBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${passengerToken}`);
    const confirmed = myBookings.body.data.bookings.find((b) => b.status === 'CONFIRMED');
    assert.ok(confirmed);

    const cfRes = await request(app)
      .get(`/api/journey/coaches/${confirmed.train._id}`)
      .query({ stationCode: confirmed.fromStationCode, bookingId: confirmed._id })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(cfRes.status, 200);
    assert.equal(cfRes.body.data.platformInfo.coachSequence[0], 'ENG');
    assert.ok(cfRes.body.data.passengerHighlight.assignedCoaches.length >= 1);
  });

  it('4 & 5. Generates secure zero-PII QR boarding pass, enforces STAFF RBAC, rejects invalid & duplicate scans', async () => {
    const myBookings = await request(app)
      .get('/api/bookings')
      .set('Authorization', `Bearer ${passengerToken}`);
    const confirmed = myBookings.body.data.bookings.find((b) => b.status === 'CONFIRMED');

    const passRes = await request(app)
      .get(`/api/journey/boarding-pass/${confirmed._id}`)
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(passRes.status, 200);
    const { qrToken } = passRes.body.data.boardingPass;
    assert.ok(qrToken.startsWith('tobp.'));
    assert.equal(qrToken.includes('Aarav'), false);
    assert.equal(qrToken.includes('demo@ticketorbit.dev'), false);

    // Passenger cannot verify boarding passes -> 403 FORBIDDEN
    const passengerScan = await request(app)
      .post('/api/journey/verify-boarding')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ qrToken });
    assert.equal(passengerScan.status, 403);

    // Invalid QR token rejected cleanly
    const invalidScan = await request(app)
      .post('/api/journey/verify-boarding')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrToken: 'tobp.fake.1234.badsignature' });
    assert.equal(invalidScan.status, 200);
    assert.equal(invalidScan.body.data.valid, false);
    assert.equal(invalidScan.body.data.verificationStatus, 'INVALID');

    // First staff scan -> VERIFIED
    const firstScan = await request(app)
      .post('/api/journey/verify-boarding')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrToken });
    assert.equal(firstScan.status, 200);
    assert.equal(firstScan.body.data.valid, true);
    assert.equal(firstScan.body.data.verificationStatus, 'VERIFIED');

    // Duplicate staff scan -> ALREADY_VERIFIED
    const dupScan = await request(app)
      .post('/api/journey/verify-boarding')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ qrToken });
    assert.equal(dupScan.status, 200);
    assert.equal(dupScan.body.data.valid, false);
    assert.equal(dupScan.body.data.verificationStatus, 'ALREADY_VERIFIED');
  });

  it('6. Calculates real-time Part 1 seat occupancy (coach-wise & segment-wise)', async () => {
    const occRes = await request(app)
      .get(`/api/journey/occupancy/${deccanTrain._id}`)
      .query({ date: testDate })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(occRes.status, 200);
    assert.equal(occRes.body.data.inventoryCategory, 'LIVE_PART_1_BOOKING_INVENTORY');
    assert.ok(occRes.body.data.summary.totalSeats > 0);
    assert.ok(occRes.body.data.summary.occupiedSeats >= 1);
    assert.ok(occRes.body.data.coachOccupancy.length >= 1);
    assert.ok(occRes.body.data.routeSegmentOccupancy.length >= 1);
  });

  it('7. Broadcasts journey interruption alerts without modifying or cancelling passenger bookings', async () => {
    const intRes = await request(app)
      .post('/api/journey/interruptions')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        interruptionType: 'ROUTE_INTERRUPTION',
        severity: 'HIGH',
        reason: 'Simulated bridge inspection hold near Itarsi',
        affectedStationCodes: ['BPL', 'ET', 'NGP'],
        delayMinutes: 50,
      });
    assert.equal(intRes.status, 201);
    assert.ok(intRes.body.data.interruption.affectedBookingsCount >= 1);

    // Ensure affected booking was NOT automatically cancelled or modified
    const bookingAfter = await Booking.findOne({ train: deccanTrain._id, journeyDate: testDate }).lean();
    assert.equal(bookingAfter.status, 'CONFIRMED');
  });

  it('8 & 9. Returns sorted alternative train suggestions & marks journey notifications read', async () => {
    const altRes = await request(app)
      .get('/api/journey/alternatives')
      .query({ from: 'NDLS', to: 'R', date: testDate, sortBy: 'lowest_fare' })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(altRes.status, 200);
    assert.ok(altRes.body.data.alternatives.length >= 1);
    assert.equal(altRes.body.data.alternatives[0].suggestionCategory, 'SUGGESTION_ONLY');

    const notifRes = await request(app)
      .get('/api/journey/notifications')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.data.notifications.length >= 1);

    const firstId = notifRes.body.data.notifications[0]._id;
    const readRes = await request(app)
      .patch(`/api/journey/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.data.notification.isRead, true);
  });
});
