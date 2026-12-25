const COURSES = [
  'BCA',
  'MCA',
  'B.Tech',
  'M.Tech',
  'BBA',
  'MBA',
  'B.Com',
  'M.Com',
  'B.Sc',
  'M.Sc',
];

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Computer Science',
  'Information Technology',
  'Computer Applications (MCA/BCA)',
  'Electronics & Communication',
  'Management Studies (MBA/BBA)',
  'Design & Architecture',
  'Commerce',
  'Science',
];

const normalizeDepartment = (input) => {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  return DEPARTMENTS.find((d) => d.toLowerCase() === trimmed) || null;
};

const normalizeCourse = (input) => {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  return COURSES.find((c) => c.toLowerCase() === trimmed) || null;
};

module.exports = {
  COURSES,
  DEPARTMENTS,
  normalizeDepartment,
  normalizeCourse,
};
