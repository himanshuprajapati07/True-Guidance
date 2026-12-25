const express = require('express');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const Resource = require('../models/Resource');
const { requireAuth } = require('../middleware/auth');
const { facultyOrAlumniOrAdmin } = require('../middleware/roleCheck');
const { resourceUpload } = require('../middleware/upload');
const { uploadBufferToCloudinary } = require('../utils/cloudinaryUpload');
const cloudinary = require('../config/cloudinary');
const { escapeRegex } = require('../utils/regex');

const router = express.Router();

// Stream file (local disk or remote Cloudinary URL) with exact Content-Type and Content-Disposition
const streamFile = (fileUrl, res, originalMimeType, disposition, fileName) => {
  const cleanMimeType = originalMimeType || (fileName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
  const safeFileName = (fileName || 'download.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');

  const isLocal = fileUrl.startsWith('/uploads/') || fileUrl.startsWith('uploads/');

  if (isLocal) {
    const relativePath = fileUrl.replace(/^\//, '');
    const fullPath = path.join(__dirname, '..', relativePath);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ message: 'Resource file not found on server storage.' });
    }

    res.setHeader('Content-Type', cleanMimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName}"`);
    return fs.createReadStream(fullPath).pipe(res);
  }

  // Handle remote HTTPS/HTTP Cloudinary URL
  const requestRemote = (url) => {
    const reqClient = url.startsWith('https') ? https : http;
    reqClient
      .get(url, (remoteRes) => {
        if (remoteRes.statusCode >= 300 && remoteRes.statusCode < 400 && remoteRes.headers.location) {
          return requestRemote(remoteRes.headers.location);
        }

        if (remoteRes.statusCode >= 400) {
          console.error(`Remote file fetch failed with status ${remoteRes.statusCode} for URL: ${url}`);
          return res
            .status(remoteRes.statusCode)
            .json({ message: 'Resource file could not be retrieved from Cloudinary storage. Please re-upload.' });
        }

        res.setHeader('Content-Type', cleanMimeType);
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName}"`);
        remoteRes.pipe(res);
      })
      .on('error', (err) => {
        console.error('Remote stream error:', err);
        if (!res.headersSent) {
          res.status(500).json({ message: 'Failed to stream resource file', error: err.message });
        }
      });
  };

  requestRemote(fileUrl);
};

// GET /api/resources - List and search resources with pagination support
router.get('/', requireAuth, async (req, res) => {
  try {
    const { search, category, type, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = new RegExp(escapeRegex(category), 'i');
    }

    if (type && type !== 'All') {
      filter.type = type;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { title: rx },
        { description: rx },
        { category: rx },
        { subject: rx },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const [resources, totalCount] = await Promise.all([
      Resource.find(filter)
        .populate('uploadedBy', 'name email role department avatarUrl')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Resource.countDocuments(filter),
    ]);

    return res.json({
      resources,
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalCount,
        totalPages: Math.ceil(totalCount / limitNum) || 1,
      },
    });
  } catch (err) {
    console.error('Error fetching resources:', err);
    return res.status(500).json({ message: 'Failed to fetch resources', error: err.message });
  }
});

// GET /api/resources/:id/view - Stream resource inline in browser (PDF / Image Viewer)
router.get('/:id/view', requireAuth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    const mimeType = resource.mimeType || (resource.fileType === 'pdf' ? 'application/pdf' : 'image/jpeg');
    return streamFile(resource.fileUrl, res, mimeType, 'inline', resource.fileName);
  } catch (err) {
    console.error('View resource error:', err);
    return res.status(500).json({ message: 'Failed to view resource', error: err.message });
  }
});

// GET /api/resources/:id/download-file - Stream resource as attachment (Force Download)
router.get('/:id/download-file', requireAuth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    resource.downloadCount += 1;
    await resource.save();

    const mimeType = resource.mimeType || (resource.fileType === 'pdf' ? 'application/pdf' : 'image/jpeg');
    return streamFile(resource.fileUrl, res, mimeType, 'attachment', resource.fileName);
  } catch (err) {
    console.error('Download resource error:', err);
    return res.status(500).json({ message: 'Failed to download resource', error: err.message });
  }
});

