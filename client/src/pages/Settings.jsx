import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Briefcase, LogOut, Plus, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { extractApiError } from '../services/api';
import { formatDateDDMMYYYY } from '../utils/dateFormat';

const Settings = () => {
  const {
    user,
    workspaces,
    activeWorkspace,
    updateProfile,
    createWorkspace,
    switchWorkspace,
    logout,
  } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Workspace creation state
  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceDesc, setWorkspaceDesc] = useState('');
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setEmail(user?.email || '');
  }, [user]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile({ name: name.trim(), email: email.trim() });
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error('Please enter your current password.');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      toast.error('New password must be at least 8 characters with a letter and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to change password'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (workspaceName.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters.');
      return;
    }

    setCreatingWorkspace(true);
    try {
      await createWorkspace({
        name: workspaceName.trim(),
        description: workspaceDesc.trim(),
      });
      toast.success('Workspace created and activated');
      setWorkspaceName('');
      setWorkspaceDesc('');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to create workspace'));
    } finally {
      setCreatingWorkspace(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your account profile, security credentials, and workspaces.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Information */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <User className="h-5 w-5 text-navy-700" />
            <h2 className="text-base font-semibold text-slate-900">Profile Information</h2>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label htmlFor="settings-name" className="block text-sm font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
              />
            </div>

            <div>
              <label htmlFor="settings-email" className="block text-sm font-medium text-slate-700 mb-1">
                Email Address
              </label>
              <input
                id="settings-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition-colors disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-navy-700" />
            <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
              />
            </div>

            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-slate-700 mb-1">
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letter + number"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
              />
            </div>

            <div>
              <label htmlFor="confirm-new-password" className="block text-sm font-medium text-slate-700 mb-1">
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-xl bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition-colors disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Workspaces Management */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-navy-700" />
          <h2 className="text-base font-semibold text-slate-900">Workspaces</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {workspaces.map((ws) => {
            const isActive = activeWorkspace?._id === ws._id;
            return (
              <div
                key={ws._id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  isActive
                    ? 'border-navy-600 bg-navy-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{ws.name}</p>
                  {ws.description && (
                    <p className="text-xs text-slate-500 truncate">{ws.description}</p>
                  )}
                </div>
                {isActive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy-700 px-2.5 py-1 text-xs font-medium text-white shrink-0">
                    <Check className="h-3 w-3" />
                    Active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchWorkspace(ws._id).then(() => toast.success('Workspace switched'))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    Switch
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleCreateWorkspace}
          className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label htmlFor="new-ws-name" className="block text-xs font-medium text-slate-600 mb-1">
              New Workspace Name
            </label>
            <input
              id="new-ws-name"
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder="e.g., Engineering Sprint"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="new-ws-desc" className="block text-xs font-medium text-slate-600 mb-1">
              Description (Optional)
            </label>
            <input
              id="new-ws-desc"
              type="text"
              value={workspaceDesc}
              onChange={(e) => setWorkspaceDesc(e.target.value)}
              placeholder="Team tasks & docs"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-navy-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={creatingWorkspace}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-700 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 transition-colors disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {creatingWorkspace ? 'Creating...' : 'Create Workspace'}
          </button>
        </form>
      </div>

      {/* Account Information & Logout */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1 text-sm">
          <h2 className="text-base font-semibold text-slate-900">Account Information</h2>
          <p className="text-slate-600">
            Role: <span className="font-semibold capitalize text-slate-900">{user?.role}</span>
            {' '}&bull;{' '}
            Member since:{' '}
            <span className="font-medium text-slate-800">
              {formatDateDDMMYYYY(user?.createdAt)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors shrink-0"
        >
          <LogOut className="h-4 w-4" />
          Log Out
        </button>
      </div>
    </div>
  );
};

export default Settings;

