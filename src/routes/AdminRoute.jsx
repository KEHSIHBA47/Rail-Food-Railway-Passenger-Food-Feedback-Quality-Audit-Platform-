import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageLoader } from '../components/common/Loading.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

// Front-end guard for admin pages. This is only for user experience:
// the REAL protection is Row Level Security (is_admin()) in the database
// and the role checks inside the Edge Functions.
export default function AdminRoute() {
  const { isAuthenticated, isAdmin, loading, profile, profileLoading, profileError } = useAuth();
  const location = useLocation();

  if (loading || (isAuthenticated && profile === null && (profileLoading || !profileError))) {
    return <PageLoader label="Checking administrator access…" />;
  }
  if (!isAuthenticated) return <Navigate to="/admin/login" replace state={{ from: location }} />;
  if (profileError && !profile) {
    return (
      <div className="page-container max-w-xl py-16">
        <ErrorMessage title="Could not check administrator access" message={profileError} />
      </div>
    );
  }
  if (!isAdmin) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
