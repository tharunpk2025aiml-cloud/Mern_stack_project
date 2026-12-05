import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Paperclip } from 'lucide-react';
import { StatusBadge, PriorityBadge } from '../common/Badges';
import { formatDateDDMMYYYY, isTaskOverdue } from '../../utils/dateFormat';

const TaskCard = ({ task }) => {
  const navigate = useNavigate();
  const overdue = isTaskOverdue(task);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/tasks/${task._id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/tasks/${task._id}`);
        }
      }}
      className="group cursor-pointer rounded-2xl bg-white border border-slate-200/90 p-5 shadow-xs hover:shadow-md hover:border-navy-600/40 transition-all flex flex-col justify-between gap-4 focus:outline-none focus:ring-2 focus:ring-navy-600/30"
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
        </div>

        <h3 className="text-base font-semibold text-slate-900 group-hover:text-navy-700 transition-colors line-clamp-2">
          {task.title}
        </h3>

        <p className="mt-1.5 text-sm text-slate-500 line-clamp-2 min-h-[2.5rem]">
          {task.description || 'No description provided.'}
        </p>
      </div>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className={`inline-flex items-center gap-1.5 ${overdue ? 'text-red-600 font-medium' : ''}`}>
          <Calendar className="h-3.5 w-3.5" />
          <span>
            Due: {task.dueDate ? formatDateDDMMYYYY(task.dueDate) : 'Not set'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {task.attachments?.length > 0 && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Paperclip className="h-3.5 w-3.5" />
              {task.attachments.length}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            {formatDateDDMMYYYY(task.createdAt)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default TaskCard;
