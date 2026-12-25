const express = require('express');
const { COURSES, DEPARTMENTS } = require('../constants/academic');

const router = express.Router();

// GET /api/meta/options - Public dropdown options for courses & departments
router.get('/options', (req, res) => {
  return res.json({
    courses: COURSES,
    departments: DEPARTMENTS,
  });
});

module.exports = router;
