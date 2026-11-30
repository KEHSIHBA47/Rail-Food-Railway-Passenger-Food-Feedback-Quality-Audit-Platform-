import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import Button from '../common/Button.jsx';
import { Input, Select, Textarea } from '../common/Input.jsx';
import { auditSchema } from '../../utils/validators.js';
import { AUDIT_STATUSES } from '../../utils/constants.js';

// Create / edit form for food quality audits.
export default function AuditForm({ defaultValues, onSubmit, vendors = [], submitLabel = 'Save audit' }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(auditSchema),
    defaultValues: {
      vendor_name: '',
      station_name: '',
      product_name: '',
      audit_date: new Date().toISOString().slice(0, 10),
      hygiene_score: 5,
      packaging_score: 5,
      quality_score: 5,
      remarks: '',
      corrective_action: '',
      audit_status: 'scheduled',
      ...defaultValues,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Vendor" required list="audit-vendors" {...register('vendor_name')} error={errors.vendor_name?.message} />
        <datalist id="audit-vendors">
          {vendors.map((v) => <option key={v} value={v} />)}
        </datalist>
        <Input label="Station" {...register('station_name')} error={errors.station_name?.message} />
        <Input label="Food product" {...register('product_name')} error={errors.product_name?.message} />
        <Input label="Audit date" required type="date" {...register('audit_date')} error={errors.audit_date?.message} />
        <Input label="Hygiene score (0-10)" required type="number" min={0} max={10} {...register('hygiene_score')} error={errors.hygiene_score?.message} />
        <Input label="Packaging score (0-10)" required type="number" min={0} max={10} {...register('packaging_score')} error={errors.packaging_score?.message} />
        <Input label="Food quality score (0-10)" required type="number" min={0} max={10} {...register('quality_score')} error={errors.quality_score?.message} />
        <Select label="Audit status" required options={AUDIT_STATUSES} {...register('audit_status')} error={errors.audit_status?.message} />
      </div>
      <Textarea label="Inspection remarks" rows={3} {...register('remarks')} error={errors.remarks?.message} />
      <Textarea label="Corrective action" rows={3} {...register('corrective_action')} error={errors.corrective_action?.message} />
      <Button type="submit" loading={isSubmitting} icon={Save}>
        {submitLabel}
      </Button>
    </form>
  );
}
