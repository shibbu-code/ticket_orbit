import { Payment } from '../../models/Payment.js';
import { Booking } from '../../models/Booking.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { FoodItem } from '../../models/FoodItem.js';
import { resolveDateFilter } from './adminDashboard.service.js';

export async function getRevenueOverview(query = {}) {
  const dateMatch = resolveDateFilter(query);

  const [payments, bookings, foodOrders, foodItems] = await Promise.all([
    Payment.find(dateMatch).lean(),
    Booking.find({ status: { $in: ['CONFIRMED', 'WAITING'] }, ...dateMatch }).lean(),
    FoodOrder.find(dateMatch).lean(),
    FoodItem.find({}).select('_id vendorName').lean(),
  ]);

  const paidPayments = payments.filter((p) => p.status === 'SUCCESS');
  const refundedPayments = payments.filter((p) => p.status === 'REFUNDED');
  const simulatedBookingGross =
    paidPayments.reduce((s, p) => s + p.amount, 0) +
    bookings.filter((b) => !paidPayments.some((p) => String(p.booking) === String(b._id))).reduce((s, b) => s + b.totalFare, 0);
  const simulatedRefundsTotal = refundedPayments.reduce((s, p) => s + p.amount, 0);

  const activeFoodOrders = foodOrders.filter((o) => o.status !== 'Cancelled');
  const simulatedFoodSalesTotal = activeFoodOrders.reduce((s, o) => s + o.totalAmount, 0);

  const grossSimulatedVolume = simulatedBookingGross + simulatedFoodSalesTotal;
  const estimatedPlatformRevenue = Math.round(grossSimulatedVolume * 0.05);

  // Vendor-wise sales
  const itemVendorMap = new Map(foodItems.map((i) => [String(i._id), i.vendorName]));
  const vendorSalesMap = new Map();
  for (const ord of activeFoodOrders) {
    for (const line of ord.items) {
      const vName = itemVendorMap.get(String(line.foodItem)) || 'Orbit Express Kitchen (Demo)';
      vendorSalesMap.set(vName, (vendorSalesMap.get(vName) || 0) + line.subtotal);
    }
  }
  const vendorSales = Array.from(vendorSalesMap.entries()).map(([vendorName, sales]) => ({
    vendorName,
    simulatedSales: sales,
  }));

  // Daily trend
  const dailyMap = new Map();
  for (const b of bookings) {
    const day = new Date(b.createdAt).toISOString().slice(0, 10);
    const cur = dailyMap.get(day) || { date: day, bookingsGross: 0, foodGross: 0 };
    cur.bookingsGross += b.totalFare;
    dailyMap.set(day, cur);
  }
  for (const f of activeFoodOrders) {
    const day = new Date(f.createdAt).toISOString().slice(0, 10);
    const cur = dailyMap.get(day) || { date: day, bookingsGross: 0, foodGross: 0 };
    cur.foodGross += f.totalAmount;
    dailyMap.set(day, cur);
  }
  const dailyTrends = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  return {
    isSimulated: true,
    disclaimer:
      'All monetary figures represent SIMULATED demo transactions and estimated 5% platform margin — no real money was received or processed.',
    summary: {
      simulatedBookingGross,
      simulatedFoodSalesTotal,
      simulatedRefundsTotal,
      grossTransactionValue: grossSimulatedVolume,
      estimatedPlatformRevenue,
      refundedCount: refundedPayments.length,
    },
    vendorSales,
    dailyTrends,
  };
}

export async function listTransactions({ category = '', status = '', page = 1, limit = 25 } = {}) {
  const [payments, foodOrders] = await Promise.all([
    Payment.find({}).sort({ createdAt: -1 }).populate('booking', 'pnr').populate('user', 'fullName email').lean(),
    FoodOrder.find({}).sort({ createdAt: -1 }).populate('user', 'fullName email').lean(),
  ]);

  let combined = [
    ...payments.map((p) => ({
      id: p._id,
      ref: p.transactionRef,
      category: 'TICKET_BOOKING',
      userEmail: p.user?.email || '',
      pnrOrOrder: p.booking?.pnr || '',
      amount: p.amount,
      method: p.method,
      status: p.status,
      isSimulated: true,
      createdAt: p.createdAt,
    })),
    ...foodOrders.map((o) => ({
      id: o._id,
      ref: o.orderNumber,
      category: 'FOOD_ORDER',
      userEmail: o.user?.email || '',
      pnrOrOrder: o.orderNumber,
      amount: o.totalAmount,
      method: o.paymentMode,
      status: o.status === 'Cancelled' ? 'REFUNDED' : 'SUCCESS',
      isSimulated: true,
      createdAt: o.createdAt,
    })),
  ];

  if (category) combined = combined.filter((t) => t.category === category.toUpperCase());
  if (status) combined = combined.filter((t) => t.status === status.toUpperCase());
  combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const pageSize = Math.min(100, Number(limit));
  const start = (Math.max(1, Number(page)) - 1) * pageSize;

  return {
    transactions: combined.slice(start, start + pageSize),
    total: combined.length,
    page: Number(page),
    limit: pageSize,
  };
}
