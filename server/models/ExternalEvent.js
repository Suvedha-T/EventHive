const mongoose = require('mongoose');
const { EVENT_CATEGORIES } = require('./Event');

const externalEventSchema = new mongoose.Schema(
  {
    organizationName: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: [150, 'Organization name cannot exceed 150 characters'],
    },
    eventName: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      maxlength: [160, 'Event name cannot exceed 160 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    category: {
      type: String,
      enum: EVENT_CATEGORIES,
      default: 'Other',
    },
    externalRegistrationUrl: {
      type: String,
      required: [true, 'External registration URL is required'],
      trim: true,
    },
    registrationDeadline: {
      type: Date,
      required: [true, 'Registration deadline is required'],
    },
    registrationInstructions: {
      type: String,
      trim: true,
      default: 'Register via the official external portal and optionally mark your interest here to track the event.',
    },
    registrationMode: {
      type: String,
      enum: ['external_only', 'interest_and_external'],
      default: 'interest_and_external',
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Submitter ID is required'],
    },
    approvalStatus: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    interestedStudents: [
      {
        student: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        note: {
          type: String,
          trim: true,
          default: '',
        },
        markedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

externalEventSchema.index({ approvalStatus: 1, isActive: 1, eventDate: 1 });

module.exports = mongoose.model('ExternalEvent', externalEventSchema);
