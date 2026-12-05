import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService, workspaceService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadWorkspaces = useCallback(async () => {
    try {
      const res = await workspaceService.getWorkspaces();
      setWorkspaces(res.data?.workspaces || []);
    } catch {
      setWorkspaces([]);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authService.getMe();
      const fetchedUser = res.data?.user || null;
      setUser(fetchedUser);
      if (fetchedUser) {
        await loadWorkspaces();
      } else {
        setWorkspaces([]);
      }
      return fetchedUser;
    } catch {
      setUser(null);
      setWorkspaces([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, [loadWorkspaces]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    const loggedInUser = res.data?.user || null;
    setUser(loggedInUser);
    if (loggedInUser) {
      await loadWorkspaces();
    }
    return res;
  };

  const signup = async (payload) => {
    const res = await authService.signup(payload);
    const createdUser = res.data?.user || null;
    setUser(createdUser);
    if (createdUser) {
      await loadWorkspaces();
    }
    return res;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setWorkspaces([]);
    }
  };

  const updateProfile = async (payload) => {
    const res = await authService.updateProfile(payload);
    if (res.data?.user) {
      setUser(res.data.user);
    }
    return res;
  };

  const switchWorkspace = async (workspaceId) => {
    const res = await workspaceService.switchWorkspace(workspaceId);
    if (res.data?.user) {
      setUser(res.data.user);
    }
    await loadWorkspaces();
    return res;
  };

  const createWorkspace = async (payload) => {
    const res = await workspaceService.createWorkspace(payload);
    await refreshUser();
    return res;
  };

  const updateWorkspace = async (id, payload) => {
    const res = await workspaceService.updateWorkspace(id, payload);
    await refreshUser();
    return res;
  };

  const activeWorkspace =
    workspaces.find(
      (w) => String(w._id) === String(user?.activeWorkspace?._id || user?.activeWorkspace)
    ) ||
    workspaces[0] ||
    null;

  return (
    <AuthContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        signup,
        logout,
        refreshUser,
        updateProfile,
        switchWorkspace,
        createWorkspace,
        updateWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
};

