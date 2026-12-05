import api from './api';

export const authService = {
  signup: async (payload) => {
    const { data } = await api.post('/auth/signup', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await api.post('/auth/login', payload);
    return data;
  },
  logout: async () => {
    const { data } = await api.post('/auth/logout');
    return data;
  },
  getMe: async () => {
    const { data } = await api.get('/auth/me');
    return data;
  },
  updateProfile: async (payload) => {
    const { data } = await api.patch('/auth/profile', payload);
    return data;
  },
  changePassword: async (payload) => {
    const { data } = await api.patch('/auth/password', payload);
    return data;
  },
};

export const workspaceService = {
  getWorkspaces: async () => {
    const { data } = await api.get('/workspaces');
    return data;
  },
  createWorkspace: async (payload) => {
    const { data } = await api.post('/workspaces', payload);
    return data;
  },
  updateWorkspace: async (id, payload) => {
    const { data } = await api.patch(`/workspaces/${id}`, payload);
    return data;
  },
  switchWorkspace: async (id) => {
    const { data } = await api.post(`/workspaces/${id}/switch`);
    return data;
  },
};

