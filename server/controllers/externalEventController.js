const ExternalEvent = require('../models/ExternalEvent');
const User = require('../models/User');
const { createNotification, createBulkNotifications } = require('../utils/notificationHelper');
const { escapeRegex } = require('../utils/regexHelper');

/**
 * POST /api/external-events (Admin or Organizer submits external event)
 */
const createExternalEvent = async (req, res, next) => {
  try {
    const {
      organizationName,
      eventName,
      location,
      eventDate,
      description,
      category = 'Other',
      externalRegistrationUrl,
      registrationDeadline,
      registrationInstructions,
      registrationMode = 'interest_and_external',
    } = req.body;

    const eventDateObj = new Date(eventDate);
    const deadlineObj = new Date(registrationDeadline);
    if (deadlineObj > eventDateObj) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline cannot be after the event date.',
      });
    }

    const approvalStatus = req.user.role === 'admin' ? 'Approved' : 'Pending';

    const externalEvent = await ExternalEvent.create({
      organizationName: organizationName.trim(),
      eventName: eventName.trim(),
      location: location.trim(),
      eventDate: eventDateObj,
      description: description.trim(),
      category,
      externalRegistrationUrl: externalRegistrationUrl.trim(),
      registrationDeadline: deadlineObj,
      registrationInstructions: registrationInstructions
        ? registrationInstructions.trim()
        : undefined,
      registrationMode,
      submittedBy: req.user._id,
      approvalStatus,
    });

    if (approvalStatus === 'Pending') {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      await createBulkNotifications(
        admins.map((a) => ({
          user: a._id,
          message: `New external event "${externalEvent.eventName}" by ${externalEvent.organizationName} submitted for approval.`,
          type: 'event_submitted',
          relatedExternalEvent: externalEvent._id,
        }))
      );
    }

    const populated = await ExternalEvent.findById(externalEvent._id).populate(
      'submittedBy',
      'name email role'
    );

    res.status(201).json({
      success: true,
      message:
        approvalStatus === 'Approved'
          ? 'External event published.'
          : 'External event submitted for admin approval.',
      externalEvent: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/external-events
 */
const getExternalEvents = async (req, res, next) => {
  try {
    const { approvalStatus, search, category } = req.query;
    const query = { isActive: true };

    if (req.user?.role !== 'admin') {
      query.approvalStatus = 'Approved';
    } else if (approvalStatus) {
      query.approvalStatus = approvalStatus;
    }

    if (category) query.category = category;
    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { eventName: pattern },
        { organizationName: pattern },
        { location: pattern },
        { description: pattern },
      ];
    }

    const externalEvents = await ExternalEvent.find(query)
      .populate('submittedBy', 'name email role')
      .sort({ eventDate: 1 });

    res.status(200).json({
      success: true,
      count: externalEvents.length,
      externalEvents,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/external-events/:id/approve (Admin)
 */
const approveExternalEvent = async (req, res, next) => {
  try {
    const externalEvent = await ExternalEvent.findById(req.params.id);
    if (!externalEvent) {
      return res.status(404).json({ success: false, message: 'External event not found.' });
    }

    externalEvent.approvalStatus = 'Approved';
    externalEvent.rejectionReason = '';
    await externalEvent.save();

    await createNotification({
      user: externalEvent.submittedBy,
      message: `External event "${externalEvent.eventName}" has been approved and is visible to students.`,
      type: 'event_approved',
      relatedExternalEvent: externalEvent._id,
    });

    res.status(200).json({
      success: true,
      message: 'External event approved.',
      externalEvent,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/external-events/:id/reject (Admin)
 */
const rejectExternalEvent = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required.',
      });
    }

    const externalEvent = await ExternalEvent.findById(req.params.id);
    if (!externalEvent) {
      return res.status(404).json({ success: false, message: 'External event not found.' });
    }

    externalEvent.approvalStatus = 'Rejected';
    externalEvent.rejectionReason = reason.trim();
    await externalEvent.save();

    await createNotification({
      user: externalEvent.submittedBy,
      message: `External event "${externalEvent.eventName}" was rejected. Reason: ${externalEvent.rejectionReason}`,
      type: 'event_rejected',
      relatedExternalEvent: externalEvent._id,
    });

    res.status(200).json({
      success: true,
      message: 'External event rejected.',
      externalEvent,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/external-events/:id/interest (Student registers interest via EventHive)
 */
const toggleExternalInterest = async (req, res, next) => {
  try {
    const externalEvent = await ExternalEvent.findById(req.params.id);
    if (!externalEvent || !externalEvent.isActive || externalEvent.approvalStatus !== 'Approved') {
      return res.status(404).json({
        success: false,
        message: 'Approved external event not found.',
      });
    }

    const existingIndex = externalEvent.interestedStudents.findIndex(
      (entry) => String(entry.student) === String(req.user._id)
    );

    let interested = false;
    if (existingIndex >= 0) {
      externalEvent.interestedStudents.splice(existingIndex, 1);
      interested = false;
    } else {
      externalEvent.interestedStudents.push({
        student: req.user._id,
        note: req.body.note ? String(req.body.note).trim() : '',
      });
      interested = true;
      await createNotification({
        user: req.user._id,
        message: `You marked interest in external event "${externalEvent.eventName}" (${externalEvent.organizationName}). Complete registration via their official portal if required.`,
        type: 'registration_success',
        relatedExternalEvent: externalEvent._id,
      });
    }

    await externalEvent.save();

    res.status(200).json({
      success: true,
      interested,
      interestCount: externalEvent.interestedStudents.length,
      message: interested
        ? 'Interest recorded on EventHive.'
        : 'Interest removed.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/external-events/:id (Admin)
 */
const deleteExternalEvent = async (req, res, next) => {
  try {
    const externalEvent = await ExternalEvent.findByIdAndDelete(req.params.id);
    if (!externalEvent) {
      return res.status(404).json({ success: false, message: 'External event not found.' });
    }
    res.status(200).json({
      success: true,
      message: 'External event deleted.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createExternalEvent,
  getExternalEvents,
  approveExternalEvent,
  rejectExternalEvent,
  toggleExternalInterest,
  deleteExternalEvent,
};
