const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');
const User = require('../models/User');
const Department = require('../models/Department');
const ExternalEvent = require('../models/ExternalEvent');

/**
 * GET /api/dashboard/student (Student)
 */
const getStudentDashboard = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [registrations, notifications, upcomingEvents] = await Promise.all([
      Registration.find({ student: req.user._id })
        .populate({
          path: 'event',
          populate: { path: 'department', select: 'name code' },
        })
        .sort({ registrationDate: -1 }),
      Notification.find({ user: req.user._id })
        .populate('relatedEvent', 'title eventDate')
        .sort({ createdAt: -1 })
        .limit(6),
      Event.find({
        status: 'Approved',
        isActive: true,
        eventDate: { $gte: startOfToday },
      })
        .populate('department', 'name code')
        .sort({ eventDate: 1 })
        .limit(12),
    ]);

    const activeRegistrations = registrations.filter((r) => r.status !== 'Cancelled');
    const totalRegistered = activeRegistrations.length;
    const upcomingRegistered = activeRegistrations.filter(
      (r) =>
        r.event &&
        new Date(r.event.eventDate) >= startOfToday &&
        ['Registered', 'Approved', 'Pending', 'Waitlisted'].includes(r.status)
    );
    const pendingRegistrations = activeRegistrations.filter(
      (r) => r.status === 'Pending' || r.status === 'Waitlisted'
    );
    const completedOrAttended = activeRegistrations.filter(
      (r) =>
        r.status === 'Attended' ||
        (r.event &&
          (r.event.status === 'Completed' || new Date(r.event.eventDate) < startOfToday) &&
          ['Registered', 'Approved'].includes(r.status))
    );

    const registeredEventIds = new Set(
      activeRegistrations.map((r) => String(r.event?._id || r.event))
    );

    const userDeptId = req.user.department?._id
      ? String(req.user.department._id)
      : req.user.department
      ? String(req.user.department)
      : null;

    // Recommend approved upcoming events not yet registered for, prioritizing eligible & same dept/inter-dept
    const recommendedEvents = upcomingEvents
      .filter((ev) => !registeredEventIds.has(String(ev._id)))
      .filter((ev) => {
        if (ev.eventScope === 'Intra-department' && userDeptId) {
          return String(ev.department?._id || ev.department) === userDeptId;
        }
        return true;
      })
      .slice(0, 6);

    const unreadNotificationsCount = await Notification.countDocuments({
      user: req.user._id,
      isRead: false,
    });

    // Category breakdown for student participation chart
    const categoryMap = {};
    activeRegistrations.forEach((r) => {
      if (r.event?.category) {
        categoryMap[r.event.category] = (categoryMap[r.event.category] || 0) + 1;
      }
    });
    const participationByCategory = Object.entries(categoryMap).map(([category, count]) => ({
      category,
      count,
    }));

    res.status(200).json({
      success: true,
      stats: {
        totalRegistered,
        upcomingRegisteredCount: upcomingRegistered.length,
        pendingRegistrationsCount: pendingRegistrations.length,
        completedOrAttendedCount: completedOrAttended.length,
        unreadNotificationsCount,
      },
      upcomingRegistered: upcomingRegistered.slice(0, 5),
      recommendedEvents,
      upcomingEvents: upcomingEvents.slice(0, 6),
      recentNotifications: notifications,
      participationByCategory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/organizer (Organizer)
 */
const getOrganizerDashboard = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const deptId = req.user.department?._id || req.user.department;
    const eventFilter = deptId
      ? { $or: [{ organizer: req.user._id }, { department: deptId }] }
      : { organizer: req.user._id };

    const events = await Event.find(eventFilter)
      .populate('department', 'name code')
      .sort({ eventDate: 1 });

    const eventIds = events.map((e) => e._id);

    const [recentRegistrations, totalRegistrationsCount, regStatsByEvent] = await Promise.all([
      Registration.find({
        event: { $in: eventIds },
        status: { $ne: 'Cancelled' },
      })
        .populate('student', 'name email registrationNumber year')
        .populate('event', 'title eventDate category')
        .sort({ registrationDate: -1 })
        .limit(8),
      Registration.countDocuments({
        event: { $in: eventIds },
        status: { $ne: 'Cancelled' },
      }),
      Registration.aggregate([
        { $match: { event: { $in: eventIds }, status: { $ne: 'Cancelled' } } },
        { $group: { _id: '$event', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(regStatsByEvent.map((item) => [String(item._id), item.count]));

    const approvedEvents = events.filter((e) => e.status === 'Approved');
    const pendingEvents = events.filter((e) => e.status === 'Pending');
    const rejectedEvents = events.filter((e) => e.status === 'Rejected');
    const upcomingEvents = approvedEvents.filter((e) => new Date(e.eventDate) >= startOfToday);

    const eventWiseParticipants = events.slice(0, 10).map((e) => ({
      _id: e._id,
      title: e.title,
      shortTitle: e.title.length > 18 ? `${e.title.slice(0, 18)}...` : e.title,
      status: e.status,
      eventDate: e.eventDate,
      registered: countMap.get(String(e._id)) ?? e.registeredCount,
      capacity: e.maxCapacity,
    }));

    res.status(200).json({
      success: true,
      stats: {
        totalCreatedEvents: events.length,
        approvedEventsCount: approvedEvents.length,
        pendingEventsCount: pendingEvents.length,
        rejectedEventsCount: rejectedEvents.length,
        totalRegistrations: totalRegistrationsCount,
        upcomingEventsCount: upcomingEvents.length,
      },
      eventWiseParticipants,
      recentRegistrations,
      upcomingEvents: upcomingEvents.slice(0, 6),
      pendingOrRejectedEvents: [...pendingEvents, ...rejectedEvents].slice(0, 6),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/admin (Admin)
 */
const getAdminDashboard = async (req, res, next) => {
  try {
    const [
      totalStudents,
      totalOrganizers,
      totalDepartments,
      totalEvents,
      pendingApprovals,
      approvedEvents,
      rejectedEvents,
      totalRegistrations,
      pendingExternalEvents,
      departmentStats,
      categoryStats,
      recentEvents,
      recentRegistrations,
    ] = await Promise.all([
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'organizer', isActive: true }),
      Department.countDocuments({ isActive: true }),
      Event.countDocuments({ isActive: true }),
      Event.countDocuments({ status: 'Pending', isActive: true }),
      Event.countDocuments({ status: 'Approved', isActive: true }),
      Event.countDocuments({ status: 'Rejected', isActive: true }),
      Registration.countDocuments({ status: { $ne: 'Cancelled' } }),
      ExternalEvent.countDocuments({ approvalStatus: 'Pending', isActive: true }),
      Event.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: '$department',
            totalEvents: { $sum: 1 },
            approvedEvents: {
              $sum: { $cond: [{ $eq: ['$status', 'Approved'] }, 1, 0] },
            },
            totalRegistrations: { $sum: '$registeredCount' },
          },
        },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'dept',
          },
        },
        { $unwind: '$dept' },
        {
          $project: {
            _id: 1,
            departmentName: '$dept.name',
            departmentCode: '$dept.code',
            totalEvents: 1,
            approvedEvents: 1,
            totalRegistrations: 1,
          },
        },
        { $sort: { totalEvents: -1 } },
      ]),
      Event.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $project: { _id: 0, category: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ]),
      Event.find()
        .populate('department', 'code name')
        .populate('organizer', 'name')
        .sort({ updatedAt: -1 })
        .limit(5),
      Registration.find({ status: { $ne: 'Cancelled' } })
        .populate('student', 'name registrationNumber')
        .populate('event', 'title')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    const recentActivity = [
      ...recentEvents.map((e) => ({
        id: `ev-${e._id}`,
        kind: 'event',
        title: `Event "${e.title}" (${e.department?.code || 'N/A'}) — ${e.status}`,
        actor: e.organizer?.name || 'Organizer',
        timestamp: e.updatedAt,
      })),
      ...recentRegistrations.map((r) => ({
        id: `reg-${r._id}`,
        kind: 'registration',
        title: `${r.student?.name || 'Student'} registered for "${r.event?.title || 'Event'}"`,
        actor: r.student?.registrationNumber || 'Student',
        timestamp: r.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 8);

    res.status(200).json({
      success: true,
      stats: {
        totalStudents,
        totalOrganizers,
        totalDepartments,
        totalEvents,
        pendingApprovals,
        approvedEvents,
        rejectedEvents,
        totalRegistrations,
        pendingExternalEvents,
      },
      departmentStats,
      categoryStats,
      recentActivity,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStudentDashboard,
  getOrganizerDashboard,
  getAdminDashboard,
};
