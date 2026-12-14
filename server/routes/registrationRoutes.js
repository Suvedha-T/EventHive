const express = require('express');
const { body, param } = require('express-validator');
const {
  registerForEvent,
  getMyRegistrations,
  getRegistrationById,
  updateRegistration,
  cancelRegistration,
  getEventRegistrations,
  updateRegistrationStatus,
} = require('../controllers/registrationController');
const { REGISTRATION_STATUSES } = require('../models/Registration');
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorize('student'),
  [
    body('eventId').isMongoId().withMessage('Valid event ID is required'),
    body('registrationType')
      .optional()
      .isIn(['individual', 'team'])
      .withMessage('Registration type must be individual or team'),
    body('teamMembers').optional().isArray(),
  ],
  handleValidationErrors,
  registerForEvent
);

router.get('/my', authorize('student'), getMyRegistrations);

router.get(
  '/event/:eventId',
  authorize('organizer', 'admin'),
  [param('eventId').isMongoId().withMessage('Invalid event ID')],
  handleValidationErrors,
  getEventRegistrations
);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid registration ID')],
  handleValidationErrors,
  getRegistrationById
);

router.put(
  '/:id',
  authorize('student'),
  [
    param('id').isMongoId().withMessage('Invalid registration ID'),
    body('teamMembers').optional().isArray(),
  ],
  handleValidationErrors,
  updateRegistration
);

router.patch(
  '/:id/cancel',
  authorize('student', 'admin'),
  [param('id').isMongoId().withMessage('Invalid registration ID')],
  handleValidationErrors,
  cancelRegistration
);

router.patch(
  '/:id/status',
  authorize('organizer', 'admin'),
  [
    param('id').isMongoId().withMessage('Invalid registration ID'),
    body('status').isIn(REGISTRATION_STATUSES).withMessage('Invalid registration status'),
  ],
  handleValidationErrors,
  updateRegistrationStatus
);

module.exports = router;
