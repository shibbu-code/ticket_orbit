import mongoose from 'mongoose';

const ReportSchema = new mongoose.Schema(
  {
    reportId: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true },
    reportType: {
      type: String,
      enum: [
        'BOOKINGS',
        'PASSENGERS',
        'OCCUPANCY',
        'WAITING_LIST',
        'COMPLAINTS',
        'FOOD_ORDERS',
        'ASSISTANCE',
        'REVENUE',
        'AI_PREDICTIONS',
      ],
      required: true,
    },
    format: {
      type: String,
      enum: ['CSV', 'XLSX', 'PDF'],
      required: true,
    },
    filters: { type: mongoose.Schema.Types.Mixed, default: {} },
    recordCount: { type: Number, default: 0 },
    status: { type: String, enum: ['READY', 'FAILED'], default: 'READY' },
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ReportSchema.index({ createdAt: -1 });

export const Report = mongoose.model('Report', ReportSchema);
