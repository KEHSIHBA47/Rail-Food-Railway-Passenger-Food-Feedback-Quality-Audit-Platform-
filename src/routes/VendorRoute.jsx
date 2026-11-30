import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageLoader } from '../components/common/Loading.jsx';
import ErrorMessage from '../components/common/ErrorMessage.jsx';

// Front-end guard for the vendor portal. Real protection = RLS policies
// on food_packages (vendor_name = my_vendor_name()).
export default function VendorRoute() {
  const { isAuthenticated, isVendor, loading, profile, profileLoading, profileError } = useAuth();
  const location = useLocation();

  if (loading || (isAuthenticated && profile === null && (profileLoading || !profileError))) {
    return <PageLoader label="Checking vendor access…" />;
  }
  if (!isAuthenticated) return <Navigate to="/vendor/login" replace state={{ from: location }} />;
  if (profileError && !profile) {
    return (
      <div className="page-container max-w-xl py-16">
        <ErrorMessage title="Could not check vendor access" message={profileError} />
      </div>
    );
  }
  if (!isVendor) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}
