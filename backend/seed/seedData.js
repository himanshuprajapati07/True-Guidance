const bcrypt = require('bcryptjs');
const User = require('../models/User');

const seedInitialData = async () => {
  try {
    const isProd = process.env.NODE_ENV === 'production';
    const adminEmail = process.env.ADMIN_EMAIL || '';
    const adminPassword = process.env.ADMIN_PASSWORD || '';

    if (!adminEmail || !adminPassword) {
      console.warn('Admin seeding skipped: ADMIN_EMAIL and ADMIN_PASSWORD must be set in production.');
      return;
    }

    const normalizedEmail = adminEmail.trim().toLowerCase();
    const existingAdmin = await User.findOne({ email: normalizedEmail });

    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(adminPassword, salt);

      await User.create({
        name: 'System Administrator',
        email: normalizedEmail,
        passwordHash,
        department: 'Administration',
        role: 'admin',
        status: 'approved',
        bio: 'GLS University Master Administrator',
      });

      console.log(`Master Admin account created for ${normalizedEmail}`);
    } else {
      // Do NOT reset passwordHash on existing admin
      if (existingAdmin.role !== 'admin' || existingAdmin.status !== 'approved') {
        existingAdmin.role = 'admin';
        existingAdmin.status = 'approved';
        await existingAdmin.save();
      }
    }
  } catch (err) {
    console.error('Error during admin seeding:', err);
  }
};

module.exports = { seedInitialData };
