import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seedData.js';
import { Train } from '../src/models/Train.js';
import { Seat } from '../src/models/Seat.js';
import { SeatAllocation } from '../src/models/SeatAllocation.js';

let app;
let tokenA;
let tokenB;
let deccanTrain;
let testDate = '2026-12-20';

describe('Ticket Orbit Part 1 – End-to-End Business Logic & API Tests', () => {
  before(async () => {
    await connectDB({ forceMemory: true });
    await seedDatabase({ clearExisting: true });
    app = createApp();
    deccanTrain = await Train.findOne({ trainNumber: '22101' }).lean();
  });

  after(async () => {
    await disconnectDB();
  });

  it('1. Passenger registration, login, profile & protected route enforcement', async () => {
    const unauth = await request(app).get('/api/bookings');
    assert.equal(unauth.status, 401);

    const regA = await request(app).post('/api/auth/register').send({
      fullName: 'Test Passenger A',
      email: 'passa@ticketorbit.dev',
      password: 'Password123!',
      age: 29,
      gender: 'MALE',
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.body.data.token);
    tokenA = regA.body.data.token;

    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Test Passenger B',
      email: 'passb@ticketorbit.dev',
      password: 'Password123!',
      age: 26,
      gender: 'FEMALE',
    });
    assert.equal(regB.status, 201);
    tokenB = regB.body.data.token;

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'passa@ticketorbit.dev',
      password: 'Password123!',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.email, 'passa@ticketorbit.dev');

    const profileUpd = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ preferredBerth: 'LB', phone: '+91 9000011111' });
    assert.equal(profileUpd.status, 200);
    assert.equal(profileUpd.body.data.user.preferredBerth, 'LB');
  });

  it('2. Train search with source, destination, date, filters & sorting', async () => {
    const res = await request(app).get('/api/trains/search').query({
      from: 'BPL',
      to: 'R',
      date: testDate,
      sortBy: 'fare',
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.count >= 2);
    const found22101 = res.body.data.trains.find((t) => t.trainNumber === '22101');
    assert.ok(found22101);
    assert.equal(found22101.fromIndex, 0);
    assert.equal(found22101.toIndex, 3);
  });

  it('3 & 4 & 6. Normal booking + Same physical seat allocated to 3 non-overlapping segments (BPL→ET, ET→NGP, NGP→R)', async () => {
    const seatB1_1 = await Seat.findOne({
      train: deccanTrain._id,
      coachCode: 'B1',
      seatNumber: 1,
    }).lean();

    // Leg 1: BPL -> ET
    const b1 = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'BPL',
        toCode: 'ET',
        coachClass: '3A',
        passengers: [{ name: 'Passenger 1', age: 30, gender: 'MALE' }],
        requestedSeatIds: [seatB1_1._id],
        strictRequestedSeats: true,
      });
    assert.equal(b1.status, 201);
    assert.equal(b1.body.data.booking.status, 'CONFIRMED');
    assert.equal(b1.body.data.booking.passengers[0].assignedSeatLabel, 'B1-1');

    // Leg 2 (Mid-journey): ET -> NGP on the EXACT SAME physical seat B1-1
    const b2 = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'ET',
        toCode: 'NGP',
        coachClass: '3A',
        passengers: [{ name: 'Passenger 2', age: 25, gender: 'FEMALE' }],
        requestedSeatIds: [seatB1_1._id],
        strictRequestedSeats: true,
      });
    assert.equal(b2.status, 201);
    assert.equal(b2.body.data.booking.status, 'CONFIRMED');
    assert.equal(b2.body.data.booking.bookingType, 'MID_JOURNEY');
    assert.equal(b2.body.data.booking.passengers[0].assignedSeatLabel, 'B1-1');

    // Leg 3: NGP -> R on the EXACT SAME physical seat B1-1
    const b3 = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'NGP',
        toCode: 'R',
        coachClass: '3A',
        passengers: [{ name: 'Passenger 3', age: 40, gender: 'MALE' }],
        requestedSeatIds: [seatB1_1._id],
        strictRequestedSeats: true,
      });
    assert.equal(b3.status, 201);
    assert.equal(b3.body.data.booking.status, 'CONFIRMED');
    assert.equal(b3.body.data.booking.passengers[0].assignedSeatLabel, 'B1-1');

    const activeAllocs = await SeatAllocation.find({
      seat: seatB1_1._id,
      journeyDate: testDate,
      status: 'ACTIVE',
    });
    assert.equal(activeAllocs.length, 3);
  });

  it('5. Rejects overlapping reservation on the same physical seat', async () => {
    const seatB1_1 = await Seat.findOne({
      train: deccanTrain._id,
      coachCode: 'B1',
      seatNumber: 1,
    }).lean();

    // BPL -> NGP overlaps both BPL->ET and ET->NGP on B1-1
    const overlapRes = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'BPL',
        toCode: 'NGP',
        coachClass: '3A',
        passengers: [{ name: 'Overlap User', age: 33, gender: 'MALE' }],
        requestedSeatIds: [seatB1_1._id],
        strictRequestedSeats: true,
        allowWaitlist: false,
      });
    assert.equal(overlapRes.status, 409);
    assert.equal(overlapRes.body.code, 'SEAT_SEGMENT_CONFLICT');
  });

  it('11. Simultaneous concurrent booking requests for the same seat/segment allow strictly one', async () => {
    const seatB1_2 = await Seat.findOne({
      train: deccanTrain._id,
      coachCode: 'B1',
      seatNumber: 2,
    }).lean();

    const payload = {
      trainId: deccanTrain._id,
      journeyDate: testDate,
      fromCode: 'BPL',
      toCode: 'R',
      coachClass: '3A',
      passengers: [{ name: 'Race Runner', age: 27, gender: 'MALE' }],
      requestedSeatIds: [seatB1_2._id],
      strictRequestedSeats: true,
      allowWaitlist: false,
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/bookings/instant').set('Authorization', `Bearer ${tokenA}`).send(payload),
      request(app).post('/api/bookings/instant').set('Authorization', `Bearer ${tokenB}`).send(payload),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);
  });

  it('12. Simulated payment failure, success, and duplicate payment prevention', async () => {
    const seatB1_3 = await Seat.findOne({
      train: deccanTrain._id,
      coachCode: 'B1',
      seatNumber: 3,
    }).lean();

    // Draft 1 -> Simulate FAIL
    const draft1 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '3A',
        passengers: [{ name: 'Pay Fail Test', age: 29, gender: 'MALE' }],
        requestedSeatIds: [seatB1_3._id],
      });
    assert.equal(draft1.status, 201);

    const failPay = await request(app)
      .post('/api/payments/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        bookingId: draft1.body.data.booking._id,
        method: 'CARD',
        simulationScenario: 'FAIL',
      });
    assert.equal(failPay.status, 200);
    assert.equal(failPay.body.data.payment.status, 'FAILED');
    assert.equal(failPay.body.data.booking.status, 'FAILED');

    // Draft 2 -> Simulate SUCCESS on B1-3 (must still be free!)
    const draft2 = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: testDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '3A',
        passengers: [{ name: 'Pay Success Test', age: 29, gender: 'MALE' }],
        requestedSeatIds: [seatB1_3._id],
      });
    const bookingId2 = draft2.body.data.booking._id;

    const okPay = await request(app)
      .post('/api/payments/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        bookingId: bookingId2,
        method: 'UPI',
        simulationScenario: 'SUCCESS',
        idempotencyKey: 'unique-key-123',
      });
    assert.equal(okPay.status, 200);
    assert.equal(okPay.body.data.payment.status, 'SUCCESS');
    assert.equal(okPay.body.data.booking.status, 'CONFIRMED');

    // Duplicate payment attempt without same idempotencyKey -> 409 DUPLICATE_PAYMENT
    const dupPay = await request(app)
      .post('/api/payments/process')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        bookingId: bookingId2,
        method: 'UPI',
        simulationScenario: 'SUCCESS',
      });
    assert.equal(dupPay.status, 409);
    assert.equal(dupPay.body.code, 'DUPLICATE_PAYMENT');
  });

  it('9. Smart Group Booking adjacent seat combination & booking', async () => {
    const groupDate = '2026-12-22';
    const suggest = await request(app)
      .post('/api/bookings/group/suggest')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: groupDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '3A',
        groupSize: 3,
      });

    assert.equal(suggest.status, 200);
    assert.equal(suggest.body.data.canConfirmAll, true);
    assert.ok(suggest.body.data.combinations.length >= 1);
    const best = suggest.body.data.combinations[0];
    assert.equal(best.adjacentSatisfied, true);
    assert.equal(best.seats.length, 3);

    const bookGroup = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: groupDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '3A',
        bookingType: 'GROUP',
        passengers: [
          { name: 'Group 1', age: 30, gender: 'MALE' },
          { name: 'Group 2', age: 28, gender: 'FEMALE' },
          { name: 'Group 3', age: 6, gender: 'MALE' },
        ],
        requestedSeatIds: best.seats.map((s) => s._id),
      });
    assert.equal(bookGroup.status, 201);
    assert.equal(bookGroup.body.data.booking.bookingType, 'GROUP');
    assert.equal(bookGroup.body.data.booking.passengers.length, 3);
  });

  it('7 & 8. Intelligent Waiting Queue creation & automatic promotion on cancellation', async () => {
    const wlDate = '2026-12-25';
    // 2A on 22101 has 12 seats total -> book 2 bookings of 6 passengers each to fill 2A completely
    const bFirst = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: wlDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '2A',
        passengers: Array.from({ length: 6 }).map((_, i) => ({
          name: `FillA-${i}`,
          age: 30,
          gender: 'MALE',
        })),
      });
    assert.equal(bFirst.status, 201);
    assert.equal(bFirst.body.data.booking.status, 'CONFIRMED');

    const bSecond = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: wlDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '2A',
        passengers: Array.from({ length: 6 }).map((_, i) => ({
          name: `FillB-${i}`,
          age: 29,
          gender: 'FEMALE',
        })),
      });
    assert.equal(bSecond.status, 201);
    assert.equal(bSecond.body.data.booking.status, 'CONFIRMED');

    // Now 2A is 12/12 full -> next passenger enters Intelligent Waiting Queue
    const wlRes = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: wlDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: '2A',
        allowWaitlist: true,
        passengers: [{ name: 'Waitlist Lucky', age: 24, gender: 'FEMALE' }],
      });
    assert.equal(wlRes.status, 201);
    assert.equal(wlRes.body.data.booking.status, 'WAITING');
    assert.equal(wlRes.body.data.waitlistEntry.queueNumber, 1);

    // Cancel bSecond -> frees 6 seats -> Waitlist Lucky must auto-promote to CONFIRMED!
    const cancelRes = await request(app)
      .post(`/api/bookings/${bSecond.body.data.booking._id}/cancel`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ reason: 'Testing waitlist promotion' });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.booking.status, 'CANCELLED');
    assert.equal(cancelRes.body.data.promotedWaitlist.length, 1);
    assert.equal(cancelRes.body.data.promotedWaitlist[0].pnr, wlRes.body.data.booking.pnr);

    const checkPromoted = await request(app)
      .get(`/api/bookings/${wlRes.body.data.booking._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(checkPromoted.status, 200);
    assert.equal(checkPromoted.body.data.booking.status, 'CONFIRMED');
  });

  it('10. Smart Seat Upgrade preference, offer generation & atomic confirmation', async () => {
    const upgDate = '2026-12-27';
    // Book in SL with upgradeOptIn: true -> higher classes 3A/2A have vacancies!
    const bookedSL = await request(app)
      .post('/api/bookings/instant')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        trainId: deccanTrain._id,
        journeyDate: upgDate,
        fromCode: 'BPL',
        toCode: 'R',
        coachClass: 'SL',
        upgradeOptIn: true,
        passengers: [{ name: 'Upgrade Seeker', age: 31, gender: 'MALE' }],
      });
    assert.equal(bookedSL.status, 201);
    const bookingId = bookedSL.body.data.booking._id;

    // Fetch upgrade dashboard -> triggers offer scan
    const upgList = await request(app)
      .get('/api/upgrades')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(upgList.status, 200);
    const target = upgList.body.data.bookings.find((b) => b._id === bookingId);
    assert.equal(target.upgradePreference.status, 'OFFER_AVAILABLE');
    const offerToClass = target.upgradePreference.pendingOffer.toClass;
    assert.ok(['3A', '2A'].includes(offerToClass));

    // Accept upgrade
    const acceptRes = await request(app)
      .post(`/api/upgrades/${bookingId}/respond`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'ACCEPT' });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.data.booking.coachClass, offerToClass);
    assert.equal(acceptRes.body.data.booking.upgradePreference.status, 'UPGRADED');
  });
});
