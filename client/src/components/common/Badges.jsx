export const StatusBadge = ({ status }) => {
  const styles = {
    'To do': 'bg-slate-100 text-slate-700 border-slate-200',
    Doing: 'bg-blue-50 text-blue-700 border-blue-200',
    Done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }[status] || 'bg-slate-100 text-slate-700 border-slate-200';

  const dotColor = {
    'To do': 'bg-slate-500',
    Doing: 'bg-blue-600',
    Done: 'bg-emerald-600',
  }[status] || 'bg-slate-500';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {status}
    </span>
  );
};

export const PriorityBadge = ({ priority }) => {
  const styles = {
    Low: 'bg-slate-50 text-slate-600 border-slate-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200',
    High: 'bg-orange-50 text-orange-700 border-orange-200',
    Urgent: 'bg-red-50 text-red-700 border-red-200',
  }[priority] || 'bg-slate-50 text-slate-600 border-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles}`}
    >
      {priority}
    </span>
  );
};

