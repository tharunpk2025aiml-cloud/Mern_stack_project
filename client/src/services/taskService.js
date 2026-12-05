import api from './api';

export const taskService = {
  getTasks: async (params = {}) => {
    const { data } = await api.get('/tasks', { params });
    return data;
  },
  createTask: async (payload) => {
    const { data } = await api.post('/tasks', payload);
    return data;
  },
  getTaskById: async (id) => {
    const { data } = await api.get(`/tasks/${id}`);
    return data;
  },
  updateTask: async (id, payload) => {
    const { data } = await api.patch(`/tasks/${id}`, payload);
    return data;
  },
  deleteTask: async (id) => {
    const { data } = await api.delete(`/tasks/${id}`);
    return data;
  },
  getAnalytics: async (params = {}) => {
    const { data } = await api.get('/tasks/analytics', { params });
    return data;
  },
  getActivities: async (params = {}) => {
    const { data } = await api.get('/tasks/activities', { params });
    return data;
  },
  uploadAttachment: async (taskId, file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post(`/tasks/${taskId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return data;
  },
  deleteAttachment: async (taskId, attachmentId) => {
    const { data } = await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
    return data;
  },
};

