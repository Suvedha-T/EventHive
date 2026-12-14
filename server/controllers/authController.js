const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Department = require('../models/Department');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sanitizeUser = (userDoc) => {
  const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete obj.password;
  return obj;
};

/**
 * POST /api/auth/register
 * Public student registration only. Rejects admin/organizer self-assignment.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, registrationNumber, department, year, phone, role } = req.body;

    if (role && role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Public registration is restricted to students only.',
      });
    }

    const existingEmail = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An account with this college email already exists.',
      });
    }

    const normalizedRegNo = registrationNumber.toUpperCase().trim();
    const existingRegNo = await User.findOne({ registrationNumber: normalizedRegNo });
    if (existingRegNo) {
      return res.status(409).json({
        success: false,
        message: 'An account with this registration number already exists.',
      });
    }

    const deptDoc = await Department.findById(department);
    if (!deptDoc || !deptDoc.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Selected department is invalid or inactive.',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: 'student',
      registrationNumber: normalizedRegNo,
      department: deptDoc._id,
      year: Number(year),
      phone: phone ? phone.trim() : '',
    });

    const populatedUser = await User.findById(user._id).populate('department', 'name code isActive');
    const token = signToken(populatedUser);

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: sanitizeUser(populatedUser),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .populate('department', 'name code isActive');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact an administrator.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
};

/**
 * PUT /api/auth/profile
 * Update permitted profile details for logged-in user
 */
const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, bio, year, department, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (bio !== undefined) user.bio = bio.trim();

    if (user.role === 'student') {
      if (year !== undefined) {
        user.year = Number(year);
      }
      if (department !== undefined) {
        const deptDoc = await Department.findById(department);
        if (!deptDoc || !deptDoc.isActive) {
          return res.status(400).json({
            success: false,
            message: 'Selected department is invalid or inactive.',
          });
        }
        user.department = deptDoc._id;
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect.',
        });
      }
      user.password = newPassword;
    }

    await user.save();
    const updatedUser = await User.findById(user._id).populate('department', 'name code isActive');

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: sanitizeUser(updatedUser),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, getMe, updateProfile };
