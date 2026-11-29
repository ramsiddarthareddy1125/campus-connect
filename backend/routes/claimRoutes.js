const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

const Claim = require('../models/Claim');
const Item = require('../models/Item');
const authMiddleware = require('../middleware/authMiddleware');

// Safe item fields for student-facing claim responses.
const SAFE_ITEM_FIELDS =
  'itemName category description type location dateReported image reportedBy status createdAt';

// @route   POST /api/claims
// @desc    Submit a claim request for a found item
// @access  Private (Student)
router.post('/', authMiddleware, async (req, res) => {
  let session;

  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can submit claim requests.'
      });
    }

    const { itemId, explanation } = req.body || {};

    if (
      typeof itemId !== 'string' ||
      typeof explanation !== 'string' ||
      !itemId.trim() ||
      !explanation.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Item ID and explanation proof are required.'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid item ID.'
      });
    }

    const cleanExplanation = explanation.trim();

    if (cleanExplanation.length < 15) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a detailed explanation (at least 15 characters) proving ownership.'
      });
    }

    if (cleanExplanation.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Explanation cannot exceed 2000 characters.'
      });
    }

    session = await mongoose.startSession();

    let createdClaim;

    await session.withTransaction(async () => {
      // Write to the shared item document first.
      // Concurrent claim submissions for this item will conflict
      // and MongoDB will retry the transaction.
      const item = await Item.findOneAndUpdate(
        {
          _id: itemId,
          type: 'found',
          status: 'approved'
        },
        {
          $inc: { claimVersion: 1 }
        },
        {
          new: true,
          session,
          strict: false,
          timestamps: false
        }
      );

      if (!item) {
        const existingItem = await Item.findById(itemId).session(session);

        if (!existingItem) {
          throw new Error('ITEM_NOT_FOUND');
        }

        if (existingItem.type !== 'found') {
          throw new Error('NOT_FOUND_ITEM');
        }

        if (existingItem.status === 'returned') {
          throw new Error('ITEM_ALREADY_RETURNED');
        }

        throw new Error('ITEM_NOT_ACTIVE');
      }

      if (item.reportedBy.toString() === req.user.id) {
        throw new Error('SELF_CLAIM');
      }

      // Check for an existing active claim inside the transaction.
      const existingClaim = await Claim.findOne({
        item: item._id,
        claimedBy: req.user.id,
        status: {
          $in: ['pending', 'approved', 'received']
        }
      }).session(session);

      if (existingClaim) {
        throw new Error('DUPLICATE_CLAIM');
      }

      const claims = await Claim.create(
        [
          {
            item: item._id,
            claimedBy: req.user.id,
            explanation: cleanExplanation,
            status: 'pending'
          }
        ],
        { session }
      );

      createdClaim = claims[0];
    });

    return res.status(201).json({
      success: true,
      message: 'Claim submitted successfully. An administrator will review your ownership details.',
      claim: createdClaim
    });

  } catch (error) {
    const errors = {
      ITEM_NOT_FOUND: [404, 'Item not found.'],
      NOT_FOUND_ITEM: [400, 'Only found items can be claimed.'],
      ITEM_ALREADY_RETURNED: [400, 'This item has already been returned to its owner and cannot accept new claims.'],
      ITEM_NOT_ACTIVE: [400, 'This item is not currently active for claims.'],
      SELF_CLAIM: [400, 'You cannot submit a claim for an item you personally reported.'],
      DUPLICATE_CLAIM: [409, 'You already have an active or approved claim submitted for this item.']
    };

    if (errors[error.message]) {
      const [status, message] = errors[error.message];

      return res.status(status).json({
        success: false,
        message
      });
    }

    console.error('Submit Claim Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to submit claim request.'
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
});


// @route   GET /api/claims/my-claims
// @desc    Get claims submitted by the logged-in student
// @access  Private (Student)
router.get('/my-claims', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access their claim history.'
      });
    }

    const claims = await Claim.find({
      claimedBy: req.user.id
    })
      .populate({
        path: 'item',
        select: SAFE_ITEM_FIELDS
      })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: claims.length,
      claims
    });

  } catch (error) {
    console.error('My Claims Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve your claims.'
    });
  }
});


// @route   GET /api/claims/:id
// @desc    Get claim details
// @access  Private (Claim owner or admin)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid claim ID.'
      });
    }

    const claim = await Claim.findById(req.params.id)
      .populate({
        path: 'item',
        select: SAFE_ITEM_FIELDS
      })
      .populate(
        'claimedBy',
        'name studentId department email'
      );

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim request not found.'
      });
    }

    if (!claim.claimedBy) {
      return res.status(404).json({
        success: false,
        message: 'Claim owner account could not be found.'
      });
    }

    const isOwner =
      claim.claimedBy._id.toString() === req.user.id;

    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied.'
      });
    }

    return res.json({
      success: true,
      claim
    });

  } catch (error) {
    console.error('Get Claim Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Server error retrieving claim.'
    });
  }
});

module.exports = router;