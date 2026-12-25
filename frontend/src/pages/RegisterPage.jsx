import AuthShell from '../components/AuthShell';
import { PasswordInput } from '../components/Theme';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, AlertCircle, ShieldAlert, Upload, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { metaService } from '../services/api';

const DEFAULT_COURSES = ['BCA', 'MCA', 'B.Tech', 'M.Tech', 'BBA', 'MBA', 'B.Com', 'M.Com', 'B.Sc', 'M.Sc'];
const DEFAULT_DEPARTMENTS = [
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
const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [courses, setCourses] = useState(DEFAULT_COURSES);
  const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    department: '',
    role: 'student',
    course: '',
    graduationMonth: String(currentMonth),
    graduationYear: String(currentYear + 1),
    designation: '',
    company: '',
  });

  const [idCardFile, setIdCardFile] = useState(null);
  const [idCardPreview, setIdCardPreview] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    metaService
      .getOptions()
      .then((res) => {
        if (res.data?.courses?.length) setCourses(res.data.courses);
        if (res.data?.departments?.length) setDepartments(res.data.departments);
      })
      .catch(() => {});
  }, []);

  const handleRoleSelect = (selectedRole) => {
    if (selectedRole === 'admin') {
      navigate('/login', {
        state: { adminNotice: 'Admin accounts are pre-seeded. Please log in directly.' },
      });
      return;
    }
    setFormData((prev) => ({
      ...prev,
      role: selectedRole,
      graduationYear:
        selectedRole === 'alumni' ? String(currentYear - 1) : String(currentYear + 1),
    }));
    setError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setIdCardFile(null);
      setIdCardPreview(null);
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      setError('Invalid file type. Please upload a JPG, JPEG, or PNG image.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('File size too large. College ID Card photo must be under 5 MB.');
      e.target.value = '';
      return;
    }

    setError('');
    setIdCardFile(file);
    setIdCardPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.password || !formData.department) {
      setError('All text fields are required.');
      return;
    }

    if (!idCardFile) {
      setError('College ID Card photo is mandatory for account verification.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (formData.role === 'student') {
      if (!formData.course) {
        setError('Please select your course.');
        return;
      }
      const gMonth = Number(formData.graduationMonth);
      const gYear = Number(formData.graduationYear);
      if (!gMonth || !gYear) {
        setError('Expected passing month and year are required.');
        return;
      }
      if (gYear < currentYear || (gYear === currentYear && gMonth < currentMonth)) {
        setError('If you have already graduated, register as Alumni');
        return;
      }
      if (gYear > currentYear + 6 || (gYear === currentYear + 6 && gMonth > currentMonth)) {
        setError('Expected passing date cannot be more than 6 years ahead.');
        return;
      }
    } else if (formData.role === 'alumni') {
      const gYear = Number(formData.graduationYear);
      if (!gYear || gYear < 1990 || gYear > currentYear) {
        setError(`Graduation year is required for alumni (1990–${currentYear}).`);
        return;
      }
    }

    setLoading(true);
    try {
      const data = new FormData();
      data.append('name', formData.name.trim());
      data.append('email', formData.email.trim());
      data.append('password', formData.password);
      data.append('department', formData.department);
      data.append('role', formData.role);
      data.append('collegeIdCard', idCardFile);

      if (formData.role === 'student') {
        data.append('course', formData.course);
        data.append('graduationMonth', formData.graduationMonth);
        data.append('graduationYear', formData.graduationYear);
      } else if (formData.role === 'alumni') {
        data.append('graduationYear', formData.graduationYear);
        if (formData.designation.trim()) data.append('designation', formData.designation.trim());
        if (formData.company.trim()) data.append('company', formData.company.trim());
      } else if (formData.role === 'faculty') {
        if (formData.designation.trim()) data.append('designation', formData.designation.trim());
      }

      await register(data);

      navigate('/login', {
        state: {
          approvalNotice: 'Registration submitted successfully. Your account is pending administrator approval.',
        },
      });
    } catch (err) {
      console.error('Registration failed:', err);
      const message = err.response?.data?.message || 'Registration failed. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Start Your Journey" subtitle="Join a connected academic and professional community.">
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg px-4">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-2xl shadow-xl border border-slate-100">
          {/* Role selector buttons */}
          <div className="mb-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Select Your Role
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'student', label: 'Student' },
                { id: 'faculty', label: 'Faculty' },
                { id: 'alumni', label: 'Alumni' },
              ].map((roleOption) => (
                <button
                  key={roleOption.id}
                  type="button"
                  onClick={() => handleRoleSelect(roleOption.id)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all border ${
                    formData.role === roleOption.id
                      ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {roleOption.label}
                </button>
              ))}
            </div>
            {formData.role === 'admin' && (
              <p className="mt-2 text-[11px] text-amber-600 flex items-center gap-1 font-medium">
                <ShieldAlert className="w-3.5 h-3.5" />
                Admin logins are seeded. Redirecting to login...
              </p>
            )}
            <p className="mt-2 text-[11px] text-sky-700 bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-100">
              Note: All accounts require administrator verification and an official College ID card upload before activation.
            </p>
          </div>

          {/* Inline error */}
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
              {error.toLowerCase().includes('already registered') && (
                <Link to="/login" className="underline font-bold text-rose-800 ml-2">
                  Log in
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Aarav Joshi"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                University Email <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@gls.edu.in or personal email"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors bg-white"
              >
                <option value="">-- Select Department --</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {/* Role-specific fields */}
            {formData.role === 'student' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
                  >
                    <option value="">-- Course --</option>
                    {courses.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Passing Month <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formData.graduationMonth}
                    onChange={(e) => setFormData({ ...formData, graduationMonth: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Passing Year <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={currentYear - 1}
                    max={currentYear + 6}
                    value={formData.graduationYear}
                    onChange={(e) => setFormData({ ...formData, graduationYear: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
              </div>
            )}

            {formData.role === 'alumni' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Graduation Year <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1990}
                    max={currentYear}
                    value={formData.graduationYear}
                    onChange={(e) => setFormData({ ...formData, graduationYear: e.target.value })}
                    placeholder="e.g. 2022"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    placeholder="e.g. SDE"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="e.g. TCS"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
              </div>
            )}

            {formData.role === 'faculty' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Designation (Optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Assistant Professor"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <PasswordInput
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Minimum 6 characters"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors"
              />
            </div>

            {/* College ID Card Upload */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College ID Card Photo <span className="text-rose-500">*</span>
              </label>
              <div className="mt-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-4 bg-slate-50/50 hover:bg-slate-50 transition-colors cursor-pointer relative">
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/jpg,image/png"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                {idCardPreview ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={idCardPreview}
                      alt="ID Preview"
                      className="h-28 object-contain rounded-lg border border-slate-200 shadow-sm"
                    />
                    <span className="text-xs text-sky-600 font-semibold flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5" />
                      {idCardFile?.name} (Click to change)
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-center py-2">
                    <Upload className="w-6 h-6 text-slate-400" />
                    <span className="text-xs font-semibold text-slate-600">Click or drag your College ID Card image here</span>
                    <span className="text-[11px] text-slate-400">JPG, JPEG, or PNG (Max 5 MB)</span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-sm shadow-md transition-all disabled:opacity-60"
            >
              {loading ? 'Submitting Registration...' : 'Submit Registration'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-sky-600 hover:text-sky-700">
              Log in here
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
};

export default RegisterPage;
