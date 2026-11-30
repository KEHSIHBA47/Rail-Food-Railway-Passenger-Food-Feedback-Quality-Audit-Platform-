import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import AdminLayout from '../components/layout/AdminLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminRoute from './AdminRoute.jsx';
import VendorRoute from './VendorRoute.jsx';
import { PageLoader } from '../components/common/Loading.jsx';

import Home from '../pages/public/Home.jsx';
import ScanQR from '../pages/public/ScanQR.jsx';
import FeedbackForm from '../pages/public/FeedbackForm.jsx';
import ComplaintConfirmation from '../pages/public/ComplaintConfirmation.jsx';
import TrackComplaint from '../pages/public/TrackComplaint.jsx';
import NotFound from '../pages/public/NotFound.jsx';
import Unauthorized from '../pages/public/Unauthorized.jsx';

import UserLogin from '../pages/auth/UserLogin.jsx';
import UserRegister from '../pages/auth/UserRegister.jsx';
import AdminLogin from '../pages/auth/AdminLogin.jsx';
import VendorLogin from '../pages/auth/VendorLogin.jsx';

import UserDashboard from '../pages/user/UserDashboard.jsx';
import Profile from '../pages/user/Profile.jsx';

const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard.jsx'));
const ComplaintManagement = lazy(() => import('../pages/admin/ComplaintManagement.jsx'));
const AdminComplaintDetails = lazy(() => import('../pages/admin/AdminComplaintDetails.jsx'));
const FoodPackages = lazy(() => import('../pages/admin/FoodPackages.jsx'));
const CreateFoodPackage = lazy(() => import('../pages/admin/CreateFoodPackage.jsx'));
const PackageDetails = lazy(() => import('../pages/admin/PackageDetails.jsx'));
const QualityAudit = lazy(() => import('../pages/admin/QualityAudit.jsx'));
const AuditDetails = lazy(() => import('../pages/admin/AuditDetails.jsx'));
const AdminProfile = lazy(() => import('../pages/admin/AdminProfile.jsx'));
const Vendors = lazy(() => import('../pages/admin/Vendors.jsx'));
const VendorDashboard = lazy(() => import('../pages/vendor/VendorDashboard.jsx'));
const VendorCreatePackage = lazy(() => import('../pages/vendor/VendorCreatePackage.jsx'));
const VendorPackageDetails = lazy(() => import('../pages/vendor/VendorPackageDetails.jsx'));

// Admin pages are loaded lazily, so passengers on mobile download less code.
export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Public website: no login required */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/scan" element={<ScanQR />} />
        <Route path="/feedback" element={<FeedbackForm />} />
        <Route path="/complaint/confirmation" element={<ComplaintConfirmation />} />
        <Route path="/track" element={<TrackComplaint />} />
        <Route path="/login" element={<UserLogin />} />
        <Route path="/register" element={<UserRegister />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/vendor/login" element={<VendorLogin />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />

        {/* Optional passenger account area */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<UserDashboard />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Vendor portal (vendor role, assigned by an admin) */}
        <Route element={<VendorRoute />}>
          <Route path="/vendor" element={<VendorDashboard />} />
          <Route path="/vendor/packages/new" element={<VendorCreatePackage />} />
          <Route path="/vendor/packages/:id" element={<VendorPackageDetails />} />
        </Route>
      </Route>

      {/* Administrator area */}
      <Route path="/admin" element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="complaints" element={<ComplaintManagement />} />
          <Route path="complaints/:id" element={<AdminComplaintDetails />} />
          <Route path="packages" element={<FoodPackages />} />
          <Route path="packages/new" element={<CreateFoodPackage />} />
          <Route path="packages/:id" element={<PackageDetails />} />
          <Route path="audits" element={<QualityAudit />} />
          <Route path="audits/:id" element={<AuditDetails />} />
          <Route path="vendors" element={<Vendors />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  );
}
