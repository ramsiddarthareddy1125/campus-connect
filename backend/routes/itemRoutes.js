
const express = require('express');
const router = express.Router();

const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const mongoose = require('mongoose');

const Item = require('../models/Item');
const authMiddleware = require('../middleware/authMiddleware');

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_CATEGORIES = [
  'Electronics',
  'Books & Stationery',
  'ID Cards & Keys',
  'Bags & Wallets',
  'Clothing & Accessories',
  'Personal Essentials',
  'Other'
];

const ALLOWED_TYPES = ['lost', 'found'];

const ALLOWED_MIME_TYPES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

// Escape special regex characters in user search input.
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Configure the Cloudinary SDK from Render environment variables.
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true
});

// Persist item photos outside Render's ephemeral application filesystem.
const uploadImageToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    if (!file || !file.buffer) return resolve(null);

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return reject(new Error('Cloudinary image storage is not configured.'));
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'campus-connect/items',
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp']
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result || !result.secure_url) {
          return reject(new Error('Cloudinary did not return a secure image URL.'));
        }
        resolve(result.secure_url);
      }
    );

    stream.end(file.buffer);
  });
};

// Verify actual image bytes instead of trusting the browser MIME type.
const hasValidImageBuffer = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer)) return false;
  const header = buffer.subarray(0, 12);

  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return header.length >= 3 &&
      header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }

  if (mimeType === 'image/png') {
    return header.length >= 8 &&
      header.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );
  }

  if (mimeType === 'image/webp') {
    return header.length >= 12 &&
      header.toString('ascii', 0, 4) === 'RIFF' &&
      header.toString('ascii', 8, 12) === 'WEBP';
  }

  return false;
};


// Store images in memory first. This avoids relying on Render's
// ephemeral filesystem and lets us persist uploads to Cloudinary.
const storage = multer.memoryStorage();

// Check the declared MIME type as an initial filter.
// The actual file signature is checked after upload.
const fileFilter = (req, file, cb) => {
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_MIME_TYPES, file.mimetype)) {
    return cb(
      new Error('Only JPEG, PNG, and WebP image formats are supported.')
    );
  }

  cb(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 10
  },
  fileFilter
});

// Handle upload errors without exposing internal server details.
const uploadItemImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Image size cannot exceed 5MB.'
          : 'Invalid image upload. Please check the selected file.';

      return res.status(400).json({
        success: false,
        message
      });
    }

    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message || 'Image upload failed.'
      });
    }

    next();
  });
};


// @route   POST /api/items
// @desc    Report a lost or found item
// @access  Private (Student or Admin)
router.post(
  '/',
  authMiddleware,
  uploadItemImage,
  async (req, res) => {
    try {
      // Only student and admin accounts may report items.
      if (!['student', 'admin'].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to report items.'
        });
      }

      const {
        itemName,
        category,
        description,
        type,
        location,
        dateReported,
        contactInfo
      } = req.body || {};

      // Validate required text fields.
      if (
        typeof itemName !== 'string' ||
        typeof category !== 'string' ||
        typeof description !== 'string' ||
        typeof type !== 'string' ||
        typeof location !== 'string' ||
        !itemName.trim() ||
        !category.trim() ||
        !description.trim() ||
        !type.trim() ||
        !location.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Please provide all required fields.'
        });
      }

      const cleanItemName = itemName.trim();
      const cleanDescription = description.trim();
      const cleanLocation = location.trim();

      if (
        cleanItemName.length < 2 ||
        cleanItemName.length > 100 ||
        cleanDescription.length < 5 ||
        cleanDescription.length > 2000 ||
        cleanLocation.length > 200
      ) {
        return res.status(400).json({
          success: false,
          message: 'Please check the length of the item name, description, and location.'
        });
      }

      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid item category.'
        });
      }

      if (!ALLOWED_TYPES.includes(type)) {
        return res.status(400).json({
          success: false,
          message: 'Type must be either lost or found.'
        });
      }

      if (
        contactInfo !== undefined &&
        (
          typeof contactInfo !== 'string' ||
          contactInfo.trim().length > 200
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Contact information must not exceed 200 characters.'
        });
      }

      // Validate the reported date.
      let reportedDate = new Date();

      if (dateReported !== undefined && dateReported !== '') {
        if (typeof dateReported !== 'string' || isNaN(Date.parse(dateReported))) {
          return res.status(400).json({
            success: false,
            message: 'Please provide a valid report date.'
          });
        }

        reportedDate = new Date(dateReported);

        if (reportedDate > new Date()) {
          return res.status(400).json({
            success: false,
            message: 'Report date cannot be in the future.'
          });
        }
      }

      // Verify actual uploaded file contents.
      if (req.file) {
        const validSignature = hasValidImageBuffer(
          req.file.buffer,
          req.file.mimetype
        );

        if (!validSignature) {
          return res.status(400).json({
            success: false,
            message: 'The uploaded file is not a valid JPEG, PNG, or WebP image.'
          });
        }
      }

      let imagePath = null;

      if (req.file) {
        try {
          imagePath = await uploadImageToCloudinary(req.file);
        } catch (uploadError) {
          console.error('Cloudinary image upload failed:', uploadError.message);
          return res.status(502).json({
            success: false,
            message: 'Image storage is temporarily unavailable. Please try again later.'
          });
        }
      }

      const item = await Item.create({
        itemName: cleanItemName,
        category,
        description: cleanDescription,
        type,
        location: cleanLocation,
        dateReported: reportedDate,
        image: imagePath,
        contactInfo: contactInfo ? contactInfo.trim() : '',
        reportedBy: req.user.id,
        status: 'pending'
      });

      return res.status(201).json({
        success: true,
        message: `Your ${type} item report has been submitted and is pending administrative approval.`,
        item
      });

    } catch (error) {
      console.error('Report Item Error:', error);

      if (error.name === 'ValidationError') {
        return res.status(400).json({
          success: false,
          message: 'Please check the submitted item information.'
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to submit report.'
      });
    }
  }
);


