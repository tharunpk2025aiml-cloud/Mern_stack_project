const SystemBanner = () => {
  const envLabel = import.meta.env.VITE_APP_ENV || 'development';

  return (
    <div className="w-full bg-navy-900 text-slate-100 text-xs font-medium py-1.5 px-4 text-center tracking-wide border-b border-navy-800 select-none">
      PulseWorks AI | {envLabel}
    </div>
  );
};

export default SystemBanner;

