const User = require('../models/User');
const Department = require('../models/Department');
const { escapeRegex } = require('../utils/regexHelper');

/**
 * GET /api/users (Admin)
 */
const getUsers = async (req, res, next) => {
  try {
    const { role, department, search, isActive, page = 1, limit = 25 } = req.query;
    const query = {};

    if (role) query.role = role;
    if (department) query.department = department;
    if (isActive !== undefined) query.isActive = isActive === 'true';

    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { name: pattern },
        { email: pattern },
        { registrationNumber: pattern },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(query)
        .populate('department', 'name code')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      users,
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
 * POST /api/users (Admin creates organizer/admin/student account)
 */
const createUserByAdmin = async (req, res, next) => {
  try {
    const { name, email, password, role, department, registrationNumber, year, phone } = req.body;

    const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered.',
      });
    }

    let deptDoc = null;
    if (department) {
      deptDoc = await Department.findById(department);
      if (!deptDoc) {
        return res.status(400).json({
          success: false,
          message: 'Invalid department specified.',
        });
      }
    }

    if (role === 'organizer' && !deptDoc) {
      return res.status(400).json({
        success: false,
        message: 'Department assignment is required for organizer accounts.',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role,
      department: deptDoc ? deptDoc._id : null,
      registrationNumber: registrationNumber ? registrationNumber.toUpperCase().trim() : undefined,
      year: year ? Number(year) : null,
      phone: phone ? phone.trim() : '',
    });

    if (role === 'organizer' && deptDoc) {
      await Department.updateOne(
        { _id: deptDoc._id },
        { $addToSet: { assignedOrganizers: user._id } }
      );
    }

    const populated = await User.findById(user._id).populate('department', 'name code');

    res.status(201).json({
      success: true,
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created successfully.`,
      user: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/users/:id (Admin updates role, department, or active status)
 */
const updateUserByAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { name, role, department, isActive, year } = req.body;
    const prevDept = user.department ? String(user.department) : null;

    if (name !== undefined) user.name = name.trim();
    if (isActive !== undefined) {
      if (String(user._id) === String(req.user._id) && isActive === false) {
        return res.status(400).json({
          success: false,
          message: 'You cannot deactivate your own admin account.',
        });
      }
      user.isActive = Boolean(isActive);
    }
    if (role !== undefined) user.role = role;
    if (year !== undefined) user.year = year ? Number(year) : null;

    if (department !== undefined) {
      user.department = department || null;
    }

    await user.save();

    // Keep Department.assignedOrganizers synchronized
    if (prevDept && prevDept !== String(user.department)) {
      await Department.updateOne(
        { _id: prevDept },
        { $pull: { assignedOrganizers: user._id } }
      );
    }
    if (user.role === 'organizer' && user.department) {
      await Department.updateOne(
        { _id: user.department },
        { $addToSet: { assignedOrganizers: user._id } }
      );
    } else if (user.role !== 'organizer' && user.department) {
      await Department.updateOne(
        { _id: user.department },
        { $pull: { assignedOrganizers: user._id } }
      );
    }

    const populated = await User.findById(user._id).populate('department', 'name code');

    res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      user: populated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  createUserByAdmin,
  updateUserByAdmin,
};
