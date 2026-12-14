const mongoose = require('mongoose');

const REGISTRATION_STATUSES = [
  'Pending',
  'Approved',
  'Rejected',
  'Registered',
  'Cancelled',
  'Attended',
  'Waitlisted',
];

const teamMemberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team member name is required'],
      trim: true,
    },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    department: {
      type: String,
      trim: true,
      default: '',
    },
    year: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student ID is required'],
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
    registrationType: {
      type: String,
      enum: ['individual', 'team'],
      default: 'individual',
    },
    teamName: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Team name cannot exceed 100 characters'],
    },
    teamMembers: [teamMemberSchema],
    status: {
      type: String,
      enum: REGISTRATION_STATUSES,
      default: 'Registered',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active registrations for the same student and event
registrationSchema.index(
  { student: 1, event: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $ne: 'Cancelled' } },
  }
);
registrationSchema.index({ event: 1, status: 1 });
registrationSchema.index({ student: 1, registrationDate: -1 });

module.exports = mongoose.model('Registration', registrationSchema);
module.exports.REGISTRATION_STATUSES = REGISTRATION_STATUSES;
