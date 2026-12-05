import api from './api';

export const aiService = {
  summarizeTask: async (taskId) => {
    const { data } = await api.post(`/ai/tasks/${taskId}/summarize`);
    return data;
  },
  uploadDocument: async (taskId, file, onUploadProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post(`/ai/tasks/${taskId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return data;
  },
  deleteDocument: async (taskId, documentId) => {
    const { data } = await api.delete(`/ai/tasks/${taskId}/documents/${documentId}`);
    return data;
  },
  askDocuments: async (taskId, question) => {
    const { data } = await api.post(`/ai/tasks/${taskId}/ask`, { question });
    return data;
  },
  getAdminOverview: async () => {
    const { data } = await api.get('/admin/users');
    return data;
  },
  updateAdminUser: async (userId, payload) => {
    const { data } = await api.patch(`/admin/users/${userId}`, payload);
    return data;
  },
};

