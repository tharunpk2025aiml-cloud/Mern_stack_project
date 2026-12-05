import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  CheckSquare,
  BarChart3,
  Settings,
  ShieldCheck,
  Search,
  LogOut,
  Menu,
  X,
  Layers,
  Briefcase,
  Loader2,
} from 'lucide-react';
import SystemBanner from '../components/common/SystemBanner';
import { StatusBadge, PriorityBadge } from '../components/common/Badges';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { taskService } from '../services/taskService';

const AppLayout = () => {
  const { user, workspaces, activeWorkspace, switchWorkspace, logout, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await taskService.getTasks({ search: trimmed });
        if (!cancelled) {
          setSearchResults(res.data?.tasks || []);
        }
      } catch {
        if (!cancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeWorkspace?._id]);

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const handleWorkspaceChange = async (e) => {
    const id = e.target.value;
    try {
      await switchWorkspace(id);
      toast.success('Workspace switched');
    } catch {
      toast.error('Failed to switch workspace');
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const navItems = [
    { to: '/tasks', label: 'Tasks', icon: CheckSquare },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ];

  const renderNavLinks = () => (
    <nav className="space-y-1 px-3 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-navy-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fb] overflow-x-hidden">
      <SystemBanner />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/90 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/tasks" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-700 text-white shadow-xs">
              <Layers className="h-5 w-5" />
            </div>
            <span className="hidden sm:inline text-base font-bold tracking-tight text-slate-900">
              PulseWorks AI
            </span>
          </Link>
        </div>

        {/* Global Task Search */}
        <div ref={searchBoxRef} className="relative flex-1 max-w-md">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search tasks by title, description, status, priority..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-navy-600 focus:outline-none focus:ring-2 focus:ring-navy-600/15 transition-all"
            />
          </div>

          {searchOpen && searchQuery.trim() !== '' && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl border border-slate-200 bg-white shadow-xl z-40 max-h-80 overflow-y-auto">
              {searching ? (
                <div className="flex items-center justify-center gap-2 p-4 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-navy-700" />
                  Searching tasks...
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-500">
                  No tasks match &ldquo;{searchQuery.trim()}&rdquo;
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {searchResults.map((task) => (
                    <li key={task._id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          navigate(`/tasks/${task._id}`);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {task.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StatusBadge status={task.status} />
                          <PriorityBadge priority={task.priority} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* User Profile & Logout */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-700 text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="hidden md:block text-left leading-tight">
              <p className="text-sm font-medium text-slate-900 truncate max-w-[140px]">
                {user?.name}
              </p>
              <p className="text-[11px] font-medium text-slate-500 capitalize">
                {user?.role}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-red-600 transition-colors"
            title="Log out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200/90 shrink-0">
          {workspaces.length > 0 && (
            <div className="px-4 pt-4 pb-2 border-b border-slate-100">
              <label
                htmlFor="sidebar-workspace"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                <Briefcase className="h-3.5 w-3.5" />
                Workspace
              </label>
              <select
                id="sidebar-workspace"
                value={activeWorkspace?._id || ''}
                onChange={handleWorkspaceChange}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-navy-600 focus:outline-none"
              >
                {workspaces.map((ws) => (
                  <option key={ws._id} value={ws._id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        </aside>

        {/* Mobile Drawer Sidebar */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="relative w-64 max-w-[80vw] bg-white h-full shadow-xl flex flex-col z-10">
              <div className="flex items-center justify-between px-4 h-16 border-b border-slate-100">
                <span className="text-base font-bold text-slate-900">PulseWorks AI</span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-700 rounded-lg"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {workspaces.length > 0 && (
                <div className="px-4 pt-4 pb-2 border-b border-slate-100">
                  <label
                    htmlFor="mobile-workspace"
                    className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
                  >
                    <Briefcase className="h-3.5 w-3.5" />
                    Workspace
                  </label>
                  <select
                    id="mobile-workspace"
                    value={activeWorkspace?._id || ''}
                    onChange={handleWorkspaceChange}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws._id} value={ws._id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;

