const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  department: z.string().min(1, 'Department is required'),
  role: z.enum(['student', 'faculty', 'alumni'], {
    errorMap: () => ({ message: 'Role must be student, faculty, or alumni' }),
  }),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const resourceUploadSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  category: z.string().min(1, 'Category is required'),
  description: z.string().optional(),
  subject: z.string().optional(),
  type: z.enum(['note', 'video', 'document', 'research_paper', 'other']).optional(),
});

const feedbackSchema = z.object({
  message: z.string().min(5, 'Feedback message must be at least 5 characters'),
  category: z.enum(['bug', 'suggestion', 'other']).optional().default('suggestion'),
});

const validateBody = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (err) {
    if (err instanceof z.ZodError) {
      const issues = err.issues.map((i) => i.message).join(', ');
      return res.status(400).json({ message: `Validation error: ${issues}`, errors: err.issues });
    }
    next(err);
  }
};

module.exports = {
  registerSchema,
  loginSchema,
  resourceUploadSchema,
  feedbackSchema,
  validateBody,
};
