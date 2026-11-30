import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, QrCode, LogOut, LayoutDashboard, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import Logo from '../common/Logo.jsx';
import Button from '../common/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/scan', label: 'Scan QR' },
  { to: '/track', label: 'Track Complaint' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, isAdmin, isVendor, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success('Logged out');
      navigate('/');
    } catch {
      toast.error('Could not log out. Please try again.');
    }
  };

  const linkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-navy-50 text-navy-800' : 'text-slate-600 hover:text-navy-800'}`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="page-container flex h-16 items-center justify-between gap-4">
        <Logo subtitle="Railway Food Feedback" />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              Admin Panel
            </NavLink>
          )}
          {isVendor && (
            <NavLink to="/vendor" className={linkClass}>
              Vendor Portal
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {isAuthenticated ? (
            <>
              {!isAdmin && !isVendor && (
                <Button to="/dashboard" variant="ghost" size="sm" icon={LayoutDashboard}>
                  {profile?.full_name?.split(' ')[0] || 'My Account'}
                </Button>
              )}
              <Button variant="secondary" size="sm" icon={LogOut} onClick={handleLogout}>
                Logout
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm">
                Login
              </Button>
              <Button to="/register" variant="secondary" size="sm">
                Register
              </Button>
            </>
          )}
          <Button to="/scan" size="sm" icon={QrCode}>
            Submit Complaint
          </Button>
        </div>

        <button
          className="rounded-md p-2 text-navy-800 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white md:hidden">
          <nav className="page-container flex flex-col gap-1 py-3" onClick={() => setOpen(false)}>
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                Admin Panel
              </NavLink>
            )}
            {isVendor && (
              <NavLink to="/vendor" className={linkClass}>
                Vendor Portal
              </NavLink>
            )}
            {isAuthenticated ? (
              <>
                {!isAdmin && (
                  <NavLink to="/dashboard" className={linkClass}>
                    <UserRound className="mr-1 inline h-4 w-4" /> My Account
                  </NavLink>
                )}
                <button onClick={handleLogout} className="rounded-md px-3 py-2 text-left text-sm font-medium text-slate-600">
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={linkClass}>
                  Login
                </NavLink>
                <NavLink to="/register" className={linkClass}>
                  Register (optional)
                </NavLink>
              </>
            )}
            <Button to="/scan" icon={QrCode} className="mt-2">
              Scan QR / Submit Food Complaint
            </Button>
          </nav>
        </div>
      )}
    </header>
  );
}
