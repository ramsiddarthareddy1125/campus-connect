
const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const path = require('path');
const fs = require('fs');

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/database');

const app = express();

const PORT = process.env.PORT || 5000;

const PUBLIC_DIRECTORY = path.join(__dirname, '../public');
const UPLOADS_DIRECTORY = path.join(PUBLIC_DIRECTORY, 'uploads');

// Ensure upload directory exists before accepting requests.
fs.mkdirSync(UPLOADS_DIRECTORY, { recursive: true });


// --------------------------------------------------
// SECURITY HEADERS
// --------------------------------------------------

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],

        // No inline JavaScript or unnecessary script CDNs.
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],

        // Inline styles are retained for existing HTML styling.
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          'https://fonts.googleapis.com',
          'https://cdnjs.cloudflare.com'
        ],

        fontSrc: [
          "'self'",
          'https://fonts.gstatic.com',
          'https://cdnjs.cloudflare.com'
        ],

        // Only local images and browser-generated image data.
        imgSrc: [
          "'self'",
          'data:',
          'blob:'
        ],

        connectSrc: ["'self'"],

        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"]
      }
    },

    crossOriginEmbedderPolicy: false
  })
);


// --------------------------------------------------
// REQUEST BODY LIMITS
// --------------------------------------------------

app.use(express.json({
  limit: '1mb'
}));

app.use(express.urlencoded({
  extended: false,
  limit: '1mb'
}));


// --------------------------------------------------
// RATE LIMITING
// --------------------------------------------------

const createLimiter = (windowMs, max, message) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,

    message: {
      success: false,
      message
    }
  });
};

// General API protection.
const apiLimiter = createLimiter(
  15 * 60 * 1000,
  300,
  'Too many requests. Please try again later.'
);

// Authentication endpoints.
const authLimiter = createLimiter(
  15 * 60 * 1000,
  20,
  'Too many authentication attempts. Please try again later.'
);

// OTP generation.
const otpRequestLimiter = createLimiter(
  15 * 60 * 1000,
  5,
  'Too many verification code requests. Please try again later.'
);

// OTP verification.
const otpVerifyLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many verification attempts. Please try again later.'
);

// Password reset submissions.
const passwordResetLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  'Too many password reset requests. Please try again later.'
);

// Initial administrator setup.
const adminSetupLimiter = createLimiter(
  15 * 60 * 1000,
  5,
  'Too many administrator setup attempts. Please try again later.'
);


// Apply general API limit.
app.use('/api/', apiLimiter);

// Apply more restrictive limits to sensitive endpoints.
app.use('/api/auth', authLimiter);

app.use(
  '/api/password-reset/request-otp',
  otpRequestLimiter
);

app.use(
  '/api/password-reset/verify-otp',
  otpVerifyLimiter
);

app.use(
  '/api/password-reset/reset-password',
  passwordResetLimiter
);

app.use(
  '/api/admin/setup-admin',
  adminSetupLimiter
);


// --------------------------------------------------
// STATIC FILES
// --------------------------------------------------

app.use(
  express.static(PUBLIC_DIRECTORY, {
    dotfiles: 'deny',
    index: 'index.html'
  })
);

// Explicit uploads route.
app.use(
  '/uploads',
  express.static(UPLOADS_DIRECTORY, {
    dotfiles: 'deny',
    index: false,
    maxAge: '1d'
  })
);


// --------------------------------------------------
// API ROUTES
// --------------------------------------------------

app.use('/api/auth', require('./routes/authRoutes'));

app.use(
  '/api/password-reset',
  require('./routes/passwordResetRoutes')
);

app.use('/api/items', require('./routes/itemRoutes'));

app.use('/api/claims', require('./routes/claimRoutes'));

app.use(
  '/api/dashboard',
  require('./routes/dashboardRoutes')
);

app.use('/api/admin', require('./routes/adminRoutes'));


// --------------------------------------------------
// API 404 HANDLER
// --------------------------------------------------

app.use('/api', (req, res) => {
  return res.status(404).json({
    success: false,
    message: 'API endpoint not found.'
  });
});


// --------------------------------------------------
// FRONTEND FALLBACK
// --------------------------------------------------

app.get('*', (req, res) => {
  // Serve the homepage for browser page navigation.
  if (req.accepts('html')) {
    return res.sendFile(
      path.join(PUBLIC_DIRECTORY, 'index.html')
    );
  }

  return res.status(404).json({
    success: false,
    message: 'Requested resource not found.'
  });
});


// --------------------------------------------------
// CENTRALIZED ERROR HANDLER
// --------------------------------------------------

app.use((err, req, res, next) => {
  console.error('Unhandled Application Error:', err.message);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    Number.isInteger(err.status) &&
    err.status >= 400 &&
    err.status <= 599
      ? err.status
      : 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? 'Internal server error occurred.'
        : err.message
  });
});


// --------------------------------------------------
// DATABASE CONNECTION AND SERVER STARTUP
// --------------------------------------------------

const startServer = async () => {
  try {
    // Wait for MongoDB before accepting requests.
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(
        `Campus Connect Server running on http://localhost:${PORT}`
      );

      console.log('MongoDB connection established.');
    });

    // Graceful shutdown.
    const shutdown = (signal) => {
      console.log(`${signal} received. Closing server...`);

      server.close(() => {
        console.log('HTTP server closed.');
        process.exit(0);
      });

      setTimeout(() => {
        console.error('Forced server shutdown.');
        process.exit(1);
      }, 10000).unref();
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (error) {
    console.error('Application startup failed:', error.message);
    process.exit(1);
  }
};

startServer();
