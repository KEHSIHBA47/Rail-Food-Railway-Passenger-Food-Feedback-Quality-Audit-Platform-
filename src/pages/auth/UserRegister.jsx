import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { UserPlus, MailCheck } from 'lucide-react';
import AuthCard from './AuthCard.jsx';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import { registerSchema } from '../../utils/validators.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

// Public registration ALWAYS creates a passenger account.
// There is deliberately no role field here.
export default function UserRegister() {
  useDocumentTitle('Register');
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values) => {
    try {
      const data = await signUp(values);
      if (data.session) {
        toast.success('Account created!');
        navigate('/dashboard', { replace: true });
      } else {
        setNeedsConfirmation(true);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (needsConfirmation) {
    return (
      <AuthCard icon={MailCheck} title="Check your email" subtitle="We sent you a confirmation link. Click it, then log in.">
        <Button to="/login" className="w-full">Go to login</Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={UserPlus}
      title="Create an account"
      subtitle="Optional: see all your complaints in one place."
      footer={
        <>
          Already registered? <Link to="/login" className="font-semibold text-navy-700">Login</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input label="Full name" required autoComplete="name" {...register('full_name')} error={errors.full_name?.message} />
        <Input label="Email" required type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
        <Input label="Phone number (optional)" type="tel" autoComplete="tel" {...register('phone')} error={errors.phone?.message} />
        <Input label="Password" required type="password" autoComplete="new-password" hint="At least 8 characters with a letter and a number." {...register('password')} error={errors.password?.message} />
        <Input label="Confirm password" required type="password" autoComplete="new-password" {...register('confirm_password')} error={errors.confirm_password?.message} />
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
