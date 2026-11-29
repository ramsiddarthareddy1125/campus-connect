
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must contain at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters']
    },

    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email address is too long'],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please enter a valid email address'
      ]
    },

    studentId: {
      type: String,
      required: function () {
        return this.role === 'student';
      },
      trim: true,
      maxlength: [50, 'Student ID cannot exceed 50 characters']
    },

    department: {
      type: String,
      required: function () {
        return this.role === 'student';
      },
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters']
    },

    password: {
      type: String,
      required: [true, 'Password is required']
    },

    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
      required: true
    }
  },
  {
    timestamps: {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    }
  }
);

// Enforce unique Student IDs for student accounts only.
// Admin accounts without Student IDs are excluded.
userSchema.index(
  { studentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: 'student',
      studentId: { $type: 'string' }
    }
  }
);

module.exports = mongoose.model('User', userSchema);
