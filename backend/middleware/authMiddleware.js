
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const secret = process.env.JWT_SECRET;

  // Ensure JWT configuration exists
  if (!secret) {
    console.error('JWT_SECRET is missing from environment configuration.');

    return res.status(500).json({
      success: false,
      message: 'Authentication service configuration error.'
    });
  }

  const authHeader = req.headers.authorization;

  // Check authorization header
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. No token provided.'
    });
  }

  const token = authHeader.slice(7).trim();

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token is missing.'
    });
  }

  try {
    const decoded = jwt.verify(token, secret);

    // Validate required token information
    if (!decoded.id || !decoded.role) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.'
      });
    }

    if (!['student', 'admin'].includes(decoded.role)) {
      return res.status(403).json({
        success: false,
        message: 'Invalid account role.'
      });
    }

    req.user = decoded;

    next();

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.'
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token. Please log in again.'
    });
  }
};

module.exports = authMiddleware;
