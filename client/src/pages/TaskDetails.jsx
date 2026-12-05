import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Edit3, Trash2, User } from 'lucide-react';
import { taskService } from '../services/taskService';
import { extractApiError } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatDateDDMMYYYY, isTaskOverdue } from '../utils/dateFormat';
import { StatusBadge, PriorityBadge } from '../components/common/Badges';
import Spinner from '../components/common/Spinner';
import TaskFormModal from '../components/modals/TaskFormModal';
import ConfirmModal from '../components/modals/ConfirmModal';
import AttachmentManager from '../components/tasks/AttachmentManager';
import AiPanels from '../components/tasks/AiPanels';

const TaskDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await taskService.getTaskById(id);
      setTask(res.data?.task || null);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load task details');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  const handleEditSubmit = async (payload) => {
    const res = await taskService.updateTask(id, payload);
    setTask(res.data?.task);
    toast.success('Task updated successfully');
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await taskService.deleteTask(id);
      toast.success('Task deleted successfully');
      navigate('/tasks', { replace: true });
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete task'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner size="lg" label="Loading task details..." />
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="max-w-lg mx-auto rounded-2xl bg-white border border-slate-200 p-8 text-center shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900">Unable to load task</h2>
        <p className="mt-2 text-sm text-slate-600">{error || 'Task not found.'}</p>
        <Link
          to="/tasks"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy-700 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tasks
        </Link>
      </div>
    );
  }

  const overdue = isTaskOverdue(task);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-navy-700 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tasks
        </Link>
      </div>

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT SECTION */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                  {overdue && (
                    <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-medium text-red-700">
                      Overdue
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-slate-900 break-words">{task.title}</h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Description
              </h2>
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {task.description || 'No description provided for this task.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  Due Date
                </span>
                <p className={`mt-1 font-semibold ${overdue ? 'text-red-600' : 'text-slate-900'}`}>
                  {task.dueDate ? formatDateDDMMYYYY(task.dueDate) : 'Not set'}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  Created Date
                </span>
                <p className="mt-1 font-semibold text-slate-900">
                  {formatDateDDMMYYYY(task.createdAt)}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <User className="h-3.5 w-3.5" />
                  Created By
                </span>
                <p className="mt-1 font-semibold text-slate-900 truncate">
                  {task.createdBy?.name || 'Workspace member'}
                </p>
              </div>
            </div>
          </div>

          <AttachmentManager
            taskId={task._id}
            attachments={task.attachments || []}
            onTaskUpdated={setTask}
          />
        </div>

        {/* RIGHT SECTION */}
        <div className="lg:col-span-5">
          <AiPanels task={task} onTaskUpdated={setTask} />
        </div>
      </div>

      <TaskFormModal
        isOpen={editOpen}
        mode="edit"
        initialTask={task}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
      />

      <ConfirmModal
        isOpen={deleteOpen}
        title="Delete Task"
        message={`Are you sure you want to delete "${task.title}"? All associated attachments and documents will also be removed permanently.`}
        confirmText="Delete Task"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
};

export default TaskDetails;

