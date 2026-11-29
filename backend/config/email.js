
const nodemailer = require('nodemailer');

// Create Gmail email transporter.
const createTransporter = () => {
  const emailUser = process.env.EMAIL_USER;
  const emailPassword = process.env.EMAIL_APP_PASSWORD;

  if (!emailUser || !emailPassword) {
    return null;
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: emailUser,
      pass: emailPassword
    }
  });
};

/**
 * Send an email notification or OTP.
 *
 * Returns:
 * { success: true, messageId: '...' } on success
 * { success: false, error: '...' } on failure
 *
 * Never logs OTPs, email contents, or passwords.
 */
const sendEmail = async ({ to, subject, html, text }) => {
  try {
    // Validate required email information.
    if (
      typeof to !== 'string' ||
      !to.trim() ||
      typeof subject !== 'string' ||
      !subject.trim()
    ) {
      return {
        success: false,
        error: 'Valid recipient and email subject are required.'
      };
    }

    const fromName = process.env.EMAIL_FROM_NAME || 'Campus Connect';
    const fromAddress = process.env.EMAIL_USER;

    // Do not silently fall back to console logging.
    if (!fromAddress || !process.env.EMAIL_APP_PASSWORD) {
      console.error('Email service is not configured.');

      return {
        success: false,
        error: 'Email service credentials are missing.'
      };
    }

    const transporter = createTransporter();

    if (!transporter) {
      return {
        success: false,
        error: 'Unable to initialize email service.'
      };
    }

    const info = await transporter.sendMail({
      from: {
        name: fromName,
        address: fromAddress
      },
      to: to.trim(),
      subject: subject.trim(),
      text,
      html
    });

    // A successful sendMail call should provide an accepted recipient.
    if (!info.accepted || info.accepted.length === 0) {
      console.error('Email was not accepted by the mail server.');

      return {
        success: false,
        error: 'Email recipient was not accepted.'
      };
    }

    return {
      success: true,
      messageId: info.messageId
    };

  } catch (error) {
    // Log the error message only. Never log email contents or OTPs.
    console.error('Email sending failed:', error.message);

    return {
      success: false,
      error: 'Email delivery failed.'
    };
  }
};

module.exports = { sendEmail };
