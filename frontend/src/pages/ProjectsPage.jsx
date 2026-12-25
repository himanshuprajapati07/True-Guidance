import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  Plus,
  Users,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Tag,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/api';
import Modal from '../components/Modal';

export const ProjectsPage = () => {
  const { user, isStudent } = useAuth();

  const [activeTab, setActiveTab] = useState('all'); // 'all', 'my', 'in_progress', 'completed'
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create Project modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newRequirements, setNewRequirements] = useState('');
  const [newMaxMembers, setNewMaxMembers] = useState(4);
  const [newDueDate, setNewDueDate] = useState('');
  const [createError, setCreateError] = useState('');

  // Project Details modal state
  const [selectedProject, setSelectedProject] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [ownerStatus, setOwnerStatus] = useState('');
  const [ownerProgress, setOwnerProgress] = useState(0);
  const [actionMessage, setActionMessage] = useState('');

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await projectService.getProjects({ tab: activeTab });
      setProjects(res.data.projects || []);
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [activeTab]);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim()) {
      setCreateError('Title and description are required.');
      return;
    }

    setCreateLoading(true);
    setCreateError('');

    try {
      await projectService.createProject({
        title: newTitle,
        description: newDescription,
        tags: newTags,
        requirements: newRequirements,
        maxMembers: newMaxMembers,
        dueDate: newDueDate || null,
      });

      setCreateModalOpen(false);
      setNewTitle('');
      setNewDescription('');
      setNewTags('');
      setNewRequirements('');
      fetchProjects();
    } catch (err) {
      console.error('Project creation failed:', err);
      setCreateError(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleJoinProject = async (projectId) => {
    setActionMessage('');
    try {
      const res = await projectService.joinProject(projectId);
      setActionMessage(res.data.message || 'Joined project successfully!');
      if (selectedProject && selectedProject._id === projectId) {
        setSelectedProject(res.data.project);
      }
      fetchProjects();
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Failed to join project.');
    }
  };

  const handleOpenDetails = (proj) => {
    setSelectedProject(proj);
    setOwnerStatus(proj.status);
    setOwnerProgress(proj.progressPercent || 0);
    setActionMessage('');
    setDetailModalOpen(true);
  };

  const handleUpdateByOwner = async () => {
    if (!selectedProject) return;
    try {
      const res = await projectService.updateProject(selectedProject._id, {
        status: ownerStatus,
        progressPercent: ownerProgress,
      });
      setSelectedProject(res.data.project);
      setActionMessage('Project status and progress updated.');
      fetchProjects();
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Failed to update.');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Completed</span>;
      case 'in_progress':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800">In Progress</span>;
      case 'planning':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">Planning</span>;
      case 'open':
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Open to Join</span>;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 tracking-tight">Collaborative Projects</h1>
          <p className="text-xs text-slate-500 mt-1">
            Build university capstones, research software, and multidisciplinary student teams
          </p>
        </div>

        {/* Create Project: available to EVERY role */}
        <button
          onClick={() => setCreateModalOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Project</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'all', label: 'All Projects' },
          { id: 'my', label: 'My Projects' },
          { id: 'in_progress', label: 'In Progress' },
          { id: 'completed', label: 'Completed' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-navy-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Project Cards Grid */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400">
          <FolderKanban className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <h3 className="text-sm font-bold text-navy-800">No projects found in this tab</h3>
          <p className="text-xs text-slate-500 mt-1">Create the first project or explore another tab.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((proj) => {
            const isOwner = (proj.owner?._id || proj.owner).toString() === (user.id || user._id).toString();
            const isMember = proj.members?.some(
              (m) => (m._id || m).toString() === (user.id || user._id).toString()
            );

            return (
              <div
                key={proj._id}
                className="bg-white p-6 rounded-2xl border border-slate-100 card-shadow card-hover flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    {getStatusBadge(proj.status)}
                    {proj.dueDate && (
                      <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium">
                        <Calendar className="w-3 h-3" />
                        {new Date(proj.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-navy-800 tracking-tight leading-snug">
                    {proj.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 line-clamp-3 leading-relaxed">
                    {proj.description}
                  </p>

                  {/* Tags */}
                  {proj.tags && proj.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {proj.tags.map((tag, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100">
                  {/* Progress Bar */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1.5">
                      <span>Progress</span>
                      <span>{proj.progressPercent || 0}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-sky-600 h-full rounded-full transition-all duration-500"
                        style={{ width: `${proj.progressPercent || 0}%` }}
                      />
                    </div>
                  </div>

                  {/* Members & Action buttons */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Users className="w-4 h-4 text-slate-400" />
                      <span>
                        {proj.members?.length || 1}/{proj.maxMembers || 4} members
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenDetails(proj)}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors"
                      >
                        View Details
                      </button>

                      {/* Join Project: Students Only */}
                      {isStudent && !isMember && proj.status === 'open' && (
                        <button
                          onClick={() => handleJoinProject(proj._id)}
                          className="px-3.5 py-1.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold transition-colors shadow-xs"
                        >
                          Join
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal (Any Role) */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create New Project"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          {createError && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
              {createError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. AI-Powered Smart Campus Navigation"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Detailed description of project goals, stack, and deliverables..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Max Members
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={newMaxMembers}
                onChange={(e) => setNewMaxMembers(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Target Due Date
              </label>
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tech Tags (comma separated)
            </label>
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="e.g. React, Python, Machine Learning"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Requirements to Join
            </label>
            <textarea
              rows={2}
              value={newRequirements}
              onChange={(e) => setNewRequirements(e.target.value)}
              placeholder="Prerequisites, skills needed, or department preference..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>

          <button
            type="submit"
            disabled={createLoading}
            className="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
          >
            {createLoading ? 'Publishing Project...' : 'Create Project'}
          </button>
        </form>
      </Modal>

      {/* Project Details Modal */}
      {selectedProject && (
        <Modal
          isOpen={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
          title={selectedProject.title}
          maxWidth="max-w-xl"
        >
          <div className="space-y-4">
            {actionMessage && (
              <div className="p-3 rounded-xl bg-sky-50 text-sky-800 text-xs font-medium">
                {actionMessage}
              </div>
            )}

            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              {getStatusBadge(selectedProject.status)}
              <div className="text-xs text-slate-500 font-medium">
                Owner:{' '}
                <span className="font-bold text-navy-800">
                  {selectedProject.owner?.name} ({selectedProject.owner?.role})
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Description
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedProject.description}
              </p>
            </div>

            {selectedProject.requirements && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Requirements to Join
                </h4>
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {selectedProject.requirements}
                </p>
              </div>
            )}

            {/* Members list */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Team Members ({selectedProject.members?.length || 0}/{selectedProject.maxMembers})
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {selectedProject.members?.map((m) => (
                  <div
                    key={m._id}
                    className="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center gap-2.5"
                  >
                    <div className="w-7 h-7 rounded-full bg-navy-800 text-white flex items-center justify-center text-xs font-bold">
                      {m.name?.[0] || 'U'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">{m.name}</div>
                      <div className="text-[10px] text-slate-400 capitalize truncate">
                        {m.role} • {m.department}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Owner update controls: updatable by project owner */}
            {(selectedProject.owner?._id || selectedProject.owner).toString() ===
              (user.id || user._id).toString() && (
              <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-100 space-y-3">
                <h4 className="text-xs font-bold text-navy-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  Owner Controls: Update Progress & Status
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Status
                    </label>
                    <select
                      value={ownerStatus}
                      onChange={(e) => setOwnerStatus(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                      <option value="planning">Planning</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Progress: {ownerProgress}%
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={ownerProgress}
                      onChange={(e) => setOwnerProgress(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleUpdateByOwner}
                  className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs transition-colors"
                >
                  Save Progress & Status
                </button>
              </div>
            )}

            {/* Student Join Action */}
            {isStudent &&
              !selectedProject.members?.some(
                (m) => (m._id || m).toString() === (user.id || user._id).toString()
              ) &&
              selectedProject.status === 'open' && (
                <button
                  type="button"
                  onClick={() => handleJoinProject(selectedProject._id)}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow transition-colors"
                >
                  Join This Project Team
                </button>
              )}
          </div>
        </Modal>
      )}
    </div>
  );
};

export default ProjectsPage;
