import {
  QrCode, ShieldCheck, Camera, MailCheck, ClipboardCheck, BarChart3, Search, UtensilsCrossed,
  AlertTriangle, Droplets, Store, ThermometerSnowflake, PackageCheck, ArrowRight, UserPlus, LogIn, Mail, Phone,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useAuth } from '../../context/AuthContext.jsx';

const STEPS = [
  { icon: QrCode, title: 'Scan the QR code', text: 'Every authorized food package carries a unique RailFood QR code.' },
  { icon: PackageCheck, title: 'Package verified', text: 'Product, vendor and batch details load automatically and cannot be changed.' },
  { icon: Camera, title: 'Describe & add photos', text: 'Enter your name and email, choose a category, rate the food and attach photos.' },
  { icon: ClipboardCheck, title: 'Railway team investigates', text: 'Quality officers review, assign and investigate the complaint.' },
  { icon: MailCheck, title: 'Resolution email', text: 'You receive an email when the issue is resolved. Track progress any time.' },
];

const FEATURES = [
  { icon: ShieldCheck, title: 'No login required', text: 'Passengers can report a problem in under a minute without creating an account.' },
  { icon: QrCode, title: 'Verified packages only', text: 'Each QR token is checked on the server, so complaints are linked to real, authorized batches.' },
  { icon: Camera, title: 'Photo evidence', text: 'Attach up to 5 photos. Images are stored privately and only officials can view them.' },
  { icon: Search, title: 'Secure tracking', text: 'Track your complaint with your reference number and a secret tracking code or your email.' },
  { icon: BarChart3, title: 'Quality analytics', text: 'Administrators see trends by vendor, category and station to find repeat problems.' },
  { icon: ClipboardCheck, title: 'Vendor audits', text: 'Hygiene, packaging and quality audits with corrective-action follow-up.' },
];

const SAFETY = [
  { icon: AlertTriangle, title: 'Check before eating', text: 'Look for damaged seals, swelling, leaks or an unusual smell. Do not eat food that looks spoiled.' },
  { icon: ThermometerSnowflake, title: 'Check the expiry', text: 'The expiry date is shown on the package and on the complaint form after scanning.' },
  { icon: Droplets, title: 'Hygiene matters', text: 'Wash or sanitise your hands before eating. Report unhygienic handling or packaging.' },
  { icon: UtensilsCrossed, title: 'Feeling unwell?', text: 'Inform train staff immediately or call Railway Helpline 139. Keep the package for investigation.' },
];

