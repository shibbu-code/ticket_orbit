import { Booking } from '../../models/Booking.js';
import { TravelExpense } from '../../models/TravelExpense.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { TravelReminder } from '../../models/TravelReminder.js';
import { AppError } from '../../utils/AppError.js';
import { getOrInitTrainStatus } from '../journey/trainStatus.service.js';
import { getCoachFinderData } from '../journey/platformCoach.service.js';

export async function getSmartTravelCompanion(userId) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [bookings, expenses, foodOrders, reminders] = await Promise.all([
    Booking.find({
      user: userId,
      status: { $in: ['CONFIRMED', 'WAITING'] },
      journeyDate: { $gte: todayStr },
    })
      .sort({ journeyDate: 1 })
      .populate('train', 'trainNumber name type')
      .limit(3)
      .lean(),
    TravelExpense.find({ user: userId }).sort({ createdAt: -1 }).limit(3).lean(),
    FoodOrder.find({ user: userId }).sort({ createdAt: -1 }).limit(5).lean(),
    TravelReminder.find({ user: userId }).sort({ createdAt: -1 }).limit(15).lean(),
  ]);

  const primaryBooking = bookings[0] || null;
  let liveTrainStatus = null;
  let platformCoachInfo = null;

  if (primaryBooking?.train?._id) {
    try {
      [liveTrainStatus, platformCoachInfo] = await Promise.all([
        getOrInitTrainStatus(primaryBooking.train._id, primaryBooking.journeyDate),
        getCoachFinderData({
          trainId: primaryBooking.train._id,
          stationCode: primaryBooking.fromStationCode,
          bookingId: primaryBooking._id,
          userId,
        }),
      ]);
    } catch {
      // non-blocking
    }
  }

  const navigationTips = primaryBooking
    ? [
        `Arrive at ${primaryBooking.fromStationName} (${primaryBooking.fromStationCode}) at least 30 minutes prior to ${primaryBooking.departureTime}.`,
        platformCoachInfo?.platformInfo
          ? `Head toward Platform ${platformCoachInfo.platformInfo.platformNumber}; coaches follow sequence: ${platformCoachInfo.platformInfo.coachSequence.join(' → ')}.`
          : 'Check digital platform boards at the main concourse.',
        'Keep your Ticket Orbit QR Boarding Pass ready for verification at the coach door.',
      ]
    : [
        'Book a journey to unlock live platform guidance, coach positioning, and departure reminders.',
      ];

  const travelTips = [
    'Use the Expense Calculator to track ticket, meal, and local transit costs per group member.',
    'Pre-order pantry meals at an upcoming junction stop to avoid platform rush.',
    'Monitor connecting trains in Journey Protection if your itinerary includes a hub transfer.',
  ];

  return {
    upcomingBookings: bookings,
    primaryJourney: primaryBooking
      ? {
          booking: primaryBooking,
          liveStatus: liveTrainStatus,
          platformCoach: platformCoachInfo,
        }
      : null,
    latestExpense: expenses[0] || null,
    recentFoodOrders: foodOrders,
    reminders,
    navigationTips,
    travelTips,
  };
}

export async function listReminders(userId) {
  return TravelReminder.find({ user: userId }).sort({ createdAt: -1 }).lean();
}

export async function createReminder({ userId, bookingId = null, title, reminderTime, category = 'CUSTOM', notes = '' }) {
  if (!title || !reminderTime) {
    throw new AppError('Reminder title and time are required.', 400, 'INVALID_REMINDER');
  }
  const created = await TravelReminder.create({
    user: userId,
    booking: bookingId || null,
    title: title.trim(),
    reminderTime,
    category,
    notes: notes.trim(),
  });
  return created.toObject();
}

export async function toggleReminder(userId, reminderId, isCompleted) {
  const doc = await TravelReminder.findOne({ _id: reminderId, user: userId });
  if (!doc) throw new AppError('Reminder not found.', 404, 'REMINDER_NOT_FOUND');
  doc.isCompleted = typeof isCompleted === 'boolean' ? isCompleted : !doc.isCompleted;
  await doc.save();
  return doc.toObject();
}
