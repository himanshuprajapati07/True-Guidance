import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Briefcase,
  MapPin,
  GraduationCap,
  Building2,
  Eye,
  Edit3,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mail,
  AlertCircle,
  Loader2,
  History,
} from 'lucide-react';
import { facultyService } from '../services/api';
import { useSocket } from '../context/SocketContext';
import Modal from '../components/Modal';
import Toast from '../components/Toast';

const FIELD_LABELS = {
  designation: 'Designation',
  company: 'Company',
  graduationYear: 'Graduation Year',
  yearsOfExperience: 'Years of Experience',
  location: 'Location',
};

export const AlumniDirectoryPage = () => {
  const { isUserOnline } = useSocket();

  const [alumniList, setAlumniList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 });
  const [filterOptions, setFilterOptions] = useState({
    departments: [],
    companies: [],
    graduationYears: [],
  });

  // Search & Filter states
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [company, setCompany] = useState('all');
  const [graduationYear, setGraduationYear] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);

  // Loading / Error / Toast
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState({ type: 'info', message: '' });

  // View Modal state
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [selectedAlumni, setSelectedAlumni] = useState(null);
  const [editLogs, setEditLogs] = useState([]);

  // Edit Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingAlumni, setEditingAlumni] = useState(null);
  const [editForm, setEditForm] = useState({
    designation: '',
    company: '',
    graduationYear: '',
    yearsOfExperience: 0,
    location: '',
  });
  const [editErrors, setEditErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // 400ms search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch filter dropdown options
  const fetchFilters = useCallback(async () => {
    try {
      const res = await facultyService.getAlumniFilters();
      setFilterOptions({
        departments: res.data.departments || [],
        companies: res.data.companies || [],
        graduationYears: res.data.graduationYears || [],
      });
    } catch (err) {
      console.error('Failed to load alumni filters:', err);
    }
  }, []);

  useEffect(() => {
    fetchFilters();
  }, [fetchFilters]);

  // Fetch alumni list
  const fetchAlumni = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 12,
        sort,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (department !== 'all') params.department = department;
      if (company !== 'all') params.company = company;
      if (graduationYear !== 'all') params.graduationYear = graduationYear;
      if (availability !== 'all') params.availability = availability;

      const res = await facultyService.getAlumni(params);
      setAlumniList(res.data.alumni || []);
      setPagination(res.data.pagination || { page: 1, limit: 12, total: 0, pages: 1 });
    } catch (err) {
      console.error('Failed to fetch alumni directory:', err);
      setError(err.response?.data?.message || 'Failed to load alumni directory. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [page, sort, debouncedSearch, department, company, graduationYear, availability]);

  useEffect(() => {
    fetchAlumni();
  }, [fetchAlumni]);

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDepartment('all');
    setCompany('all');
    setGraduationYear('all');
    setAvailability('all');
    setSort('name');
    setPage(1);
  };

  const hasActiveFilters =
    searchInput !== '' ||
    department !== 'all' ||
    company !== 'all' ||
    graduationYear !== 'all' ||
    availability !== 'all' ||
    sort !== 'name';

  // Open View Modal
  const handleOpenView = async (alum) => {
    setSelectedAlumni(alum);
    setEditLogs([]);
    setViewModalOpen(true);
    setViewLoading(true);
    try {
      const res = await facultyService.getAlumniById(alum._id);
      if (res.data?.alumni) {
        setSelectedAlumni(res.data.alumni);
      }
      setEditLogs(res.data?.editLogs || []);
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.message || 'Could not load alumni details.',
      });
    } finally {
      setViewLoading(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (alum) => {
    setEditingAlumni(alum);
    setEditForm({
      designation: alum.designation || '',
      company: alum.company || '',
      graduationYear: alum.graduationYear ?? '',
      yearsOfExperience: alum.yearsOfExperience ?? 0,
      location: alum.location || '',
    });
    setEditErrors({});
    setEditModalOpen(true);
  };

  const validateEditForm = () => {
    const errs = {};
    const maxYear = new Date().getFullYear() + 1;

    if (editForm.designation.trim().length > 100) {
      errs.designation = 'Designation must be 100 characters or fewer.';
    }
    if (editForm.company.trim().length > 100) {
      errs.company = 'Company must be 100 characters or fewer.';
    }
    if (editForm.location.trim().length > 150) {
      errs.location = 'Location must be 150 characters or fewer.';
    }

    if (editForm.graduationYear !== '' && editForm.graduationYear !== null) {
      const yr = Number(editForm.graduationYear);
      if (!Number.isInteger(yr) || yr < 1990 || yr > maxYear) {
        errs.graduationYear = `Graduation year must be a whole number between 1990 and ${maxYear}.`;
      }
    }

    const exp = Number(editForm.yearsOfExperience);
    if (editForm.yearsOfExperience === '' || Number.isNaN(exp) || exp < 0 || exp > 70) {
      errs.yearsOfExperience = 'Years of experience must be between 0 and 70.';
    }

    setEditErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingAlumni || !validateEditForm()) return;

    setSaving(true);
    try {
      const payload = {
        designation: editForm.designation.trim(),
        company: editForm.company.trim(),
        graduationYear: editForm.graduationYear === '' ? null : Number(editForm.graduationYear),
        yearsOfExperience: Number(editForm.yearsOfExperience),
        location: editForm.location.trim(),
      };

      const res = await facultyService.updateAlumni(editingAlumni._id, payload);
      const updated = res.data?.alumni;

      if (updated) {
        setAlumniList((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
        if (selectedAlumni?._id === updated._id) {
          setSelectedAlumni(updated);
          if (res.data?.editLogs) setEditLogs(res.data.editLogs);
        }
      }

      fetchFilters();
      setEditModalOpen(false);
      setToast({
        type: 'success',
        message: res.data?.message || 'Alumni details updated successfully.',
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update alumni details.',
      });
    } finally {
      setSaving(false);
    }
  };

  const formatRoleLine = (alum) => {
    if (alum.designation && alum.company) return `${alum.designation} at ${alum.company}`;
    if (alum.designation) return alum.designation;
    if (alum.company) return `Works at ${alum.company}`;
    return 'Alumni Member';
  };

  const formatLogValue = (val) => {
    if (val === undefined || val === null || val === '') return 'empty';
    return String(val);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 tracking-tight flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-sky-600" />
            <span>Alumni Directory</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Browse verified GLS University alumni, explore career profiles, and keep professional details up to date
          </p>
        </div>
        <div className="text-xs font-semibold text-slate-500 bg-white px-4 py-2 rounded-xl border border-slate-200/80 shadow-xs">
          Total Verified Alumni: <span className="text-navy-800 font-bold">{pagination.total}</span>
        </div>
      </div>

      {/* Search & Filters Card */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search name, email, company, designation, or skill..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          {/* Department */}
          <div className="md:col-span-2">
            <select
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="all">All Departments</option>
              {filterOptions.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Company */}
          <div className="md:col-span-2">
            <select
              value={company}
              onChange={(e) => {
                setCompany(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="all">All Companies</option>
              {filterOptions.companies.map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>

          {/* Graduation Year */}
          <div className="md:col-span-3 flex gap-2">
            <select
              value={graduationYear}
              onChange={(e) => {
                setGraduationYear(e.target.value);
                setPage(1);
              }}
              className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="all">All Batches</option>
              {filterOptions.graduationYears.map((yr) => (
                <option key={yr} value={yr}>
                  Batch {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Second row: Availability, Sort, Clear Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={availability}
              onChange={(e) => {
                setAvailability(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="all">All Availability</option>
              <option value="Available">Available for Mentorship</option>
              <option value="Busy">Busy</option>
            </select>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              <option value="name">Sort: Name (A–Z)</option>
              <option value="graduationYear">Sort: Batch (Newest First)</option>
              <option value="recent">Sort: Recently Joined</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Content Area: Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-100 shadow-xs">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">Loading verified alumni profiles...</p>
        </div>
      ) : error ? (
        <div className="p-8 bg-rose-50 border border-rose-200 rounded-3xl text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            onClick={fetchAlumni}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
          >
            Retry
          </button>
        </div>
      ) : alumniList.length === 0 ? (
        <div className="py-16 bg-white rounded-3xl border border-slate-200/80 text-center space-y-2">
          <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-navy-800">No alumni match your search criteria</p>
          <p className="text-xs text-slate-400">
            Try adjusting your search keywords or clearing active filters.
          </p>
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="mt-2 px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold hover:bg-navy-900 transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {alumniList.map((alum) => {
              const online = isUserOnline(alum._id) || alum.isOnline;
              return (
                <div
                  key={alum._id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Top Profile Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative flex-shrink-0">
                          <div className="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-lg overflow-hidden">
                            {alum.avatarUrl ? (
                              <img
                                src={alum.avatarUrl}
                                alt={alum.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              alum.name?.[0]?.toUpperCase() || 'A'
                            )}
                          </div>
                          <span
                            title={online ? 'Online' : 'Offline'}
                            className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                              online ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          />
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-navy-800 truncate">{alum.name}</h3>
                          <p className="text-xs text-sky-700 font-semibold truncate">
                            {formatRoleLine(alum)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0 ${
                          alum.availability === 'Available'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {alum.availability || 'Available'}
                      </span>
                    </div>

                    {/* Meta Info */}
                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{alum.department}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>
                          {alum.graduationYear ? `Class of ${alum.graduationYear}` : 'Batch not set'}
                        </span>
                      </div>
                      {alum.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="truncate">{alum.location}</span>
                        </div>
                      )}
                    </div>

                    {/* Expertise Chips */}
                    {alum.expertise && alum.expertise.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {alum.expertise.slice(0, 4).map((skill, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold"
                          >
                            {skill}
                          </span>
                        ))}
                        {alum.expertise.length > 4 && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-semibold">
                            +{alum.expertise.length - 4} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => handleOpenView(alum)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                    <button
                      onClick={() => handleOpenEdit(alum)}
                      className="flex-1 py-2 px-3 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
              <div>
                Showing page <span className="font-bold text-navy-800">{pagination.page}</span> of{' '}
                <span className="font-bold text-navy-800">{pagination.pages}</span> ({pagination.total} alumni)
              </div>

              <div className="flex items-center gap-2">
                <button
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1 font-semibold"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1 font-semibold"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* View Alumni Details & Edit History Modal */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Alumni Profile Details"
        maxWidth="max-w-2xl"
      >
        {selectedAlumni && (
          <div className="space-y-6">
            {/* Profile Header */}
            <div className="flex items-start gap-4 pb-4 border-b border-slate-100">
              <div className="w-16 h-16 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-2xl overflow-hidden flex-shrink-0">
                {selectedAlumni.avatarUrl ? (
                  <img
                    src={selectedAlumni.avatarUrl}
                    alt={selectedAlumni.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  selectedAlumni.name?.[0]?.toUpperCase() || 'A'
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-lg font-bold text-navy-800">{selectedAlumni.name}</h4>
                <p className="text-xs font-semibold text-sky-700">{formatRoleLine(selectedAlumni)}</p>
                <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    {selectedAlumni.email}
                  </span>
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    {selectedAlumni.department}
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  setViewModalOpen(false);
                  handleOpenEdit(selectedAlumni);
                }}
                className="px-3 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>

            {/* Key Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Graduation Year</div>
                <div className="font-bold text-navy-800 mt-0.5">
                  {selectedAlumni.graduationYear || 'Not set'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Experience</div>
                <div className="font-bold text-navy-800 mt-0.5">
                  {selectedAlumni.yearsOfExperience ?? 0} yrs
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Location</div>
                <div className="font-bold text-navy-800 mt-0.5 truncate">
                  {selectedAlumni.location || 'Not set'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Availability</div>
                <div className="font-bold text-navy-800 mt-0.5">
                  {selectedAlumni.availability || 'Available'}
                </div>
              </div>
            </div>

            {selectedAlumni.bio && (
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Bio</h5>
                <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedAlumni.bio}
                </p>
              </div>
            )}

            {selectedAlumni.expertise && selectedAlumni.expertise.length > 0 && (
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Expertise
                </h5>
                <div className="flex flex-wrap gap-1.5">
                  {selectedAlumni.expertise.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-100 text-xs font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Edit History */}
            <div className="pt-4 border-t border-slate-100">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
                <History className="w-3.5 h-3.5 text-sky-600" />
                <span>Faculty Edit History (Last 10)</span>
              </h5>

              {viewLoading ? (
                <div className="text-xs text-slate-400 py-3">Loading edit history...</div>
              ) : editLogs.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2">
                  No faculty edits recorded for this profile yet.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {editLogs.map((log) => (
                    <div
                      key={log._id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1"
                    >
                      {log.changes.map((c, idx) => (
                        <div key={idx} className="text-slate-700">
                          <span className="font-bold text-navy-800">
                            {log.editedBy?.name || 'Faculty'}
                          </span>{' '}
                          changed{' '}
                          <span className="font-semibold text-sky-700">
                            {FIELD_LABELS[c.field] || c.field}
                          </span>{' '}
                          from{' '}
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {formatLogValue(c.from)}
                          </span>{' '}
                          to{' '}
                          <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {formatLogValue(c.to)}
                          </span>{' '}
                          on{' '}
                          <span className="text-slate-500">
                            {new Date(log.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Alumni Professional Details Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => !saving && setEditModalOpen(false)}
        title={`Edit Alumni Details${editingAlumni ? ` — ${editingAlumni.name}` : ''}`}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
            <input
              type="text"
              maxLength={100}
              value={editForm.designation}
              onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))}
              placeholder="e.g. Senior Software Engineer"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {editErrors.designation && (
              <p className="text-[11px] text-rose-600 mt-1">{editErrors.designation}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
            <input
              type="text"
              maxLength={100}
              value={editForm.company}
              onChange={(e) => setEditForm((f) => ({ ...f, company: e.target.value }))}
              placeholder="e.g. TCS / Google"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {editErrors.company && (
              <p className="text-[11px] text-rose-600 mt-1">{editErrors.company}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Graduation Year
              </label>
              <input
                type="number"
                min={1990}
                max={new Date().getFullYear() + 1}
                value={editForm.graduationYear}
                onChange={(e) => setEditForm((f) => ({ ...f, graduationYear: e.target.value }))}
                placeholder="e.g. 2022"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {editErrors.graduationYear && (
                <p className="text-[11px] text-rose-600 mt-1">{editErrors.graduationYear}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Years of Experience
              </label>
              <input
                type="number"
                min={0}
                max={70}
                value={editForm.yearsOfExperience}
                onChange={(e) => setEditForm((f) => ({ ...f, yearsOfExperience: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              {editErrors.yearsOfExperience && (
                <p className="text-[11px] text-rose-600 mt-1">{editErrors.yearsOfExperience}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
            <input
              type="text"
              maxLength={150}
              value={editForm.location}
              onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
              placeholder="e.g. Bengaluru, India"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            {editErrors.location && (
              <p className="text-[11px] text-rose-600 mt-1">{editErrors.location}</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Toast Notification */}
      <Toast
        type={toast.type}
        message={toast.message}
        onClose={() => setToast({ type: 'info', message: '' })}
      />
    </div>
  );
};

export default AlumniDirectoryPage;
