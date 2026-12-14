const express = require('express');
const { body } = require('express-validator');
const { discoverEventsWithAI } = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');
const { aiLimiter } = require('../middleware/rateLimitMiddleware');

const router = express.Router();

router.post(
  '/discover',
  protect,
  authorize('student', 'organizer', 'admin'),
  aiLimiter,
  [
    body('query')
      .trim()
      .notEmpty()
      .withMessage('Please enter a search query')
      .isLength({ max: 500 })
      .withMessage('Query cannot exceed 500 characters'),
  ],
  handleValidationErrors,
  discoverEventsWithAI
);

module.exports = router;
