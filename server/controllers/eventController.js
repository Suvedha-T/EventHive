const Event = require('../models/Event');
const Department = require('../models/Department');
const Registration = require('../models/Registration');
const User = require('../models/User');
const { createNotification, createBulkNotifications } = require('../utils/notificationHelper');
const { escapeRegex } = require('../utils/regexHelper');

const checkStudentEligibility = (event, student) => {
  if (!student || student.role !== 'student') {
    return { eligible: true, reason: '' };
  }

  if (event.status === 'Cancelled') {
    return { eligible: false, reason: 'This event has been cancelled.' };
  }
  if (event.status === 'Completed') {
    return { eligible: false, reason: 'This event has already been completed.' };
  }
  if (event.status !== 'Approved' || !event.isActive) {
    return { eligible: false, reason: 'This event is not open for registration.' };
  }

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  if (new Date(event.registrationDeadline) < now) {
    return { eligible: false, reason: 'The registration deadline has passed.' };
  }
  if (new Date(event.eventDate) < startOfToday) {
    return { eligible: false, reason: 'The event date has already passed.' };
  }
  if ((event.registeredCount || 0) >= event.maxCapacity) {
    return { eligible: false, reason: 'Event capacity is full.' };
  }

  const studentDeptId = student.department?._id
    ? String(student.department._id)
    : student.department
    ? String(student.department)
    : null;

  if (event.eventScope === 'Intra-department') {
    const eventDeptId = event.department?._id
      ? String(event.department._id)
      : String(event.department);
    if (!studentDeptId || studentDeptId !== eventDeptId) {
      return {
        eligible: false,
        reason: 'This intra-department event is restricted to the hosting department.',
      };
    }
  }

  if (Array.isArray(event.eligibleDepartments) && event.eligibleDepartments.length > 0) {
    const allowedDeptIds = event.eligibleDepartments.map((d) =>
      String(d._id ? d._id : d)
    );
    if (!studentDeptId || !allowedDeptIds.includes(studentDeptId)) {
      return {
        eligible: false,
        reason: 'Your department is not listed among eligible departments for this event.',
      };
    }
  }

  if (Array.isArray(event.eligibleYears) && event.eligibleYears.length > 0) {
    if (!student.year || !event.eligibleYears.includes(Number(student.year))) {
      return {
        eligible: false,
        reason: `This event is open only to Year ${event.eligibleYears.join(', ')} students.`,
      };
    }
  }

  return { eligible: true, reason: '' };
};

/**
 * POST /api/events (Organizer, Admin)
 */
const createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      department,
      category,
      eventScope,
      eventDate,
      startTime,
      endTime,
      registrationDeadline,
      venue,
      eligibilityCriteria,
      eligibleDepartments = [],
      eligibleYears = [],
      maxCapacity,
      registrationFee = 0,
      posterUrl = '',
      registrationType = 'individual',
      minTeamSize = 1,
      maxTeamSize = 4,
      externalRegistrationUrl = '',
      registrationInstructions = '',
    } = req.body;

    let targetDepartmentId = department;
    if (req.user.role === 'organizer') {
      if (!req.user.department) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to any department. Contact an administrator.',
        });
      }
      const userDeptId = String(req.user.department._id || req.user.department);
      if (department && String(department) !== userDeptId) {
        return res.status(403).json({
          success: false,
          message: 'Organizers can only create events for their assigned department.',
        });
      }
      targetDepartmentId = userDeptId;
    }

    const deptDoc = await Department.findById(targetDepartmentId);
    if (!deptDoc || !deptDoc.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Conducting department is invalid or inactive.',
      });
    }

    const eventDateObj = new Date(eventDate);
    const deadlineObj = new Date(registrationDeadline);
    if (Number.isNaN(eventDateObj.getTime()) || Number.isNaN(deadlineObj.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid event date or registration deadline.',
      });
    }
    if (deadlineObj > eventDateObj) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline cannot be after the event date.',
      });
    }

    if (Number(minTeamSize) > Number(maxTeamSize)) {
      return res.status(400).json({
        success: false,
        message: 'Minimum team size cannot exceed maximum team size.',
      });
    }

    if (
      (registrationType === 'external' || eventScope === 'External') &&
      !externalRegistrationUrl
    ) {
      return res.status(400).json({
        success: false,
        message: 'External registration URL is required for external registration events.',
      });
    }

    // Security: Organizers always create Pending events requiring Admin approval
    const initialStatus =
      req.user.role === 'admin' && req.body.autoApprove === true ? 'Approved' : 'Pending';

    const event = await Event.create({
      title: title.trim(),
      description: description.trim(),
      department: deptDoc._id,
      category,
      eventScope,
      eventDate: eventDateObj,
      startTime: startTime.trim(),
      endTime: endTime.trim(),
      registrationDeadline: deadlineObj,
      venue: venue.trim(),
      eligibilityCriteria: eligibilityCriteria
        ? eligibilityCriteria.trim()
        : 'Open to all eligible students',
      eligibleDepartments,
      eligibleYears: eligibleYears.map(Number),
      maxCapacity: Number(maxCapacity),
      registrationFee: Number(registrationFee) || 0,
      posterUrl: posterUrl.trim(),
      registrationType,
      minTeamSize: Number(minTeamSize) || 1,
      maxTeamSize: Number(maxTeamSize) || 1,
      externalRegistrationUrl: externalRegistrationUrl.trim(),
      registrationInstructions: registrationInstructions.trim(),
      status: initialStatus,
      organizer: req.user._id,
      ...(initialStatus === 'Approved'
        ? { approvedBy: req.user._id, approvedAt: new Date() }
        : {}),
    });

    if (initialStatus === 'Pending') {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      await createBulkNotifications(
        admins.map((admin) => ({
          user: admin._id,
          message: `New event "${event.title}" (${deptDoc.code}) submitted for approval by ${req.user.name}.`,
          type: 'event_submitted',
          relatedEvent: event._id,
        }))
      );
    }

    const populated = await Event.findById(event._id)
      .populate('department', 'name code')
      .populate('eligibleDepartments', 'name code')
      .populate('organizer', 'name email');

    res.status(201).json({
      success: true,
      message:
        initialStatus === 'Approved'
          ? 'Event created and approved.'
          : 'Event created and submitted for admin approval.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events
 */
const getEvents = async (req, res, next) => {
  try {
    const {
      search,
      department,
      category,
      eventScope,
      date,
      startDate,
      endDate,
      isFree,
      timeline,
      status,
      mine,
      sort = 'upcoming',
      page = 1,
      limit = 12,
    } = req.query;

    const query = { isActive: true };
    const role = req.user?.role;

    // Students & unauthenticated visitors ONLY see approved/completed events
    if (!role || role === 'student') {
      query.status = { $in: ['Approved', 'Completed'] };
    } else if (role === 'organizer') {
      if (mine === 'true') {
        if (req.user.department) {
          query.department = req.user.department._id || req.user.department;
        } else {
          query.organizer = req.user._id;
        }
        if (status) query.status = status;
      } else {
        query.status = { $in: ['Approved', 'Completed'] };
      }
    } else if (role === 'admin') {
      if (status) {
        query.status = status;
      }
      if (req.query.includeInactive === 'true') {
        delete query.isActive;
      }
    }

    if (department) {
      query.department = department;
    }
    if (category) {
      query.category = category;
    }
    if (eventScope) {
      query.eventScope = eventScope;
    }
    if (isFree === 'true') {
      query.registrationFee = 0;
    } else if (isFree === 'false') {
      query.registrationFee = { $gt: 0 };
    }

    if (date) {
      const target = new Date(date);
      if (!Number.isNaN(target.getTime())) {
        const dayStart = new Date(target);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(target);
        dayEnd.setHours(23, 59, 59, 999);
        query.eventDate = { $gte: dayStart, $lte: dayEnd };
      }
    } else if (startDate || endDate) {
      query.eventDate = {};
      if (startDate) query.eventDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.eventDate.$lte = end;
      }
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    if (timeline === 'upcoming') {
      query.status = 'Approved';
      query.eventDate = { ...(query.eventDate || {}), $gte: startOfToday };
    } else if (timeline === 'completed') {
      query.$or = [
        { status: 'Completed' },
        { status: 'Approved', eventDate: { $lt: startOfToday } },
      ];
    }

    if (search && search.trim()) {
      const safePattern = new RegExp(escapeRegex(search.trim()), 'i');
      const searchConditions = [
        { title: safePattern },
        { description: safePattern },
        { venue: safePattern },
        { category: safePattern },
        { eligibilityCriteria: safePattern },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    let sortObj = { eventDate: 1, createdAt: -1 };
    if (sort === 'latest') sortObj = { createdAt: -1 };
    else if (sort === 'dateDesc') sortObj = { eventDate: -1 };
    else if (sort === 'popular') sortObj = { registeredCount: -1, eventDate: 1 };

    const [events, total] = await Promise.all([
      Event.find(query)
        .populate('department', 'name code')
        .populate('eligibleDepartments', 'name code')
        .populate('organizer', 'name email')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum),
      Event.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      events,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/events/:id
 */
const getEventById = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('department', 'name code description')
      .populate('eligibleDepartments', 'name code')
      .populate('organizer', 'name email phone department')
      .populate('approvedBy', 'name email');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const role = req.user?.role;
    const isAdmin = role === 'admin';
    const isDeptOrganizer =
      role === 'organizer' &&
      (String(event.organizer?._id || event.organizer) === String(req.user._id) ||
        (req.user.department &&
          String(req.user.department._id || req.user.department) ===
            String(event.department?._id || event.department)));

    if (!isAdmin && !isDeptOrganizer) {
      if (!event.isActive || !['Approved', 'Completed'].includes(event.status)) {
        return res.status(403).json({
          success: false,
          message: 'This event is not currently available to students.',
        });
      }
    }

    let myRegistration = null;
    let eligibility = { eligible: true, reason: '' };

    if (req.user?.role === 'student') {
      myRegistration = await Registration.findOne({
        student: req.user._id,
        event: event._id,
        status: { $ne: 'Cancelled' },
      });
      eligibility = checkStudentEligibility(event, req.user);
    }

    res.status(200).json({
      success: true,
      event,
      myRegistration,
      eligibility,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/events/:id (Organizer for own department, Admin)
 */
const updateEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwnEvent =
        String(event.organizer) === String(req.user._id) ||
        (userDeptId && String(event.department) === userDeptId);
      if (!isOwnEvent) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to edit events from another department.',
        });
      }
      if (event.status === 'Completed' || event.status === 'Cancelled') {
        return res.status(400).json({
          success: false,
          message: `Cannot edit an event with status '${event.status}'.`,
        });
      }
    }

    const updatableFields = [
      'title',
      'description',
      'category',
      'eventScope',
      'eventDate',
      'startTime',
      'endTime',
      'registrationDeadline',
      'venue',
      'eligibilityCriteria',
      'eligibleDepartments',
      'eligibleYears',
      'maxCapacity',
      'registrationFee',
      'posterUrl',
      'registrationType',
      'minTeamSize',
      'maxTeamSize',
      'externalRegistrationUrl',
      'registrationInstructions',
    ];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        event[field] = req.body[field];
      }
    });

    if (req.user.role === 'admin' && req.body.department !== undefined) {
      event.department = req.body.department;
    }

    if (new Date(event.registrationDeadline) > new Date(event.eventDate)) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline cannot be after the event date.',
      });
    }

    if (Number(event.maxCapacity) < event.registeredCount) {
      return res.status(400).json({
        success: false,
        message: `Maximum capacity cannot be lower than current registrations (${event.registeredCount}).`,
      });
    }

    if (Number(event.minTeamSize) > Number(event.maxTeamSize)) {
      return res.status(400).json({
        success: false,
        message: 'Minimum team size cannot exceed maximum team size.',
      });
    }

    // If organizer revises & resubmits a rejected event (or asks to resubmit)
    let resubmitted = false;
    if (
      req.user.role === 'organizer' &&
      (event.status === 'Rejected' || req.body.resubmit === true)
    ) {
      event.status = 'Pending';
      event.rejectionReason = '';
      resubmitted = true;
    }

    await event.save();

    if (resubmitted) {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      await createBulkNotifications(
        admins.map((admin) => ({
          user: admin._id,
          message: `Event "${event.title}" was revised and resubmitted for approval by ${req.user.name}.`,
          type: 'event_submitted',
          relatedEvent: event._id,
        }))
      );
    }

    const populated = await Event.findById(event._id)
      .populate('department', 'name code')
      .populate('eligibleDepartments', 'name code')
      .populate('organizer', 'name email');

    res.status(200).json({
      success: true,
      message: resubmitted
        ? 'Event revised and resubmitted for approval.'
        : 'Event updated successfully.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/events/:id (Organizer for eligible own event, Admin)
 */
const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwnEvent =
        String(event.organizer) === String(req.user._id) ||
        (userDeptId && String(event.department) === userDeptId);
      if (!isOwnEvent) {
        return res.status(403).json({
          success: false,
          message: 'You are not authorized to delete events from another department.',
        });
      }
      if (!['Pending', 'Rejected'].includes(event.status) && event.registeredCount > 0) {
        return res.status(400).json({
          success: false,
          message:
            'Approved events with active registrations cannot be deleted. Cancel the event instead.',
        });
      }
    }

    const activeRegistrations = await Registration.countDocuments({
      event: event._id,
      status: { $ne: 'Cancelled' },
    });

    if (activeRegistrations > 0) {
      return res.status(409).json({
        success: false,
        message:
          'Cannot delete an event with active student registrations. Please cancel the event instead.',
      });
    }

    await Registration.deleteMany({ event: event._id });
    await event.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/events/:id/approve (Admin)
 */
const approveEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id).populate('department', 'name code');
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    event.status = 'Approved';
    event.rejectionReason = '';
    event.approvedBy = req.user._id;
    event.approvedAt = new Date();
    await event.save();

    await createNotification({
      user: event.organizer,
      message: `Your event "${event.title}" has been approved and is now live for student discovery.`,
      type: 'event_approved',
      relatedEvent: event._id,
    });

    // Notify active students about the new approved event
    const studentQuery = { role: 'student', isActive: true };
    if (event.eventScope === 'Intra-department' && event.department) {
      studentQuery.department = event.department._id || event.department;
    } else if (event.eligibleDepartments?.length > 0) {
      studentQuery.department = { $in: event.eligibleDepartments };
    }
    const students = await User.find(studentQuery).select('_id').limit(200);
    await createBulkNotifications(
      students.map((s) => ({
        user: s._id,
        message: `New event approved: "${event.title}" (${event.category}) on ${new Date(
          event.eventDate
        ).toLocaleDateString()}.`,
        type: 'announcement',
        relatedEvent: event._id,
      }))
    );

    const populated = await Event.findById(event._id)
      .populate('department', 'name code')
      .populate('organizer', 'name email')
      .populate('approvedBy', 'name email');

    res.status(200).json({
      success: true,
      message: 'Event approved successfully.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/events/:id/reject (Admin)
 */
const rejectEvent = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason is required.',
      });
    }

    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    event.status = 'Rejected';
    event.rejectionReason = reason.trim();
    await event.save();

    await createNotification({
      user: event.organizer,
      message: `Your event "${event.title}" was rejected. Reason: ${event.rejectionReason}`,
      type: 'event_rejected',
      relatedEvent: event._id,
    });

    const populated = await Event.findById(event._id)
      .populate('department', 'name code')
      .populate('organizer', 'name email');

    res.status(200).json({
      success: true,
      message: 'Event rejected with feedback.',
      event: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/events/:id/status (Organizer for own event, Admin)
 * Allows setting Completed or Cancelled, or Resubmit (Pending)
 */
const updateEventStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwnEvent =
        String(event.organizer) === String(req.user._id) ||
        (userDeptId && String(event.department) === userDeptId);
      if (!isOwnEvent) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to change status of another department event.',
        });
      }
      if (!['Pending', 'Completed', 'Cancelled'].includes(status)) {
        return res.status(403).json({
          success: false,
          message: 'Organizers can only submit (Pending), complete, or cancel events.',
        });
      }
    }

    event.status = status;
    if (status === 'Pending') {
      event.rejectionReason = '';
    }
    await event.save();

    if (status === 'Cancelled') {
      const regs = await Registration.find({
        event: event._id,
        status: { $nin: ['Cancelled', 'Rejected'] },
      }).select('student');
      await createBulkNotifications(
        regs.map((r) => ({
          user: r.student,
          message: `Important: The event "${event.title}" has been cancelled by the organizer.`,
          type: 'announcement',
          relatedEvent: event._id,
        }))
      );
    }

    res.status(200).json({
      success: true,
      message: `Event status updated to ${status}.`,
      event,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/events/:id/announce (Organizer for own event, Admin)
 * Broadcast an announcement or reminder to registered participants
 */
const sendEventAnnouncement = async (req, res, next) => {
  try {
    const { message, type = 'announcement' } = req.body;
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwn =
        String(event.organizer) === String(req.user._id) ||
        (userDeptId && String(event.department) === userDeptId);
      if (!isOwn) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to send announcements for another department event.',
        });
      }
    }

    const registrations = await Registration.find({
      event: event._id,
      status: { $in: ['Registered', 'Approved', 'Pending', 'Waitlisted'] },
    }).select('student');

    if (registrations.length === 0) {
      return res.status(200).json({
        success: true,
        notifiedCount: 0,
        message: 'No active registered participants to notify.',
      });
    }

    await createBulkNotifications(
      registrations.map((reg) => ({
        user: reg.student,
        message: `[${event.title}] ${message.trim()}`,
        type: type === 'reminder' ? 'reminder' : 'announcement',
        relatedEvent: event._id,
      }))
    );

    res.status(200).json({
      success: true,
      notifiedCount: registrations.length,
      message: `Announcement sent to ${registrations.length} registered participant(s).`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  approveEvent,
  rejectEvent,
  updateEventStatus,
  sendEventAnnouncement,
  checkStudentEligibility,
};
