// Shown at the top of every page when .env is missing, so beginners know what to do.
export default function ConfigWarning() {
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      <strong>Setup needed:</strong> Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code>,
      add your Supabase URL and publishable key, then restart <code>npm run dev</code>. See README Step 8.
    </div>
  );
}
