import { useState, useEffect, useCallback } from 'react';
import { Users, CheckSquare, UserCheck, Shield } from 'lucide-react';
import { aiService } from '../services/aiService';
import { extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, formatDateTime } from '../utils/dateFormat';
import Spinner from '../components/common/Spinner';

const Admin = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await aiService.getAdminOverview();
      setData(res.data || null);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load admin dashboard');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAdminOverview();
  }, [loadAdminOverview]);

  const handleToggleActive = async (targetUser) => {
    setUpdatingId(targetUser._id);
    try {
      await aiService.updateAdminUser(targetUser._id, {
        isActive: !targetUser.isActive,
      });
      toast.success(
        `User "${targetUser.name}" ${targetUser.isActive ? 'deactivated' : 'activated'}`
      );
      await loadAdminOverview();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update user status'));
    } finally {
      setUpdatingId('');
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner size="lg" label="Loading administrator dashboard..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm text-red-700">{error || 'Unable to load admin data.'}</p>
        <button
          type="button"
          onClick={loadAdminOverview}
          className="mt-3 rounded-xl bg-white border border-red-200 px-4 py-2 text-xs font-semibold text-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats, users, recentActivities } = data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor registered users, roles, system tasks, and workspace activity.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Registered Users</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.totalUsers}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Tasks</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.totalTasks}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <CheckSquare className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Active Members</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.activeMembers}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <UserCheck className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Registered Users</h2>
          <span className="text-xs text-slate-400">{users.length} accounts</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Created Date</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => {
                const isSelf = u._id === currentUser?._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{u.name}</td>
                    <td className="px-6 py-3.5 text-slate-600">{u.email}</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          u.role === 'admin'
                            ? 'bg-navy-50 text-navy-700 border border-navy-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {u.role === 'admin' && <Shield className="h-3 w-3" />}
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {formatDateDDMMYYYY(u.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {isSelf ? (
                        <span className="text-xs text-slate-400">Current Admin</span>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === u._id}
                          onClick={() => handleToggleActive(u)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Global Activity Monitor */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Workspace Activity Monitor
        </h2>
        {recentActivities.length === 0 ? (
          <p className="text-sm text-slate-500">No workspace activities recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentActivities.map((act) => (
              <li key={act._id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div>
                  <p className="text-sm text-slate-800">{act.description}</p>
                  <p className="text-xs text-slate-400">
                    {act.user?.name || 'User'} ({act.user?.email || 'N/A'}) &bull; Workspace:{' '}
                    {act.workspace?.name || 'Workspace'}
                  </p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {formatDateTime(act.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default Admin;

