
const express = require('express');
const router = express.Router();

const Item = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');

const authMiddleware = require('../middleware/authMiddleware');


// @route   GET /api/dashboard/student
// @desc    Get student dashboard metrics and recent items
// @access  Private (Student)
router.get('/student', authMiddleware, async (req, res) => {
  try {
    // Only student accounts can access the student dashboard.
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access this dashboard.'
      });
    }

    const studentId = req.user.id;

    // Run independent database queries concurrently.
    const [
      totalReports,
      lostReports,
      foundReports,
      pendingClaims,
      approvedClaims,
      receivedClaims,
      recentReports,
      recentClaims
    ] = await Promise.all([
      Item.countDocuments({
        reportedBy: studentId
      }),

      Item.countDocuments({
        reportedBy: studentId,
        type: 'lost'
      }),

      Item.countDocuments({
        reportedBy: studentId,
        type: 'found'
      }),

      Claim.countDocuments({
        claimedBy: studentId,
        status: 'pending'
      }),

      Claim.countDocuments({
        claimedBy: studentId,
        status: 'approved'
      }),

      Claim.countDocuments({
        claimedBy: studentId,
        status: 'received'
      }),

      Item.find({
        reportedBy: studentId
      })
        .sort({ createdAt: -1 })
        .limit(5),

      Claim.find({
        claimedBy: studentId
      })
        .populate('item', 'itemName category type status')
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    return res.json({
      success: true,
      stats: {
        totalReports,
        lostReports,
        foundReports,
        pendingClaims,
        approvedClaims,
        receivedClaims
      },
      recentReports,
      recentClaims
    });

  } catch (error) {
    console.error('Student Dashboard Stats Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to load dashboard data.'
    });
  }
});


// @route   GET /api/dashboard/stats
// @desc    Get public statistics for the homepage
// @access  Public
router.get('/stats', async (req, res) => {
  try {
    // Run independent database queries concurrently.
    const [
      totalReturned,
      approvedFound,
      activeLost,
      totalStudents,
      recentItems
    ] = await Promise.all([
      Item.countDocuments({
        status: 'returned'
      }),

      Item.countDocuments({
        type: 'found',
        status: 'approved'
      }),

      Item.countDocuments({
        type: 'lost',
        status: 'approved'
      }),

      User.countDocuments({
        role: 'student'
      }),

      Item.find({
        status: 'approved'
      })
        .select(
          'itemName category type location dateReported image description'
        )
        .sort({ createdAt: -1 })
        .limit(4)
    ]);

    return res.json({
      success: true,
      stats: {
        totalReturned,
        approvedFound,
        activeLost,
        totalStudents
      },
      recentItems
    });

  } catch (error) {
    console.error('Public Stats Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to load platform stats.'
    });
  }
});

module.exports = router;
