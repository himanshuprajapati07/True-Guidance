/**
 * One-off migration: uploads any Resource docs that still point at the old local
 * `backend/uploads/<file>` path to Cloudinary, then updates the Mongo record with
 * the new fileUrl/cloudinaryPublicId/cloudinaryResourceType fields.
 *
 * Safe to re-run: it only touches resources that don't already have a cloudinaryPublicId.
 *
 * Usage:
 *   cd backend
 *   node scripts/migrateLocalResourcesToCloudinary.js
 */
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const cloudinary = require('../config/cloudinary');
const Resource = require('../models/Resource');

const getCloudinaryResourceType = (mimeType = '') => {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  return 'raw';
};

const uploadBufferToCloudinary = (buffer, options) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    uploadStream.end(buffer);
  });

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB.');

  const legacyResources = await Resource.find({
    $or: [{ cloudinaryPublicId: { $exists: false } }, { cloudinaryPublicId: '' }],
  });

  console.log(`Found ${legacyResources.length} local resource(s) to migrate.`);

  let migrated = 0;
  let skipped = 0;

  for (const resource of legacyResources) {
    const diskFilename = path.basename(resource.fileUrl || '');
    const filePath = path.join(__dirname, '..', 'uploads', diskFilename);

    if (!diskFilename || !fs.existsSync(filePath)) {
      console.warn(`  ! Skipping "${resource.title}" (${resource._id}) — local file not found: ${filePath}`);
      skipped += 1;
      continue;
    }

    try {
      const buffer = fs.readFileSync(filePath);
      const cloudinaryResourceType = getCloudinaryResourceType(resource.mimeType);
      const ext = path.extname(resource.fileName || diskFilename);
      const baseName = path
        .basename(resource.fileName || diskFilename, ext)
        .replace(/[^a-zA-Z0-9-_]/g, '_')
        .slice(0, 80) || 'file';
      const publicId = `${Date.now()}-${baseName}${cloudinaryResourceType === 'raw' ? ext : ''}`;

      const uploadResult = await uploadBufferToCloudinary(buffer, {
        resource_type: cloudinaryResourceType,
        folder: 'true_guidance/resources',
        public_id: publicId,
      });

      resource.fileUrl = uploadResult.secure_url;
      resource.cloudinaryPublicId = uploadResult.public_id;
      resource.cloudinaryResourceType = cloudinaryResourceType;
      await resource.save();

      console.log(`  ✓ Migrated "${resource.title}" (${resource._id})`);
      migrated += 1;
    } catch (err) {
      console.error(`  ! Failed to migrate "${resource.title}" (${resource._id}):`, err.message);
      skipped += 1;
    }
  }

  console.log(`\nDone. Migrated: ${migrated}, skipped: ${skipped}.`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
