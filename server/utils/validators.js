const { z } = require('zod');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const signupSchema = z
  .object({
    name: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name cannot exceed 80 characters'),
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .email('Please provide a valid email address')
      .toLowerCase(),
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase(),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(80, 'Full name cannot exceed 80 characters')
    .optional(),
  email: z
    .string()
    .trim()
    .email('Please provide a valid email address')
    .toLowerCase()
    .optional(),
  activeWorkspace: z.string().optional(),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm new password is required'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

const createTaskSchema = z.object({
  title: z
    .string({ required_error: 'Title must be 3-120 characters' })
    .trim()
    .min(3, 'Title must be 3-120 characters')
    .max(120, 'Title must be 3-120 characters'),
  description: z.string().max(5000, 'Description cannot exceed 5000 characters').optional().default(''),
  status: z.enum(['To do', 'Doing', 'Done'], {
    errorMap: () => ({ message: 'Status must be To do, Doing, or Done' }),
  }).optional().default('To do'),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent'], {
    errorMap: () => ({ message: 'Priority must be Low, Medium, High, or Urgent' }),
  }).optional().default('Medium'),
  dueDate: z
    .union([z.string(), z.date(), z.null()])
    .optional()
    .transform((val) => {
      if (!val) return null;
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? 'INVALID_DATE' : d;
    })
    .refine((val) => val !== 'INVALID_DATE', { message: 'Invalid due date' }),
  workspaceId: z.string().optional(),
});

const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be 3-120 characters')
      .max(120, 'Title must be 3-120 characters')
      .optional(),
    description: z.string().max(5000, 'Description cannot exceed 5000 characters').optional(),
    status: z
      .enum(['To do', 'Doing', 'Done'], {
        errorMap: () => ({ message: 'Status must be To do, Doing, or Done' }),
      })
      .optional(),
    priority: z
      .enum(['Low', 'Medium', 'High', 'Urgent'], {
        errorMap: () => ({ message: 'Priority must be Low, Medium, High, or Urgent' }),
      })
      .optional(),
    dueDate: z
      .union([z.string(), z.date(), z.null()])
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        if (!val) return null;
        const d = new Date(val);
        return Number.isNaN(d.getTime()) ? 'INVALID_DATE' : d;
      })
      .refine((val) => val !== 'INVALID_DATE', { message: 'Invalid due date' }),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided to update',
  });

const createWorkspaceSchema = z.object({
  name: z
    .string({ required_error: 'Workspace name is required' })
    .trim()
    .min(2, 'Workspace name must be at least 2 characters')
    .max(100, 'Workspace name cannot exceed 100 characters'),
  description: z.string().trim().max(300).optional().default(''),
});

const askDocumentSchema = z.object({
  question: z
    .string({ required_error: 'Please enter a question' })
    .trim()
    .min(2, 'Question must be at least 2 characters')
    .max(1000, 'Question cannot exceed 1000 characters'),
});

const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => issue.message);
    return res.status(400).json({
      success: false,
      message: issues[0] || 'Validation error',
      errors: issues,
    });
  }
  req.validatedBody = parsed.data;
  return next();
};

module.exports = {
  signupSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  createTaskSchema,
  updateTaskSchema,
  createWorkspaceSchema,
  askDocumentSchema,
  validateBody,
};

