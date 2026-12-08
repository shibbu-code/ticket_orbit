import { Booking } from '../../models/Booking.js';
import { SeatAllocation } from '../../models/SeatAllocation.js';
import { WaitingQueue } from '../../models/WaitingQueue.js';
import { Payment } from '../../models/Payment.js';
import { AppError } from '../../utils/AppError.js';

export async function listAdminBookings({
  q = '',
  trainId = '',
  journeyDate = '',
  status = '',
  bookingType = '',
  page = 1,
  limit = 25,
} = {}) {
  const filter = {};
  if (trainId) filter.train = trainId;
  if (journeyDate) filter.journeyDate = journeyDate;
  if (status) filter.status = status.toUpperCase();
  if (bookingType) filter.bookingType = bookingType.toUpperCase();
  if (q) {
    filter.$or = [
      { pnr: { $regex: q, $options: 'i' } },
      { fromStationCode: { $regex: q, $options: 'i' } },
      { toStationCode: { $regex: q, $options: 'i' } },
    ];
  }

  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('train', 'trainNumber name')
      .populate('user', 'fullName email')
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return { bookings, total, page: Number(page), limit: pageSize };
}

export async function getAdminBookingDetails(bookingId) {
  const booking = await Booking.findById(bookingId)
    .populate('train', 'trainNumber name type')
    .populate('user', 'fullName email phone')
    .lean();
  if (!booking) throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');

  const [allocations, waitingInfo, payments] = await Promise.all([
    SeatAllocation.find({ booking: booking._id }).sort({ passengerIndex: 1 }).lean(),
    WaitingQueue.findOne({ booking: booking._id }).lean(),
    Payment.find({ booking: booking._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return { booking, allocations, waitingInfo, payments };
}

export async function getAdminBookingAnalytics() {
  const [byStatus, byType, byClass, allocationSources] = await Promise.all([
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, totalFare: { $sum: '$totalFare' } } }]),
    Booking.aggregate([{ $group: { _id: '$bookingType', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: '$coachClass', count: { $sum: 1 } } }]),
    SeatAllocation.aggregate([{ $group: { _id: '$allocationSource', count: { $sum: 1 } } }]),
  ]);

  return {
    byStatus,
    byType,
    byClass,
    allocationSources,
  };
}

export async function listGlobalWaitingQueue({ status = '', page = 1, limit = 30 } = {}) {
  const filter = {};
  if (status) filter.status = status.toUpperCase();
  const pageSize = Math.min(100, Number(limit));
  const skip = (Math.max(1, Number(page)) - 1) * pageSize;

  const [entries, total] = await Promise.all([
    WaitingQueue.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('train', 'trainNumber name')
      .populate('booking', 'pnr status totalFare')
      .populate('user', 'fullName email')
      .lean(),
    WaitingQueue.countDocuments(filter),
  ]);

  return { entries, total, page: Number(page), limit: pageSize };
}
