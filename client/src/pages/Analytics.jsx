import { useState, useEffect, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListChecks,
  TrendingUp,
  Loader,
} from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Spinner from '../components/common/Spinner';
import ActivityFeed from '../components/dashboard/ActivityFeed';

const STATUS_COLORS = {
  'To do': '#64748b',
  Doing: '#2563eb',
  Done: '#10b981',
};

const PRIORITY_COLORS = {
  Low: '#94a3b8',
  Medium: '#f59e0b',
  High: '#f97316',
  Urgent: '#ef4444',
};

const Analytics = () => {
  const { activeWorkspace } = useAuth();
  const toast = useToast();

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await taskService.getAnalytics();
      setAnalytics(res.data || null);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load analytics');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace?._id, toast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner size="lg" label="Calculating workspace analytics..." />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm text-red-700">{error || 'No analytics data available.'}</p>
        <button
          type="button"
          onClick={fetchAnalytics}
          className="mt-3 rounded-xl bg-white border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  const { summary, byStatus, byPriority, recentActivity } = analytics;

  const kpiCards = [
    {
      label: 'Total Tasks',
      value: summary.totalTasks,
      icon: ListChecks,
      color: 'text-navy-700 bg-navy-50',
    },
    {
      label: 'Completed',
      value: summary.completedTasks,
      icon: CheckCircle2,
      color: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Pending (To do)',
      value: summary.pendingTasks,
      icon: Clock,
      color: 'text-slate-700 bg-slate-100',
    },
    {
      label: 'In Progress',
      value: summary.inProgressTasks,
      icon: Loader,
      color: 'text-blue-700 bg-blue-50',
    },
    {
      label: 'Overdue',
      value: summary.overdueTasks,
      icon: AlertTriangle,
      color: 'text-red-700 bg-red-50',
    },
    {
      label: 'Completion Rate',
      value: `${summary.completionPercentage}%`,
      icon: TrendingUp,
      color: 'text-indigo-700 bg-indigo-50',
    },
  ];

  const completionOverviewData = [
    { name: 'Completed', value: summary.completedTasks, color: '#10b981' },
    {
      name: 'Remaining',
      value: Math.max(summary.totalTasks - summary.completedTasks, 0),
      color: '#cbd5e1',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time task performance and progress metrics for{' '}
          <span className="font-medium text-slate-700">
            {activeWorkspace?.name || 'your workspace'}
          </span>
          .
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Tasks by Status */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Tasks by Status</h2>
          <p className="text-xs text-slate-500 mb-4">Distribution across workflow stages</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" radius={[8, 8, 0, 0]}>
                  {byStatus.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={STATUS_COLORS[entry.name] || '#1e3a8a'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Tasks by Priority */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Tasks by Priority</h2>
          <p className="text-xs text-slate-500 mb-4">Workload breakdown by urgency level</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byPriority} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" radius={[8, 8, 0, 0]}>
                  {byPriority.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={PRIORITY_COLORS[entry.name] || '#1e3a8a'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Task Completion Overview */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Task Completion Overview
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            {summary.completionPercentage}% of workspace tasks marked Done
          </p>
          {summary.totalTasks === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Create tasks to visualize completion progress.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={completionOverviewData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {completionOverviewData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. Recent Task Activity */}
        <ActivityFeed activities={recentActivity} loading={false} />
      </div>
    </div>
  );
};

export default Analytics;

