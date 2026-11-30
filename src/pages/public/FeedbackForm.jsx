import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Send, QrCode, Info, UserRound, ClipboardList, ImageIcon, PackageX } from 'lucide-react';

import Button from '../../components/common/Button.jsx';
import { Input, Select, Textarea } from '../../components/common/Input.jsx';
import { CardSkeleton } from '../../components/common/Loading.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PackageInfoCard from '../../components/complaints/PackageInfoCard.jsx';
import StarRating from '../../components/forms/StarRating.jsx';
import ImageUpload from '../../components/forms/ImageUpload.jsx';

import { getPackageByToken } from '../../services/foodPackageService.js';
import { submitComplaint } from '../../services/complaintService.js';
import { complaintSchema } from '../../utils/validators.js';
import { COMPLAINT_CATEGORIES, LAST_CONFIRMATION_KEY } from '../../utils/constants.js';
import { isValidPackageToken } from '../../utils/qrUtils.js';
import { errorMessage } from '../../utils/formatters.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';



function Section({ icon: Icon, title, children }) {
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-navy-900">
        <Icon className="h-5 w-5 text-navy-600" aria-hidden="true" /> {title}
      </h2>
      {children}
    </section>
  );
}

export default function FeedbackForm() {
  useDocumentTitle('Submit Food Complaint');
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() || '';
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [pkgState, setPkgState] = useState({ loading: true, pkg: null, error: '' });
  const [images, setImages] = useState([]);
  const [progress, setProgress] = useState({});
  const [stage, setStage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // blocks double clicks instantly
  const formStartedAt = useRef(Date.now());

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(complaintSchema),
    defaultValues: {
      passenger_name: '',
      passenger_email: '',
      passenger_phone: '',
      category: '',
      rating: 0,
      description: '',
      train_number: '',
      station_name: '',
      website: '',
    },
  });

  // Pre-fill details for logged-in passengers (optional convenience).
  useEffect(() => {
    if (profile && !getValues('passenger_email')) {
      setValue('passenger_name', profile.full_name || '');
      setValue('passenger_email', profile.email || '');
      setValue('passenger_phone', profile.phone || '');
    }
  }, [profile, setValue, getValues]);

  // 1-4. Read token from URL, fetch package, verify it exists and is active.
  useEffect(() => {
    let active = true;
    async function load() {
      if (!token) {
        setPkgState({ loading: false, pkg: null, error: 'missing' });
        return;
      }
      if (!isValidPackageToken(token)) {
        setPkgState({ loading: false, pkg: null, error: 'invalid' });
        return;
      }
      try {
        const pkg = await getPackageByToken(token);
        if (!active) return;
        if (!pkg) setPkgState({ loading: false, pkg: null, error: 'invalid' });
        else if (!pkg.is_active) setPkgState({ loading: false, pkg, error: 'inactive' });
        else {
          setPkgState({ loading: false, pkg, error: '' });
          formStartedAt.current = Date.now();
        }
      } catch (err) {
        if (active) setPkgState({ loading: false, pkg: null, error: errorMessage(err, 'Could not load package details.') });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token]);

  const onSubmit = async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setProgress({});
    try {
      const result = await submitComplaint({
        packageToken: token,
        values,
        files: images.map((i) => i.file),
        formStartedAt: formStartedAt.current,
        onStage: setStage,
        onProgress: (index, pct) => setProgress((p) => ({ ...p, [index]: pct })),
      });
      const confirmation = { ...result, food_product: result.food_product || pkgState.pkg.product_name };
      try {
        sessionStorage.setItem(LAST_CONFIRMATION_KEY, JSON.stringify(confirmation));
      } catch {
        /* storage may be blocked; the router state still works */
      }
      if (result.images_failed > 0) toast.error(`${result.images_failed} image(s) could not be saved.`);
      toast.success('Complaint submitted');
      navigate('/complaint/confirmation', { replace: true, state: confirmation });
    } catch (err) {
      toast.error(errorMessage(err));
      setStage('');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // ------- Loading / error states -------
  if (pkgState.loading) {
    return (
      <div className="page-container max-w-3xl space-y-4 py-8">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={6} />
      </div>
    );
  }

  if (pkgState.error) {
    const messages = {
      missing: ['No QR code detected', 'Please scan the QR code printed on your railway food package to open the complaint form.'],
      invalid: ['Invalid QR code', 'This QR code does not belong to an authorized RailFood food package. Please check the package and scan again.'],
      inactive: ['Package deactivated', 'This food package has been deactivated by the railway authority, so complaints can no longer be submitted for it. If you have a safety concern, call Railway Helpline 139.'],
    };
    const [title, message] = messages[pkgState.error] || ['Could not load package', pkgState.error];
    return (
      <div className="page-container max-w-xl py-12">
        <EmptyState
          icon={pkgState.error === 'missing' ? QrCode : PackageX}
          title={title}
          message={message}
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button to="/scan" icon={QrCode}>Scan a QR code</Button>
              <Button to="/" variant="secondary">Go to RailFood website</Button>
            </div>
          }
        />
      </div>
    );
  }

  const pkg = pkgState.pkg;

  // ------- Form -------
  return (
    <div className="page-container max-w-3xl py-6 sm:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Report a food problem</h1>
        <p className="mt-1 text-sm text-slate-600">
          No account needed. Fields marked <span className="text-rail-red">*</span> are required.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <Section icon={Info} title="Food package information">
          <PackageInfoCard pkg={pkg} />
          <p className="mt-2 text-xs text-slate-500">These details come from the verified QR code and cannot be edited.</p>
        </Section>

        <Section icon={UserRound} title="Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" required autoComplete="name" {...register('passenger_name')} error={errors.passenger_name?.message} />
            <Input label="Email address" required type="email" autoComplete="email" inputMode="email" {...register('passenger_email')} error={errors.passenger_email?.message} hint="We will email you when the complaint is resolved." />
            <Input label="Contact number (optional)" type="tel" autoComplete="tel" inputMode="tel" {...register('passenger_phone')} error={errors.passenger_phone?.message} />
          </div>
          {/* Honeypot field: hidden from people, bots fill it in */}
          <div className="hidden" aria-hidden="true">
            <label>
              Website <input tabIndex={-1} autoComplete="off" {...register('website')} />
            </label>
          </div>
        </Section>

        <Section icon={ClipboardList} title="Complaint details">
          <div className="space-y-4">
            <Select
              label="Complaint category"
              required
              placeholder="Choose what went wrong"
              options={COMPLAINT_CATEGORIES}
              {...register('category')}
              error={errors.category?.message}
            />
            <div>
              <span className="label">
                Food rating <span className="text-rail-red">*</span>
              </span>
              <Controller
                control={control}
                name="rating"
                render={({ field }) => <StarRating value={Number(field.value)} onChange={field.onChange} error={errors.rating?.message} />}
              />
            </div>
            <Textarea
              label="Describe the problem"
              required
              rows={5}
              placeholder="What was wrong with the food? When did you notice it?"
              {...register('description')}
              error={errors.description?.message}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Train number (optional)" placeholder={pkg.train_number || 'e.g. 12951'} {...register('train_number')} error={errors.train_number?.message} />
              <Input label="Station (optional)" placeholder={pkg.station_name || 'e.g. New Delhi'} {...register('station_name')} error={errors.station_name?.message} />
            </div>
          </div>
        </Section>

        <Section icon={ImageIcon} title="Food images (optional but helpful)">
          <ImageUpload items={images} onChange={setImages} progress={progress} disabled={submitting} />
        </Section>

        <div className="card space-y-3 p-4 sm:p-6">
          {stage && <p className="text-sm font-medium text-navy-700" role="status">{stage}</p>}
          <Button type="submit" size="lg" className="w-full" loading={submitting} icon={Send}>
            {submitting ? 'Submitting…' : 'Submit Complaint'}
          </Button>
          <p className="text-center text-xs text-slate-500">
            Your contact details are only visible to authorized railway officials.
          </p>
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-slate-600">
        <Link to="/" className="font-semibold text-navy-700 underline">
          Visit RailFood to learn more about the platform.
        </Link>
      </p>
    </div>
  );
}
