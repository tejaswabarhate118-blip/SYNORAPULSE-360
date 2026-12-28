import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import BrandMark from './BrandMark';

export const AUTH_INPUT_CLASS =
  'h-10 w-full rounded-md border border-[#DCE3EC] bg-white px-3 text-sm text-[#172033] placeholder:text-[#94A3B8] transition-colors hover:border-[#94A3B8] focus:border-[#102A4C] focus:outline-none focus:ring-2 focus:ring-[#102A4C]/12';

export const AUTH_LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-[#172033]';

export const AUTH_SUBMIT_CLASS =
  'inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#102A4C] px-4 text-sm font-medium text-white transition-colors hover:bg-[#193b69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

const ROLE_OPTIONS = [
  { id: 'student', label: 'Student Login', icon: GraduationCap, to: '/login?portal=student' },
  { id: 'teacher', label: 'Teacher Login', icon: BookOpen, to: '/teacher-login' },
  { id: 'admin', label: 'Admin Login', icon: ShieldCheck, to: '/login?portal=admin' },
];

export default function AuthLayout({
  activeRole, // 'student' | 'teacher' | 'admin'
  onSelectRole, // optional callback when staying on /login
  icon: HeaderIcon,
  title,
  subtitle,
  children,
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-[#172033]">
      {/* Minimal Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link
          to="/"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F9FC]"
        >
          <BrandMark />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:border-[#DCE3EC] hover:bg-white hover:text-[#102A4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F9FC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
      </header>

      {/* Centered Authentication Card */}
      <main className="flex flex-1 items-center justify-center px-4 pb-12 pt-2 sm:px-6">
        <div className="w-full max-w-md">
          <div className="overflow-hidden rounded-lg border border-[#DCE3EC] bg-white shadow-sm">
            {/* Dark Navy Header Panel */}
            <div className="border-b border-[#193b69] bg-[#102A4C] px-6 py-6 text-white sm:px-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-white/10 text-[#14B8A6]">
                  <HeaderIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-slate-300">
                  SYNORAPULSE 360
                </span>
              </div>
              <h1 className="mt-4 text-xl font-semibold tracking-tight text-white">
                {title}
              </h1>
              <p className="mt-1 text-sm text-slate-300">{subtitle}</p>
            </div>

            {/* White Form Body */}
            <div className="p-6 sm:p-7">
              {/* Persistent 3-Role Selector */}
              <div
                role="tablist"
                aria-label="Select login portal"
                className="mb-5 grid grid-cols-3 gap-1 rounded-md border border-[#DCE3EC] bg-[#F7F9FC] p-1"
              >
                {ROLE_OPTIONS.map(({ id, label, icon: Icon, to }) => {
                  const isActive = activeRole === id;
                  const shortLabel = label.replace(' Login', '');
                  const baseClasses = `flex items-center justify-center gap-1.5 rounded px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    isActive
                      ? 'bg-[#102A4C] text-white shadow-sm'
                      : 'text-[#64748B] hover:bg-white hover:text-[#102A4C]'
                  }`;

                  if (onSelectRole && id !== 'teacher' && activeRole !== 'teacher') {
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        title={label}
                        onClick={() => onSelectRole(id)}
                        className={baseClasses}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{shortLabel}</span>
                      </button>
                    );
                  }

                  return (
                    <Link
                      key={id}
                      to={to}
                      role="tab"
                      aria-selected={isActive}
                      title={label}
                      className={baseClasses}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{shortLabel}</span>
                    </Link>
                  );
                })}
              </div>

              {children}
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            Secure campus access &middot; SYNORAPULSE 360
          </p>
        </div>
      </main>
    </div>
  );
}
