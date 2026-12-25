import React, { useState, useEffect } from 'react';
import {
  Search,
  Upload,
  BookOpen,
  FileText,
  Video,
  FileCode,
  Download,
  Eye,
  Plus,
  Filter,
  Trash2,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resourceService } from '../services/api';
import Modal from '../components/Modal';
import Toast from '../components/Toast';

// Types the browser can render natively in a new tab (kept in sync with the backend check)
const canPreviewInline = (mimeType = '') =>
  ['application/pdf', 'image/', 'video/', 'audio/', 'text/plain'].some((prefix) =>
    mimeType.startsWith(prefix)
  );

export const ResourcesPage = () => {
  const { user, isStudent, isFaculty, isAlumni, isAdmin } = useAuth();
  const canUpload = isFaculty || isAlumni || isAdmin;

  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All');

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Computer Science');
  const [subject, setSubject] = useState('');
  const [resourceType, setResourceType] = useState('document');
  const [uploadError, setUploadError] = useState('');

  // Lightweight notice for view/download feedback (unsupported preview, failures, etc.)
  const [notice, setNotice] = useState(null);

  const categories = [
    'All',
    'Computer Science',
    'Information Technology',
    'Algorithms',
    'Software Engineering',
    'Cloud Computing',
    'Artificial Intelligence',
    'Electronics',
  ];

  const types = [
    { value: 'All', label: 'All Types' },
    { value: 'note', label: 'Lecture Notes' },
    { value: 'video', label: 'Workshop Video' },
    { value: 'document', label: 'Document/Slides' },
    { value: 'research_paper', label: 'Research Paper' },
    { value: 'other', label: 'Other' },
  ];

  const fetchResources = async () => {
    setLoading(true);
    try {
      const res = await resourceService.getResources({
        search: searchQuery || undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        type: selectedType !== 'All' ? selectedType : undefined,
      });
      setResources(res.data.resources || []);
    } catch (err) {
      console.error('Failed to load resources:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [selectedCategory, selectedType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchResources();
  };

  const handleFileChange = (e) => {
    const selected = e.target.files[0];
    if (selected) {
      const allowedExts = ['.pdf', '.jpg', '.jpeg', '.png'];
      const ext = '.' + selected.name.split('.').pop().toLowerCase();
      if (!allowedExts.includes(ext)) {
        setUploadError('Invalid file type. Only PDF, JPG, JPEG, and PNG files are allowed.');
        e.target.value = '';
        setFile(null);
        return;
      }
      if (selected.size > 10 * 1024 * 1024) {
        setUploadError('File size exceeds maximum limit of 10 MB.');
        e.target.value = '';
        setFile(null);
        return;
      }
      setUploadError('');
      setFile(selected);
      // Auto-populate title if empty
      if (!title) {
        setTitle(selected.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file || !title.trim() || !category.trim()) {
      setUploadError('Please select a file and provide title and category.');
      return;
    }

    setUploadLoading(true);
    setUploadError('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('description', description);
    formData.append('category', category);
    formData.append('subject', subject);
    formData.append('type', resourceType);

    try {
      await resourceService.uploadResource(formData);
      setUploadModalOpen(false);
      setFile(null);
      setTitle('');
      setDescription('');
      setSubject('');
      fetchResources();
    } catch (err) {
      console.error('Upload error:', err);
      setUploadError(err.response?.data?.message || 'Failed to upload file.');
    } finally {
      setUploadLoading(false);
    }
  };

  const getBackendBase = () => {
    const apiUrl = import.meta.env.VITE_API_URL;
    if (apiUrl && !apiUrl.startsWith('/')) {
      return apiUrl.replace(/\/api\/?$/, '');
    }
    return '';
  };

  const handleDownload = async (resource) => {
    try {
      const token = localStorage.getItem('tg_token') || '';
      const base = getBackendBase();
      const downloadUrl = `${base}/api/resources/${resource._id}/download-file?token=${encodeURIComponent(token)}`;

      setResources((prev) =>
        prev.map((r) =>
          r._id === resource._id ? { ...r, downloadCount: (r.downloadCount || 0) + 1 } : r
        )
      );

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = resource.fileName || 'document.pdf';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download file:', err);
      setNotice({ type: 'error', message: 'Failed to download the file. Please try again.' });
    }
  };

  const handleView = (resource) => {
    const token = localStorage.getItem('tg_token') || '';
    const base = getBackendBase();
    const viewUrl = `${base}/api/resources/${resource._id}/view?token=${encodeURIComponent(token)}`;
    window.open(viewUrl, '_blank', 'noopener,noreferrer');
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'video':
        return <Video className="w-5 h-5 text-rose-500" />;
      case 'note':
        return <FileText className="w-5 h-5 text-amber-500" />;
      case 'research_paper':
        return <BookOpen className="w-5 h-5 text-purple-500" />;
      case 'document':
      default:
        return <FileCode className="w-5 h-5 text-sky-500" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header section with upload button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 tracking-tight">Academic Resources</h1>
          <p className="text-xs text-slate-500 mt-1">
            Browse verified study materials, research papers, and technical lecture series
          </p>
        </div>

        {/* Upload Button: Visible & Enabled only for Faculty & Alumni (hidden/disabled for students) */}
        {canUpload ? (
          <button
            onClick={() => setUploadModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all self-start sm:self-auto"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Resource</span>
          </button>
        ) : (
          <div className="text-xs text-slate-400 bg-slate-100 px-3.5 py-2 rounded-xl flex items-center gap-1.5 self-start sm:self-auto">
            <Lock className="w-3.5 h-3.5" />
            <span>Uploads restricted to Faculty & Alumni</span>
          </div>
        )}
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search bar */}
          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by title, subject, category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-24 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1 px-3 py-1.5 rounded-lg bg-navy-800 text-white text-xs font-semibold"
            >
              Search
            </button>
          </form>

          {/* Type dropdown */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-navy-800/20"
          >
            {types.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* Category filter chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
          <Filter className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold flex-shrink-0 transition-all ${
                selectedCategory === cat
                  ? 'bg-navy-800 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Resources Cards Grid */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading resources...</div>
      ) : resources.length === 0 ? (
        <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400">
          <BookOpen className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <h3 className="text-sm font-bold text-navy-800">No resources found</h3>
          <p className="text-xs text-slate-500 mt-1">Try adjusting your search query or filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resources.map((res) => (
            <div
              key={res._id}
              className="bg-white p-6 rounded-2xl border border-slate-100 card-shadow card-hover flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    {getTypeIcon(res.type)}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                    {res.category}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-navy-800 leading-snug line-clamp-2">
                  {res.title}
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {res.description || 'No description provided.'}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-navy-800 text-white flex items-center justify-center text-[10px] font-bold">
                    {res.uploadedBy?.name?.[0] || 'U'}
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    <span className="font-semibold">{res.uploadedBy?.name}</span> •{' '}
                    <span className="text-slate-400 capitalize">{res.uploadedBy?.role}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-3 font-medium">
                  <span>{formatFileSize(res.fileSizeBytes)}</span>
                  <span>{res.downloadCount || 0} downloads</span>
                  <span>{new Date(res.createdAt).toLocaleDateString()}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleView(res)}
                    className="py-2 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    onClick={() => handleDownload(res)}
                    className="py-2 px-3 rounded-xl bg-navy-800 text-white hover:bg-navy-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Resource Modal (Faculty & Alumni Only) */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Academic Resource"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
              {uploadError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Select File <span className="text-rose-500">*</span>
            </label>
            <input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-navy-800 file:text-white hover:file:bg-navy-900 cursor-pointer"
            />
            {file && (
              <p className="mt-1 text-[11px] text-slate-400">
                Size: {formatFileSize(file.size)} | Type: {file.type || 'unknown'}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Distributed Systems Lecture 4 Notes"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
            >
              {categories
                .filter((c) => c !== 'All')
                .map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subject / Topic Tag
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Cloud Architecture, Operating Systems"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Resource Type
            </label>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20 bg-white"
            >
              <option value="note">Lecture Notes</option>
              <option value="document">Document / Presentation</option>
              <option value="video">Workshop Video</option>
              <option value="research_paper">Research Paper</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of the resource contents..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <button
            type="submit"
            disabled={uploadLoading}
            className="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
          >
            {uploadLoading ? 'Uploading & Processing...' : 'Upload Now'}
          </button>
        </form>
      </Modal>

      {notice && (
        <Toast
          type={notice.type}
          message={notice.message}
          onClose={() => setNotice(null)}
        />
      )}
    </div>
  );
};

export default ResourcesPage;
