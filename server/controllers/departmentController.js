const Department = require('../models/Department');
const User = require('../models/User');
const Event = require('../models/Event');

/**
 * POST /api/departments (Admin)
 */
const createDepartment = async (req, res, next) => {
  try {
    const { name, code, description, assignedOrganizers = [], isActive = true } = req.body;

    const existing = await Department.findOne({
      $or: [{ name: name.trim() }, { code: code.toUpperCase().trim() }],
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A department with this name or code already exists.',
      });
    }

    let validOrganizers = [];
    if (Array.isArray(assignedOrganizers) && assignedOrganizers.length > 0) {
      const organizers = await User.find({
        _id: { $in: assignedOrganizers },
        role: 'organizer',
      });
      if (organizers.length !== assignedOrganizers.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more selected users are not valid organizer accounts.',
        });
      }
      validOrganizers = organizers.map((o) => o._id);
    }

    const department = await Department.create({
      name: name.trim(),
      code: code.toUpperCase().trim(),
      description: description ? description.trim() : '',
      assignedOrganizers: validOrganizers,
      isActive: Boolean(isActive),
    });

    if (validOrganizers.length > 0) {
      await User.updateMany(
        { _id: { $in: validOrganizers } },
        { $set: { department: department._id } }
      );
    }

    const populated = await Department.findById(department._id).populate(
      'assignedOrganizers',
      'name email isActive'
    );

    res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      department: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/departments
 */
const getDepartments = async (req, res, next) => {
  try {
    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === 'admin';

    const filter = includeInactive ? {} : { isActive: true };
    const departments = await Department.find(filter)
      .populate('assignedOrganizers', 'name email isActive')
      .sort({ name: 1 })
      .lean();

    const eventCounts = await Event.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(eventCounts.map((item) => [String(item._id), item.count]));

    const enriched = departments.map((dept) => ({
      ...dept,
      eventCount: countMap.get(String(dept._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      count: enriched.length,
      departments: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/departments/:id
 */
const getDepartmentById = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id).populate(
      'assignedOrganizers',
      'name email phone isActive'
    );
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
      });
    }

    const eventCount = await Event.countDocuments({ department: department._id, isActive: true });

    res.status(200).json({
      success: true,
      department: {
        ...department.toObject(),
        eventCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/departments/:id (Admin)
 */
const updateDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
      });
    }

    const { name, code, description, isActive, assignedOrganizers } = req.body;

    if (name !== undefined) department.name = name.trim();
    if (code !== undefined) department.code = code.toUpperCase().trim();
    if (description !== undefined) department.description = description.trim();
    if (isActive !== undefined) department.isActive = Boolean(isActive);

    if (Array.isArray(assignedOrganizers)) {
      const organizers = await User.find({
        _id: { $in: assignedOrganizers },
        role: 'organizer',
      });
      if (organizers.length !== assignedOrganizers.length) {
        return res.status(400).json({
          success: false,
          message: 'One or more selected users are not valid organizer accounts.',
        });
      }

      const previousIds = department.assignedOrganizers.map((id) => String(id));
      const newIds = organizers.map((o) => String(o._id));

      const removedIds = previousIds.filter((id) => !newIds.includes(id));
      if (removedIds.length > 0) {
        await User.updateMany(
          { _id: { $in: removedIds }, department: department._id },
          { $set: { department: null } }
        );
      }

      if (newIds.length > 0) {
        await User.updateMany(
          { _id: { $in: newIds } },
          { $set: { department: department._id } }
        );
      }

      department.assignedOrganizers = newIds;
    }

    await department.save();

    const populated = await Department.findById(department._id).populate(
      'assignedOrganizers',
      'name email isActive'
    );

    res.status(200).json({
      success: true,
      message: 'Department updated successfully.',
      department: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/departments/:id (Admin)
 * Prevents deletion if events or users depend on this department; recommends deactivation.
 */
const deleteDepartment = async (req, res, next) => {
  try {
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({
        success: false,
        message: 'Department not found.',
      });
    }

    const [linkedEventsCount, linkedUsersCount] = await Promise.all([
      Event.countDocuments({
        $or: [{ department: department._id }, { eligibleDepartments: department._id }],
      }),
      User.countDocuments({ department: department._id }),
    ]);

    if (linkedEventsCount > 0 || linkedUsersCount > 0) {
      if (req.query.deactivate === 'true') {
        department.isActive = false;
        await department.save();
        return res.status(200).json({
          success: true,
          deactivated: true,
          message: 'Department has existing records and was deactivated instead of deleted.',
          department,
        });
      }
      return res.status(409).json({
        success: false,
        message: `Cannot delete department because ${linkedEventsCount} event(s) and ${linkedUsersCount} user(s) reference it. Please deactivate the department instead.`,
      });
    }

    await department.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Department deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/departments/:id/organizers (Admin)
 * Assign or remove an organizer from a department
 */
const manageDepartmentOrganizer = async (req, res, next) => {
  try {
    const { organizerId, action } = req.body;
    const department = await Department.findById(req.params.id);
    if (!department) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const organizer = await User.findById(organizerId);
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(400).json({
        success: false,
        message: 'Valid organizer user is required.',
      });
    }

    if (action === 'remove') {
      department.assignedOrganizers = department.assignedOrganizers.filter(
        (id) => String(id) !== String(organizerId)
      );
      if (String(organizer.department) === String(department._id)) {
        organizer.department = null;
        await organizer.save();
      }
    } else {
      const exists = department.assignedOrganizers.some(
        (id) => String(id) === String(organizerId)
      );
      if (!exists) {
        department.assignedOrganizers.push(organizer._id);
      }
      organizer.department = department._id;
      await organizer.save();
    }

    await department.save();
    const populated = await Department.findById(department._id).populate(
      'assignedOrganizers',
      'name email isActive'
    );

    res.status(200).json({
      success: true,
      message:
        action === 'remove'
          ? 'Organizer removed from department.'
          : 'Organizer assigned to department.',
      department: populated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
  deleteDepartment,
  manageDepartmentOrganizer,
};
