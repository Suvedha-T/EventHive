const express = require('express');
const {
  getStudentDashboard,
  getOrganizerDashboard,
  getAdminDashboard,
} = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/student', authorize('student'), getStudentDashboard);
router.get('/organizer', authorize('organizer', 'admin'), getOrganizerDashboard);
router.get('/admin', authorize('admin'), getAdminDashboard);

module.exports = router;
