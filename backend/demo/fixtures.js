const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const pick = (a, i) => a[i % a.length];
const ago = (i) => new Date(Date.now() - ((i * 37) % 180) * 864e5);
const F = ['Aarav','Diya','Kabir','Isha','Vivaan','Meera','Arjun','Riya','Neel','Tara','Dev','Anaya','Yash','Kiara','Om'];
const L = ['Sharma','Mehta','Patel','Shah','Joshi','Desai','Trivedi','Nair','Rao','Iyer','Bhatt','Vyas','Kapoor','Dave','Modi'];
const TOPICS = ['Attendance Analytics','Campus Marketplace','Crop Disease Detection','Library Tracker','Placement Portal','Smart Timetable'];

async function seed(db) {
  const M = db.models;
  const passwordHash = crypto.randomBytes(30).toString('hex'); // not a valid hash: no password login
  const user = (role, i, extra = {}) => ({
    name: `${pick(F, i)} ${pick(L, i + Math.floor(i / 15))}`, email: `${role}${i}@demo.invalid`, passwordHash, role,
    status: 'approved', department: 'Computer Applications', course: role === 'student' || role === 'alumni' ? 'MCA' : undefined,
    createdAt: ago(i), ...extra,
  });
  const many = (role, n, extra) => Array.from({ length: n }, (_, i) => user(role, i + 1, extra?.(i)));
  const me = await M.User.insertMany([
    user('student', 0, { name: 'Aarav Sharma', expertise: ['React.js','Python','SQL','JavaScript'], graduationYear: new Date().getFullYear() + 1, graduationMonth: 6 }),
    user('faculty', 0, { name: 'Dr. Priya Mehta', expertise: ['Artificial Intelligence','Machine Learning','Data Science'] }),
    user('alumni', 0, { name: 'Rohan Patel', graduationYear: 2023, graduationMonth: 6, designation: 'Software Engineer', company: 'Demo Technology Solutions' }),
    user('admin', 0, { name: 'Demo Admin' }),
  ]);
  const [student, faculty, alumni] = me;
  const students = await M.User.insertMany(many('student', 149, () => ({ graduationYear: new Date().getFullYear() + 1, graduationMonth: 6 })));
  const mentors = await M.User.insertMany([
    ...many('faculty', 24, () => ({ expertise: ['Databases','Web Development'] })),
    ...many('alumni', 44, (i) => ({ graduationYear: 2018 + (i % 7), graduationMonth: 6, company: 'Demo Technology Solutions', designation: 'Developer' })),
  ]);
  await M.User.insertMany(many('student', 12).map((u, i) => ({ ...u, email: `pending${i}@demo.invalid`, status: 'pending' })));
  const hosts = [faculty, alumni];
  await M.Connection.insertMany([student, faculty, alumni].flatMap((a, k) => Array.from({ length: 10 }, (_, i) => ({
    requester: students[k * 10 + i]._id, recipient: a._id, status: i < 7 ? 'accepted' : 'pending' })))
    .concat(hosts.map((h) => ({ requester: student._id, recipient: h._id, status: 'accepted' }))));
  await M.MentorshipRequest.insertMany(Array.from({ length: 32 }, (_, i) => ({
    student: students[i]._id, mentor: i < 16 ? pick(hosts, i)._id : mentors[i]._id,
    message: `I would like guidance on ${pick(TOPICS, i)}.`, status: pick(['pending','pending','accepted','accepted','declined'], i), createdAt: ago(i) })));
  await M.Project.insertMany(Array.from({ length: 18 }, (_, i) => ({
    title: `${pick(TOPICS, i)} ${Math.floor(i / 6) + 1}`, description: 'A fictional student collaboration project.', tags: ['React','Node.js'],
    status: pick(['planning','open','in_progress','completed'], i), progressPercent: (i * 17) % 100, maxMembers: 5,
    owner: i < 6 ? pick(me, i % 3)._id : students[i]._id, members: [students[i + 20]._id], createdAt: ago(i) })));
  const dir = path.join(__dirname, '..', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'demo-sample.pdf'), '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
  await M.Resource.insertMany(Array.from({ length: 40 }, (_, i) => ({
    title: `${pick(['DBMS','AI','Web Tech','Java'], i)} notes, unit ${(i % 5) + 1}`, category: pick(['Notes','Research','Exam Prep'], i),
    fileUrl: '/uploads/demo-sample.pdf', fileName: 'demo-sample.pdf', mimeType: 'application/pdf',
    uploadedBy: i < 8 ? faculty._id : mentors[i % 24]._id, createdAt: ago(i) })));
  const msgs = [];
  [student, faculty, alumni].forEach((a, k) => {
    const peers = [...hosts.filter((h) => a === student && h), ...students.slice(k * 10, k * 10 + (a === student ? 5 : 7))];
    for (let i = 0; msgs.length < (k + 1) * 20 && i < 20; i++) {
      const p = pick(peers, i), mine = i % 2;
      msgs.push({ conversationId: [String(a._id), String(p._id)].sort().join('_'), sender: mine ? a._id : p._id,
        recipient: mine ? p._id : a._id, text: mine ? 'Sure, happy to help.' : 'Could we discuss the project this week?', createdAt: ago(20 - i) });
    }
  });
  await M.Message.insertMany(msgs);
  await M.Notification.insertMany(Array.from({ length: 50 }, (_, i) => ({
    user: me[i % 4]._id, type: pick(['connection_request','mentorship_request','project_invite','admin_alert'], i),
    message: `Sample update about ${pick(TOPICS, i)}.`, read: i % 3 === 0, createdAt: ago(i) })));
  await M.Feedback.insertMany(Array.from({ length: 15 }, (_, i) => ({
    user: students[i]._id, category: pick(['course','faculty','infrastructure','administration','other'], i), subject: `Feedback on ${pick(TOPICS, i)}`,
    rating: (i % 5) + 1, message: 'Fictional feedback entry.', status: pick(['submitted','in_progress','reviewed'], i), createdAt: ago(i) })));
}
module.exports = { seed };
