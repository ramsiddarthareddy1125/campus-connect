
const express = require('express');
const router = express.Router();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const crypto = require('crypto');

const Item = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');

const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

const ALLOWED_REPORT_STATUSES = ['pending', 'approved', 'rejected'];
const ALLOWED_CLAIM_STATUSES = ['approved', 'rejected'];
const MAX_ADMIN_RESPONSE_LENGTH = 1000;

const isValidId = (id) =>
  typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);

const compareSetupKeys = (providedKey, expectedKey) => {
  if (
    typeof providedKey !== 'string' ||
    typeof expectedKey !== 'string' ||
    !providedKey ||
    !expectedKey
  ) {
    return false;
  }

  const providedBuffer = Buffer.from(providedKey);
  const expectedBuffer = Buffer.from(expectedKey);

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

const validateAdminText = (value, maxLength) =>
  typeof value === 'string' && value.trim().length <= maxLength;


// --------------------------------------------------
// INITIAL ADMIN SETUP
// --------------------------------------------------

router.post('/setup-admin', async (req, res) => {
  try {
    const { name, email, password, setupKey } = req.body || {};
    const envKey = process.env.ADMIN_SETUP_KEY;

    if (!envKey) {
      console.error('ADMIN_SETUP_KEY is not configured.');

      return res.status(503).json({
        success: false,
        message: 'Administrator setup is currently unavailable.'
      });
    }

    if (!compareSetupKeys(setupKey, envKey)) {
      return res.status(403).json({
        success: false,
        message: 'Invalid administrative setup key.'
      });
    }

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.'
      });
    }

    const cleanName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Name must contain between 2 and 100 characters.'
      });
    }

    if (
      normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (
      password.length < 8 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Administrator password must contain at least 8 characters and cannot exceed 72 UTF-8 bytes.'
      });
    }

    const existingAdmin = await User.findOne({ role: 'admin' });

    if (existingAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Administrator setup has already been completed.'
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Administrator setup cannot modify existing accounts.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      name: cleanName,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'admin'
    });

    return res.status(201).json({
      success: true,
      message: 'Administrator account successfully created!'
    });

  } catch (error) {
    console.error('Admin Setup Error:', error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with these details already exists.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to configure administrator.'
    });
  }
});


// All routes below require authentication and administrator role.
router.use(authMiddleware);
router.use(adminMiddleware);


// --------------------------------------------------
// ADMIN DASHBOARD
// --------------------------------------------------

router.get('/dashboard', async (req, res) => {
  try {
    const [
      totalStudents,
      totalLost,
      totalFound,
      pendingReports,
      pendingClaims,
      approvedClaims,
      returnedItems,
      recentReports,
      recentClaims
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      Item.countDocuments({ type: 'lost' }),
      Item.countDocuments({ type: 'found' }),
      Item.countDocuments({ status: 'pending' }),
      Claim.countDocuments({ status: 'pending' }),
      Claim.countDocuments({ status: 'approved' }),
      Item.countDocuments({ status: 'returned' }),

      Item.find()
        .populate('reportedBy', 'name email studentId')
        .sort({ createdAt: -1 })
        .limit(6),

      Claim.find()
        .populate('item', 'itemName type status')
        .populate('claimedBy', 'name studentId department')
        .sort({ createdAt: -1 })
        .limit(6)
    ]);

    return res.json({
      success: true,
      stats: {
        totalStudents,
        totalLost,
        totalFound,
        pendingReports,
        pendingClaims,
        approvedClaims,
        returnedItems
      },
      recentReports,
      recentClaims
    });

  } catch (error) {
    console.error('Admin Dashboard Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to load administrator statistics.'
    });
  }
});


// --------------------------------------------------
// VIEW ITEM REPORTS
// --------------------------------------------------