export default function Home() {
  useDocumentTitle('Home');
  const { isAuthenticated } = useAuth();

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'repeating-linear-gradient(135deg, #fff 0 2px, transparent 2px 28px)' }} />
        <div className="page-container relative grid gap-10 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-rail-amber">
              Railway Passenger Food Feedback & Quality Audit
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">
              Safe, hygienic food on every journey.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-navy-200">
              Found a problem with your railway meal? Scan the QR code on the package and tell the railway quality team in under a minute. No registration needed.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button to="/scan" variant="accent" size="lg" icon={QrCode}>
                Scan QR / Submit Food Complaint
              </Button>
              <Button to="/track" variant="secondary" size="lg" icon={Search}>
                Track a Complaint
              </Button>
            </div>
          </div>
          <div className="hidden items-center justify-center md:flex">
            <div className="w-80 rotate-2 rounded-2xl bg-white p-6 text-navy-900 shadow-2xl">
              <p className="text-xs font-semibold uppercase text-slate-500">Authorized Food Package</p>
              <p className="mt-1 text-xl font-bold">Veg Thali (Standard)</p>
              <p className="text-sm text-slate-500">Batch AC-2026-1125-A</p>
              <div className="my-4 flex items-center justify-center rounded-xl bg-navy-50 py-6">
                <QrCode className="h-28 w-28 text-navy-800" />
              </div>
              <p className="text-center text-xs text-slate-500">Scan to report a food quality problem</p>
            </div>
          </div>
        </div>
        <div className="rail-stripe h-2" />
      </section>

      {/* Problem statement */}
      <section className="page-container py-16">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <h2 className="text-3xl font-bold text-navy-900">The problem</h2>
            <p className="mt-4 text-slate-600">
              Millions of passengers eat food served on trains and at stations every day. When a meal is stale, contaminated or badly packed, most passengers have no quick way to report it, and complaints that are made are hard to link to a specific vendor or batch.
            </p>
            <p className="mt-3 text-slate-600">
              Without reliable evidence, railway officials cannot spot repeat offenders, and vendors are rarely held accountable.
            </p>
          </div>
          <div className="card p-6">
            <h3 className="font-semibold text-navy-900">RailFood's answer</h3>
            <ul className="mt-3 space-y-3 text-sm text-slate-700">
              {[
                'A unique QR code on every authorized package links complaints to the exact product, vendor and batch.',
                'Passengers report problems with photos in seconds, without registering.',
                'Officials investigate, record corrective action and audit vendors from one dashboard.',
                'Passengers are notified by email when their complaint is resolved.',
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-rail-green" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white py-16" id="how-it-works">
        <div className="page-container">
          <h2 className="text-center text-3xl font-bold text-navy-900">How the QR complaint system works</h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-slate-600">From scan to resolution, every step is recorded.</p>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-xl border border-slate-200 bg-slate-50 p-5">
                <span className="absolute -top-3 left-5 rounded-full bg-rail-amber px-2.5 py-0.5 text-xs font-bold text-navy-950">Step {i + 1}</span>
                <s.icon className="h-8 w-8 text-navy-700" />
                <h3 className="mt-3 font-semibold text-navy-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Features */}
      <section className="page-container py-16" id="features">
        <h2 className="text-center text-3xl font-bold text-navy-900">Features</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-50">
                <f.icon className="h-6 w-6 text-navy-700" />
              </span>
              <h3 className="mt-4 font-semibold text-navy-900">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety */}
      <section className="bg-navy-50 py-16" id="safety">
        <div className="page-container">
          <h2 className="text-center text-3xl font-bold text-navy-900">Passenger safety & hygiene tips</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {SAFETY.map((s) => (
              <div key={s.title} className="rounded-xl bg-white p-5 shadow-card">
                <s.icon className="h-7 w-7 text-rail-red" />
                <h3 className="mt-3 font-semibold text-navy-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Optional account */}
      {!isAuthenticated && (
        <section className="page-container py-16">
          <div className="card flex flex-col items-center gap-6 p-8 text-center md:flex-row md:text-left">
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-navy-900">Want to see all your complaints in one place?</h2>
              <p className="mt-2 text-slate-600">
                Creating an account is <strong>completely optional</strong>. Complaints you submit while logged in appear on your personal dashboard.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button to="/register" icon={UserPlus}>Register (optional)</Button>
              <Button to="/login" variant="secondary" icon={LogIn}>Login</Button>
            </div>
          </div>
        </section>
      )}

      {/* Vendors */}
      <section className="page-container pb-12" id="vendors">
        <div className="card flex flex-col items-center gap-6 border-amber-200 bg-amber-50/40 p-8 text-center md:flex-row md:text-left">
          <Store className="h-12 w-12 shrink-0 text-amber-600" />
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-navy-900">Are you an authorized food vendor?</h2>
            <p className="mt-2 text-slate-600">
              Use the vendor portal to register each food batch and print its RailFood QR code on your packaging. Vendor access is approved by the railway administrator.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button to="/vendor/login" icon={QrCode}>Vendor login</Button>
            <Button to="/register" variant="secondary">Register first</Button>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section className="page-container pb-4" id="support">
        <div className="rounded-2xl bg-navy-800 p-8 text-white md:flex md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Need help?</h2>
            <p className="mt-1 text-navy-200">Questions about a complaint or the platform? Contact the RailFood support team.</p>
            <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:gap-6">
              <span className="flex items-center gap-2"><Mail className="h-4 w-4" /> support@railfood.example</span>
              <span className="flex items-center gap-2"><Phone className="h-4 w-4" /> Railway Helpline 139</span>
            </div>
          </div>
          <Button to="/scan" variant="accent" className="mt-6 md:mt-0" icon={ArrowRight}>
            Report a food problem
          </Button>
        </div>
      </section>
    </div>
  );
}
