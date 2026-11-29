
const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: [2, 'Item name must contain at least 2 characters'],
      maxlength: [100, 'Item name cannot exceed 100 characters']
    },

    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        'Electronics',
        'Books & Stationery',
        'ID Cards & Keys',
        'Bags & Wallets',
        'Clothing & Accessories',
        'Personal Essentials',
        'Other'
      ],
      default: 'Other'
    },

    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [5, 'Description must contain at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },

    type: {
      type: String,
      required: [true, 'Type is required'],
      enum: ['lost', 'found']
    },

    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters']
    },

    dateReported: {
      type: Date,
      default: Date.now
    },

    image: {
      type: String,
      default: null
    },

    contactInfo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Contact information cannot exceed 200 characters']
    },

    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },

    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'returned'],
      default: 'pending'
    },

    adminNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Admin notes cannot exceed 1000 characters']
    },

    // Tracks the claim approved for this item.
    approvedClaim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      default: null
    },

    // Used to serialize concurrent claim submissions.
    claimVersion: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  }
);

// Indexes to improve common item searches.
itemSchema.index({ status: 1, type: 1, createdAt: -1 });
itemSchema.index({ reportedBy: 1, createdAt: -1 });
itemSchema.index({ category: 1, status: 1 });

module.exports = mongoose.model('Item', itemSchema);
