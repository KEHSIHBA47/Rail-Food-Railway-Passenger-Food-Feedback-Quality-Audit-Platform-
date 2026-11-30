import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import Button from '../common/Button.jsx';
import { Input } from '../common/Input.jsx';
import { foodPackageSchema } from '../../utils/validators.js';

// Create / edit form for authorized food packages.
// lockedVendorName: used in the vendor portal (vendors can only use their own name).
// showActive: only admins may activate / deactivate packages.
export default function PackageForm({ defaultValues, onSubmit, submitLabel = 'Save package', lockedVendorName, showActive = true }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(foodPackageSchema),
    defaultValues: {
      product_name: '',
      vendor_name: '',
      station_name: '',
      train_number: '',
      batch_number: '',
      manufacturing_date: '',
      expiry_date: '',
      is_active: true,
      ...defaultValues,
      ...(lockedVendorName ? { vendor_name: lockedVendorName } : {}),
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Product name" required placeholder="Veg Thali" {...register('product_name')} error={errors.product_name?.message} />
        <Input
          label="Vendor name"
          required
          placeholder="Annapurna Caterers"
          readOnly={Boolean(lockedVendorName)}
          className={lockedVendorName ? "[&_input]:bg-slate-100" : ""}
          hint={lockedVendorName ? 'Set by the railway administrator for your account.' : undefined}
          {...register('vendor_name')}
          error={errors.vendor_name?.message}
        />
        <Input label="Batch number" required placeholder="AC-2026-1125-A" {...register('batch_number')} error={errors.batch_number?.message} />
        <Input label="Station" placeholder="New Delhi (NDLS)" {...register('station_name')} error={errors.station_name?.message} />
        <Input label="Train number" placeholder="12951" {...register('train_number')} error={errors.train_number?.message} />
        <div className="hidden sm:block" />
        <Input label="Manufacturing date" type="date" {...register('manufacturing_date')} error={errors.manufacturing_date?.message} />
        <Input label="Expiry date" type="date" {...register('expiry_date')} error={errors.expiry_date?.message} />
      </div>
      {showActive && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register('is_active')} />
          Package is active (passengers can submit complaints)
        </label>
      )}
      <Button type="submit" loading={isSubmitting} icon={Save}>
        {submitLabel}
      </Button>
    </form>
  );
}
