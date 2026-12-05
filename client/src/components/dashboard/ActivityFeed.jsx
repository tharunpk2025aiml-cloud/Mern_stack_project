import { Activity as ActivityIcon } from 'lucide-react';
import { formatDateTime } from '../../utils/dateFormat';

const ACTION_DOT = {
  task_created: 'bg-emerald-500',
  task_updated: 'bg-blue-500',
  status_changed: 'bg-indigo-500',
  task_deleted: 'bg-red-500',
  attachment_uploaded: 'bg-amber-500',
  attachment_deleted: 'bg-orange-500',
  document_uploaded: 'bg-violet-500',
  document_deleted: 'bg-rose-500',
  workspace_created: 'bg-navy-700',
  workspace_updated: 'bg-slate-600',
};

const ActivityFeed = ({ activities = [], loading = false }) => {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <ActivityIcon className="h-4 w-4 text-navy-700" />
          <h2 className="text-base font-semibold text-slate-900">Recent Workspace Activity</h2>
        </div>
        <span className="text-xs text-slate-400">{activities.length} events</span>
      </div>

      {loading ? (
        <div className="py-6 text-center text-sm text-slate-400">Loading activities...</div>
      ) : activities.length === 0 ? (
        <div className="py-6 text-center text-sm text-slate-500">
          No workspace activities recorded yet. Create or update a task to see live events.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {activities.map((item) => (
            <li key={item._id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
              <span
                className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${
                  ACTION_DOT[item.action] || 'bg-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-800">{item.description}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>{item.user?.name || 'Workspace member'}</span>
                  <span>&bull;</span>
                  <span>{formatDateTime(item.timestamp)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ActivityFeed;

