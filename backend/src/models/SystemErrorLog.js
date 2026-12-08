import mongoose from 'mongoose';

const SystemErrorLogSchema = new mongoose.Schema(
  {
    method: { type: String, required: true },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    errorCode: { type: String, default: 'INTERNAL_ERROR' },
    message: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

SystemErrorLogSchema.index({ createdAt: -1 });
SystemErrorLogSchema.index({ statusCode: 1, createdAt: -1 });

export const SystemErrorLog = mongoose.model('SystemErrorLog', SystemErrorLogSchema);
