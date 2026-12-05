import { Outlet } from 'react-router-dom';
import { Layers } from 'lucide-react';
import SystemBanner from '../components/common/SystemBanner';

const PublicLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb]">
      <SystemBanner />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-700 text-white shadow-sm">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-slate-900">PulseWorks AI</span>
            <p className="text-xs text-slate-500">Workspace & Task Intelligence</p>
          </div>
        </div>

        <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default PublicLayout;

