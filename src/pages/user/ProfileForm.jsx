import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Save } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import { profileSchema } from '../../utils/validators.js';
import { updateProfile } from '../../services/authService.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';

// Shared by the passenger Profile page and the AdminProfile page.
export default function ProfileForm() {
  const { user, profile, refreshProfile } = useAuth();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(profileSchema) });

  useEffect(() => {
    if (profile) reset({ full_name: profile.full_name || '', phone: profile.phone || '' });
  }, [profile, reset]);

  const onSubmit = async (values) => {
    try {
      await updateProfile(user.id, values);
      await refreshProfile();
      toast.success('Profile updated');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Input label="Email" value={profile?.email || ''} disabled readOnly hint="Email is managed by your login and cannot be changed here." />
      <Input label="Full name" required {...register('full_name')} error={errors.full_name?.message} />
      <Input label="Phone number (optional)" type="tel" {...register('phone')} error={errors.phone?.message} />
      <Button type="submit" loading={isSubmitting} disabled={!isDirty} icon={Save}>
        Save changes
      </Button>
    </form>
  );
}
