import mongoose from 'mongoose';

const FoodVendorSchema = new mongoose.Schema(
  {
    vendorCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    stationCodes: { type: [String], default: ['BPL', 'ET', 'NGP', 'R'] },
    contactPerson: { type: String, default: 'Kitchen Operations Lead' },
    rating: { type: Number, default: 4.5, min: 1, max: 5 },
    isActive: { type: Boolean, default: true },
    isSimulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const FoodVendor = mongoose.model('FoodVendor', FoodVendorSchema);
