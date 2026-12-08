import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema(
  {
    foodItem: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    subtotal: { type: Number, required: true },
  },
  { _id: false }
);

const FoodOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, uppercase: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    pnr: { type: String, default: '' },
    trainNumber: { type: String, default: '' },
    deliveryStationCode: { type: String, required: true, uppercase: true },
    deliveryStationName: { type: String, default: '' },
    coachSeatInfo: { type: String, default: '' },
    items: {
      type: [OrderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one food item.',
      },
    },
    totalAmount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['Order Placed', 'Confirmed', 'Preparing', 'Ready', 'Delivered', 'Cancelled'],
      default: 'Order Placed',
    },
    paymentMode: { type: String, default: 'SIMULATED_UPI' },
    paymentStatus: { type: String, default: 'SIMULATED_PAID' },
    statusHistory: [
      {
        status: String,
        updatedAt: { type: Date, default: Date.now },
        notes: String,
      },
    ],
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

FoodOrderSchema.index({ user: 1, createdAt: -1 });

export const FoodOrder = mongoose.model('FoodOrder', FoodOrderSchema);