// @route   PUT /api/items/:id/image
// @desc    Replace or add an existing item's photo
// @access  Private (Admin only)
router.put('/:id/image', authMiddleware, uploadItemImage, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrator privileges required.'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid item ID.'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach an image using the form field named image.'
      });
    }

    if (!hasValidImageBuffer(req.file.buffer, req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: 'The uploaded file is not a valid JPEG, PNG, or WebP image.'
      });
    }

    const item = await Item.findById(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Reported item not found.'
      });
    }

    const imageUrl = await uploadImageToCloudinary(req.file);

    if (!imageUrl) {
      return res.status(502).json({
        success: false,
        message: 'Image storage did not return a valid URL.'
      });
    }

    item.image = imageUrl;
    await item.save();

    return res.json({
      success: true,
      message: 'Item photo updated successfully.',
      item
    });
  } catch (error) {
    console.error('Update Item Image Error:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Unable to update the item photo. Please check Cloudinary configuration and try again.'
    });
  }
});


// @route   GET /api/items/browse
// @desc    Browse approved items
// @access  Public
router.get('/browse', async (req, res) => {
  try {
    const {
      search,
      category,
      location,
      type = 'found'
    } = req.query;

    if (!['found', 'lost', 'all'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid item type filter.'
      });
    }

    if (
      category &&
      category !== 'All' &&
      !ALLOWED_CATEGORIES.includes(category)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category filter.'
      });
    }

    if (
      search !== undefined &&
      (typeof search !== 'string' || search.length > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Search text is invalid or too long.'
      });
    }

    if (
      location !== undefined &&
      (typeof location !== 'string' || location.length > 200)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Location filter is invalid or too long.'
      });
    }

    const query = {
      status: 'approved',
      type: type === 'all'
        ? { $in: ['lost', 'found'] }
        : type
    };

    if (search && search.trim()) {
      const safeSearch = escapeRegex(search.trim());

      query.$or = [
        { itemName: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } }
      ];
    }

    if (category && category !== 'All') {
      query.category = category;
    }

    if (location && location.trim()) {
      const safeLocation = escapeRegex(location.trim());

      query.location = {
        $regex: safeLocation,
        $options: 'i'
      };
    }

    const items = await Item.find(query)
      .select('-contactInfo -adminNotes')
      .populate('reportedBy', 'name department')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: items.length,
      items
    });

  } catch (error) {
    console.error('Browse Items Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve items.'
    });
  }
});


// @route   GET /api/items/my-reports
// @desc    Get reports submitted by current student
// @access  Private (Student)
router.get('/my-reports', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Only students can access their report history.'
      });
    }

    const items = await Item.find({
      reportedBy: req.user.id
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: items.length,
      items
    });

  } catch (error) {
    console.error('My Reports Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve your reports.'
    });
  }
});


// @route   GET /api/items/:id
// @desc    Get approved or returned item details
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid item ID.'
      });
    }

    // Do not expose pending or rejected reports through the public endpoint.
    const item = await Item.findOne({
      _id: req.params.id,
      status: { $in: ['approved', 'returned'] }
    })
      .select('-contactInfo -adminNotes')
      .populate('reportedBy', 'name department');

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.'
      });
    }

    return res.json({
      success: true,
      item
    });

  } catch (error) {
    console.error('Get Item Details Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Server error retrieving item details.'
    });
  }
});

module.exports = router;
