import { useState, useEffect, useCallback } from 'react';
import { ClipboardList } from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractApiError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import TaskCard from '../components/tasks/TaskCard';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import TaskFormModal from '../components/modals/TaskFormModal';
import Spinner from '../components/common/Spinner';

const TABS = ['All', 'To do', 'Doing', 'Done'];

const Tasks = () => {
  const { activeWorkspace } = useAuth();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [activeTab, setActiveTab] = useState('All');
  const [loading, setLoading] = useState(true);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setActivitiesLoading(true);
    setError('');
    try {
      const [tasksRes, activitiesRes] = await Promise.all([
        taskService.getTasks(),
        taskService.getActivities({ limit: 15 }),
      ]);
      setTasks(tasksRes.data?.tasks || []);
      setActivities(activitiesRes.data?.activities || []);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load workspace tasks');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setActivitiesLoading(false);
    }
  }, [activeWorkspace?._id, toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleCreateTask = async (payload) => {
    const res = await taskService.createTask({
      ...payload,
      workspaceId: activeWorkspace?._id,
    });
    toast.success(res.message || 'Task created successfully');
    await fetchDashboardData();
  };

  const filteredTasks =
    activeTab === 'All' ? tasks : tasks.filter((t) => t.status === activeTab);

  const countForTab = (tab) =>
    tab === 'All' ? tasks.length : tasks.filter((t) => t.status === tab).length;

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track progress, manage priorities, and collaborate across{' '}
            <span className="font-medium text-slate-700">
              {activeWorkspace?.name || 'your workspace'}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 transition-colors shadow-xs shrink-0"
        >
          + New Task
        </button>
      </div>

      {/* Task Status Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {TABS.map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isSelected
                  ? 'bg-navy-700 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {countForTab(tab)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchDashboardData}
            className="rounded-lg bg-white border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Task Card Grid */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner size="lg" label="Loading tasks..." />
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {activeTab === 'All' ? 'No tasks yet' : `No tasks in "${activeTab}"`}
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
            {activeTab === 'All'
              ? 'Get started by creating your first task in this workspace.'
              : 'Create a new task or switch status tabs to see other tasks.'}
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
          >
            + New Task
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTasks.map((task) => (
            <TaskCard key={task._id} task={task} />
          ))}
        </div>
      )}

      {/* Activity Feed */}
      <ActivityFeed activities={activities} loading={activitiesLoading} />

      {/* Create Task Modal */}
      <TaskFormModal
        isOpen={modalOpen}
        mode="create"
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateTask}
      />
    </div>
  );
};

export default Tasks;
