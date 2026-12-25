const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const User = require('../models/User');

async function migrateUserStatus() {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/true_guidance';
    console.log(`Connecting to MongoDB at ${mongoUri}...`);
    await mongoose.connect(mongoUri);

    // Update any users where status is 'active' or missing to 'approved'
    const result = await User.updateMany(
      { $or: [{ status: 'active' }, { status: { $exists: false } }] },
      { $set: { status: 'approved' } }
    );

    console.log(`Migration successful. Updated ${result.modifiedCount} user accounts to status 'approved'.`);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

migrateUserStatus();
