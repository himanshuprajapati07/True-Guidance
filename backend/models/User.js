const mongoose = require('mongoose');
const { COURSES } = require('../constants/academic');

const roleHistorySchema = new mongoose.Schema(
  {
    from: {
      type: String,
      enum: ['student', 'faculty', 'alumni', 'admin'],
      required: true,
    },
    to: {
      type: String,
      enum: ['student', 'faculty', 'alumni', 'admin'],
      required: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
    reason: {
      type: String,
      enum: ['auto_graduation', 'admin'],
      required: true,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ['student', 'faculty', 'alumni', 'admin'],
      default: 'student',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'active'],
      default: 'pending',
    },
    collegeIdCardUrl: {
      type: String,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    isOnline: {
      type: Boolean,
      default: false,
    },
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    // Mentorship specific fields
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    expertise: {
      type: [String],
      default: [],
    },
    yearsOfExperience: {
      type: Number,
      default: 0,
      min: 0,
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    availability: {
      type: String,
      enum: ['Available', 'Busy'],
      default: 'Available',
    },
    // Academic, Graduation & Professional fields
    course: {
      type: String,
      enum: COURSES,
    },
    graduationYear: {
      type: Number,
      min: 1990,
      max: new Date().getFullYear() + 7,
    },
    graduationMonth: {
      type: Number,
      min: 1,
      max: 12,
    },
    designation: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    company: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    linkedinUrl: {
      type: String,
      trim: true,
      default: '',
    },
    alumniSince: {
      type: Date,
    },
    roleHistory: {
      type: [roleHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1, graduationYear: 1, graduationMonth: 1 });
userSchema.index({ role: 1, status: 1, department: 1 });
userSchema.index({ role: 1, status: 1, graduationYear: -1 });

// Hide password hash when returning user object
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

module.exports = require('../demo/context').tenant('User', userSchema);
