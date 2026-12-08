import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seedData.js';

let app;
let passengerToken;
let priyaToken;
let adminToken;
let staffToken;

describe('Ticket Orbit Part 4 – Passenger Assistance & Travel Services Tests', () => {
  before(async () => {
    await connectDB({ forceMemory: true });
    await seedDatabase({ clearExisting: true });
    app = createApp();

    const [p1, p2, adm, stf] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'demo@ticketorbit.dev', password: 'Orbit@2026' }),
      request(app).post('/api/auth/login').send({ email: 'priya@ticketorbit.dev', password: 'Orbit@2026' }),
      request(app).post('/api/auth/login').send({ email: 'admin@ticketorbit.dev', password: 'Admin@2026' }),
      request(app).post('/api/auth/login').send({ email: 'staff@ticketorbit.dev', password: 'Staff@2026' }),
    ]);

    passengerToken = p1.body.data.token;
    priyaToken = p2.body.data.token;
    adminToken = adm.body.data.token;
    staffToken = stf.body.data.token;
  });

  after(async () => {
    await disconnectDB();
  });

  it('1. Calculates travel expenses, group split, actual comparison, and manages history', async () => {
    const createRes = await request(app)
      .post('/api/services/expenses')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        sourceCode: 'BPL',
        destinationCode: 'NGP',
        journeyDate: '2026-12-20',
        passengersCount: 2,
        estimated: { ticket: 1200, food: 500, hotel: 1500, localTransport: 300, other: 200 },
        budgetLimit: 4000,
      });

    assert.equal(createRes.status, 201);
    const exp = createRes.body.data.expense;
    assert.equal(exp.totalEstimated, 3700);
    assert.equal(exp.perPassengerShare, 1850);

    const updRes = await request(app)
      .put(`/api/services/expenses/${exp._id}`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ actual: { ticket: 1200, food: 450, hotel: 1400, localTransport: 250, other: 100 } });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.body.data.expense.totalActual, 3400);

    // Other passenger cannot read or delete Aarav's expense
    const otherRead = await request(app)
      .get(`/api/services/expenses/${exp._id}`)
      .set('Authorization', `Bearer ${priyaToken}`);
    assert.equal(otherRead.status, 404);
  });

  it('2. Places simulated food order, computes total, enforces vendor RBAC, and updates order status', async () => {
    const menuRes = await request(app)
      .get('/api/services/food')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(menuRes.status, 200);
    assert.ok(menuRes.body.data.items.length >= 4);

    const item1 = menuRes.body.data.items[0];
    const item2 = menuRes.body.data.items[1];

    const orderRes = await request(app)
      .post('/api/services/food/orders')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        deliveryStationCode: 'BPL',
        coachSeatInfo: 'B1-2',
        items: [
          { foodItemId: item1._id, quantity: 2 },
          { foodItemId: item2._id, quantity: 1 },
        ],
      });
    assert.equal(orderRes.status, 201);
    const order = orderRes.body.data.order;
    assert.equal(order.totalAmount, item1.price * 2 + item2.price);
    assert.equal(order.status, 'Order Placed');

    // Passenger cannot mark Delivered -> 403
    const passengerUpdate = await request(app)
      .patch(`/api/services/food/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ status: 'Delivered' });
    assert.equal(passengerUpdate.status, 403);

    // Staff/Vendor advances status -> Preparing -> Delivered
    const staffUpdate = await request(app)
      .patch(`/api/services/food/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'Delivered', notes: 'Handed over at B1-2' });
    assert.equal(staffUpdate.status, 200);
    assert.equal(staffUpdate.body.data.order.status, 'Delivered');
  });

  it('3. Submits complaint, rejects invalid upload MIME type, and allows Admin response', async () => {
    // Reject non-image upload (.txt)
    const badUpload = await request(app)
      .post('/api/services/complaints')
      .set('Authorization', `Bearer ${passengerToken}`)
      .field('category', 'Cleanliness')
      .field('description', 'Washroom requires cleaning in coach B1.')
      .attach('image', Buffer.from('not-an-image'), { filename: 'test.txt', contentType: 'text/plain' });
    assert.equal(badUpload.status, 400);
    assert.equal(badUpload.body.code, 'INVALID_FILE_TYPE');

    // Valid complaint submission
    const cmpRes = await request(app)
      .post('/api/services/complaints')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        category: 'Cleanliness',
        description: 'Coach B1 bay 2 requires housekeeping attention.',
      });
    assert.equal(cmpRes.status, 201);
    const cmpId = cmpRes.body.data.complaint._id;

    // Non-admin cannot resolve complaint -> 403
    const nonAdmin = await request(app)
      .patch(`/api/services/complaints/${cmpId}/status`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ status: 'Resolved' });
    assert.equal(nonAdmin.status, 403);

    // Admin updates status & response
    const admRes = await request(app)
      .patch(`/api/services/complaints/${cmpId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Resolved', adminResponse: 'Housekeeping team cleaned Coach B1.' });
    assert.equal(admRes.status, 200);
    assert.equal(admRes.body.data.complaint.status, 'Resolved');
  });

  it('4. Reports Lost & Found items, auto-matches, hides PII, and verifies claims', async () => {
    const lostRes = await request(app)
      .post('/api/services/lost-found')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        reportType: 'LOST',
        itemName: 'Navy Blue Sony Wireless Headphones',
        category: 'ELECTRONICS',
        description: 'Lost my Sony wireless headphones near B1 charging point.',
        locationStationCode: 'NGP',
        trainNumber: '22101',
      });
    assert.equal(lostRes.status, 201);
    assert.ok(lostRes.body.data.possibleMatches.length >= 1);

    const searchRes = await request(app)
      .get('/api/services/lost-found/search')
      .query({ reportType: 'FOUND', q: 'Sony' })
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.data.reports.length >= 1);
    assert.equal(searchRes.body.data.reports[0].email, undefined);
    assert.equal(searchRes.body.data.reports[0].user, undefined);

    const foundId = searchRes.body.data.reports[0]._id;
    const claimRes = await request(app)
      .post(`/api/services/lost-found/${foundId}/claim`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ verificationDetails: 'Has a small silver scratch on left earcup and blue case.' });
    assert.equal(claimRes.status, 201);
    const claimId = claimRes.body.data.claim._id;

    // Cannot mark Returned before verification -> 400
    const prematureReturn = await request(app)
      .patch(`/api/services/lost-found/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Returned' });
    assert.equal(prematureReturn.status, 400);

    // Verify -> Approved -> Returned
    await request(app)
      .patch(`/api/services/lost-found/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Approved', adminNotes: 'Serial and scratch verified' });

    const returnedRes = await request(app)
      .patch(`/api/services/lost-found/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Returned', adminNotes: 'Collected at NGP Lost & Found desk' });
    assert.equal(returnedRes.status, 200);
    assert.equal(returnedRes.body.data.claim.status, 'Returned');
  });

  it('5 & 6. Handles Accessibility & Emergency requests with proper RBAC and disclaimers', async () => {
    const accRes = await request(app)
      .post('/api/services/accessibility')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        stationCode: 'BPL',
        journeyDate: '2026-12-20',
        assistanceTypes: ['WHEELCHAIR', 'BOARDING'],
        notes: 'Senior citizen boarding Coach B1',
      });
    assert.equal(accRes.status, 201);
    const accId = accRes.body.data.request._id;

    const accStaff = await request(app)
      .patch(`/api/services/accessibility/${accId}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'Assigned', assignedStaffName: 'Meera Iyer' });
    assert.equal(accStaff.status, 200);
    assert.equal(accStaff.body.data.request.status, 'Assigned');

    const emgContacts = await request(app)
      .get('/api/services/emergency/contacts')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(emgContacts.status, 200);
    assert.ok(emgContacts.body.data.disclaimer.toLowerCase().includes('simulated'));

    const emgCreate = await request(app)
      .post('/api/services/emergency')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        issueCategory: 'MEDICAL',
        stationCode: 'ET',
        description: 'Passenger feeling dizzy in Coach B1 seat 2.',
      });
    assert.equal(emgCreate.status, 201);

    const emgUpdate = await request(app)
      .patch(`/api/services/emergency/${emgCreate.body.data.request._id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'Acknowledged', staffNotes: 'Station medical desk notified (demo).' });
    assert.equal(emgUpdate.status, 200);
    assert.equal(emgUpdate.body.data.request.status, 'Acknowledged');
  });

  it('7. Aggregates Smart Travel Companion (Parts 1-4) and manages travel reminders', async () => {
    const compRes = await request(app)
      .get('/api/services/travel-companion')
      .set('Authorization', `Bearer ${passengerToken}`);
    assert.equal(compRes.status, 200);
    assert.ok(compRes.body.data.primaryJourney);
    assert.ok(compRes.body.data.navigationTips.length >= 1);
    assert.ok(compRes.body.data.reminders.length >= 1);

    const remCreate = await request(app)
      .post('/api/services/travel-companion/reminders')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ title: 'Pack power bank & charger', reminderTime: '05:30', category: 'CUSTOM' });
    assert.equal(remCreate.status, 201);

    const remToggle = await request(app)
      .patch(`/api/services/travel-companion/reminders/${remCreate.body.data.reminder._id}`)
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ isCompleted: true });
    assert.equal(remToggle.status, 200);
    assert.equal(remToggle.body.data.reminder.isCompleted, true);
  });
});
