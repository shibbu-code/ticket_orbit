import crypto from 'crypto';
import { FoodItem } from '../../models/FoodItem.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { Booking } from '../../models/Booking.js';
import { Station } from '../../models/Station.js';
import { AppError } from '../../utils/AppError.js';
import { createAndEmitNotification } from '../notification.service.js';

function genOrderNumber() {
  return `ORD-${crypto.randomInt(100000, 999999)}`;
}

export async function listFoodMenu({ category = '', stationCode = '', includeUnavailable = false } = {}) {
  const filter = {};
  if (!includeUnavailable) filter.isAvailable = true;
  if (category) filter.category = category.toUpperCase();
  if (stationCode) filter.availableStations = stationCode.toUpperCase();
  return FoodItem.find(filter).sort({ category: 1, name: 1 }).lean();
}

export async function createFoodItem(payload) {
  return FoodItem.create({
    name: payload.name,
    category: payload.category,
    description: payload.description || '',
    price: Number(payload.price),
    imageUrl: payload.imageUrl || '',
    isVegetarian: payload.isVegetarian !== false,
    isAvailable: payload.isAvailable !== false,
    vendorName: payload.vendorName || 'Orbit Express Pantry (Demo Vendor)',
    preparationMinutes: Number(payload.preparationMinutes || 15),
    availableStations: payload.availableStations || ['BPL', 'ET', 'NGP', 'R'],
  });
}

export async function updateFoodItem(id, payload) {
  const updated = await FoodItem.findByIdAndUpdate(
    id,
    { $set: payload },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new AppError('Food item not found.', 404, 'FOOD_ITEM_NOT_FOUND');
  return updated;
}

export async function createFoodOrder({
  userId,
  bookingId = null,
  deliveryStationCode,
  coachSeatInfo = '',
  items = [],
  paymentMode = 'SIMULATED_UPI',
}) {
  if (!deliveryStationCode || !Array.isArray(items) || items.length === 0) {
    throw new AppError('Delivery station and at least one food item are required.', 400, 'INVALID_FOOD_ORDER');
  }

  let linkedBooking = null;
  if (bookingId) {
    linkedBooking = await Booking.findOne({ _id: bookingId, user: userId })
      .populate('train', 'trainNumber')
      .lean();
    if (!linkedBooking) {
      throw new AppError('Associated booking not found.', 404, 'BOOKING_NOT_FOUND');
    }
  }

  const itemIds = items.map((i) => i.foodItemId || i.foodItem);
  const dbItems = await FoodItem.find({ _id: { $in: itemIds }, isAvailable: true }).lean();
  const dbMap = new Map(dbItems.map((d) => [String(d._id), d]));

  const orderLines = [];
  let totalAmount = 0;

  for (const line of items) {
    const fId = String(line.foodItemId || line.foodItem);
    const dbItem = dbMap.get(fId);
    if (!dbItem) {
      throw new AppError('One or more selected food items are unavailable.', 400, 'FOOD_ITEM_UNAVAILABLE');
    }
    const qty = Math.min(20, Math.max(1, Number(line.quantity || 1)));
    const subtotal = dbItem.price * qty;
    totalAmount += subtotal;
    orderLines.push({
      foodItem: dbItem._id,
      name: dbItem.name,
      price: dbItem.price,
      quantity: qty,
      subtotal,
    });
  }

  const station = await Station.findOne({ code: deliveryStationCode.toUpperCase() }).lean();

  const created = await FoodOrder.create({
    orderNumber: genOrderNumber(),
    user: userId,
    booking: linkedBooking?._id || null,
    pnr: linkedBooking?.pnr || '',
    trainNumber: linkedBooking?.train?.trainNumber || '',
    deliveryStationCode: deliveryStationCode.toUpperCase(),
    deliveryStationName: station?.name || deliveryStationCode.toUpperCase(),
    coachSeatInfo:
      coachSeatInfo ||
      linkedBooking?.passengers?.map((p) => p.assignedSeatLabel).filter(Boolean).join(', ') ||
      '',
    items: orderLines,
    totalAmount,
    status: 'Order Placed',
    paymentMode,
    paymentStatus: 'SIMULATED_PAID',
    statusHistory: [
      {
        status: 'Order Placed',
        updatedAt: new Date(),
        notes: 'Simulated food order placed with demo vendor.',
      },
    ],
    isSimulated: true,
  });

  await createAndEmitNotification({
    userId,
    title: `Food Order Placed (${created.orderNumber})`,
    message: `Simulated order of ₹${totalAmount} scheduled for delivery at ${created.deliveryStationCode}.`,
    type: 'FOOD_ORDER',
    relatedBooking: linkedBooking?._id || null,
    pnr: linkedBooking?.pnr || '',
    actionUrl: '/services/food/orders',
  });

  return created.toObject();
}

export async function listFoodOrders({ userId, role }) {
  const filter = ['STAFF', 'ADMIN'].includes(role) ? {} : { user: userId };
  return FoodOrder.find(filter).sort({ createdAt: -1 }).lean();
}

export async function getFoodOrderById({ userId, role, orderId }) {
  const order = await FoodOrder.findById(orderId).lean();
  if (!order) throw new AppError('Food order not found.', 404, 'FOOD_ORDER_NOT_FOUND');
  if (!['STAFF', 'ADMIN'].includes(role) && String(order.user) !== String(userId)) {
    throw new AppError('You do not have permission to view this order.', 403, 'FORBIDDEN');
  }
  return order;
}

export async function updateFoodOrderStatus({ userId, role, orderId, status, notes = '' }) {
  const order = await FoodOrder.findById(orderId);
  if (!order) throw new AppError('Food order not found.', 404, 'FOOD_ORDER_NOT_FOUND');

  const isStaff = ['STAFF', 'ADMIN'].includes(role);
  const isOwner = String(order.user) === String(userId);

  if (!isStaff && !(isOwner && status === 'Cancelled' && order.status === 'Order Placed')) {
    throw new AppError('Unauthorized to update this food order status.', 403, 'FORBIDDEN');
  }

  order.status = status;
  order.statusHistory.push({
    status,
    updatedAt: new Date(),
    notes: notes || `Order status updated to ${status}.`,
  });
  await order.save();

  await createAndEmitNotification({
    userId: order.user,
    title: `Food Order ${order.orderNumber}: ${status}`,
    message: `Your simulated food order for ${order.deliveryStationCode} is now ${status}.`,
    type: 'FOOD_ORDER',
    actionUrl: '/services/food/orders',
  });

  return order.toObject();
}
