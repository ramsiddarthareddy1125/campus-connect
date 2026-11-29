
const mongoose = require('mongoose');

const passwordResetSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email address is too long'],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please enter a valid email address'
      ]
    },

    otpHash: {
      type: String,
      required: [true, 'OTP hash is required']
    },

    expiresAt: {
      type: Date,
      required: [true, 'OTP expiry date is required']
    },

    attempts: {
      type: Number,
      default: 0,
      min: [0, 'Attempts cannot be negative'],
      max: [4, 'Maximum verification attempts exceeded'],
      validate: {
        validator: Number.isInteger,
        message: 'Attempts must be a whole number'
      }
    }
  },
  {
    timestamps: {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  }
);

// Automatically remove expired OTP records.
passwordResetSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

// Improve OTP lookup by email.
passwordResetSchema.index({ email: 1 });

module.exports = mongoose.model('PasswordReset', passwordResetSchema);
