
const express = require('express');
const router = express.Router();

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72;

// Generate JWT token with minimum required information.
const generateToken = (user) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is missing from environment configuration.');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role
    },
    secret,
    { expiresIn: '7d' }
  );
};

// Normalize email.
const normalizeEmail = (email) => {
  return email.trim().toLowerCase();
};

// Validate email.
const isValidEmail = (email) => {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
};

// Validate password length.
const isValidPassword = (password) => {
  return (
    typeof password === 'string' &&
    password.length >= MIN_PASSWORD_LENGTH &&
    Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES
  );
};

// Handle duplicate database records.
const handleDuplicateError = (error, res) => {
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0];

    const message = field === 'studentId'
      ? 'An account with this Student ID already exists.'
      : 'An account with this email already exists.';

    return res.status(409).json({
      success: false,
      message
    });
  }

  return null;
};

// Return safe user information.
const getStudentUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  studentId: user.studentId,
  department: user.department,
  role: user.role
});

const getAdminUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role
});


// @route   POST /api/auth/register
// @desc    Register a new student
// @access  Public
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      studentId,
      department,
      password,
      confirmPassword
    } = req.body || {};

    // Validate field types.
    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof studentId !== 'string' ||
      typeof department !== 'string' ||
      typeof password !== 'string' ||
      typeof confirmPassword !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.'
      });
    }

    const cleanName = name.trim();
    const cleanEmail = normalizeEmail(email);
    const cleanStudentId = studentId.trim();
    const cleanDepartment = department.trim();

    if (
      !cleanName ||
      !cleanEmail ||
      !cleanStudentId ||
      !cleanDepartment ||
      !password ||
      !confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.'
      });
    }

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Name must contain between 2 and 100 characters.'
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    if (cleanStudentId.length > 50) {
      return res.status(400).json({
        success: false,
        message: 'Student ID cannot exceed 50 characters.'
      });
    }

    if (cleanDepartment.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Department cannot exceed 100 characters.'
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 6 characters and cannot exceed 72 UTF-8 bytes.'
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.'
      });
    }

    // Check existing email.
    const existingUser = await User.findOne({
      email: cleanEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }

    // Check existing Student ID.
    const existingStudentId = await User.findOne({
      studentId: cleanStudentId,
      role: 'student'
    });

    if (existingStudentId) {
      return res.status(409).json({
        success: false,
        message: 'An account with this Student ID already exists.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      studentId: cleanStudentId,
      department: cleanDepartment,
      password: hashedPassword,
      role: 'student'
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: getStudentUserResponse(user)
    });

  } catch (error) {
    console.error('Registration Error:', error);

    const duplicateResponse = handleDuplicateError(error, res);

    if (duplicateResponse) {
      return duplicateResponse;
    }

    return res.status(500).json({
      success: false,
      message: 'Server error during registration. Please try again.'
    });
  }
});


// @route   POST /api/auth/login
// @desc    Student login
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const cleanEmail = normalizeEmail(email);

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const user = await User.findOne({
      email: cleanEmail
    });

    if (!user || user.role !== 'student') {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const token = generateToken(user);

    return res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: getStudentUserResponse(user)
    });

  } catch (error) {
    console.error('Login Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error during login.'
    });
  }
});


// @route   POST /api/auth/admin-login
// @desc    Administrator login
// @access  Public
router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const cleanEmail = normalizeEmail(email);

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
      return res.status(401).json({
        success: false,
        message: 'Invalid administrator email or password.'
      });
    }

    const user = await User.findOne({
      email: cleanEmail,
      role: 'admin'
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid administrator email or password.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid administrator email or password.'
      });
    }

    const token = generateToken(user);

    return res.json({
      success: true,
      message: 'Admin authorization granted.',
      token,
      user: getAdminUserResponse(user)
    });

  } catch (error) {
    console.error('Admin Login Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error during admin authentication.'
    });
  }
});


// @route   GET /api/auth/me
// @desc    Get current logged-in user details
// @access  Private
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.'
      });
    }

    return res.json({
      success: true,
      user
    });

  } catch (error) {
    console.error('Get Current User Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error retrieving user data.'
    });
  }
});

module.exports = router;
