import mongoose from 'mongoose';

const FoodItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['MEALS', 'SNACKS', 'BEVERAGES', 'COMBOS', 'DESSERTS'],
      required: true,
    },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 1 },
    imageUrl: { type: String, default: '' },
    isVegetarian: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    vendorName: { type: String, default: 'Orbit Express Pantry (Demo Vendor)' },
    preparationMinutes: { type: Number, default: 15 },
    availableStations: { type: [String], default: ['BPL', 'ET', 'NGP', 'R', 'NDLS', 'PUNE', 'SBC', 'MAS'] },
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const FoodItem = mongoose.model('FoodItem', FoodItemSchema);
