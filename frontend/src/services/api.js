import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('tg_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle session expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (!error.config.url.includes('/auth/login')) {
        localStorage.removeItem('tg_token');
        localStorage.removeItem('tg_user');
      }
    }
    return Promise.reject(error);
  }
);

// API Service functions
export const metaService = {
  getOptions: () => api.get('/meta/options'),
};

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => {
    if (data instanceof FormData) {
      return api.post('/auth/register', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    return api.post('/auth/register', data);
  },
  getMe: () => api.get('/auth/me'),
  updateAdminSettings: (data) => api.put('/auth/admin/settings', data),
};

export const userService = {
  getUsers: (params) => api.get('/users', { params }),
  getUserById: (id) => api.get(`/users/${id}`),
  updateProfile: (data) => api.put('/users/profile', data),
};

export const facultyService = {
  getAlumni: (params) => api.get('/faculty/alumni', { params }),
  getAlumniFilters: () => api.get('/faculty/alumni/filters'),
  getAlumniById: (id) => api.get(`/faculty/alumni/${id}`),
  updateAlumni: (id, data) => api.put(`/faculty/alumni/${id}`, data),
};

export const connectionService = {
  getConnections: () => api.get('/connections'),
  requestConnection: (recipientId) => api.post(`/connections/request/${recipientId}`),
  acceptConnection: (connectionId) => api.put(`/connections/${connectionId}/accept`),
  declineConnection: (connectionId) => api.put(`/connections/${connectionId}/decline`),
  removeConnection: (connectionId) => api.delete(`/connections/${connectionId}`),
  checkStatus: (userId) => api.get(`/connections/status/${userId}`),
};

export const mentorshipService = {
  getMentors: (params) => api.get('/mentorship/mentors', { params }),
  requestMentorship: (mentorId, message) => api.post(`/mentorship/request/${mentorId}`, { message }),
  getMyMentors: () => api.get('/mentorship/my-mentors'),
  getMentorshipRequests: () => api.get('/mentorship/requests'),
  acceptMentorship: (requestId) => api.put(`/mentorship/requests/${requestId}/accept`),
  declineMentorship: (requestId) => api.put(`/mentorship/requests/${requestId}/decline`),
};

export const chatService = {
  getConversations: () => api.get('/chat/conversations'),
  getMessages: (targetUserId) => api.get(`/chat/messages/${targetUserId}`),
  sendMessage: (targetUserId, text) => api.post(`/chat/messages/${targetUserId}`, { text }),
};

export const resourceService = {
  getResources: (params) => api.get('/resources', { params }),
  uploadResource: (formData) =>
    api.post('/resources/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  downloadResource: (id) => api.post(`/resources/${id}/download`),
  deleteResource: (id) => api.delete(`/resources/${id}`),
};

export const projectService = {
  getProjects: (params) => api.get('/projects', { params }),
  getProjectById: (id) => api.get(`/projects/${id}`),
  createProject: (data) => api.post('/projects', data),
  joinProject: (id) => api.post(`/projects/${id}/join`),
  updateProject: (id, data) => api.put(`/projects/${id}`, data),
};

export const feedbackService = {
  getMyFeedback: () => api.get('/feedback/my'),
  submitFeedback: (data) => api.post('/feedback', data),
  getAdminFeedback: (params) => api.get('/feedback/admin', { params }),
  updateFeedbackStatus: (id, status) => api.put(`/feedback/admin/${id}/status`, { status }),
};

export const notificationService = {
  getNotifications: () => api.get('/notifications'),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

export const adminService = {
  getOverview: () => api.get('/admin/overview'),
  getApprovals: () => api.get('/admin/approvals'),
  getPendingUsers: () => api.get('/admin/users/pending'),
  getRejectedUsers: () => api.get('/admin/users/rejected'),
  approveUser: (id) => api.patch(`/admin/users/${id}/approve`),
  rejectUser: (id) => api.patch(`/admin/users/${id}/reject`),
  acceptApproval: (id) => api.put(`/admin/approvals/${id}/accept`),
  rejectApproval: (id) => api.put(`/admin/approvals/${id}/reject`),
  getUsers: (params) => api.get('/admin/users', { params }),
  updateUserStatus: (id, status) => api.put(`/admin/users/${id}/status`, { status }),
  updateUserRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  runGraduationSweep: (dryRun = false) => api.post('/admin/graduation/run', { dryRun }),
  getReportData: (type, params = {}) => api.get(`/admin/reports/${type}`, { params }),
  getReportJson: (params = {}) => api.get('/admin/reports/export', { params: { format: 'json', ...params } }),
  exportReportCsv: (type, params = {}) =>
    api.get('/admin/reports/export', {
      params: { type, format: 'csv', ...params },
      responseType: 'blob',
    }),
};

export default api;
