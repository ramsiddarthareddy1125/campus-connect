
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const User = require('../models/User');
const PasswordReset = require('../models/PasswordReset');
const { sendEmail } = require('../config/email');

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 4;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72;
// Generate a cryptographically secure 6-digit OTP.
const generateNumericOTP = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// Escape user-provided text before inserting it into HTML emails.
const escapeHTML = (value) => {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };

    return entities[character];
  });
};

// Validate and normalize email addresses.
const normalizeEmail = (email) => {
  if (typeof email !== 'string') {
    return null;
  }

  const normalized = email.trim().toLowerCase();

  if (
    normalized.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
  ) {
    return null;
  }

  return normalized;
};

// Validate a six-digit OTP.
const isValidOTP = (otp) => {
  return typeof otp === 'string' && /^\d{6}$/.test(otp.trim());
};

// Increment an OTP's failed-attempt count.
// Delete the OTP after the maximum number of attempts.
const recordFailedAttempt = async (resetEntry) => {
  const updatedEntry = await PasswordReset.findOneAndUpdate(
    {
      _id: resetEntry._id,
      attempts: { $lt: MAX_OTP_ATTEMPTS }
    },
    {
      $inc: { attempts: 1 }
    },
    {
      new: true
    }
  );

  if (!updatedEntry) {
    return 0;
  }

  const remainingAttempts = MAX_OTP_ATTEMPTS - updatedEntry.attempts;

  if (remainingAttempts <= 0) {
    await PasswordReset.deleteOne({ _id: updatedEntry._id });
  }

  return remainingAttempts;
};


