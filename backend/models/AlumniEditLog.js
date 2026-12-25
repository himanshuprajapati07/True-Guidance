const mongoose = require('mongoose');

const changeEntrySchema = new mongoose.Schema(
  {
    field: {
      type: String,
      required: true,
    },
    from: {
      type: mongoose.Schema.Types.Mixed,
      default: '',
    },
    to: {
      type: mongoose.Schema.Types.Mixed,
      default: '',
    },
  },
  { _id: false }
);

const alumniEditLogSchema = new mongoose.Schema(
  {
    alumni: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changes: {
      type: [changeEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

alumniEditLogSchema.index({ alumni: 1, createdAt: -1 });

module.exports = require('../demo/context').tenant('AlumniEditLog', alumniEditLogSchema);
