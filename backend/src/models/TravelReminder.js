import mongoose from 'mongoose';

const TravelReminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    reminderTime: { type: String, required: true },
    category: {
      type: String,
      enum: ['DEPARTURE', 'BOARDING', 'DOCUMENT_CHECK', 'FOOD', 'CUSTOM'],
      default: 'CUSTOM',
    },
    isCompleted: { type: Boolean, default: false },
    notes: { type: String, default: '', maxlength: 400 },
  },
  { timestamps: true }
);

TravelReminderSchema.index({ user: 1, createdAt: -1 });

export const TravelReminder = mongoose.model('TravelReminder', TravelReminderSchema);