// @route   POST /api/password-reset/request-otp
// @desc    Request an OTP for password reset
// @access  Public
router.post('/request-otp', async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid registered email address.'
      });
    }

    const user = await User.findOne({ email: normalizedEmail });

    // Avoid revealing whether an email address is registered.
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account exists with this email, a verification code will be sent.',
        email: normalizedEmail
      });
    }

    // Remove previous OTP requests for this email.
    await PasswordReset.deleteMany({ email: normalizedEmail });

    const rawOtp = generateNumericOTP();

    const otpHash = await bcrypt.hash(rawOtp, 10);

    const expiresAt = new Date(
      Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000
    );

    const resetEntry = await PasswordReset.create({
      email: normalizedEmail,
      otpHash,
      expiresAt,
      attempts: 0
    });

    const safeName = escapeHTML(user.name);

    const emailResult = await sendEmail({
      to: normalizedEmail,
      subject: 'Campus Connect - Password Reset Verification Code',

      text:
        `Hello ${user.name},\n\n` +
        `Your Campus Connect password reset OTP is: ${rawOtp}\n\n` +
        `This code expires in ${OTP_EXPIRY_MINUTES} minutes. ` +
        'Never share this code with anyone.',

      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #1e3a8a; margin-top: 0;">
            Password Reset Request
          </h2>

          <p>Hello <strong>${safeName}</strong>,</p>

          <p>
            You requested to reset your password for the
            Campus Connect Lost &amp; Found Portal.
          </p>

          <div style="background-color: #f1f5f9; padding: 15px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 5px; color: #1e293b; border-radius: 6px; margin: 20px 0;">
            ${rawOtp}
          </div>

          <p style="color: #64748b; font-size: 13px;">
            This verification code expires in ${OTP_EXPIRY_MINUTES} minutes.
            Never share this code with anyone.
          </p>

          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;">

          <p style="font-size: 12px; color: #94a3b8; text-align: center;">
            University Lost &amp; Found Management Portal &bull;
            Campus Connect
          </p>
        </div>
      `
    });

    // Do not report success if the email was not actually delivered.
    // The current email helper may return fallback: true when it logs
    // the OTP to the server console instead of sending an email.
    if (!emailResult || !emailResult.success || emailResult.fallback) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      console.error(
        'Password reset email was not delivered for the requested account.'
      );

      return res.status(503).json({
        success: false,
        message: 'Unable to send the verification email. Please try again later.'
      });
    }

    return res.json({
      success: true,
      message: 'Verification code sent to your email address.',
      email: normalizedEmail
    });

  } catch (error) {
    console.error('Password Reset OTP Request Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to process password reset request.'
    });
  }
});


// @route   POST /api/password-reset/verify-otp
// @desc    Verify OTP
// @access  Public
router.post('/verify-otp', async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const otp = req.body?.otp;

    if (!normalizedEmail || !isValidOTP(otp)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address and six-digit OTP are required.'
      });
    }

    const resetEntry = await PasswordReset.findOne({
      email: normalizedEmail
    });

    if (!resetEntry) {
      return res.status(400).json({
        success: false,
        message: 'Reset request not found or expired. Please request a new code.'
      });
    }

    if (resetEntry.expiresAt <= new Date()) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new code.'
      });
    }

    if (resetEntry.attempts >= MAX_OTP_ATTEMPTS) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      return res.status(400).json({
        success: false,
        message: 'Too many incorrect attempts. Please request a new code.'
      });
    }

    const isMatch = await bcrypt.compare(
      otp.trim(),
      resetEntry.otpHash
    );

    if (!isMatch) {
      const remainingAttempts = await recordFailedAttempt(resetEntry);

      if (remainingAttempts <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Too many incorrect attempts. Please request a new code.'
        });
      }

      return res.status(400).json({
        success: false,
        message: `Invalid code. ${remainingAttempts} attempts remaining.`
      });
    }

    return res.json({
      success: true,
      message: 'OTP verified successfully. You may now create a new password.'
    });

  } catch (error) {
    console.error('OTP Verification Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error during verification.'
    });
  }
});


// @route   POST /api/password-reset/reset-password
// @desc    Set new password after OTP verification
// @access  Public
router.post('/reset-password', async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const otp = req.body?.otp;
    const { newPassword, confirmPassword } = req.body || {};

    if (!normalizedEmail || !isValidOTP(otp)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address and six-digit OTP are required.'
      });
    }

    if (
  typeof newPassword !== 'string' ||
  newPassword.length < MIN_PASSWORD_LENGTH ||
  Buffer.byteLength(newPassword, 'utf8') > MAX_PASSWORD_BYTES
) {
  return res.status(400).json({
    success: false,
    message: `Password must contain at least ${MIN_PASSWORD_LENGTH} characters and cannot exceed ${MAX_PASSWORD_BYTES} UTF-8 bytes.`
  });
}

    if (
      typeof confirmPassword !== 'string' ||
      newPassword !== confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match.'
      });
    }

    const resetEntry = await PasswordReset.findOne({
      email: normalizedEmail
    });

    if (!resetEntry) {
      return res.status(400).json({
        success: false,
        message: 'No valid reset request found. Please request a new code.'
      });
    }

    if (resetEntry.expiresAt <= new Date()) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      return res.status(400).json({
        success: false,
        message: 'Reset code expired. Please request a new one.'
      });
    }

    if (resetEntry.attempts >= MAX_OTP_ATTEMPTS) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      return res.status(400).json({
        success: false,
        message: 'Too many incorrect attempts. Please request a new code.'
      });
    }

    // Verify the OTP again before changing the password.
    const isMatch = await bcrypt.compare(
      otp.trim(),
      resetEntry.otpHash
    );

    if (!isMatch) {
      const remainingAttempts = await recordFailedAttempt(resetEntry);

      if (remainingAttempts <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Too many incorrect attempts. Please request a new code.'
        });
      }

      return res.status(400).json({
        success: false,
        message: `Invalid verification code. ${remainingAttempts} attempts remaining.`
      });
    }

    const user = await User.findOne({
      email: normalizedEmail
    });

    if (!user) {
      await PasswordReset.deleteOne({ _id: resetEntry._id });

      return res.status(400).json({
        success: false,
        message: 'Unable to reset this account. Please request a new code.'
      });
    }

    // Hash and save the new password.
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    // Remove all reset requests for this email after success.
    await PasswordReset.deleteMany({
      email: normalizedEmail
    });

    return res.json({
      success: true,
      message: 'Password successfully updated! You can now log in.'
    });

  } catch (error) {
    console.error('Password Reset Execution Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error updating password.'
    });
  }
});

module.exports = router;
