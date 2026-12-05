import { Loader2 } from 'lucide-react';

const Spinner = ({ size = 'md', label = '' }) => {
  const sizeClass = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
  }[size] || 'h-6 w-6';

  return (
    <div className="flex items-center justify-center gap-2 text-slate-500">
      <Loader2 className={`${sizeClass} animate-spin text-navy-700`} />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
};

export default Spinner;

