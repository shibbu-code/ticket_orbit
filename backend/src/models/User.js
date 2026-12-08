import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const UserSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    age: {
      type: Number,
      min: 5,
      max: 120,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'],
      default: 'PREFER_NOT_TO_SAY',
    },
    idProofType: {
      type: String,
      enum: ['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENSE', 'NONE'],
      default: 'NONE',
    },
    idProofNumber: {
      type: String,
      trim: true,
      default: '',
    },
    preferredBerth: {
      type: String,
      enum: ['ANY', 'LB', 'MB', 'UB', 'SL', 'SU', 'WS', 'AS'],
      default: 'ANY',
    },
    fcmToken: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['PASSENGER', 'STAFF', 'ADMIN'],
      default: 'PASSENGER',
    },
    adminRole: {
      type: String,
      enum: [
        'NONE',
        'SUPER_ADMIN',
        'TRAIN_MANAGER',
        'BOOKING_MANAGER',
        'CUSTOMER_SUPPORT',
        'FOOD_VENDOR_MANAGER',
        'ANALYTICS_VIEWER',
      ],
      default: 'NONE',
    },
    permissions: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    preferences: {
      autoUpgradeOptIn: { type: Boolean, default: true },
      notificationsEnabled: { type: Boolean, default: true },
    },
    // Future integration hooks for Parts 2-5
    ecosystemMeta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

UserSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

UserSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

export const User = mongoose.model('User', UserSchema);
