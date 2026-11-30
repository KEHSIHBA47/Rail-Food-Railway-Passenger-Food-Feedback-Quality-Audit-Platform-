import { useState } from 'react';
import toast from 'react-hot-toast';
import { Store, UserPlus, UserMinus, Info } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';
import { Input } from '../../components/common/Input.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { TableSkeleton } from '../../components/common/Loading.jsx';
import { listVendors, assignVendor, removeVendor } from '../../services/vendorService.js';
import { getVendorAndStationOptions } from '../../services/foodPackageService.js';
import { formatDate, errorMessage } from '../../utils/formatters.js';
import { useAsync } from '../../hooks/useAsync.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

export default function Vendors() {
  useDocumentTitle('Vendors');
  const { data, loading, error, reload } = useAsync(() => listVendors(), []);
  const names = useAsync(() => getVendorAndStationOptions(), []);
  const [email, setEmail] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [saving, setSaving] = useState(false);
  const [toRemove, setToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const assign = async (e) => {
    e.preventDefault();
    if (!email.trim() || vendorName.trim().length < 2) {
      toast.error('Enter the account email and the vendor (company) name.');
      return;
    }
    setSaving(true);
    try {
      const p = await assignVendor(email, vendorName);
      toast.success(`${p.email} is now a vendor for "${p.vendor_name}"`);
      setEmail('');
      setVendorName('');
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    try {
      await removeVendor(toRemove.id);
      toast.success('Vendor access removed');
      setToRemove(null);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Give food vendors access to the vendor portal, where they create packages and print QR codes." />

      <form onSubmit={assign} className="card mb-6 space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-semibold text-navy-900"><UserPlus className="h-4 w-4" /> Add vendor access</h2>
        <p className="flex gap-2 text-sm text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          The vendor first registers a normal account on the website (/register). Then enter that email here with their company name. They log in at /vendor/login.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Vendor account email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            label="Vendor (company) name"
            required
            list="known-vendors"
            value={vendorName}
            onChange={(e) => setVendorName(e.target.value)}
            hint="Must match the name used on their packages, e.g. Annapurna Caterers."
          />
          <datalist id="known-vendors">
            {(names.data?.vendors || []).map((v) => <option key={v} value={v} />)}
          </datalist>
        </div>
        <Button type="submit" loading={saving} icon={Store}>Give vendor access</Button>
      </form>

      {error && <ErrorMessage message={error} onRetry={reload} />}
      {loading && !data && <TableSkeleton rows={3} cols={4} />}
      {data && data.length === 0 && <EmptyState icon={Store} title="No vendors yet" message="Vendors you add will appear here." />}
      {data && data.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Since</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-semibold text-navy-800">{v.vendor_name}</td>
                  <td className="px-4 py-3">
                    <p>{v.full_name || '—'}</p>
                    <p className="text-xs text-slate-500">{v.email}</p>
                  </td>
                  <td className="px-4 py-3">{formatDate(v.updated_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" icon={UserMinus} onClick={() => setToRemove(v)}>Remove access</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toRemove)}
        title="Remove vendor access?"
        message={`${toRemove?.email} will become a normal passenger account. Their packages and QR codes keep working.`}
        confirmLabel="Remove access"
        variant="danger"
        loading={removing}
        onConfirm={remove}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