router.get('/reports', async (req, res) => {
  try {
    const { status, type } = req.query;
    const filter = {};

    if (
      status &&
      status !== 'all' &&
      !['pending', 'approved', 'rejected', 'returned'].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report status filter.'
      });
    }

    if (
      type &&
      type !== 'all' &&
      !['lost', 'found'].includes(type)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report type filter.'
      });
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (type && type !== 'all') {
      filter.type = type;
    }

    const reports = await Item.find(filter)
      .populate('reportedBy', 'name email studentId department')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: reports.length,
      reports
    });

  } catch (error) {
    console.error('Admin Reports Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve reports.'
    });
  }
});


// --------------------------------------------------
// APPROVE OR REJECT ITEM REPORTS
// --------------------------------------------------

router.put('/reports/:id/status', async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report ID.'
      });
    }

    const { status, adminNotes } = req.body || {};

    if (!ALLOWED_REPORT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be pending, approved, or rejected. Use the handover endpoint to mark an item as returned.'
      });
    }

    if (
      adminNotes !== undefined &&
      !validateAdminText(adminNotes, MAX_ADMIN_RESPONSE_LENGTH)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Admin notes cannot exceed 1000 characters.'
      });
    }

    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Reported item not found.'
      });
    }

    if (item.status === 'returned') {
      return res.status(409).json({
        success: false,
        message: 'A returned item cannot be changed through report approval.'
      });
    }

    if (
      item.approvedClaim &&
      status !== 'approved'
    ) {
      return res.status(409).json({
        success: false,
        message: 'This item has an approved claim and cannot be moved to another report status.'
      });
    }

    item.status = status;

    if (adminNotes !== undefined) {
      item.adminNotes = adminNotes.trim();
    }

    await item.save();

    return res.json({
      success: true,
      message: `Report status updated to ${status}.`,
      item
    });

  } catch (error) {
    console.error('Update Report Status Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update report status.'
    });
  }
});


// --------------------------------------------------
// VIEW ALL CLAIMS
// --------------------------------------------------

router.get('/claims', async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (
      status &&
      status !== 'all' &&
      !['pending', 'approved', 'rejected', 'received'].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid claim status filter.'
      });
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    const claims = await Claim.find(filter)
      .populate('item')
      .populate('claimedBy', 'name email studentId department')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: claims.length,
      claims
    });

  } catch (error) {
    console.error('Admin Claims Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve claims.'
    });
  }
});


// --------------------------------------------------
// APPROVE OR REJECT CLAIMS
// --------------------------------------------------

