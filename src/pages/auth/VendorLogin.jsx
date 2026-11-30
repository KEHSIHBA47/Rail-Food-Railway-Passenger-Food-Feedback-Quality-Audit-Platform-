import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Store } from 'lucide-react';
import AuthCard from './AuthCard.jsx';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import { loginSchema } from '../../utils/validators.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function VendorLogin() {
  useDocumentTitle('Vendor Login');
  const { signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values) => {
    try {
      const { profile } = await signIn(values);
      // Role check (Row Level Security enforces it again on every request).
      if (profile?.role !== 'vendor') {
        await signOut();
        toast.error('This account is not a registered vendor. Ask the railway administrator to give your account vendor access.');
        return;
      }
      toast.success(`Welcome, ${profile.vendor_name}`);
      navigate(location.state?.from?.pathname || '/vendor', { replace: true });
    } catch (err) {
      toast.error(err?.message === 'Invalid login credentials' ? 'Incorrect email or password.' : errorMessage(err));
    }
  };

  return (
    <AuthCard
      icon={Store}
      title="Vendor login"
      subtitle="For authorized food vendors: create packages and print QR codes."
      footer={<>New vendor? <Link to="/register" className="font-semibold text-navy-700">Register an account</Link>, then ask the railway administrator to approve it as a vendor.</>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input label="Vendor email" type="email" autoComplete="username" {...register('email')} error={errors.email?.message} />
        <Input label="Password" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting} icon={Store}>
          Login securely
        </Button>
      </form>
    </AuthCard>
  );
}
