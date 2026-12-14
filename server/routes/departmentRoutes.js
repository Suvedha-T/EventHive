const express = require('express');
const { body, param } = require('express-validator');
const {
  createDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
  deleteDepartment,
  manageDepartmentOrganizer,
} = require('../controllers/departmentController');
const { protect, optionalAuth, authorize } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', optionalAuth, getDepartments);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid department ID')],
  handleValidationErrors,
  getDepartmentById
);

router.post(
  '/',
  protect,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Department name is required'),
    body('code').trim().notEmpty().withMessage('Department code is required'),
    body('assignedOrganizers').optional().isArray(),
  ],
  handleValidationErrors,
  createDepartment
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid department ID'),
    body('name').optional().trim().notEmpty().withMessage('Department name cannot be empty'),
    body('code').optional().trim().notEmpty().withMessage('Department code cannot be empty'),
    body('isActive').optional().isBoolean(),
    body('assignedOrganizers').optional().isArray(),
  ],
  handleValidationErrors,
  updateDepartment
);

router.patch(
  '/:id/organizers',
  protect,
  authorize('admin'),
  [
    param('id').isMongoId().withMessage('Invalid department ID'),
    body('organizerId').isMongoId().withMessage('Valid organizer ID is required'),
    body('action').isIn(['assign', 'remove']).withMessage('Action must be assign or remove'),
  ],
  handleValidationErrors,
  manageDepartmentOrganizer
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  [param('id').isMongoId().withMessage('Invalid department ID')],
  handleValidationErrors,
  deleteDepartment
);

module.exports = router;
