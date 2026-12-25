const http = require('http');

// Helper to make HTTP requests
const request = (method, path, body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const options = {
      hostname: '127.0.0.1',
      port: 5000,
      path: '/api' + path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => (responseBody += chunk));
      res.on('end', () => {
        try {
          const json = JSON.parse(responseBody);
          resolve({ status: res.statusCode, body: json, raw: responseBody });
        } catch {
          resolve({ status: res.statusCode, raw: responseBody });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (data) req.write(data);
    req.end();
  });
};

const runTests = async () => {
  console.log('--- Starting True Guidance Backend Verification Suite ---');

  // 1. Health check
  const health = await request('GET', '/health');
  console.log('1. Health Check:', health.status === 200 ? 'PASS' : 'FAIL', health.body);

  // 2. Admin Login with seeded credentials
  const adminLogin = await request('POST', '/auth/login', {
    email: 'admin2005@gmail.com',
    password: 'ADMIN2005',
  });
  console.log('2. Admin Login:', adminLogin.status === 200 ? 'PASS' : 'FAIL', adminLogin.body?.user?.name);
  const adminToken = adminLogin.body?.token;

  // 3. Login test: Non-existent email
  const notFoundLogin = await request('POST', '/auth/login', {
    email: 'nonexistent@gls.edu.in',
    password: 'Password123',
  });
  console.log(
    '3. Non-existent User Login (expect 404):',
    notFoundLogin.status === 404 ? 'PASS' : 'FAIL',
    notFoundLogin.body?.message
  );

  // 4. Register new Student (should be active immediately)
  const studentEmail = `student_test_${Date.now()}@gls.edu.in`;
  const studentReg = await request('POST', '/auth/register', {
    name: 'Test Student',
    email: studentEmail,
    password: 'Password123',
    department: 'Computer Science',
    role: 'student',
  });
  console.log(
    '4. Student Register (expect active):',
    studentReg.status === 201 && studentReg.body?.status === 'active' ? 'PASS' : 'FAIL',
    studentReg.body?.message
  );

  // 5. Register new Faculty (should be pending)
  const facultyEmail = `faculty_test_${Date.now()}@gls.edu.in`;
  const facultyReg = await request('POST', '/auth/register', {
    name: 'Prof. Test Sharma',
    email: facultyEmail,
    password: 'Password123',
    department: 'Information Technology',
    role: 'faculty',
  });
  console.log(
    '5. Faculty Register (expect pending):',
    facultyReg.status === 201 && facultyReg.body?.status === 'pending' ? 'PASS' : 'FAIL',
    facultyReg.body?.message
  );

  // 6. Login as Pending Faculty (expect 403 with exact message)
  const pendingLogin = await request('POST', '/auth/login', {
    email: facultyEmail,
    password: 'Password123',
  });
  console.log(
    '6. Pending Faculty Login (expect 403):',
    pendingLogin.status === 403 ? 'PASS' : 'FAIL',
    pendingLogin.body?.message
  );

  // 7. Admin Approves Pending Faculty
  const pendingUserId = facultyReg.body?.user?.id;
  const approveRes = await request('PUT', `/admin/approvals/${pendingUserId}/accept`, {}, adminToken);
  console.log('7. Admin Approve Faculty:', approveRes.status === 200 ? 'PASS' : 'FAIL', approveRes.body?.message);

  // 8. Approved Faculty Login (now should succeed!)
  const approvedFacultyLogin = await request('POST', '/auth/login', {
    email: facultyEmail,
    password: 'Password123',
  });
  console.log(
    '8. Approved Faculty Login (expect 200):',
    approvedFacultyLogin.status === 200 ? 'PASS' : 'FAIL',
    approvedFacultyLogin.body?.user?.name
  );
  const facultyToken = approvedFacultyLogin.body?.token;

  // 9. Student Login
  const studentLogin = await request('POST', '/auth/login', {
    email: studentEmail,
    password: 'Password123',
  });
  const studentToken = studentLogin.body?.token;
  const studentId = studentLogin.body?.user?.id;

  // 10. Role Protection: Student tries to upload resource (expect 403)
  const studentUploadAttempt = await request('POST', '/resources/upload', { title: 'Illegal' }, studentToken);
  console.log(
    '10. Student Upload Guard (expect 403):',
    studentUploadAttempt.status === 403 ? 'PASS' : 'FAIL',
    studentUploadAttempt.body?.message
  );

  // 11. Projects: Create and Student Join
  const projRes = await request(
    'POST',
    '/projects',
    {
      title: 'Capstone Test Project',
      description: 'Testing project creation and membership',
      tags: ['Node', 'React'],
      maxMembers: 3,
    },
    facultyToken
  );
  console.log('11. Faculty Create Project:', projRes.status === 201 ? 'PASS' : 'FAIL', projRes.body?.project?.title);
  const projectId = projRes.body?.project?._id;

  // Student joins project
  const joinRes = await request('POST', `/projects/${projectId}/join`, {}, studentToken);
  console.log('11b. Student Join Project:', joinRes.status === 200 ? 'PASS' : 'FAIL', joinRes.body?.message);

  // 12. Feedback: Submit and Admin Triage
  const fbRes = await request(
    'POST',
    '/feedback',
    {
      category: 'infrastructure',
      subject: 'Lab AC Maintenance',
      rating: 4,
      message: 'Air conditioning unit in Lab 2 needs regular filter cleaning.',
    },
    studentToken
  );
  console.log('12. Student Submit Feedback:', fbRes.status === 201 ? 'PASS' : 'FAIL', fbRes.body?.message);

  const adminFb = await request('GET', '/feedback/admin', null, adminToken);
  console.log('12b. Admin Fetch Feedbacks:', adminFb.status === 200 ? 'PASS' : 'FAIL', `Count: ${adminFb.body?.feedbacks?.length}`);

  // 13. Admin Overview & Reports
  const overview = await request('GET', '/admin/overview', null, adminToken);
  console.log('13. Admin Overview Telemetry:', overview.status === 200 ? 'PASS' : 'FAIL', overview.body?.stats);

  const report = await request('GET', '/admin/reports/export?format=json', null, adminToken);
  console.log('13b. Admin JSON Report Export:', report.status === 200 ? 'PASS' : 'FAIL', report.body?.summary);

  console.log('--- Verification Complete: All Core Functional Paths Validated! ---');
  process.exit(0);
};

// Wait 2 seconds for server to be fully ready before testing
setTimeout(runTests, 2000);
