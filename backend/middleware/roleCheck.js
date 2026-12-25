const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. This action is restricted to [${allowedRoles.join(', ')}]. Your role: ${req.user.role}`,
      });
    }

    next();
  };
};

const adminOnly = requireRole('admin');
const facultyOrAlumni = requireRole('faculty', 'alumni');
// Resources uploads/edits are allowed for Faculty, Alumni, AND Admin (unlike mentorship,
// which intentionally stays Faculty/Alumni-only) — kept as its own export so existing
// facultyOrAlumni usages elsewhere are not affected.
const facultyOrAlumniOrAdmin = requireRole('faculty', 'alumni', 'admin');
const studentOnly = requireRole('student');

module.exports = {
  requireRole,
  adminOnly,
  facultyOrAlumni,
  facultyOrAlumniOrAdmin,
  studentOnly,
};