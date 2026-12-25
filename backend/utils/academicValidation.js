const { z } = require('zod');
const { COURSES, DEPARTMENTS, normalizeCourse, normalizeDepartment } = require('../constants/academic');

const optionalTrimmedString = (max, label) =>
  z
    .string({ message: `${label} must be a string` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional();

const optionalHttpsUrl = z
  .string({ message: 'LinkedIn URL must be a string' })
  .trim()
  .max(300, 'LinkedIn URL is too long')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'LinkedIn URL must be a valid https:// URL' }
  )
  .optional();

const coerceOptionalInt = (fieldLabel) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return undefined;
      if (typeof val === 'string') return Number(val.trim());
      return val;
    },
    z.number({ message: `${fieldLabel} must be a valid number` }).int(`${fieldLabel} must be a whole number`).optional()
  );

const validateStudentPassingDate = (graduationYear, graduationMonth, isProfileEdit = false) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (graduationYear === undefined || graduationMonth === undefined) {
    return 'Expected passing month and year are required for students.';
  }

  if (graduationMonth < 1 || graduationMonth > 12) {
    return 'Graduation month must be between 1 and 12.';
  }

  if (graduationYear < currentYear || (graduationYear === currentYear && graduationMonth < currentMonth)) {
    return isProfileEdit
      ? 'Expected passing date must be the current month or a future date.'
      : 'If you have already graduated, register as Alumni';
  }

  if (graduationYear > currentYear + 6 || (graduationYear === currentYear + 6 && graduationMonth > currentMonth)) {
    return 'Expected passing date cannot be more than 6 years ahead.';
  }

  return null;
};

const validateRegisterPayload = (body) => {
  const baseSchema = z.object({
    name: z.string({ message: 'Name is required' }).trim().min(1, 'Name is required').max(120),
    email: z.string({ message: 'Email is required' }).trim().email('Please enter a valid email address.'),
    password: z.string({ message: 'Password is required' }).min(6, 'Password must be at least 6 characters long.'),
    department: z.string({ message: 'Department is required' }).trim().min(1, 'Department is required'),
    role: z.enum(['student', 'faculty', 'alumni'], { message: 'Invalid role selected.' }),
    course: z.string().trim().optional(),
    graduationYear: coerceOptionalInt('Graduation year'),
    graduationMonth: coerceOptionalInt('Graduation month'),
    designation: optionalTrimmedString(100, 'Designation'),
    company: optionalTrimmedString(100, 'Company'),
  });

  const parsed = baseSchema.safeParse(body);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid registration data.' };
  }

  const data = parsed.data;
  const canonicalDepartment = normalizeDepartment(data.department);
  if (!canonicalDepartment) {
    return { error: `Invalid department. Allowed values: ${DEPARTMENTS.join(', ')}` };
  }
  data.department = canonicalDepartment;

  const currentYear = new Date().getFullYear();

  if (data.role === 'student') {
    const canonicalCourse = normalizeCourse(data.course);
    if (!canonicalCourse) {
      return { error: `Course is required for students. Allowed values: ${COURSES.join(', ')}` };
    }
    data.course = canonicalCourse;

    const dateErr = validateStudentPassingDate(data.graduationYear, data.graduationMonth, false);
    if (dateErr) return { error: dateErr };

    delete data.designation;
    delete data.company;
  } else if (data.role === 'alumni') {
    if (
      data.graduationYear === undefined ||
      data.graduationYear < 1990 ||
      data.graduationYear > currentYear
    ) {
      return { error: `Graduation year is required for alumni (1990–${currentYear}).` };
    }
    delete data.course;
    delete data.graduationMonth;
  } else if (data.role === 'faculty') {
    delete data.course;
    delete data.graduationYear;
    delete data.graduationMonth;
    delete data.company;
  }

  return { data };
};

const validateProfileUpdate = (body, existingUser) => {
  const role = existingUser.role;
  const currentYear = new Date().getFullYear();
  const schema = z.object({
    name: z.string().trim().min(1, 'Name cannot be empty').max(120).optional(),
    department: z.string().trim().min(1).optional(),
    avatarUrl: z.string().trim().max(500).optional(),
    bio: z.string().trim().max(1000).optional(),
    expertise: z.array(z.string().trim().max(50)).optional(),
    yearsOfExperience: z.preprocess(
      (val) => {
        if (val === undefined || val === null || val === '') return undefined;
        if (typeof val === 'string') return Number(val);
        return val;
      },
      z.number({ message: 'Years of experience must be a valid number' }).min(0).max(70).optional()
    ),
    location: optionalTrimmedString(150, 'Location'),
    availability: z.enum(['Available', 'Busy']).optional(),
    course: z.string().trim().optional(),
    graduationYear: coerceOptionalInt('Graduation year'),
    graduationMonth: coerceOptionalInt('Graduation month'),
    designation: optionalTrimmedString(100, 'Designation'),
    company: optionalTrimmedString(100, 'Company'),
    linkedinUrl: optionalHttpsUrl,
  });

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid profile fields.' };
  }

  const data = parsed.data;

  if (data.department !== undefined && role !== 'admin') {
    const canonicalDept = normalizeDepartment(data.department);
    if (!canonicalDept) {
      return { error: `Invalid department. Allowed values: ${DEPARTMENTS.join(', ')}` };
    }
    data.department = canonicalDept;
  }

  if (role === 'student') {
    if (data.course !== undefined && data.course !== '') {
      const canonicalCourse = normalizeCourse(data.course);
      if (!canonicalCourse) {
        return { error: `Invalid course. Allowed values: ${COURSES.join(', ')}` };
      }
      data.course = canonicalCourse;
    }

    if (data.graduationYear !== undefined || data.graduationMonth !== undefined) {
      const effectiveYear = data.graduationYear ?? existingUser.graduationYear;
      const effectiveMonth = data.graduationMonth ?? existingUser.graduationMonth;
      const dateErr = validateStudentPassingDate(effectiveYear, effectiveMonth, true);
      if (dateErr) return { error: dateErr };
    }
  } else if (role === 'alumni') {
    if (
      data.graduationYear !== undefined &&
      (data.graduationYear < 1990 || data.graduationYear > currentYear)
    ) {
      return { error: `Graduation year must be between 1990 and ${currentYear}.` };
    }
  }

  return { data };
};

module.exports = {
  validateRegisterPayload,
  validateProfileUpdate,
  validateStudentPassingDate,
};
