import { Link } from 'react-router-dom';
import BrandMark from './BrandMark';

export default function Footer({ className = '', dark = false }) {
  if (dark) {
    return (
      <footer
        className={`border-t border-[rgba(255,255,255,0.28)] ${className}`}
        style={{
          background:
            'linear-gradient(rgba(8,31,58,0.78), rgba(15,52,91,0.68))',
        }}
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <BrandMark light />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[rgba(255,255,255,0.78)]">
                SYNORAPULSE 360 is an institutional portal for academic records, faculty workflows,
                and student services across engineering departments.
              </p>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-white">
                Portals
              </h3>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[rgba(255,255,255,0.88)]">
                <li>
                  <Link to="/login?portal=student" className="transition-colors hover:text-[#5EEAD4]">
                    Student Portal
                  </Link>
                </li>
                <li>
                  <Link to="/teacher-login" className="transition-colors hover:text-[#5EEAD4]">
                    Teacher Portal
                  </Link>
                </li>
                <li>
                  <Link to="/login?portal=admin" className="transition-colors hover:text-[#5EEAD4]">
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-white">
                Modules
              </h3>
              <ul className="mt-3 space-y-2 text-xs font-medium text-[rgba(255,255,255,0.88)]">
                <li>
                  <Link to="/notices" className="transition-colors hover:text-[#5EEAD4]">
                    Notices
                  </Link>
                </li>
                <li>
                  <Link to="/events" className="transition-colors hover:text-[#5EEAD4]">
                    Events
                  </Link>
                </li>
                <li>
                  <Link to="/lost-found" className="transition-colors hover:text-[#5EEAD4]">
                    Lost &amp; Found
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-white">
                Administration
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-[rgba(255,255,255,0.78)]">
                Faculty accounts and class assignments are provisioned by the campus administration
                office.
              </p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/20 pt-5 text-xs text-[rgba(255,255,255,0.72)]">
            <span>© 2026 SYNORAPULSE 360</span>
            <span className="text-[#5EEAD4]">Institutional Campus Portal</span>
          </div>

          <div className="mt-4 border-t border-white/10 pt-4 text-center text-xs leading-relaxed text-[rgba(255,255,255,0.78)]">
            <p>
              Created by <span className="font-semibold text-white">Tejaswa</span> and{' '}
              <span className="font-semibold text-white">Team Synora</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[rgba(255,255,255,0.68)]">
              First Year Engineering Students
            </p>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className={`border-t border-[#CBD5E1] bg-white ${className}`}>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandMark />
            <p className="mt-3 max-w-sm text-xs font-semibold leading-relaxed text-[#0B1F3A]">
              SYNORAPULSE 360 is an institutional portal for academic records, faculty workflows,
              and student services across engineering departments.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
              Portals
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-semibold text-[#0B1F3A]">
              <li>
                <Link to="/login?portal=student" className="transition-colors hover:text-[#0F766E]">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link to="/teacher-login" className="transition-colors hover:text-[#0F766E]">
                  Teacher Portal
                </Link>
              </li>
              <li>
                <Link to="/login?portal=admin" className="transition-colors hover:text-[#0F766E]">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
              Modules
            </h3>
            <ul className="mt-3 space-y-2 text-xs font-semibold text-[#0B1F3A]">
              <li>
                <Link to="/notices" className="transition-colors hover:text-[#0F766E]">
                  Notices
                </Link>
              </li>
              <li>
                <Link to="/events" className="transition-colors hover:text-[#0F766E]">
                  Events
                </Link>
              </li>
              <li>
                <Link to="/lost-found" className="transition-colors hover:text-[#0F766E]">
                  Lost &amp; Found
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
              Administration
            </h3>
            <p className="mt-3 text-xs font-semibold leading-relaxed text-[#0B1F3A]">
              Faculty accounts and class assignments are provisioned by the campus administration
              office.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#0B1F3A]/20 pt-5 text-xs font-semibold text-[#0B1F3A]">
          <span>© 2026 SYNORAPULSE 360</span>
          <span>Institutional Campus Portal</span>
        </div>
      </div>
    </footer>
  );
}
