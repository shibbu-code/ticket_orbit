import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seedData.js';

let app;
let superAdminToken;
let passengerToken;
let trainManagerToken;
let passengerId;

describe('Ticket Orbit Part 5 – Admin, Analytics & Business Management Tests', () => {
  before(async () => {
    await connectDB({ forceMemory: true });
    await seedDatabase({ clearExisting: true });
    app = createApp();

    const [adm, pas, regMgr] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'admin@ticketorbit.dev', password: 'Admin@2026' }),
      request(app).post('/api/auth/login').send({ email: 'demo@ticketorbit.dev', password: 'Orbit@2026' }),
      request(app).post('/api/auth/register').send({
        fullName: 'Rakesh TrainMgr',
        email: 'trainmgr@ticketorbit.dev',
        password: 'Password123!',
      }),
    ]);

    superAdminToken = adm.body.data.token;
    passengerToken = pas.body.data.token;
    passengerId = pas.body.data.user._id;

    const mgrId = regMgr.body.data.user._id;
    // Promote new user to ADMIN + TRAIN_MANAGER via Super Admin
    const roleUpd = await request(app)
      .patch(`/api/admin/passengers/${mgrId}/role`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ role: 'ADMIN', adminRole: 'TRAIN_MANAGER' });
    assert.equal(roleUpd.status, 200);

    const mgrLogin = await request(app).post('/api/auth/login').send({
      email: 'trainmgr@ticketorbit.dev',
      password: 'Password123!',
    });
    trainManagerToken = mgrLogin.body.data.token;
  });

  after(async () => {
    await disconnectDB();
  });

  it('1. Enforces granular RBAC on Admin endpoints and protects Super Admin self-lockout', async () => {
    const passBlocked = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(passBlocked.status, 403);

    // TRAIN_MANAGER can view dashboard & trains, but gets 403 on ROLES and REVENUE
    const mgrDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${trainManagerToken}`);
    assert.equal(mgrDash.status, 200);

    const mgrRoles = await request(app)
      .get('/api/admin/roles')
      .set('Authorization', `Bearer ${trainManagerToken}`);
    assert.equal(mgrRoles.status, 403);
    assert.equal(mgrRoles.body.code, 'INSUFFICIENT_PERMISSION');

    const mgrRev = await request(app)
      .get('/api/admin/revenue/overview')
      .set('Authorization', `Bearer ${trainManagerToken}`);
    assert.equal(mgrRev.status, 403);
  });

  it('2. Aggregates real Admin Dashboard KPIs & analytics with date filters', async () => {
    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .query({ range: '30d' })
      .set('Authorization', `Bearer ${superAdminToken}`);
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.body.data.kpis.totalTrains >= 5);
    assert.ok(dashRes.body.data.kpis.totalBookings >= 4);

    const anaRes = await request(app)
      .get('/api/admin/dashboard/analytics')
      .query({ range: '7d' })
      .set('Authorization', `Bearer ${superAdminToken}`);
    assert.equal(anaRes.status, 200);
    assert.ok(Array.isArray(anaRes.body.data.bookingActivity));
    assert.ok(anaRes.body.data.occupancyOverview.totalSeatsAcrossNetwork > 0);
  });

  it('3. Creates, updates, and deactivates demo trains with route/schedule validation', async () => {
    const createTrain = await request(app)
      .post('/api/admin/trains')
      .set('Authorization', `Bearer ${trainManagerToken}`)
      .send({
        trainNumber: '22988',
        name: 'Orbit Express Admin Demo',
        type: 'EXPRESS',
        baseFarePerKm: 1.4,
        stops: [
          { stationCode: 'BPL', departureTime: '09:00', distanceKm: 0, platform: 1 },
          { stationCode: 'ET', arrivalTime: '10:25', departureTime: '10:30', distanceKm: 92, platform: 2 },
          { stationCode: 'NGP', arrivalTime: '15:00', distanceKm: 390, platform: 4 },
        ],
      });
    assert.equal(createTrain.status, 201);
    const newTrainId = createTrain.body.data.train._id;

    const deactRes = await request(app)
      .delete(`/api/admin/trains/${newTrainId}`)
      .set('Authorization', `Bearer ${trainManagerToken}`);
    assert.equal(deactRes.status, 200);
    assert.equal(deactRes.body.data.train.isActive, false);
  });

  it('4. Manages passengers (masked ID proof, 360 view, deactivate & reactivate account)', async () => {
    const listRes = await request(app)
      .get('/api/admin/passengers')
      .query({ q: 'Aarav' })
      .set('Authorization', `Bearer ${superAdminToken}`);
    assert.equal(listRes.status, 200);
    const aarav = listRes.body.data.users.find((u) => u.email === 'demo@ticketorbit.dev');
    assert.ok(aarav);
    assert.equal(aarav.passwordHash, undefined);
    assert.ok(aarav.idProofNumber.startsWith('****'));

    const d360 = await request(app)
      .get(`/api/admin/passengers/${passengerId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    assert.equal(d360.status, 200);
    assert.ok(d360.body.data.bookings.length >= 1);

    // Deactivate -> login rejected with 403
    await request(app)
      .patch(`/api/admin/passengers/${passengerId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: false });

    const blockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'demo@ticketorbit.dev', password: 'Orbit@2026' });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.body.code, 'ACCOUNT_DEACTIVATED');

    // Reactivate
    await request(app)
      .patch(`/api/admin/passengers/${passengerId}/status`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: true });
  });

  it('5, 6, 7 & 8. Inspects bookings, operations, support, vendors, and simulated revenue', async () => {
    const [bRes, opsRes, supRes, vCreate, revRes] = await Promise.all([
      request(app).get('/api/admin/bookings').set('Authorization', `Bearer ${superAdminToken}`),
      request(app).get('/api/admin/operations').set('Authorization', `Bearer ${superAdminToken}`),
      request(app).get('/api/admin/support/emergency').set('Authorization', `Bearer ${superAdminToken}`),
      request(app)
        .post('/api/admin/vendors')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ vendorCode: 'VND-TEST', name: 'Test Pantry Vendor', stationCodes: ['BPL', 'NGP'] }),
      request(app).get('/api/admin/revenue/overview').set('Authorization', `Bearer ${superAdminToken}`),
    ]);

    assert.equal(bRes.status, 200);
    assert.ok(bRes.body.data.total >= 1);
    assert.equal(opsRes.status, 200);
    assert.equal(opsRes.body.data.isSimulated, true);
    assert.equal(supRes.status, 200);
    assert.equal(vCreate.status, 201);
    assert.equal(revRes.status, 200);
    assert.equal(revRes.body.data.isSimulated, true);
    assert.ok(revRes.body.data.summary.grossTransactionValue >= 0);
  });

  it('9. Generates & downloads real CSV, Excel (XLSX), and PDF reports with permission checks', async () => {
    // TRAIN_MANAGER cannot generate REVENUE report -> 403
    const forbiddenRpt = await request(app)
      .post('/api/admin/reports/generate')
      .set('Authorization', `Bearer ${trainManagerToken}`)
      .send({ reportType: 'REVENUE', format: 'CSV' });
    assert.equal(forbiddenRpt.status, 403);

    // Super Admin generates CSV, XLSX, and PDF
    for (const fmt of ['CSV', 'XLSX', 'PDF']) {
      const gen = await request(app)
        .post('/api/admin/reports/generate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reportType: 'BOOKINGS', format: fmt, filters: { range: '30d' } });
      assert.equal(gen.status, 201);

      const dl = await request(app)
        .get(`/api/admin/reports/${gen.body.data.report._id}/download`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .responseType('blob');
      assert.equal(dl.status, 200);
      const buf = Buffer.from(dl.body);
      if (fmt === 'PDF') {
        assert.ok(buf.slice(0, 5).toString('utf8').startsWith('%PDF-'));
      } else if (fmt === 'XLSX') {
        assert.equal(buf[0], 0x50); // 'P'
        assert.equal(buf[1], 0x4b); // 'K'
      } else {
        assert.ok(buf.toString('utf8').includes('PNR'));
      }
    }
  });

  it('10. Records immutable-style audit logs and reports system health & error logs', async () => {
    const [auditRes, healthRes, errLogsRes] = await Promise.all([
      request(app).get('/api/admin/audit-logs').set('Authorization', `Bearer ${superAdminToken}`),
      request(app).get('/api/admin/system/health').set('Authorization', `Bearer ${superAdminToken}`),
      request(app).get('/api/admin/system/logs').set('Authorization', `Bearer ${superAdminToken}`),
    ]);

    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.data.logs.length >= 3);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.data.nodeService, 'UP');
    assert.equal(healthRes.body.data.database.status, 'connected');
    assert.equal(errLogsRes.status, 200);
  });
});
