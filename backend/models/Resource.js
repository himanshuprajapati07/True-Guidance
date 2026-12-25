const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    subject: {
      type: String,
      default: '',
      trim: true,
    },
    type: {
      type: String,
      enum: ['note', 'video', 'document', 'research_paper', 'other'],
      default: 'document',
    },
    fileUrl: {
      type: String,
      required: true,
    },
    // Cloudinary asset id, needed to delete/manage the file later
    cloudinaryPublicId: {
      type: String,
      default: '',
    },
    // Cloudinary treats images, videos, and everything else ('raw': pdf/docx/pptx/zip/etc.)
    // as different resource types — required to build correct delivery/destroy calls
    cloudinaryResourceType: {
      type: String,
      enum: ['image', 'video', 'raw'],
      default: 'raw',
    },
    fileName: {
      type: String,
      required: true,
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      default: '',
    },
    fileType: {
      type: String,
      enum: ['pdf', 'jpg', 'jpeg', 'png'],
      default: 'pdf',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    downloadCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

resourceSchema.index({ title: 'text', description: 'text', category: 'text', subject: 'text' });

module.exports = require('../demo/context').tenant('Resource', resourceSchema);
