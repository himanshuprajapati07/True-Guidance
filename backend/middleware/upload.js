const multer = require('multer');
const path = require('path');

const storage = multer.memoryStorage();

// Filter for College ID Cards (images only: jpg, jpeg, png)
const idCardFileFilter = (req, file, cb) => {
  const allowedExts = ['.jpg', '.jpeg', '.png'];
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];

  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExts.includes(ext) && allowedMimes.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Invalid ID Card file type. Only JPG, JPEG, and PNG images are allowed.'));
};

const idCardUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: idCardFileFilter,
});

// Filter for Resources (PDF and images only: pdf, jpg, jpeg, png)
const resourceFileFilter = (req, file, cb) => {
  const allowedExts = ['.pdf', '.jpg', '.jpeg', '.png'];
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];

  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExts.includes(ext) && allowedMimes.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(new Error('Invalid resource file type. Only PDF, JPG, JPEG, and PNG files are allowed.'));
};

const resourceUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: resourceFileFilter,
});

// Default upload instance for backward compatibility
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = upload;
module.exports.idCardUpload = idCardUpload;
module.exports.resourceUpload = resourceUpload;
