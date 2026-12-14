import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Sparkles, Menu, X, Compass, CalendarCheck, Globe, LayoutDashboard } from 'lucide-react';
import { useAuth, getDashboardPathByRole } from '../context/AuthContext';

export default function PublicLayout() {
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { to: '/events', label: 'Explore Events', icon: Compass },
    { to: '/external-events', label: 'External Events', icon: Globe },
  ];

  if (isAuthenticated && user?.role === 'student') {
    navLinks.push({ to: '/student/ai-finder', label: 'AI Event Finder', icon: Sparkles });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-950 text-white shadow-sm">
              <CalendarCheck className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Event<span className="text-indigo-600">Hive</span>
              </span>
              <p className="hidden text-[10px] font-medium tracking-wide text-slate-500 sm:block">
                Discover. Register. Participate.
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <Link
                  to={getDashboardPathByRole(user.role)}
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="btn-secondary px-3.5 py-2 text-xs"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary px-4 py-2 text-xs">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary px-4 py-2 text-xs">
                  Student Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {navLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                {isAuthenticated ? (
                  <>
                    <Link
                      to={getDashboardPathByRole(user.role)}
                      onClick={() => setMobileOpen(false)}
                      className="btn-primary w-full"
                    >
                      Dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setMobileOpen(false);
                      }}
                      className="btn-secondary w-full"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="btn-secondary w-full"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="btn-primary w-full"
                    >
                      Student Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div>
            <p className="text-sm font-bold text-slate-900">
              EventHive — College-Wide Event Discovery & Management
            </p>
            <p className="text-xs text-slate-500">Discover. Register. Participate.</p>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
            <Link to="/events" className="hover:text-indigo-600">
              Explore Events
            </Link>
            <Link to="/external-events" className="hover:text-indigo-600">
              External Events
            </Link>
            <Link to="/login" className="hover:text-indigo-600">
              Portal Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
