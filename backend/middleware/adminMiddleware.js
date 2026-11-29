
const adminMiddleware = (req, res, next) => {
  // Verify authentication middleware ran first
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  // Allow only administrator accounts
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrator privileges required.'
    });
  }

  next();
};

module.exports = adminMiddleware;
