const express = require('express');
const { body, param } = require('express-validator');
const {
  createExternalEvent,
  getExternalEvents,
  approveExternalEvent,
  rejectExternalEvent,
  toggleExternalInterest,
  deleteExternalEvent,
} = require('../controllers/externalEventController');
const { EVENT_CATEGORIES } = require('../models/Event');
const { protect, optionalAuth, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', optionalAuth, getExternalEvents);

router.post(
  '/',
  protect,
  authorize('organizer', 'admin'),
  [
    body('organizationName').trim().notEmpty().withMessage('Organization name is required'),
    body('eventName').trim().notEmpty().withMessage('Event name is required'),
    body('location').trim().notEmpty().withMessage('Location is required'),
    body('eventDate').isISO8601().withMessage('Valid event date is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('externalRegistrationUrl')
      .trim()
      .isURL({ require_protocol: true })
      .withMessage('Valid external registration URL (including http/https) is required'),
    body('registrationDeadline')
      .isISO8601()
      .withMessage('Valid registration deadline is required'),
    body('category').optional().isIn(EVENT_CATEGORIES),
  ],
  handleValidationErrors,
  createExternalEvent
);

router.patch(
  '/:id/approve',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid external event ID')],
  handleValidationErrors,
  approveExternalEvent
);

router.patch(
  '/:id/reject',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid external event ID'),
    body('reason').trim().notEmpty().withMessage('Rejection reason is required'),
  ],
  handleValidationErrors,
  rejectExternalEvent
);

router.post(
  '/:id/interest',
  protect,
  authorize('student'),
  [param('id').isMongoId().withMessage('Invalid external event ID')],
  handleValidationErrors,
  toggleExternalInterest
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid external event ID')],
  handleValidationErrors,
  deleteExternalEvent
);

module.exports = router;
