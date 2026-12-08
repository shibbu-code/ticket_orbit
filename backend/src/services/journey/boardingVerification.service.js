import crypto from 'crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env.js';
import { Booking } from '../../models/Booking.js';
import { BoardingVerification } from '../../models/BoardingVerification.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';

function signQrPayload(bookingId, nonce) {
  const base = `tobp.${String(bookingId)}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(base)
    .digest('hex')
    .slice(0, 20);
  return `${base}.${sig}`;
}

function verifyQrSignature(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.trim().split('.');
  if (parts.length !== 4 || parts[0] !== 'tobp') return false;
  const [, bookingId, nonce, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`tobp.${bookingId}.${nonce}`)
    .digest('hex')
    .slice(0, 20);
  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export async function getOrCreateBoardingPass({ userId, bookingId }) {
  const booking = await Booking.findOne({ _id: bookingId, user: userId })
    .populate('train', 'trainNumber name type')
    .lean();

  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }
  if (booking.status !== 'CONFIRMED') {
    throw new AppError(
      'Boarding passes are issued only for CONFIRMED bookings.',
      400,
      'BOOKING_NOT_CONFIRMED'
    );
  }

  let record = await BoardingVerification.findOne({ booking: booking._id }).lean();
  if (!record) {
    const nonce = crypto.randomBytes(6).toString('hex');
    const qrToken = signQrPayload(booking._id, nonce);
    const qrTokenHash = hashToken(qrToken);

    const created = await BoardingVerification.create({
      booking: booking._id,
      pnr: booking.pnr,
      user: booking.user,
      train: booking.train._id,
      journeyDate: booking.journeyDate,
      qrToken,
      qrTokenHash,
      status: 'ISSUED',
      isSimulated: true,
    });
    record = created.toObject();
  }

  const qrImageDataUrl = await QRCode.toDataURL(record.qrToken);

  return {
    boardingPass: {
      verificationId: record._id,
      pnr: booking.pnr,
      train: booking.train,
      journeyDate: booking.journeyDate,
      fromStationCode: booking.fromStationCode,
      fromStationName: booking.fromStationName,
      toStationCode: booking.toStationCode,
      toStationName: booking.toStationName,
      departureTime: booking.departureTime,
      arrivalTime: booking.arrivalTime,
      coachClass: booking.coachClass,
      passengers: booking.passengers.map((p) => ({
        name: p.name,
        seatLabel: p.assignedSeatLabel,
        berthType: p.assignedBerthType,
      })),
      status: record.status,
      verifiedAt: record.verifiedAt,
      qrToken: record.qrToken,
      qrImageDataUrl,
      disclaimer:
        'Simulated Boarding Pass for Ticket Orbit prototype. Token contains zero personal passenger data; verified server-side only.',
    },
  };
}

export async function verifyBoardingQR({ qrToken, staffUserId }) {
  const cleanToken = String(qrToken || '').trim();
  if (!verifyQrSignature(cleanToken)) {
    return {
      valid: false,
      verificationStatus: 'INVALID',
      message: 'Invalid or tampered QR boarding token.',
    };
  }

  const tokenHash = hashToken(cleanToken);
  const record = await BoardingVerification.findOne({ qrTokenHash: tokenHash });
  if (!record) {
    return {
      valid: false,
      verificationStatus: 'INVALID',
      message: 'Boarding pass record does not exist.',
    };
  }

  const booking = await Booking.findById(record.booking)
    .populate('train', 'trainNumber name type')
    .lean();

  if (!booking || booking.status !== 'CONFIRMED') {
    record.status = 'REVOKED';
    record.verificationHistory.push({
      attemptedAt: new Date(),
      outcome: 'REVOKED',
      staffUser: staffUserId,
      notes: 'Booking is cancelled or no longer confirmed.',
    });
    await record.save();
    return {
      valid: false,
      verificationStatus: 'REVOKED',
      message: 'This ticket is cancelled or no longer valid for boarding.',
    };
  }

  if (record.status === 'VERIFIED') {
    record.verificationHistory.push({
      attemptedAt: new Date(),
      outcome: 'DUPLICATE_REJECTED',
      staffUser: staffUserId,
      notes: 'Duplicate boarding verification attempt rejected.',
    });
    await record.save();
    return {
      valid: false,
      verificationStatus: 'ALREADY_VERIFIED',
      verifiedAt: record.verifiedAt,
      pnr: booking.pnr,
      message: `Duplicate scan rejected. Passenger already verified at ${new Date(
        record.verifiedAt
      ).toLocaleString()}.`,
    };
  }

  record.status = 'VERIFIED';
  record.verifiedAt = new Date();
  record.verifiedBy = staffUserId;
  record.verificationHistory.push({
    attemptedAt: new Date(),
    outcome: 'VERIFIED',
    staffUser: staffUserId,
    notes: 'Passenger boarding verified by authorized staff.',
  });
  await record.save();

  await createAndEmitNotification({
    userId: booking.user,
    title: `Boarding Verified (${booking.pnr})`,
    message: `Your boarding pass for ${booking.train.trainNumber} (${booking.fromStationCode} → ${booking.toStationCode}) has been verified.`,
    type: 'BOARDING_VERIFIED',
    relatedBooking: booking._id,
    pnr: booking.pnr,
    actionUrl: `/journey/boarding-pass/${booking._id}`,
  });

  return {
    valid: true,
    verificationStatus: 'VERIFIED',
    verifiedAt: record.verifiedAt,
    message: 'Boarding verified successfully.',
    details: {
      pnr: booking.pnr,
      trainNumber: booking.train.trainNumber,
      trainName: booking.train.name,
      journeyDate: booking.journeyDate,
      segment: `${booking.fromStationCode} → ${booking.toStationCode}`,
      coachClass: booking.coachClass,
      passengers: booking.passengers.map((p) => ({
        name: p.name,
        age: p.age,
        gender: p.gender,
        seatLabel: p.assignedSeatLabel,
        berthType: p.assignedBerthType,
      })),
    },
  };
}

export async function getVerificationHistory({ limit = 30 } = {}) {
  return BoardingVerification.find({})
    .sort({ updatedAt: -1 })
    .limit(limit)
    .populate('train', 'trainNumber name')
    .populate('verifiedBy', 'fullName email role')
    .select('pnr journeyDate status verifiedAt verifiedBy verificationHistory train updatedAt')
    .lean();
}
