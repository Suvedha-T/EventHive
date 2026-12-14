const express = require('express');
const { body, param } = require('express-validator');
const {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  approveEvent,
  rejectEvent,
  updateEventStatus,
  sendEventAnnouncement,
} = require('../controllers/eventController');
const { EVENT_CATEGORIES, EVENT_SCOPES, REGISTRATION_TYPES } = require('../models/Event');
const { protect, optionalAuth, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', optionalAuth, getEvents);

router.get(
  '/:id',
  optionalAuth,
  [param('id').isMongoId().withMessage('Invalid event ID')],
  handleValidationErrors,
  getEventById
);

router.post(
  '/',
  protect,
  authorize('organizer', 'admin'),
  [
    body('title').trim().notEmpty().withMessage('Event title is required'),
    body('description').trim().notEmpty().withMessage('Event description is required'),
    body('category').isIn(EVENT_CATEGORIES).withMessage('Invalid event category'),
    body('eventScope').isIn(EVENT_SCOPES).withMessage('Invalid event scope'),
    body('eventDate').isISO8601().withMessage('Valid event date is required'),
    body('startTime').trim().notEmpty().withMessage('Start time is required'),
    body('endTime').trim().notEmpty().withMessage('End time is required'),
    body('registrationDeadline')
      .isISO8601()
      .withMessage('Valid registration deadline is required'),
    body('venue').trim().notEmpty().withMessage('Venue is required'),
    body('maxCapacity')
      .isInt({ min: 1 })
      .withMessage('Maximum capacity must be at least 1'),
    body('registrationFee')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Registration fee cannot be negative'),
    body('registrationType').optional().isIn(REGISTRATION_TYPES),
    body('department').optional().isMongoId().withMessage('Valid department ID is required'),
  ],
  handleValidationErrors,
  createEvent
);

router.put(
  '/:id',
  protect,
  authorize('organizer', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('title').optional().trim().notEmpty().withMessage('Title cannot be empty'),
    body('category').optional().isIn(EVENT_CATEGORIES),
    body('eventScope').optional().isIn(EVENT_SCOPES),
    body('eventDate').optional().isISO8601(),
    body('registrationDeadline').optional().isISO8601(),
    body('maxCapacity').optional().isInt({ min: 1 }),
    body('registrationFee').optional().isFloat({ min: 0 }),
    body('registrationType').optional().isIn(REGISTRATION_TYPES),
  ],
  handleValidationErrors,
  updateEvent
);

router.delete(
  '/:id',
  protect,
  authorize('organizer', 'admin'),
  [param('id').isMongoId().withMessage('Invalid event ID')],
  handleValidationErrors,
  deleteEvent
);

router.patch(
  '/:id/approve',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid event ID')],
  handleValidationErrors,
  approveEvent
);

router.patch(
  '/:id/reject',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('reason').trim().notEmpty().withMessage('Rejection reason is required'),
  ],
  handleValidationErrors,
  rejectEvent
);

router.patch(
  '/:id/status',
  protect,
  authorize('organizer', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('status')
      .isIn(['Pending', 'Approved', 'Rejected', 'Completed', 'Cancelled'])
      .withMessage('Invalid event status'),
  ],
  handleValidationErrors,
  updateEventStatus
);

router.post(
  '/:id/announce',
  protect,
  authorize('organizer', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid event ID'),
    body('message').trim().notEmpty().withMessage('Announcement message is required'),
    body('type').optional().isIn(['announcement', 'reminder']),
  ],
  handleValidationErrors,
  sendEventAnnouncement
);

module.exports = router;
