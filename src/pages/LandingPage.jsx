import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import BrandMark, { BrandSymbol } from '../components/BrandMark';
import Footer from '../components/Footer';
import ModeBanner from '../components/ModeBanner';
import { useAuth } from '../context/AuthContext';

const PORTALS = [
  {
    num: '01',
    title: 'Students',
    description:
      'Question-paper analysis, career planning, subject circulars, academic marks, leave applications, and event registrations.',
    to: '/login?portal=student',
    label: 'Open Student Portal',
  },
  {
    num: '02',
    title: 'Faculty',
    description:
      'Assigned division rosters, Mid-Sem and Class Test marks entry, student leave review, subject notices, and faculty events.',
    to: '/teacher-login',
    label: 'Open Teacher Portal',
  },
  {
    num: '03',
    title: 'Administration',
    description:
      'Faculty provisioning, student directory management, class-teacher assignments, institutional circulars, and account controls.',
    to: '/login?portal=admin',
    label: 'Open Admin Console',
  },
];

const MODULES = [
  {
    category: 'Academics',
    title: 'Smart PYQ Analyzer',
    description:
      'Analyze multiple PDF, DOCX, or scanned question papers to identify repeated questions, recurring topics, and revision priorities.',
    to: '/pyq-analyzer',
  },
  {
    category: 'Advisory',
    title: 'Career Guidance',
    description:
      'Generate structured learning roadmaps and action plans aligned with branch, academic year, technical skills, and goals.',
    to: '/career-guidance',
  },
  {
    category: 'Communications',
    title: 'Notices & Subject Circulars',
    description:
      'Publish campus-wide notices and division- or subject-specific circulars with document attachments.',
    to: '/notices',
  },
  {
    category: 'Operations',
    title: 'Campus Event Management',
    description:
      'Schedule academic workshops and programs with capacity limits, registration tracking, and faculty publishing.',
    to: '/events',
  },
  {
    category: 'Workflows',
    title: 'Leave & Marks Tracking',
    description:
      'Submit and review document-backed leave requests alongside Mid-Sem and Class Test marks out of 20.',
    to: '/leave',
  },
  {
    category: 'Campus Services',
    title: 'Lost & Found',
    description:
      'Log and resolve misplaced items with descriptions, location notes, optional photos, and faculty review.',
    to: '/lost-found',
  },
];

const CAPABILITIES = [
  {
    title: 'Role-based access',
    detail: 'Separate workspaces and enforced permissions for students, faculty, and administrators.',
  },
  {
    title: 'Department-level operations',
    detail: 'Records organized by branch, engineering year, semester, and class division.',
  },
  {
    title: 'Academic records',
    detail: 'Consistent tracking of Mid-Sem and Class Test marks scoped to assigned subjects.',
  },
  {
    title: 'Faculty workflows',
    detail: 'Structured leave review, division rosters, subject circulars, and event management.',
  },
  {
    title: 'Student services',
    detail: 'Direct access to circulars, leave applications, exam preparation tools, and campus notices.',
  },
];

const FLOATING_PANEL_CLASS =
  'rounded-[14px] border border-[rgba(255,255,255,0.78)] backdrop-blur-[8px] shadow-[0_14px_32px_rgba(8,31,58,0.18)] transition-all duration-150 hover:-translate-y-[1.5px] hover:brightness-[1.02]';

const FLOATING_PANEL_STYLE = {
  background:
    'linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(239, 246, 255, 0.91) 52%, rgba(224, 242, 254, 0.88) 100%)',
};

const WORKSPACE_ROWS = [
  { label: 'Academic Year', value: '2026–27 · Active Session' },
  { label: 'Department Overview', value: 'CSE · IT · AI & ML · AI & DS · ENTC' },
  { label: 'Upcoming Notices', value: 'Campus & subject-scoped circulars' },
  { label: 'Attendance & Leave', value: 'Document-backed approval workflow' },
];

