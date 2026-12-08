import { Payment } from '../models/Payment.js';
import { Booking } from '../models/Booking.js';
import { runInTransaction } from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { generateTransactionRef } from '../utils/segmentHelpers.js';
import { finalizeBookingAllocation } from './booking.service.js';
import { scanUpgradeOffersForBooking } from './upgrade.service.js';
import { createAndEmitNotification } from './notification.service.js';
import { emitTrainAvailabilityUpdate } from '../config/socket.js';

export async function processSimulatedPayment({
  userId,
  bookingId,
  method = 'UPI',
  simulationScenario = 'SUCCESS',
  idempotencyKey = null,
  strictRequestedSeats = false,
  allowWaitlist = true,
}) {
  // 1. Check idempotency key to prevent duplicate payment processing
  if (idempotencyKey) {
    const existingIdempotent = await Payment.findOne({ idempotencyKey }).lean();
    if (existingIdempotent) {
      const existingBooking = await Booking.findById(existingIdempotent.booking)
        .populate('train', 'trainNumber name type')
        .lean();
      return {
        payment: existingIdempotent,
        booking: existingBooking,
        idempotentReplay: true,
      };
    }
  }

  const bookingCheck = await Booking.findOne({ _id: bookingId, user: userId });
  if (!bookingCheck) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  // Prevent duplicate payment on already paid/confirmed/waiting bookings
  const existingSuccessPayment = await Payment.findOne({
    booking: bookingId,
    status: 'SUCCESS',
  }).lean();
  if (existingSuccessPayment) {
    throw new AppError(
      'Payment has already been completed for this booking.',
      409,
      'DUPLICATE_PAYMENT'
    );
  }

  const scenario = String(simulationScenario).toUpperCase() === 'FAIL' ? 'FAIL' : 'SUCCESS';

  if (scenario === 'FAIL') {
    const failedPayment = await Payment.create({
      transactionRef: generateTransactionRef(),
      ...(idempotencyKey ? { idempotencyKey } : {}),
      booking: bookingCheck._id,
      user: userId,
      amount: bookingCheck.totalFare,
      method,
      simulationScenario: 'FAIL',
      status: 'FAILED',
      failureReason: 'Simulated bank authorization declined.',
    });

    bookingCheck.status = 'FAILED';
    await bookingCheck.save();

    await createAndEmitNotification({
      userId,
      title: `Payment Failed (${bookingCheck.pnr})`,
      message: `Simulated payment of ₹${bookingCheck.totalFare} was declined. No seats were charged.`,
      type: 'PAYMENT',
      relatedBooking: bookingCheck._id,
      pnr: bookingCheck.pnr,
      actionUrl: `/bookings/${bookingCheck._id}`,
    });

    const populatedFailed = await Booking.findById(bookingCheck._id)
      .populate('train', 'trainNumber name type')
      .lean();

    return {
      payment: failedPayment,
      booking: populatedFailed,
      waitlistEntry: null,
      idempotentReplay: false,
    };
  }

  // SUCCESS path inside atomic transaction
  let createdPayment = null;
  let finalized = null;

  await runInTransaction(async (session) => {
    // Re-check duplicate inside transaction
    const dupInside = await Payment.findOne({
      booking: bookingId,
      status: 'SUCCESS',
    }).session(session);
    if (dupInside) {
      throw new AppError('Payment already processed for this booking.', 409, 'DUPLICATE_PAYMENT');
    }

    finalized = await finalizeBookingAllocation({
      bookingId,
      strictRequestedSeats,
      allowWaitlist,
      session,
    });

    const [paymentDoc] = await Payment.create(
      [
        {
          transactionRef: generateTransactionRef(),
          ...(idempotencyKey ? { idempotencyKey } : {}),
          booking: bookingId,
          user: userId,
          amount: finalized.booking.totalFare,
          method,
          simulationScenario: 'SUCCESS',
          status: 'SUCCESS',
          paidAt: new Date(),
        },
      ],
      { session }
    );
    createdPayment = paymentDoc;
  });

  const populatedBooking = await Booking.findById(bookingId)
    .populate('train', 'trainNumber name type')
    .lean();

  emitTrainAvailabilityUpdate(populatedBooking.train._id, populatedBooking.journeyDate, {
    reason: 'payment_confirmed',
  });

  if (populatedBooking.status === 'CONFIRMED' && populatedBooking.upgradePreference?.optedIn) {
    await scanUpgradeOffersForBooking(populatedBooking._id);
  }

  await createAndEmitNotification({
    userId,
    title:
      populatedBooking.status === 'CONFIRMED'
        ? `Ticket Confirmed – PNR ${populatedBooking.pnr}`
        : `Waitlisted – PNR ${populatedBooking.pnr}`,
    message:
      populatedBooking.status === 'CONFIRMED'
        ? `Payment ₹${createdPayment.amount} succeeded. Seats: ${populatedBooking.passengers
            .map((p) => p.assignedSeatLabel)
            .join(', ')}.`
        : `Payment ₹${createdPayment.amount} succeeded. Queue #${finalized.waitlistEntry?.queueNumber || ''} assigned.`,
    type: 'BOOKING',
    relatedBooking: populatedBooking._id,
    pnr: populatedBooking.pnr,
    actionUrl: `/bookings/${populatedBooking._id}`,
  });

  return {
    payment: createdPayment,
    booking: populatedBooking,
    waitlistEntry: finalized.waitlistEntry,
    idempotentReplay: false,
  };
}

export async function getPaymentsForBooking(userId, bookingId) {
  return Payment.find({ booking: bookingId, user: userId }).sort({ createdAt: -1 }).lean();
}
