const mongoose = require('mongoose');

const EVENT_CATEGORIES = [
  'Technical',
  'Hackathon',
  'Workshop',
  'Symposium',
  'Paper Presentation',
  'Cultural',
  'Sports',
  'Seminar',
  'Other',
];

const EVENT_SCOPES = ['Intra-department', 'Inter-department', 'Sports', 'External'];

const EVENT_STATUSES = ['Pending', 'Approved', 'Rejected', 'Completed', 'Cancelled'];

const REGISTRATION_TYPES = ['individual', 'team', 'both', 'external'];

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [160, 'Event title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Conducting department is required'],
    },
    category: {
      type: String,
      required: [true, 'Event category is required'],
      enum: EVENT_CATEGORIES,
    },
    eventScope: {
      type: String,
      required: [true, 'Event scope is required'],
      enum: EVENT_SCOPES,
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
      trim: true,
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      trim: true,
    },
    registrationDeadline: {
      type: Date,
      required: [true, 'Registration deadline is required'],
    },
    venue: {
      type: String,
      required: [true, 'Venue is required'],
      trim: true,
      maxlength: [200, 'Venue cannot exceed 200 characters'],
    },
    eligibilityCriteria: {
      type: String,
      trim: true,
      default: 'Open to all eligible students',
      maxlength: [1000, 'Eligibility criteria cannot exceed 1000 characters'],
    },
    eligibleDepartments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Department',
      },
    ],
    eligibleYears: [
      {
        type: Number,
        min: 1,
        max: 5,
      },
    ],
    maxCapacity: {
      type: Number,
      required: [true, 'Maximum participant capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    registrationFee: {
      type: Number,
      default: 0,
      min: [0, 'Registration fee cannot be negative'],
    },
    posterUrl: {
      type: String,
      trim: true,
      default: '',
    },
    registrationType: {
      type: String,
      enum: REGISTRATION_TYPES,
      default: 'individual',
    },
    minTeamSize: {
      type: Number,
      default: 1,
      min: 1,
    },
    maxTeamSize: {
      type: Number,
      default: 4,
      min: 1,
    },
    externalRegistrationUrl: {
      type: String,
      trim: true,
      default: '',
    },
    registrationInstructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1500, 'Registration instructions cannot exceed 1500 characters'],
    },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: 'Pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    organizer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Organizer ID is required'],
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

eventSchema.virtual('availableSeats').get(function getAvailableSeats() {
  return Math.max(0, (this.maxCapacity || 0) - (this.registeredCount || 0));
});

eventSchema.index({ status: 1, isActive: 1, eventDate: 1 });
eventSchema.index({ department: 1, category: 1, eventScope: 1 });
eventSchema.index({ organizer: 1, status: 1 });
eventSchema.index({ title: 'text', description: 'text', venue: 'text', eligibilityCriteria: 'text' });

module.exports = mongoose.model('Event', eventSchema);
module.exports.EVENT_CATEGORIES = EVENT_CATEGORIES;
module.exports.EVENT_SCOPES = EVENT_SCOPES;
module.exports.EVENT_STATUSES = EVENT_STATUSES;
module.exports.REGISTRATION_TYPES = REGISTRATION_TYPES;
