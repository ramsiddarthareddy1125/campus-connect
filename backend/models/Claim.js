
const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Claimed item is required']
    },

    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claiming student is required']
    },

    explanation: {
      type: String,
      required: [true, 'Explanation and proof of ownership is required'],
      trim: true,
      minlength: [15, 'Explanation must contain at least 15 characters'],
      maxlength: [2000, 'Explanation cannot exceed 2000 characters']
    },

    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'received'],
      default: 'pending',
      required: true
    },

    adminResponse: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Admin response cannot exceed 1000 characters']
    },

    handoverDate: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  }
);

// Improve claim searches by item and status.
claimSchema.index({ item: 1, status: 1 });

// Improve student claim history queries.
claimSchema.index({ claimedBy: 1, createdAt: -1 });

// Improve admin claim management queries.
claimSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Claim', claimSchema);
