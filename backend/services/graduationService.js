const User = require('../models/User');
const Notification = require('../models/Notification');
const { APPROVED_STATUSES } = require('../utils/userStatus');

const runGraduationSweep = async ({ dryRun = false, now = new Date() } = {}) => {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1; // 1-12

  const eligibleFilter = {
    role: 'student',
    status: { $in: APPROVED_STATUSES },
    graduationYear: { $exists: true, $ne: null },
    graduationMonth: { $exists: true, $ne: null },
    $or: [
      { graduationYear: { $lt: currentYear } },
      { graduationYear: currentYear, graduationMonth: { $lt: currentMonth } },
    ],
  };

  const candidates = await User.find(eligibleFilter).select(
    '_id name email department course graduationYear graduationMonth'
  );

  if (dryRun) {
    return {
      dryRun: true,
      converted: candidates.length,
      ids: candidates.map((c) => c._id.toString()),
      candidates,
    };
  }

  let converted = 0;
  const ids = [];

  for (const candidate of candidates) {
    const updated = await User.findOneAndUpdate(
      { _id: candidate._id, role: 'student' },
      {
        $set: {
          role: 'alumni',
          alumniSince: now,
        },
        $push: {
          roleHistory: {
            from: 'student',
            to: 'alumni',
            at: now,
            reason: 'auto_graduation',
          },
        },
      },
      { new: true }
    );

    if (updated) {
      converted += 1;
      ids.push(updated._id.toString());

      try {
        await Notification.create({
          user: updated._id,
          type: 'role_change',
          message:
            'Congratulations on graduating! You are now an Alumni. Please add your designation and company.',
          link: '/profile',
        });
      } catch (notifErr) {
        console.warn('Failed to create graduation notification:', notifErr.message);
      }
    }
  }

  return {
    dryRun: false,
    converted,
    ids,
  };
};

module.exports = { runGraduationSweep };
