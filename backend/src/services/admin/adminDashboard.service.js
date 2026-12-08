import { User } from '../../models/User.js';
import { Train } from '../../models/Train.js';
import { Booking } from '../../models/Booking.js';
import { Complaint } from '../../models/Complaint.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { AccessibilityRequest } from '../../models/AccessibilityRequest.js';
import { EmergencyRequest } from '../../models/EmergencyRequest.js';
import { Payment } from '../../models/Payment.js';
import { Seat } from '../../models/Seat.js';
import { SeatAllocation } from '../../models/SeatAllocation.js';
import { AuditLog } from '../../models/AuditLog.js';

export function resolveDateFilter({ range = '30d', from = '', to = '' } = {}) {
  const now = new Date();
  let start = null;
  let end = new Date(now);

  if (range === 'today') {
    start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
  } else if (range === '7d') {
    start = new Date(now.getTime() - 7 * 86400000);
  } else if (range === '30d') {
    start = new Date(now.getTime() - 30 * 86400000);
  } else if (range === '90d') {
    start = new Date(now.getTime() - 90 * 86400000);
  } else if (range === 'custom' && from) {
    start = new Date(`${from}T00:00:00.000Z`);
    if (to) end = new Date(`${to}T23:59:59.999Z`);
  }

  return start ? { createdAt: { $gte: start, $lte: end } } : {};
}

export async function getAdminDashboardSummary(query = {}) {
  const dateMatch = resolveDateFilter(query);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [
    totalPassengers,
    totalTrains,
    totalBookings,
    confirmedBookings,
    waitingBookings,
    cancelledBookings,
    activeJourneys,
    totalComplaints,
    pendingComplaints,
    activeFoodOrders,
    accessibilityCount,
    emergencyCount,
    paymentAgg,
    foodOrderAgg,
    recentAuditLogs,
    recentBookings,
  ] = await Promise.all([
    User.countDocuments({ role: 'PASSENGER', ...dateMatch }),
    Train.countDocuments({ isActive: true }),
    Booking.countDocuments(dateMatch),
    Booking.countDocuments({ status: 'CONFIRMED', ...dateMatch }),
    Booking.countDocuments({ status: 'WAITING', ...dateMatch }),
    Booking.countDocuments({ status: 'CANCELLED', ...dateMatch }),
    Booking.countDocuments({ status: 'CONFIRMED', journeyDate: { $gte: todayStr } }),
    Complaint.countDocuments(dateMatch),
    Complaint.countDocuments({ status: { $in: ['Submitted', 'Under Review', 'In Progress'] } }),
    FoodOrder.countDocuments({ status: { $in: ['Order Placed', 'Confirmed', 'Preparing', 'Ready'] } }),
    AccessibilityRequest.countDocuments({ status: { $in: ['Requested', 'Accepted', 'Assigned', 'In Progress'] } }),
    EmergencyRequest.countDocuments({ status: { $in: ['Submitted', 'Acknowledged', 'Dispatched'] } }),
    Payment.aggregate([
      { $match: { status: 'SUCCESS', ...dateMatch } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    FoodOrder.aggregate([
      { $match: { status: { $ne: 'Cancelled' }, ...dateMatch } },
      { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]),
    AuditLog.find({}).sort({ createdAt: -1 }).limit(8).lean(),
    Booking.find({}).sort({ createdAt: -1 }).limit(6).populate('train', 'trainNumber name').lean(),
  ]);

  const bookingTxnTotal = paymentAgg[0]?.total || 0;
  const foodTxnTotal = foodOrderAgg[0]?.total || 0;

  return {
    filter: query,
    kpis: {
      totalPassengers,
      totalTrains,
      totalBookings,
      confirmedBookings,
      waitingBookings,
      cancelledBookings,
      activeJourneys,
      totalComplaints,
      pendingComplaints,
      activeFoodOrders,
      assistanceRequests: accessibilityCount + emergencyCount,
      openAccessibilityRequests: accessibilityCount,
      openEmergencyRequests: emergencyCount,
      totalSimulatedTransactions: bookingTxnTotal + foodTxnTotal,
      simulatedTransactionsCount: (paymentAgg[0]?.count || 0) + (foodOrderAgg[0]?.count || 0),
    },
    pendingTasks: [
      { label: 'Pending Complaints', count: pendingComplaints, link: '/admin/support/complaints' },
      { label: 'Active Food Orders', count: activeFoodOrders, link: '/admin/food-orders' },
      { label: 'Open Accessibility Requests', count: accessibilityCount, link: '/admin/support/accessibility' },
      { label: 'Open Emergency Alerts (Demo)', count: emergencyCount, link: '/admin/support/emergency' },
    ],
    recentActivities: [
      ...recentBookings.map((b) => ({
        id: b._id,
        type: 'BOOKING',
        title: `PNR ${b.pnr} (${b.status})`,
        detail: `${b.train?.trainNumber || ''} ${b.fromStationCode} → ${b.toStationCode}`,
        timestamp: b.createdAt,
      })),
      ...recentAuditLogs.map((a) => ({
        id: a._id,
        type: 'ADMIN_AUDIT',
        title: `${a.action} (${a.module})`,
        detail: `By ${a.actorEmail || 'Admin'}`,
        timestamp: a.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 10),
    dataDisclosure: 'All dashboard metrics are aggregated live from MongoDB collections. Monetary totals reflect simulated demo transactions.',
  };
}

export async function getAdminDashboardAnalytics(query = {}) {
  const dateMatch = resolveDateFilter(query);

  const [bookingsByDate, passengerGrowth, complaintBreakdown, revenueByDay, totalSeats, activeAllocs] =
    await Promise.all([
      Booking.aggregate([
        { $match: dateMatch },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            total: { $sum: 1 },
            confirmed: { $sum: { $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] } },
            waiting: { $sum: { $cond: [{ $eq: ['$status', 'WAITING'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      User.aggregate([
        { $match: { role: 'PASSENGER', ...dateMatch } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            newPassengers: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Complaint.aggregate([
        { $match: dateMatch },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { status: { $in: ['CONFIRMED', 'WAITING'] }, ...dateMatch } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            bookingValue: { $sum: '$totalFare' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Seat.countDocuments(),
      SeatAllocation.countDocuments({ status: 'ACTIVE' }),
    ]);

  return {
    bookingActivity: bookingsByDate.map((d) => ({
      date: d._id,
      total: d.total,
      confirmed: d.confirmed,
      waiting: d.waiting,
      cancelled: d.cancelled,
    })),
    passengerGrowth: passengerGrowth.map((p) => ({
      date: p._id,
      passengers: p.newPassengers,
    })),
    complaintStatusChart: complaintBreakdown.map((c) => ({
      status: c._id,
      count: c.count,
    })),
    revenueOverview: revenueByDay.map((r) => ({
      date: r._id,
      simulatedGross: r.bookingValue,
      estimatedPlatformFee: Math.round(r.bookingValue * 0.05),
    })),
    occupancyOverview: {
      totalSeatsAcrossNetwork: totalSeats,
      activeSegmentAllocations: activeAllocs,
      networkUtilizationPct: totalSeats > 0 ? Math.min(100, Math.round((activeAllocs / totalSeats) * 100)) : 0,
    },
  };
}
