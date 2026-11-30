import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { ShieldCheck } from 'lucide-react';
import AuthCard from './AuthCard.jsx';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import { loginSchema } from '../../utils/validators.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function AdminLogin() {
  useDocumentTitle('Administrator Login');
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
      // Role check (the database enforces it again on every request).
      if (profile?.role !== 'admin') {
        await signOut();
        toast.error('This account does not have administrator access.');
        return;
      }
      toast.success('Welcome, administrator');
      navigate(location.state?.from?.pathname || '/admin', { replace: true });
    } catch (err) {
      toast.error(err?.message === 'Invalid login credentials' ? 'Incorrect email or password.' : errorMessage(err));
    }
  };

  return (
    <AuthCard
      icon={ShieldCheck}
      title="Administrator login"
      subtitle="Restricted to authorized railway quality officials."
      footer={<Link to="/" className="text-navy-700">← Back to public website</Link>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input label="Official email" type="email" autoComplete="username" {...register('email')} error={errors.email?.message} />
        <Input label="Password" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting} icon={ShieldCheck}>
          Login securely
        </Button>
      </form>
    </AuthCard>
  );
}