// POST /api/resources/:id/download - Counter increment & URL returning endpoint
router.post('/:id/download', requireAuth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    resource.downloadCount += 1;
    await resource.save();

    return res.json({
      downloadUrl: `/api/resources/${resource._id}/download-file?token=${encodeURIComponent(req.query.token || '')}`,
      downloadCount: resource.downloadCount,
    });
  } catch (err) {
    console.error('Download counter error:', err);
    return res.status(500).json({ message: 'Failed to process download', error: err.message });
  }
});

// POST /api/resources/upload - Upload new resource (Faculty, Alumni, Admin ONLY)
router.post('/upload', requireAuth, facultyOrAlumniOrAdmin, (req, res, next) => {
  resourceUpload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Resource file upload error.' });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!['faculty', 'alumni', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Permission denied. Students are not allowed to upload resources.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Please select a valid PDF, JPG, JPEG, or PNG file to upload.' });
    }

    const { title, description, category, subject, type } = req.body;
    if (!title || !category) {
      return res.status(400).json({ message: 'Title and category are required.' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
    if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
      return res.status(400).json({ message: 'Invalid file extension. Only PDF, JPG, JPEG, and PNG files are allowed.' });
    }

    const baseName = path
      .basename(req.file.originalname, path.extname(req.file.originalname))
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 80) || 'file';
    const filename = `${Date.now()}-${baseName}.${ext}`;

    // IMPORTANT: PDFs must be uploaded as Cloudinary resource_type 'raw', never 'auto' or 'image'.
    // Passing 'auto' for a PDF makes Cloudinary classify it as an 'image' asset, and Cloudinary
    // blocks public delivery of PDFs stored as an image asset by default ("Restrict PDF and ZIP
    // files delivery" security setting) — this is exactly what produced the
    // "Failed to load PDF document" viewer error. It also doesn't match the Resource schema's
    // cloudinaryResourceType enum (['image','video','raw']), which could fail to save.
    const cloudinaryResourceType = ext === 'pdf' ? 'raw' : 'image';
    // Raw assets are served byte-for-byte as-is, so keeping the extension in the public_id
    // (matching the convention already used by scripts/migrateLocalResourcesToCloudinary.js)
    // keeps things consistent and easy to identify in the Cloudinary media library.
    const publicId =
      cloudinaryResourceType === 'raw' ? `${Date.now()}-${baseName}.${ext}` : `${Date.now()}-${baseName}`;

    let uploadResult;
    try {
      uploadResult = await uploadBufferToCloudinary(req.file.buffer, {
        resource_type: cloudinaryResourceType,
        folder: 'resources',
        public_id: publicId,
        filename,
      });
    } catch (cloudErr) {
      console.error('Cloudinary upload error:', cloudErr);
      return res.status(502).json({ message: 'Failed to upload resource file.', error: cloudErr.message });
    }

    const newResource = await Resource.create({
      title: title.trim(),
      description: (description || '').trim(),
      category: category.trim(),
      subject: (subject || '').trim(),
      type: type || 'document',
      fileType: ext,
      fileUrl: uploadResult.secure_url,
      cloudinaryPublicId: uploadResult.public_id,
      cloudinaryResourceType: uploadResult.resource_type || cloudinaryResourceType,
      fileName: req.file.originalname,
      fileSizeBytes: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: req.user._id,
      downloadCount: 0,
    });

    const populated = await Resource.findById(newResource._id).populate(
      'uploadedBy',
      'name email role department avatarUrl'
    );

    return res.status(201).json({
      message: 'Resource uploaded successfully.',
      resource: populated,
    });
  } catch (err) {
    console.error('Resource upload error:', err);
    return res.status(500).json({ message: 'Failed to upload resource', error: err.message });
  }
});

// DELETE /api/resources/:id - Delete resource
router.delete('/:id', requireAuth, facultyOrAlumniOrAdmin, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    if (resource.uploadedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Permission denied. Only uploader or admin can delete this.' });
    }

    if (resource.cloudinaryPublicId && !resource.fileUrl.startsWith('/uploads/')) {
      try {
        await cloudinary.uploader.destroy(resource.cloudinaryPublicId, {
          resource_type: resource.cloudinaryResourceType || 'raw',
        });
      } catch (cloudErr) {
        console.error('Cloudinary delete failed:', cloudErr);
      }
    }

    await Resource.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Resource deleted successfully.' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete resource', error: err.message });
  }
});

module.exports = router;