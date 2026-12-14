const express = require('express');
const { body, param } = require('express-validator');
const {
  getUsers,
  createUserByAdmin,
  updateUserByAdmin,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', getUsers);

router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters'),
    body('role')
      .isIn(['student', 'organizer', 'admin'])
      .withMessage('Role must be student, organizer, or admin'),
    body('department').optional({ nullable: true }).isMongoId().withMessage('Invalid department ID'),
    body('year').optional({ nullable: true }).isInt({ min: 1, max: 5 }),
  ],
  handleValidationErrors,
  createUserByAdmin
);

router.patch(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('role').optional().isIn(['student', 'organizer', 'admin']),
    body('department').optional({ nullable: true }).isMongoId(),
    body('isActive').optional().isBoolean(),
    body('year').optional({ nullable: true }).isInt({ min: 1, max: 5 }),
  ],
  handleValidationErrors,
  updateUserByAdmin
);

module.exports = router;
