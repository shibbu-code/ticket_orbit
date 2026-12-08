import { TravelExpense } from '../../models/TravelExpense.js';
import { Booking } from '../../models/Booking.js';
import { AppError } from '../../utils/AppError.js';

function sumBreakdown(b = {}) {
  return (
    Math.max(0, Number(b.ticket || 0)) +
    Math.max(0, Number(b.food || 0)) +
    Math.max(0, Number(b.hotel || 0)) +
    Math.max(0, Number(b.localTransport || 0)) +
    Math.max(0, Number(b.other || 0))
  );
}

function sanitizeBreakdown(b = {}) {
  return {
    ticket: Math.max(0, Number(b.ticket || 0)),
    food: Math.max(0, Number(b.food || 0)),
    hotel: Math.max(0, Number(b.hotel || 0)),
    localTransport: Math.max(0, Number(b.localTransport || 0)),
    other: Math.max(0, Number(b.other || 0)),
  };
}

export async function createExpense({
  userId,
  bookingId = null,
  sourceCode,
  destinationCode,
  journeyDate,
  passengersCount = 1,
  estimated = {},
  actual = {},
  budgetLimit = 0,
  notes = '',
}) {
  if (!sourceCode || !destinationCode || !journeyDate) {
    throw new AppError('Source, destination, and journey date are required.', 400, 'MISSING_EXPENSE_FIELDS');
  }
  const count = Math.max(1, Number(passengersCount || 1));

  if (bookingId) {
    const ownsBooking = await Booking.findOne({ _id: bookingId, user: userId }).lean();
    if (!ownsBooking) throw new AppError('Linked booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  const est = sanitizeBreakdown(estimated);
  const act = sanitizeBreakdown(actual);
  const totalEstimated = sumBreakdown(est);
  const totalActual = sumBreakdown(act);
  const perPassengerShare = Math.round(totalEstimated / count);

  const created = await TravelExpense.create({
    user: userId,
    booking: bookingId || null,
    sourceCode: sourceCode.toUpperCase().trim(),
    destinationCode: destinationCode.toUpperCase().trim(),
    journeyDate,
    passengersCount: count,
    estimated: est,
    actual: act,
    totalEstimated,
    totalActual,
    perPassengerShare,
    budgetLimit: Math.max(0, Number(budgetLimit || 0)),
    notes: String(notes || '').trim(),
    isEstimate: true,
  });

  return created.toObject();
}

export async function listExpenses(userId) {
  return TravelExpense.find({ user: userId }).sort({ createdAt: -1 }).lean();
}

export async function getExpenseById(userId, id) {
  const doc = await TravelExpense.findOne({ _id: id, user: userId }).lean();
  if (!doc) throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');
  return doc;
}

export async function updateExpense(userId, id, updates) {
  const doc = await TravelExpense.findOne({ _id: id, user: userId });
  if (!doc) throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');

  if (updates.passengersCount !== undefined) {
    doc.passengersCount = Math.max(1, Number(updates.passengersCount));
  }
  if (updates.estimated) {
    doc.estimated = sanitizeBreakdown(updates.estimated);
  }
  if (updates.actual) {
    doc.actual = sanitizeBreakdown(updates.actual);
  }
  if (updates.budgetLimit !== undefined) {
    doc.budgetLimit = Math.max(0, Number(updates.budgetLimit));
  }
  if (updates.notes !== undefined) {
    doc.notes = String(updates.notes).trim();
  }

  doc.totalEstimated = sumBreakdown(doc.estimated);
  doc.totalActual = sumBreakdown(doc.actual);
  doc.perPassengerShare = Math.round(doc.totalEstimated / doc.passengersCount);
  await doc.save();

  return doc.toObject();
}

export async function deleteExpense(userId, id) {
  const res = await TravelExpense.findOneAndDelete({ _id: id, user: userId });
  if (!res) throw new AppError('Expense record not found.', 404, 'EXPENSE_NOT_FOUND');
  return { deleted: true, id };
}