export default function LandingPage() {
  const { user, isAdmin, isTeacher } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const portalPath = isAdmin ? '/admin' : isTeacher ? '/teacher' : '/dashboard';

  return (
    <div className="relative min-h-screen flex flex-col bg-[#081F3A] text-white overflow-x-hidden">
      {/* Full-Height Campus Background Image */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
      >
        <div
          className="h-full w-full bg-cover bg-center bg-no-repeat lg:bg-fixed"
          style={{ backgroundImage: "url('/images/campus-auth.jpg')" }}
        />
        {/* One consistent full-page deep navy overlay */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(rgba(8,31,58,0.55), rgba(8,31,58,0.55))',
          }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
      <ModeBanner />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-[#081F3A]/65 backdrop-blur-[2px]">
        <div className="relative grid h-16 w-full grid-cols-[1fr_auto_1fr] items-center px-4 sm:px-6 lg:px-8">
          {/* Left Column: Mobile Menu Toggle + Desktop Navigation */}
          <div className="flex items-center justify-self-start">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/25 text-white transition-colors hover:bg-white/10 lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <nav
              aria-label="Primary"
              className="hidden lg:flex items-center gap-6 text-sm font-medium text-[rgba(255,255,255,0.92)]"
            >
              <a href="#portals" className="transition-colors hover:text-[#CCFBF1]">
                Portals
              </a>
              <a href="#modules" className="transition-colors hover:text-[#CCFBF1]">
                Modules
              </a>
              <Link to="/notices" className="transition-colors hover:text-[#CCFBF1]">
                Notices
              </Link>
              <Link to="/events" className="transition-colors hover:text-[#CCFBF1]">
                Events
              </Link>
            </nav>
          </div>

          {/* Center Column: Mathematically Centered in Full Viewport */}
          <Link
            to="/"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 20,
            }}
            className="shrink-0 whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A]"
          >
            <BrandMark light />
          </Link>

          {/* Right Column: Action Buttons */}
          <div className="col-start-3 flex items-center justify-self-end gap-2.5">
            {user ? (
              <Link
                to={portalPath}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A]"
              >
                <span className="hidden sm:inline">Open Portal</span>
                <span className="sm:hidden">Portal</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/teacher-login"
                  className="hidden md:inline-flex items-center rounded-md border border-white/40 bg-transparent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A]"
                >
                  Teacher Portal
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-md bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A] sm:px-3.5"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Collapsible Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-[#081F3A]/95 px-4 py-3 lg:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1 text-sm font-medium text-white">
              <a
                href="#portals"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-white/10"
              >
                Portals
              </a>
              <a
                href="#modules"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-white/10"
              >
                Modules
              </a>
              <Link
                to="/notices"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-white/10"
              >
                Notices
              </Link>
              <Link
                to="/events"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-white/10"
              >
                Events
              </Link>
              {!user && (
                <Link
                  to="/teacher-login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-1 rounded-md border border-white/30 px-3 py-2 text-center hover:bg-white/10 md:hidden"
                >
                  Teacher Portal
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-white/15 bg-transparent">
          {/* Subtle SP Watermark Behind Right-Side Workspace Overview */}
          <div
            className="pointer-events-none absolute -right-10 bottom-0 hidden opacity-[0.07] lg:block"
            aria-hidden="true"
          >
            <BrandSymbol size={340} light />
          </div>

          <div className="relative z-10 mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-7">
                <p className="text-xs font-bold uppercase tracking-widest text-[#CCFBF1]">
                  Institutional Campus Portal
                </p>
                <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl sm:leading-tight">
                  Academic operations, faculty workflows, and student services in one system.
                </h1>
                <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-[rgba(255,255,255,0.92)]">
                  SYNORAPULSE 360 organizes notices, events, marks, leave approvals, and academic
                  resources under role-based access for students, faculty, and administrators.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to={user ? portalPath : '/login'}
                    className="inline-flex items-center gap-2 rounded-md bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#115E59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A]"
                  >
                    Sign In to Portal
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/teacher-login"
                    className="inline-flex items-center rounded-md border border-white/60 bg-[rgba(255,255,255,0.88)] px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] shadow-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFBF1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081F3A]"
                  >
                    Teacher Portal
                  </Link>
                </div>
              </div>

              {/* Restrained Institutional Workspace Panel */}
              <div className="relative lg:col-span-5">
                <div
                  className={`overflow-hidden ${FLOATING_PANEL_CLASS}`}
                  style={FLOATING_PANEL_STYLE}
                >
                  <div className="flex items-center justify-between border-b border-[#CBD5E1] bg-[rgba(255,255,255,0.55)] px-5 py-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#102A4C]">
                      Workspace Overview
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" aria-hidden="true" />
                      Active
                    </span>
                  </div>
                  <dl className="divide-y divide-[#CBD5E1]/90">
                    {WORKSPACE_ROWS.map((row) => (
                      <div key={row.label} className="px-5 py-3.5">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">
                          {row.label}
                        </dt>
                        <dd className="mt-1 text-sm font-semibold text-[#102A4C]">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="border-t border-[#CBD5E1] bg-[rgba(255,255,255,0.55)] px-5 py-3 text-xs font-medium text-[#334155]">
                    Access records strictly within your assigned institutional role.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Portal Directory */}
        <section id="portals" className="border-b border-white/20 bg-transparent">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="mb-10 max-w-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#CCFBF1] drop-shadow-sm">
                Portal Directory
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                Dedicated access by institutional role
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {PORTALS.map((portal) => (
                <div
                  key={portal.num}
                  className={`flex flex-col border-t-2 border-t-[#102A4C] p-6 ${FLOATING_PANEL_CLASS}`}
                  style={FLOATING_PANEL_STYLE}
                >
                  <span className="font-mono text-xs font-bold text-[#0F766E]">{portal.num}</span>
                  <h3 className="mt-2 text-lg font-bold text-[#102A4C]">{portal.title}</h3>
                  <p className="mt-2 flex-1 text-sm font-medium leading-relaxed text-[#334155]">
                    {portal.description}
                  </p>
                  <Link
                    to={portal.to}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#102A4C] transition-colors hover:text-[#0F766E]"
                  >
                    {portal.label}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Modules */}
        <section id="modules" className="border-t border-white/20 bg-transparent">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-bold uppercase tracking-widest text-[#CCFBF1] drop-shadow-sm">
                  Modules
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                  Core institutional workflows
                </h2>
              </div>
              <p className="max-w-sm text-sm font-medium text-slate-100 drop-shadow-sm">
                Each module operates within the same authentication and department structure.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((mod) => (
                <div
                  key={mod.title}
                  className={`flex flex-col p-6 ${FLOATING_PANEL_CLASS}`}
                  style={FLOATING_PANEL_STYLE}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                    {mod.category}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-[#102A4C]">{mod.title}</h3>
                  <p className="mt-1.5 flex-1 text-sm font-medium leading-relaxed text-[#334155]">
                    {mod.description}
                  </p>
                  <Link
                    to={mod.to}
                    className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-[#102A4C] transition-colors hover:text-[#0F766E]"
                  >
                    Open module
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & Capabilities */}
        <section className="border-t border-white/20 bg-transparent">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
            <div
              className={`grid gap-10 p-6 sm:p-8 lg:grid-cols-12 ${FLOATING_PANEL_CLASS}`}
              style={FLOATING_PANEL_STYLE}
            >
              <div className="lg:col-span-4">
                <p className="text-xs font-bold uppercase tracking-widest text-[#0F766E]">
                  Governance
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#102A4C]">
                  Built for institutional reliability
                </h2>
                <p className="mt-3 text-sm font-medium leading-relaxed text-[#334155]">
                  Designed around straightforward administrative controls so departments can manage
                  daily academic operations without unnecessary complexity.
                </p>
              </div>

              <div className="lg:col-span-8">
                <dl className="divide-y divide-[#CBD5E1] border-t border-b border-[#CBD5E1]">
                  {CAPABILITIES.map((item) => (
                    <div
                      key={item.title}
                      className="grid gap-2 py-4 sm:grid-cols-12 sm:items-baseline"
                    >
                      <dt className="flex items-center gap-2.5 text-sm font-bold text-[#102A4C] sm:col-span-5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]"
                          aria-hidden="true"
                        />
                        {item.title}
                      </dt>
                      <dd className="text-sm font-medium text-[#334155] sm:col-span-7">{item.detail}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer dark />
      </div>
    </div>
  );
}
