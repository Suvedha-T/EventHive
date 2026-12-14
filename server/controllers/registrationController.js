const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { checkStudentEligibility } = require('./eventController');
const { createNotification } = require('../utils/notificationHelper');

const SEAT_OCCUPYING_STATUSES = ['Pending', 'Approved', 'Registered', 'Attended'];

/**
 * POST /api/registrations (Student)
 */
const registerForEvent = async (req, res, next) => {
  try {
    const {
      eventId,
      registrationType = 'individual',
      teamName = '',
      teamMembers = [],
      notes = '',
    } = req.body;

    const event = await Event.findById(eventId).populate('department', 'name code');
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (event.registrationType === 'external') {
      return res.status(400).json({
        success: false,
        message: 'This event uses an external registration portal.',
        externalRegistrationUrl: event.externalRegistrationUrl,
      });
    }

    if (
      event.registrationType !== 'both' &&
      event.registrationType !== registrationType
    ) {
      return res.status(400).json({
        success: false,
        message: `This event only accepts ${event.registrationType} registrations.`,
      });
    }

    const existing = await Registration.findOne({
      student: req.user._id,
      event: event._id,
      status: { $ne: 'Cancelled' },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'You are already registered for this event.',
      });
    }

    const eligibility = checkStudentEligibility(event, req.user);
    if (!eligibility.eligible) {
      const statusCode =
        eligibility.reason === 'Event capacity is full.' ? 409 : 400;
      return res.status(statusCode).json({
        success: false,
        message: eligibility.reason,
      });
    }

    if (registrationType === 'team') {
      if (!teamName || !teamName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Team name is required for team registrations.',
        });
      }
      if (!Array.isArray(teamMembers)) {
        return res.status(400).json({
          success: false,
          message: 'Team members must be an array.',
        });
      }
      const totalMembers = 1 + teamMembers.length;
      if (totalMembers < event.minTeamSize || totalMembers > event.maxTeamSize) {
        return res.status(400).json({
          success: false,
          message: `Total team size (including you) must be between ${event.minTeamSize} and ${event.maxTeamSize}.`,
        });
      }
      for (const member of teamMembers) {
        if (!member?.name || !member.name.trim()) {
          return res.status(400).json({
            success: false,
            message: 'Every team member must have a valid name.',
          });
        }
      }
    }

    // Atomic capacity guard to prevent overbooking on concurrent requests
    const reservedEvent = await Event.findOneAndUpdate(
      {
        _id: event._id,
        status: 'Approved',
        isActive: true,
        registrationDeadline: { $gte: new Date() },
        $expr: { $lt: ['$registeredCount', '$maxCapacity'] },
      },
      { $inc: { registeredCount: 1 } },
      { new: true }
    );

    if (!reservedEvent) {
      return res.status(409).json({
        success: false,
        message: 'Event capacity is full or registration deadline has passed.',
      });
    }

    let registration;
    try {
      registration = await Registration.create({
        student: req.user._id,
        event: event._id,
        registrationType,
        teamName: registrationType === 'team' ? teamName.trim() : '',
        teamMembers: registrationType === 'team' ? teamMembers : [],
        status: 'Registered',
        notes: notes.trim(),
      });
    } catch (createErr) {
      // Roll back reserved seat if creation fails (e.g., concurrent duplicate registration)
      await Event.updateOne(
        { _id: event._id, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      );
      if (createErr.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'You are already registered for this event.',
        });
      }
      throw createErr;
    }

    await Promise.all([
      createNotification({
        user: req.user._id,
        message: `Successfully registered for "${event.title}" on ${new Date(
          event.eventDate
        ).toLocaleDateString()}.`,
        type: 'registration_success',
        relatedEvent: event._id,
      }),
      createNotification({
        user: event.organizer,
        message: `New registration for "${event.title}" by ${req.user.name} (${
          req.user.registrationNumber || req.user.email
        }).`,
        type: 'new_registration',
        relatedEvent: event._id,
      }),
    ]);

    const populated = await Registration.findById(registration._id)
      .populate({
        path: 'event',
        populate: { path: 'department', select: 'name code' },
      })
      .populate('student', 'name email registrationNumber year department');

    res.status(201).json({
      success: true,
      message: 'Registration confirmed.',
      registration: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/registrations/my (Student)
 */
const getMyRegistrations = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = { student: req.user._id };
    if (status) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [registrations, total] = await Promise.all([
      Registration.find(query)
        .populate({
          path: 'event',
          populate: [
            { path: 'department', select: 'name code' },
            { path: 'organizer', select: 'name email' },
          ],
        })
        .sort({ registrationDate: -1 })
        .skip(skip)
        .limit(limitNum),
      Registration.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      registrations,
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
 * GET /api/registrations/:id
 */
const getRegistrationById = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id)
      .populate({
        path: 'event',
        populate: [
          { path: 'department', select: 'name code' },
          { path: 'organizer', select: 'name email' },
        ],
      })
      .populate({
        path: 'student',
        select: 'name email registrationNumber year phone department',
        populate: { path: 'department', select: 'name code' },
      });

    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found.' });
    }

    const isOwner = String(registration.student._id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    const isEventOrganizer =
      req.user.role === 'organizer' &&
      (String(registration.event?.organizer?._id || registration.event?.organizer) ===
        String(req.user._id) ||
        (req.user.department &&
          String(req.user.department._id || req.user.department) ===
            String(registration.event?.department?._id || registration.event?.department)));

    if (!isOwner && !isAdmin && !isEventOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this registration.',
      });
    }

    res.status(200).json({
      success: true,
      registration,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/registrations/:id (Student updates permitted details before deadline)
 */
const updateRegistration = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id).populate('event');
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found.' });
    }

    if (String(registration.student) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own registration.',
      });
    }

    if (['Cancelled', 'Rejected', 'Attended'].includes(registration.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot update a registration with status '${registration.status}'.`,
      });
    }

    if (new Date(registration.event.registrationDeadline) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline has passed. Updates are no longer allowed.',
      });
    }

    const { teamName, teamMembers, notes } = req.body;

    if (notes !== undefined) registration.notes = String(notes).trim();

    if (registration.registrationType === 'team') {
      if (teamName !== undefined) {
        if (!teamName.trim()) {
          return res.status(400).json({ success: false, message: 'Team name cannot be empty.' });
        }
        registration.teamName = teamName.trim();
      }
      if (teamMembers !== undefined) {
        if (!Array.isArray(teamMembers)) {
          return res.status(400).json({
            success: false,
            message: 'Team members must be an array.',
          });
        }
        const totalMembers = 1 + teamMembers.length;
        if (
          totalMembers < registration.event.minTeamSize ||
          totalMembers > registration.event.maxTeamSize
        ) {
          return res.status(400).json({
            success: false,
            message: `Total team size must be between ${registration.event.minTeamSize} and ${registration.event.maxTeamSize}.`,
          });
        }
        for (const m of teamMembers) {
          if (!m?.name || !m.name.trim()) {
            return res.status(400).json({
              success: false,
              message: 'Every team member must have a name.',
            });
          }
        }
        registration.teamMembers = teamMembers;
      }
    }

    await registration.save();

    const populated = await Registration.findById(registration._id).populate({
      path: 'event',
      populate: { path: 'department', select: 'name code' },
    });

    res.status(200).json({
      success: true,
      message: 'Registration updated successfully.',
      registration: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/registrations/:id/cancel (Student)
 */
const cancelRegistration = async (req, res, next) => {
  try {
    const registration = await Registration.findById(req.params.id).populate('event');
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found.' });
    }

    if (
      String(registration.student) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this registration.',
      });
    }

    if (registration.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Registration is already cancelled.',
      });
    }

    if (registration.status === 'Attended') {
      return res.status(400).json({
        success: false,
        message: 'Attended registrations cannot be cancelled.',
      });
    }

    if (
      req.user.role === 'student' &&
      registration.event &&
      new Date(registration.event.registrationDeadline) < new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation is not allowed after the registration deadline.',
      });
    }

    const occupiedSeat = SEAT_OCCUPYING_STATUSES.includes(registration.status);
    registration.status = 'Cancelled';
    await registration.save();

    if (occupiedSeat && registration.event) {
      await Event.updateOne(
        { _id: registration.event._id, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      );
    }

    if (registration.event) {
      await Promise.all([
        createNotification({
          user: registration.student,
          message: `Your registration for "${registration.event.title}" has been cancelled.`,
          type: 'registration_cancelled',
          relatedEvent: registration.event._id,
        }),
        createNotification({
          user: registration.event.organizer,
          message: `${req.user.name} cancelled their registration for "${registration.event.title}".`,
          type: 'registration_cancelled',
          relatedEvent: registration.event._id,
        }),
      ]);
    }

    res.status(200).json({
      success: true,
      message: 'Registration cancelled successfully.',
      registration,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/registrations/event/:eventId (Organizer of event, Admin)
 */
const getEventRegistrations = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId).populate('department', 'name code');
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwn =
        String(event.organizer) === String(req.user._id) ||
        (userDeptId && String(event.department?._id || event.department) === userDeptId);
      if (!isOwn) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view registrations for another department event.',
        });
      }
    }

    const { status, page = 1, limit = 50 } = req.query;
    const query = { event: event._id };
    if (status) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [registrations, total] = await Promise.all([
      Registration.find(query)
        .populate({
          path: 'student',
          select: 'name email registrationNumber year phone department',
          populate: { path: 'department', select: 'name code' },
        })
        .sort({ registrationDate: -1 })
        .skip(skip)
        .limit(limitNum),
      Registration.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      event,
      registrations,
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
 * PATCH /api/registrations/:id/status (Organizer of event, Admin)
 */
const updateRegistrationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const registration = await Registration.findById(req.params.id).populate('event');
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration not found.' });
    }

    if (req.user.role === 'organizer') {
      const userDeptId = req.user.department
        ? String(req.user.department._id || req.user.department)
        : null;
      const isOwn =
        String(registration.event.organizer) === String(req.user._id) ||
        (userDeptId && String(registration.event.department) === userDeptId);
      if (!isOwn) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to update registrations for another department event.',
        });
      }
    }

    const wasOccupying = SEAT_OCCUPYING_STATUSES.includes(registration.status);
    const willOccupy = SEAT_OCCUPYING_STATUSES.includes(status);

    if (!wasOccupying && willOccupy) {
      const reserved = await Event.findOneAndUpdate(
        {
          _id: registration.event._id,
          $expr: { $lt: ['$registeredCount', '$maxCapacity'] },
        },
        { $inc: { registeredCount: 1 } },
        { new: true }
      );
      if (!reserved) {
        return res.status(409).json({
          success: false,
          message: 'Cannot approve/activate registration because the event is at full capacity.',
        });
      }
    } else if (wasOccupying && !willOccupy) {
      await Event.updateOne(
        { _id: registration.event._id, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      );
    }

    registration.status = status;
    await registration.save();

    await createNotification({
      user: registration.student,
      message: `Your registration status for "${registration.event.title}" is now: ${status}.`,
      type: 'registration_status',
      relatedEvent: registration.event._id,
    });

    res.status(200).json({
      success: true,
      message: `Registration status updated to ${status}.`,
      registration,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerForEvent,
  getMyRegistrations,
  getRegistrationById,
  updateRegistration,
  cancelRegistration,
  getEventRegistrations,
  updateRegistrationStatus,
};
