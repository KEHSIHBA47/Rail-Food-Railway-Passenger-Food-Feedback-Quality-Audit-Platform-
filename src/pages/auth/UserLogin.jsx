import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { LogIn } from 'lucide-react';
import AuthCard from './AuthCard.jsx';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import { loginSchema } from '../../utils/validators.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function UserLogin() {
  useDocumentTitle('Login');
  const { signIn } = useAuth();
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
      toast.success(`Welcome${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!`);
      const fallback = profile?.role === 'admin' ? '/admin' : profile?.role === 'vendor' ? '/vendor' : '/dashboard';
      navigate(location.state?.from?.pathname || fallback, { replace: true });
    } catch (err) {
      toast.error(err?.message === 'Invalid login credentials' ? 'Incorrect email or password.' : errorMessage(err));
    }
  };

  return (
    <AuthCard
      icon={LogIn}
      title="Passenger login"
      subtitle="Logging in is optional. You can submit complaints without an account."
      footer={
        <>
          No account? <Link to="/register" className="font-semibold text-navy-700">Register (optional)</Link>
          <span className="mx-2">·</span>
          <Link to="/scan" className="font-semibold text-navy-700">Submit complaint as guest</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
        <Input label="Password" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Login
        </Button>
      </form>
    </AuthCard>
  );
}
