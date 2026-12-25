const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: ['course', 'faculty', 'infrastructure', 'administration', 'other'],
      required: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['submitted', 'in_progress', 'reviewed'],
      default: 'submitted',
    },
  },
  { timestamps: true }
);

module.exports = require('../demo/context').tenant('Feedback', feedbackSchema);
