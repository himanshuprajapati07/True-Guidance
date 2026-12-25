const fs = require('fs');
const path = require('path');
const streamifier = require('streamifier');
const cloudinary = require('../config/cloudinary');

const isCloudinaryConfigured = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return (
    cloudName &&
    apiKey &&
    apiSecret &&
    apiKey !== 'dummy' &&
    apiKey !== 'YOUR_API_KEY' &&
    cloudName !== 'YOUR_CLOUD_NAME' &&
    cloudName !== 'txcdgpxj_dummy'
  );
};

/**
 * Uploads a buffer to Cloudinary if credentials are configured.
 * Otherwise, safely saves the file locally in backend/uploads directory as a fallback.
 * @param {Buffer} buffer - File buffer from Multer memoryStorage
 * @param {Object} options - Upload options (e.g. { folder, resource_type, public_id, filename })
 * @returns {Promise<Object>} Object containing secure_url, public_id, resource_type
 */
const uploadBufferToCloudinary = async (buffer, options = {}) => {
  const folder = (options.folder || 'misc').replace(/^true_guidance\//, '').replace(/^\/+/, '');
  const ext = options.filename ? path.extname(options.filename) : '.jpg';
  const fileName = options.filename || `${Date.now()}-upload${ext}`;

  // Try real Cloudinary upload if configured
  if (isCloudinaryConfigured()) {
    try {
      const cloudinaryOptions = {
        folder: `true_guidance/${folder}`,
        public_id: options.public_id || `${Date.now()}-file`,
        resource_type: options.resource_type || 'auto',
      };

      const result = await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(cloudinaryOptions, (error, res) => {
          if (error) return reject(error);
          resolve(res);
        });
        streamifier.createReadStream(buffer).pipe(uploadStream);
      });

      return {
        secure_url: result.secure_url,
        public_id: result.public_id,
        resource_type: result.resource_type || options.resource_type || 'image',
      };
    } catch (cloudErr) {
      console.warn('Cloudinary upload failed, falling back to local storage:', cloudErr.message);
    }
  }

  // Fallback: Save buffer locally under backend/uploads/<folder>/
  try {
    const uploadDir = path.join(__dirname, '../uploads', folder);
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filePath = path.join(uploadDir, fileName);
    fs.writeFileSync(filePath, buffer);

    const localUrl = `/uploads/${folder}/${fileName}`;
    return {
      secure_url: localUrl,
      public_id: `${folder}/${fileName}`,
      resource_type: options.resource_type || 'image',
    };
  } catch (localErr) {
    console.error('Failed to save file locally as fallback:', localErr);
    throw new Error('File storage failed on both Cloudinary and local disk.');
  }
};

module.exports = {
  uploadBufferToCloudinary,
  isCloudinaryConfigured,
};
