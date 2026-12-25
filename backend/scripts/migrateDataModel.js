const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const Connection = require('../models/Connection');
const MentorshipRequest = require('../models/MentorshipRequest');
const Project = require('../models/Project');
const Resource = require('../models/Resource');
const Feedback = require('../models/Feedback');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const AlumniEditLog = require('../models/AlumniEditLog');
const { DEPARTMENTS, normalizeDepartment } = require('../constants/academic');

const ALL_MODELS = [
  User,
  Connection,
  MentorshipRequest,
  Project,
  Resource,
  Feedback,
  Message,
  Notification,
  AlumniEditLog,
];

const statusRank = (status) => {
  if (status === 'accepted') return 3;
  if (status === 'pending') return 2;
  return 1;
};

const pickKeeperAndDupes = (docs) => {
  const sorted = [...docs].sort((a, b) => {
    const rankDiff = statusRank(b.status) - statusRank(a.status);
    if (rankDiff !== 0) return rankDiff;
    const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tA - tB; // oldest first
  });
  return {
    keep: sorted[0],
    removeIds: sorted.slice(1).map((d) => d._id),
  };
};

const runMigration = async ({ apply = false } = {}) => {
  const summary = {
    mode: apply ? 'APPLY' : 'DRY-RUN',
    activeToApproved: 0,
    ratingUnset: 0,
    studentExpUnset: 0,
    departmentsNormalized: 0,
    unmatchedDepartments: [],
    duplicateConnectionsRemoved: 0,
    duplicateMentorshipsRemoved: 0,
    studentsMissingGraduation: 0,
    indexesSynced: 0,
  };

  // 1. status 'active' -> 'approved'
  const activeCount = await User.countDocuments({ status: 'active' });
  summary.activeToApproved = activeCount;
  if (apply && activeCount > 0) {
    await User.updateMany({ status: 'active' }, { $set: { status: 'approved' } });
  }

  // 2. unset rating for all users
  const ratingCount = await User.countDocuments({ rating: { $exists: true } });
  summary.ratingUnset = ratingCount;
  if (apply && ratingCount > 0) {
    await User.updateMany({ rating: { $exists: true } }, { $unset: { rating: '' } });
  }

  // 3. unset yearsOfExperience for students
  const studentExpCount = await User.countDocuments({
    role: 'student',
    yearsOfExperience: { $exists: true },
  });
  summary.studentExpUnset = studentExpCount;
  if (apply && studentExpCount > 0) {
    await User.updateMany(
      { role: 'student', yearsOfExperience: { $exists: true } },
      { $unset: { yearsOfExperience: '' } }
    );
  }

  // 4. normalize department values (case-insensitive) & list unmatched
  const nonAdminUsers = await User.find({ role: { $ne: 'admin' } }).select('_id email department');
  for (const u of nonAdminUsers) {
    const canonical = normalizeDepartment(u.department);
    if (!canonical) {
      summary.unmatchedDepartments.push({
        userId: u._id.toString(),
        email: u.email,
        department: u.department,
      });
    } else if (u.department !== canonical) {
      summary.departmentsNormalized += 1;
      if (apply) {
        await User.updateOne({ _id: u._id }, { $set: { department: canonical } });
      }
    }
  }

  // 5a. duplicate Connections (requester, recipient) - keep accepted, else oldest
  const allConnections = await Connection.find({}).select('_id requester recipient status createdAt').lean();
  const connGroups = new Map();
  for (const c of allConnections) {
    const key = `${c.requester.toString()}_${c.recipient.toString()}`;
    if (!connGroups.has(key)) connGroups.set(key, []);
    connGroups.get(key).push(c);
  }
  const connIdsToDelete = [];
  for (const docs of connGroups.values()) {
    if (docs.length > 1) {
      const { removeIds } = pickKeeperAndDupes(docs);
      connIdsToDelete.push(...removeIds);
    }
  }
  summary.duplicateConnectionsRemoved = connIdsToDelete.length;
  if (apply && connIdsToDelete.length > 0) {
    await Connection.deleteMany({ _id: { $in: connIdsToDelete } });
  }

  // 5b. duplicate MentorshipRequests (student, mentor) - keep accepted, else oldest
  const allMentorships = await MentorshipRequest.find({}).select('_id student mentor status createdAt').lean();
  const mentorGroups = new Map();
  for (const m of allMentorships) {
    const key = `${m.student.toString()}_${m.mentor.toString()}`;
    if (!mentorGroups.has(key)) mentorGroups.set(key, []);
    mentorGroups.get(key).push(m);
  }
  const mentorIdsToDelete = [];
  for (const docs of mentorGroups.values()) {
    if (docs.length > 1) {
      const { removeIds } = pickKeeperAndDupes(docs);
      mentorIdsToDelete.push(...removeIds);
    }
  }
  summary.duplicateMentorshipsRemoved = mentorIdsToDelete.length;
  if (apply && mentorIdsToDelete.length > 0) {
    await MentorshipRequest.deleteMany({ _id: { $in: mentorIdsToDelete } });
  }

  // 6. count students lacking graduation data
  summary.studentsMissingGraduation = await User.countDocuments({
    role: 'student',
    $or: [
      { graduationYear: { $exists: false } },
      { graduationYear: null },
      { graduationMonth: { $exists: false } },
      { graduationMonth: null },
    ],
  });

  // 7. syncIndexes() for all models
  if (apply) {
    for (const Model of ALL_MODELS) {
      await Model.syncIndexes();
      summary.indexesSynced += 1;
    }
  }

  return summary;
};

const main = async () => {
  const apply = process.argv.includes('--apply');
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/true_guidance';

  console.log(`\nTrue Guidance Data Model Migration (${apply ? 'APPLY MODE' : 'DRY-RUN MODE'})`);
  console.log(`Connecting to ${mongoUri}...`);
  await mongoose.connect(mongoUri);

  try {
    const summary = await runMigration({ apply });

    console.log('\n=== Migration Summary ===');
    console.table([
      { Step: 'Mode', Count: summary.mode },
      { Step: "Status 'active' -> 'approved'", Count: summary.activeToApproved },
      { Step: 'Users rating unset', Count: summary.ratingUnset },
      { Step: 'Students yearsOfExperience unset', Count: summary.studentExpUnset },
      { Step: 'Departments normalized', Count: summary.departmentsNormalized },
      { Step: 'Unmatched departments', Count: summary.unmatchedDepartments.length },
      { Step: 'Duplicate Connections removed', Count: summary.duplicateConnectionsRemoved },
      { Step: 'Duplicate Mentorships removed', Count: summary.duplicateMentorshipsRemoved },
      { Step: 'Students missing graduation data', Count: summary.studentsMissingGraduation },
      { Step: 'Models syncIndexes() executed', Count: summary.indexesSynced },
    ]);

    if (summary.unmatchedDepartments.length > 0) {
      console.log('\nUnmatched non-admin departments (allowed:', DEPARTMENTS.join(', '), '):');
      console.table(summary.unmatchedDepartments);
    }

    if (!apply) {
      console.log('\nDry-run complete. Re-run with --apply to commit these changes.');
    } else {
      console.log('\nMigration applied successfully.');
    }
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}

module.exports = { runMigration };