router.put('/claims/:id/status', async (req, res) => {
  let session;

  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid claim ID.'
      });
    }

    const { status, adminResponse } = req.body || {};

    if (!ALLOWED_CLAIM_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be approved or rejected.'
      });
    }

    if (
      adminResponse !== undefined &&
      !validateAdminText(adminResponse, MAX_ADMIN_RESPONSE_LENGTH)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Admin response cannot exceed 1000 characters.'
      });
    }

    session = await mongoose.startSession();

    let updatedClaim;

    await session.withTransaction(async () => {
      const claim = await Claim.findById(req.params.id).session(session);

      if (!claim) {
        throw new Error('CLAIM_NOT_FOUND');
      }

      if (claim.status !== 'pending') {
        throw new Error('CLAIM_NOT_PENDING');
      }

      if (status === 'approved') {
        // Reserve the item with a conditional update.
        // Concurrent approval transactions must write to this same item.
        const item = await Item.findOneAndUpdate(
          {
            _id: claim.item,
            type: 'found',
            status: 'approved',
            approvedClaim: null
          },
          {
            $set: {
              approvedClaim: claim._id
            },
            $inc: {
              claimVersion: 1
            }
          },
          {
            new: true,
            session
          }
        );

        if (!item) {
          const existingItem = await Item.findById(claim.item)
            .session(session);

          if (!existingItem) {
            throw new Error('ITEM_NOT_FOUND');
          }

          if (
            existingItem.type !== 'found' ||
            existingItem.status !== 'approved'
          ) {
            throw new Error('ITEM_NOT_AVAILABLE');
          }

          // Support older approved claims created before approvedClaim
          // was introduced, while preventing another approval.
          const existingApprovedClaim = await Claim.findOne({
            item: claim.item,
            _id: { $ne: claim._id },
            status: { $in: ['approved', 'received'] }
          }).session(session);

          if (existingApprovedClaim || existingItem.approvedClaim) {
            throw new Error('ANOTHER_CLAIM_APPROVED');
          }

          throw new Error('ITEM_NOT_AVAILABLE');
        }

        claim.status = 'approved';

        if (adminResponse !== undefined) {
          claim.adminResponse = adminResponse.trim();
        }

        await claim.save({ session });

        // Reject all other pending claims for this item.
        await Claim.updateMany(
          {
            item: claim.item,
            _id: { $ne: claim._id },
            status: 'pending'
          },
          {
            $set: {
              status: 'rejected',
              adminResponse:
                'Another claimant provided verified proof of ownership for this item.'
            }
          },
          { session }
        );

      } else {
        claim.status = 'rejected';

        if (adminResponse !== undefined) {
          claim.adminResponse = adminResponse.trim();
        }

        await claim.save({ session });
      }

      updatedClaim = claim;
    });

    return res.json({
      success: true,
      message: `Claim has been ${status}.`,
      claim: updatedClaim
    });

  } catch (error) {
    const errors = {
      CLAIM_NOT_FOUND: [404, 'Claim request not found.'],
      CLAIM_NOT_PENDING: [409, 'This claim has already been reviewed.'],
      ITEM_NOT_FOUND: [404, 'The item associated with this claim could not be found.'],
      ITEM_NOT_AVAILABLE: [409, 'This item is not available for claim approval.'],
      ANOTHER_CLAIM_APPROVED: [409, 'Another claim has already been approved for this item.']
    };

    if (errors[error.message]) {
      const [statusCode, message] = errors[error.message];

      return res.status(statusCode).json({
        success: false,
        message
      });
    }

    console.error('Update Claim Status Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to update claim status.'
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
});


// --------------------------------------------------
// CONFIRM ITEM HANDOVER
// --------------------------------------------------

router.post('/claims/:id/handover', async (req, res) => {
  let session;

  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid claim ID.'
      });
    }

    session = await mongoose.startSession();

    let result;

    await session.withTransaction(async () => {
      const claim = await Claim.findById(req.params.id).session(session);

      if (!claim) {
        throw new Error('CLAIM_NOT_FOUND');
      }

      if (claim.status !== 'approved') {
        throw new Error('CLAIM_NOT_APPROVED');
      }

      // Update the item only if this claim owns its reservation.
      const item = await Item.findOneAndUpdate(
        {
          _id: claim.item,
          type: 'found',
          status: 'approved',
          approvedClaim: claim._id
        },
        {
          $set: {
            status: 'returned'
          }
        },
        {
          new: true,
          session
        }
      );

      if (!item) {
        throw new Error('ITEM_NOT_AVAILABLE');
      }

      claim.status = 'received';
      claim.handoverDate = new Date();

      await claim.save({ session });

      result = { claim, item };
    });

    return res.json({
      success: true,
      message: 'Item handover successfully recorded. Item status marked as returned.',
      claim: result.claim,
      item: result.item
    });

  } catch (error) {
    const errors = {
      CLAIM_NOT_FOUND: [404, 'Claim request not found.'],
      CLAIM_NOT_APPROVED: [400, 'Handover can only be confirmed for approved claims.'],
      ITEM_NOT_AVAILABLE: [409, 'This item is no longer available for handover or is not reserved for this claim.']
    };

    if (errors[error.message]) {
      const [statusCode, message] = errors[error.message];

      return res.status(statusCode).json({
        success: false,
        message
      });
    }

    console.error('Handover Confirmation Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to confirm item handover.'
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

module.exports = router;
