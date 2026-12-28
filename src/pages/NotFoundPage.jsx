import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import BrandMark from '../components/BrandMark';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6">
          <Link to="/">
            <BrandMark />
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="card max-w-md w-full p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-campus-50 text-campus-800">
            <Compass className="h-6 w-6" />
          </div>
          <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-tealaccent-700">
            Error 404
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-campus-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The campus page you requested does not exist or may have been moved.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/" className="btn-primary">
              <ArrowLeft className="h-4 w-4" />
              Return Home
            </Link>
            <Link to="/dashboard" className="btn-secondary">
              Student Dashboard
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
