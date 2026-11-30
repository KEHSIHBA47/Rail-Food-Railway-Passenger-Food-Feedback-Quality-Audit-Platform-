import { Link } from 'react-router-dom';
import { Mail, Phone } from 'lucide-react';
import Logo from '../common/Logo.jsx';

export default function Footer() {
  return (
    <footer className="mt-16 bg-navy-900 text-navy-100">
      <div className="rail-stripe h-1.5" />
      <div className="page-container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-2">
          <Logo light subtitle="Railway Passenger Food Feedback & Quality Audit" />
          <p className="max-w-md text-sm text-navy-200">
            A college project that helps railway passengers report food hygiene and quality problems by scanning the QR code on authorized food packaging.
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white">Passengers</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/scan" className="hover:text-white">Scan QR / Submit Complaint</Link></li>
            <li><Link to="/track" className="hover:text-white">Track Complaint</Link></li>
            <li><Link to="/register" className="hover:text-white">Create Account (optional)</Link></li>
            <li><Link to="/vendor/login" className="hover:text-white">Vendor Login (QR codes)</Link></li>
            <li><Link to="/admin/login" className="hover:text-white">Administrator Login</Link></li>
          </ul>
        </div>
        <div id="contact">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white">Support</h3>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2"><Mail className="h-4 w-4" /> support@railfood.example</li>
            <li className="flex items-center gap-2"><Phone className="h-4 w-4" /> Railway Helpline 139</li>
          </ul>
          <p className="mt-3 text-xs text-navy-300">For medical emergencies on board, contact the train staff or call 139 immediately.</p>
        </div>
      </div>
      <div className="border-t border-navy-800 py-4 text-center text-xs text-navy-300">
        © {new Date().getFullYear()} RailFood · College project demonstration · Not an official Indian Railways service
      </div>
    </footer>
  );
}
