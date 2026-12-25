import React, { useState, useEffect } from 'react';
import { User, Mail, Building, FileText, CheckCircle2, AlertCircle, Save, Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { userService, metaService } from '../services/api';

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

export const ProfilePage = () => {
  const { user, updateUser, isStudent, isFaculty, isAlumni } = useAuth();

  const [courses, setCourses] = useState(DEFAULT_COURSES);
  const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);

  const [name, setName] = useState(user?.name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [expertise, setExpertise] = useState((user?.expertise || []).join(', '));
  const [yearsOfExperience, setYearsOfExperience] = useState(user?.yearsOfExperience ?? 0);
  const [location, setLocation] = useState(user?.location || '');
  const [availability, setAvailability] = useState(user?.availability || 'Available');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [company, setCompany] = useState(user?.company || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedinUrl || '');
  const [course, setCourse] = useState(user?.course || '');
  const [graduationMonth, setGraduationMonth] = useState(user?.graduationMonth || '');
  const [graduationYear, setGraduationYear] = useState(user?.graduationYear || '');

  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState({ type: '', text: '' });

  useEffect(() => {
    metaService
      .getOptions()
      .then((res) => {
        if (res.data?.courses?.length) setCourses(res.data.courses);
        if (res.data?.departments?.length) setDepartments(res.data.departments);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert({ type: '', text: '' });

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (isStudent && (graduationYear !== '' || graduationMonth !== '')) {
      const yr = Number(graduationYear);
      const mo = Number(graduationMonth);
      if (!yr || !mo || mo < 1 || mo > 12) {
        setAlert({ type: 'error', text: 'Please select both expected passing month and year.' });
        setSaving(false);
        return;
      }
      if (yr < currentYear || (yr === currentYear && mo < currentMonth)) {
        setAlert({ type: 'error', text: 'Expected passing date must be the current month or a future date.' });
        setSaving(false);
        return;
      }
      if (yr > currentYear + 6 || (yr === currentYear + 6 && mo > currentMonth)) {
        setAlert({ type: 'error', text: 'Expected passing date cannot be more than 6 years ahead.' });
        setSaving(false);
        return;
      }
    }

    if (isAlumni && graduationYear !== '' && graduationYear !== null) {
      const parsedYear = Number(graduationYear);
      if (!Number.isInteger(parsedYear) || parsedYear < 1990 || parsedYear > currentYear) {
        setAlert({ type: 'error', text: `Graduation year must be between 1990 and ${currentYear}.` });
        setSaving(false);
        return;
      }
    }

    if ((isAlumni || isFaculty) && linkedinUrl.trim()) {
      if (!linkedinUrl.trim().startsWith('https://')) {
        setAlert({ type: 'error', text: 'LinkedIn URL must start with https://' });
        setSaving(false);
        return;
      }
    }

    try {
      const expertiseArray = expertise
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean);

      const payload = {
        name,
        department,
        avatarUrl,
        bio,
        expertise: expertiseArray,
        yearsOfExperience,
        location,
        availability,
      };

      if (isStudent) {
        if (course) payload.course = course;
        if (graduationMonth) payload.graduationMonth = Number(graduationMonth);
        if (graduationYear) payload.graduationYear = Number(graduationYear);
      }

      if (isAlumni || isFaculty) {
        payload.designation = designation.trim();
        payload.company = company.trim();
        payload.linkedinUrl = linkedinUrl.trim();
      }

      if (isAlumni && graduationYear !== '') {
        payload.graduationYear = Number(graduationYear);
      }

      const res = await userService.updateProfile(payload);

      updateUser(res.data.user);
      setAlert({ type: 'success', text: 'Profile updated successfully!' });
    } catch (err) {
      console.error('Failed to update profile:', err);
      setAlert({ type: 'error', text: err.response?.data?.message || 'Failed to save changes.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 tracking-tight">Your Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your university public profile, academic bio, and contact information
        </p>
      </div>

      {alert.text && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
            alert.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-100 p-6 sm:p-8 shadow-sm">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Header with avatar preview */}
          <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-slate-100">
            <div className="relative">
              <div className="w-24 h-24 rounded-3xl bg-navy-800 text-white flex items-center justify-center font-bold text-3xl overflow-hidden shadow-md">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
                ) : (
                  name?.[0]?.toUpperCase() || 'U'
                )}
              </div>
            </div>

            <div className="text-center sm:text-left">
              <h2 className="text-lg font-bold text-navy-800">{user?.name}</h2>
              <div className="text-xs text-slate-500 mt-0.5">{user?.email}</div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2">
                <span className="px-3 py-0.5 rounded-full text-xs font-bold uppercase bg-navy-800 text-white">
                  {user?.role}
                </span>
                <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {user?.status}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
              >
                <option value="">-- Select Department --</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                {department && !departments.includes(department) && (
                  <option value={department}>{department}</option>
                )}
              </select>
            </div>
          </div>

          {isStudent && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Enrolled Course <span className="text-rose-500">*</span>
                </label>
                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
                >
                  <option value="">-- Select Course --</option>
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Passing Month <span className="text-rose-500">*</span>
                </label>
                <select
                  value={graduationMonth}
                  onChange={(e) => setGraduationMonth(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
                >
                  <option value="">-- Month --</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Passing Year <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min={new Date().getFullYear()}
                  max={new Date().getFullYear() + 6}
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="e.g. 2027"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Avatar Image URL
            </label>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Academic Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others about your capstone research, tech stack, and goals..."
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          {(isFaculty || isAlumni) && (
            <>
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-700 mb-3">
                  Mentorship Profile Details
                </h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expertise Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={expertise}
                  onChange={(e) => setExpertise(e.target.value)}
                  placeholder="e.g. Machine Learning, System Design, React, AWS"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Years of Experience
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={yearsOfExperience}
                    onChange={(e) => setYearsOfExperience(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Office / Campus Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mentorship Availability
                  </label>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
                  >
                    <option value="Available">Available</option>
                    <option value="Busy">Busy</option>
                  </select>
                </div>
              </div>

              {(isAlumni || isFaculty) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current Designation
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder={isFaculty ? 'e.g. Associate Professor' : 'e.g. Software Engineer'}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company / Institution
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="e.g. TCS / Google"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      LinkedIn Profile URL (https://)
                    </label>
                    <input
                      type="url"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="https://www.linkedin.com/in/..."
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                    />
                  </div>
                  {isAlumni && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Graduation Year
                      </label>
                      <input
                        type="number"
                        min={1990}
                        max={new Date().getFullYear()}
                        value={graduationYear}
                        onChange={(e) => setGraduationYear(e.target.value)}
                        placeholder="e.g. 2022"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfilePage;
