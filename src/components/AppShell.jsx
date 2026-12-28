import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Compass,
  FileSearch,
  GraduationCap,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Search,
  SearchCheck,
  ShieldBan,
  UserCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandMark, { BrandSymbol } from './BrandMark';
import CommandPalette, { recordRecentPage } from './CommandPalette';
import ModeBanner from './ModeBanner';
import NotificationCenter from './NotificationCenter';
import StatusBadge from './StatusBadge';
import { normalizeDepartment } from '../utils/departments';

const STUDENT_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pyq-analyzer', label: 'Smart PYQ Analyzer', icon: FileSearch },
  { to: '/career-guidance', label: 'Career Guidance', icon: Compass },
  { to: '/notices', label: 'Notice Board', icon: Bell },
  { to: '/subject-notices', label: 'Subject Notices', icon: BookOpen },
  { to: '/my-marks', label: 'My Marks', icon: ClipboardCheck },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/lost-found', label: 'Lost & Found', icon: SearchCheck },
  { to: '/lost-found/new', label: 'Report Item', icon: PlusCircle },
  { to: '/leave', label: 'Leave Application', icon: CalendarCheck },
  { to: '/profile', label: 'Profile', icon: UserCircle },
];

const TEACHER_LINKS = [
  { to: '/teacher', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/teacher/my-class', label: 'My Assigned Class', icon: GraduationCap },
  { to: '/teacher/students', label: 'Student Information', icon: Users },
  { to: '/teacher/leave', label: 'Leave Management', icon: CalendarCheck },
  { to: '/teacher/student-leave', label: 'Student Leave Manager', icon: ClipboardList },
  { to: '/teacher/marks', label: 'Student Marks', icon: ClipboardCheck },
  { to: '/teacher/events', label: 'Event Manager', icon: CalendarDays },
  { to: '/teacher/lost-found', label: 'Review Lost & Found', icon: SearchCheck },
  { to: '/teacher/notices', label: 'Subject Notices', icon: BookOpen },
];

const ADMIN_LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/notices', label: 'Manage Notices', icon: Bell },
  { to: '/admin/events', label: 'Manage Events', icon: CalendarDays },
  { to: '/admin/lost-found', label: 'Review Lost & Found', icon: ClipboardList },
  { to: '/admin/teacher-leave', label: 'Teacher Leave', icon: CalendarCheck },
  { to: '/admin/teachers', label: 'Create Teacher Account', icon: UserPlus },
  { to: '/admin/students', label: 'Manage Students', icon: Users },
  { to: '/admin/marks', label: 'Internal Marks Reports', icon: ClipboardCheck },
  { to: '/admin/class-teachers', label: 'Class Teacher Management', icon: GraduationCap },
  { to: '/admin/suspensions', label: 'Suspension Management', icon: ShieldBan },
  { to: '/profile', label: 'Account Settings', icon: UserCircle },
];

function getInitials(name, email) {
  const src = (name || email || 'U').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function AppShell({ children }) {
  const { user, isAdmin, isTeacher, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const isStudent = !isAdmin && !isTeacher;
  const usesSlideOut = true;
  const navLinks = isAdmin ? ADMIN_LINKS : isTeacher ? TEACHER_LINKS : STUDENT_LINKS;
  const homePath = isAdmin ? '/admin' : isTeacher ? '/teacher' : '/dashboard';
  const sectionLabel = isAdmin ? 'Administration' : isTeacher ? 'Faculty Portal' : 'Student Portal';
  const logoutRedirect = isTeacher ? '/teacher-login' : '/login';
  const initials = getInitials(user?.name, user?.email);

  const activeNav = useMemo(
    () =>
      navLinks.find((l) =>
        l.end ? location.pathname === l.to : location.pathname.startsWith(l.to)
      ) || navLinks[0],
    [navLinks, location.pathname]
  );

  // Global Ctrl + K / Cmd + K shortcut
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Student & Teacher Portal slide-out drawer: Escape key close + background scroll lock
  useEffect(() => {
    if (!usesSlideOut || !mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleEsc(e) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [usesSlideOut, mobileOpen]);

  // Track recent pages for Command Center
  useEffect(() => {
    if (user?.uid && activeNav?.label) {
      recordRecentPage(user.uid, location.pathname, activeNav.label);
    }
  }, [user?.uid, location.pathname, activeNav?.label]);

  async function handleLogout() {
    setProfileMenuOpen(false);
    await logout();
    navigate(logoutRedirect);
  }

  return (
    <div
      className={`min-h-screen flex flex-col text-slate-900 ${
        usesSlideOut ? 'relative bg-[#081F3A]' : 'bg-[#F6F8FA]'
      }`}
    >
      {/* Full-Page Student Portal Background + Subtle Navy Overlay */}
      {isStudent && (
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
          <div
            className="h-full w-full bg-cover bg-center bg-no-repeat lg:bg-fixed"
            style={{ backgroundImage: "url('/images/student-lab-bg.jpg')" }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(135deg, rgba(8, 31, 58, 0.54), rgba(15, 118, 110, 0.22))',
            }}
          />
        </div>
      )}

      {/* Full-Page Teacher Portal Background + Subtle Navy Overlay */}
      {isTeacher && (
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
          <div
            className="h-full w-full bg-cover bg-center bg-no-repeat lg:bg-fixed"
            style={{ backgroundImage: "url('/images/teacher-faculty-bg.jpg')" }}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(8, 31, 58, 0.30)' }}
          />
        </div>
      )}

      {/* Full-Page Admin Portal Background + Subtle Navy Overlay */}
      {isAdmin && (
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
          <div
            className="h-full w-full bg-cover bg-center bg-no-repeat lg:bg-fixed"
            style={{ backgroundImage: "url('/images/admin-portal-bg.jpg')" }}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: 'rgba(8, 31, 58, 0.30)' }}
          />
        </div>
      )}

      <div className={usesSlideOut ? 'relative z-10 flex min-h-screen flex-col' : 'contents'}>
      <ModeBanner />

      <div className="flex flex-1">
        {/* Fixed Enterprise Light Sidebar (Admin only; Student & Teacher use slide-out menu on all sizes) */}
        {!usesSlideOut && (
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white sticky top-0 h-screen">
          <div className="flex h-16 items-center border-b border-slate-200 px-5">
            <Link to={homePath}>
              <BrandMark />
            </Link>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {sectionLabel}
            </p>
            {navLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-campus-50 text-campus-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-campus-800"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-campus-800' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Compact Footer Account Summary */}
          <div className="border-t border-slate-200 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-campus-800 font-display text-xs font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <StatusBadge value={user?.role || 'student'} />
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </aside>
        )}

        {/* Mobile Drawer */}
        {usesSlideOut ? (
          <div
            className={`fixed inset-0 z-50 transition-opacity duration-200 ${
              mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`}
            aria-hidden={!mobileOpen}
          >
            {/* Dark translucent overlay */}
            <div
              className="fixed inset-0 bg-[#081F3A]/50 transition-opacity duration-200"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            {/* Smooth slide-out sidebar (280px on all screen sizes) */}
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={`${sectionLabel} navigation`}
              className={`student-sidebar relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col overflow-hidden transition-transform duration-200 ease-out ${
                mobileOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              {/* Subtle SP Logo Background Watermark */}
              <div
                className="pointer-events-none absolute bottom-20 left-1/2 z-0 -translate-x-1/2 select-none opacity-[0.08]"
                aria-hidden="true"
              >
                <BrandSymbol size={220} light />
              </div>

              {/* 1. Brand Section */}
              <div className="student-sidebar-brand relative z-10 flex h-16 shrink-0 items-center justify-between px-4">
                <Link to={homePath} onClick={() => setMobileOpen(false)}>
                  <BrandMark light />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/25 bg-transparent text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4]"
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* 2. Scrollable Navigation Section */}
              <nav
                className="student-sidebar-navigation relative z-10 flex-1 overflow-y-auto px-3 py-3 space-y-1"
                aria-label={`${sectionLabel} navigation`}
              >
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#5EEAD4]">
                  {sectionLabel}
                </p>
                {navLinks.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                        isActive
                          ? 'bg-[rgba(45,212,191,0.22)] font-semibold text-white'
                          : 'bg-transparent font-medium text-[rgba(255,255,255,0.88)] hover:bg-[rgba(255,255,255,0.12)] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#2DD4BF]"
                            aria-hidden="true"
                          />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#5EEAD4]' : 'text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>

              {/* 3. Fixed Profile / Footer Section */}
              <div className="student-sidebar-profile relative z-10 shrink-0 p-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-white/25 bg-white/15 font-display text-xs font-bold text-white">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
                    <p className="truncate text-xs text-slate-200">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-white/25 bg-white/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-[#CCFBF1]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" aria-hidden="true" />
                    {user?.role || 'student'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-transparent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-red-300/70 hover:bg-red-600/75"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          mobileOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div
                className="fixed inset-0 bg-slate-900/40"
                onClick={() => setMobileOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl border-r border-slate-200">
                <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
                  <BrandMark />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                    aria-label="Close navigation menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
                  {navLinks.map(({ to, label, icon: Icon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-campus-50 text-campus-900 font-semibold'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {label}
                    </NavLink>
                  ))}
                </nav>
                <div className="border-t border-slate-200 p-4">
                  <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                  <p className="truncate text-xs text-slate-500 mb-3">{user?.email}</p>
                  <button type="button" onClick={handleLogout} className="btn-secondary w-full text-xs">
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          )
        )}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          {usesSlideOut ? (
            <header
              className="sticky top-0 z-30"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255, 255, 255, 0.68), rgba(218, 239, 242, 0.48))',
                borderBottom: '1px solid rgba(255, 255, 255, 0.42)',
                boxShadow: '0 6px 18px rgba(8, 31, 58, 0.10)',
                backdropFilter: 'blur(3px)',
              }}
            >
              <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:gap-5 sm:px-6 lg:gap-6">
                {/* 1. Separate Menu & Home Buttons */}
                <div className="flex shrink-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    aria-expanded={mobileOpen}
                    aria-label="Open navigation menu"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/50 bg-white/40 text-[#102A4C] shadow-sm transition-colors hover:border-[#0F766E]/60 hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <Menu className="h-5 w-5" aria-hidden="true" />
                  </button>

                  <Link
                    to={homePath}
                    onClick={() => setMobileOpen(false)}
                    aria-label="Home"
                    aria-current={location.pathname === homePath ? 'page' : undefined}
                    title="Home"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                      location.pathname === homePath
                        ? 'border-[#0F766E] bg-[#0F766E]/15 text-[#0F766E]'
                        : 'border-white/50 bg-white/40 text-[#102A4C] hover:border-[#0F766E]/60 hover:bg-white/65'
                    }`}
                  >
                    <Home className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                {/* 2. Separate Brand Section (+ Breadcrumb for Faculty Portal) */}
                <div className="flex shrink-0 items-center gap-4 lg:gap-5">
                  <Link
                    to={homePath}
                    className="hidden sm:inline-flex shrink-0 items-center rounded-md px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <BrandMark />
                  </Link>
                  <Link
                    to={homePath}
                    className="inline-flex sm:hidden shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    aria-label="SYNORAPULSE 360 Home"
                  >
                    <BrandMark compact />
                  </Link>
                  <span
                    className="hidden lg:inline-block h-6 w-px bg-[#102A4C]/20"
                    aria-hidden="true"
                  />
                  <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#102A4C]/80 whitespace-nowrap">
                    <span className="font-medium text-[#334155]">{sectionLabel}</span>
                    <span className="text-[#102A4C]/35">/</span>
                    <span className="font-semibold text-[#102A4C]">
                      {activeNav?.label || 'Overview'}
                    </span>
                  </div>
                </div>

                {/* 3. Separate Center Search Section */}
                <div className="hidden md:flex flex-1 justify-center min-w-0 px-2">
                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    className="flex h-10 w-full max-w-md items-center gap-2.5 rounded-md border border-white/55 bg-[rgba(255,255,255,0.42)] px-3.5 text-sm text-[#102A4C] shadow-sm transition-colors hover:border-[#0F766E]/60 hover:bg-[rgba(255,255,255,0.62)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    aria-label="Open global search (Ctrl + K)"
                    title="Global Command Center (Ctrl + K)"
                  >
                    <Search className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
                    <span className="flex-1 truncate text-left text-xs font-medium text-[#1E293B]">
                      Search notices, events, marks, leaves...
                    </span>
                    <kbd className="inline-flex shrink-0 items-center rounded border border-white/70 bg-white/65 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#102A4C]">
                      Ctrl K
                    </kbd>
                  </button>
                </div>

                {/* 4. Separate Right Action Section */}
                <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
                  {/* Mobile Search Icon Button */}
                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-md border border-white/50 bg-white/40 text-[#102A4C] shadow-sm transition-colors hover:border-[#0F766E]/60 hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    aria-label="Open global search"
                    title="Search"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <NotificationCenter />

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setHelpOpen((v) => !v);
                        setProfileMenuOpen(false);
                      }}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/50 bg-white/40 text-[#102A4C] shadow-sm transition-colors hover:border-[#0F766E]/60 hover:bg-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      aria-label="Help"
                      title="Help"
                    >
                      <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {helpOpen && (
                      <div className="absolute right-0 top-full mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-4 shadow-lg z-40">
                        <p className="text-xs font-semibold text-[#102A4C]">Need assistance?</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                          For account access, role updates, or department assignment changes,
                          contact your campus administrator.
                        </p>
                        <button
                          type="button"
                          onClick={() => setHelpOpen(false)}
                          className="mt-3 text-xs font-semibold text-[#0F766E] hover:underline"
                        >
                          Close
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Separate Compact Avatar-Only Profile Button */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen((v) => !v);
                        setHelpOpen(false);
                      }}
                      aria-label="Open profile menu"
                      aria-expanded={profileMenuOpen}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/50 bg-[#102A4C] font-display text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#193b69] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-1"
                    >
                      {initials}
                    </button>
                    {profileMenuOpen && (
                      <div className="absolute right-0 top-full mt-1.5 w-60 rounded-lg border border-slate-200 bg-white py-1.5 shadow-lg z-40">
                        <div className="border-b border-slate-100 px-3.5 py-2.5">
                          <p className="truncate text-sm font-semibold text-[#102A4C]">
                            {user?.name}
                          </p>
                          <p className="truncate text-xs text-[#475569]">{user?.email}</p>
                          <div className="mt-2">
                            <StatusBadge value={user?.role || 'student'} />
                          </div>
                        </div>
                        <Link
                          to={isTeacher ? '/teacher' : '/profile'}
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#102A4C] hover:bg-slate-50"
                        >
                          <UserCircle className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                          {isTeacher ? 'Faculty Overview' : 'Profile & Settings'}
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          Sign Out
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </header>
          ) : (
            <header
              className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 px-4 sm:px-6 lg:px-8 ${
                isTeacher ? 'bg-[rgba(255,255,255,0.92)] shadow-sm backdrop-blur-[4px]' : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-expanded={mobileOpen}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 text-[#102A4C] transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    isTeacher ? '' : 'lg:hidden'
                  }`}
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                {isTeacher && (
                  <Link to={homePath} className="hidden sm:inline-flex shrink-0">
                    <BrandMark />
                  </Link>
                )}
                <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
                  <span className="hidden sm:inline font-medium text-slate-500">{sectionLabel}</span>
                  <span className="hidden sm:inline text-slate-300">/</span>
                  <span className="truncate font-semibold text-slate-900 text-sm">
                    {activeNav?.label || 'Dashboard'}
                  </span>
                </div>
              </div>

              {/* Right Controls: Global Command Center, Notifications, Help, Profile Menu */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-[#F7F9FC] px-2.5 py-1.5 text-xs text-[#64748B] transition-colors hover:border-[#102A4C]/30 hover:bg-white hover:text-[#102A4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] md:w-56 lg:w-64"
                  aria-label="Open global search (Ctrl + K)"
                  title="Global Command Center (Ctrl + K)"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline flex-1 text-left truncate">
                    Search portal...
                  </span>
                  <kbd className="hidden md:inline-flex items-center rounded border border-[#DCE3EC] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#64748B]">
                    Ctrl K
                  </kbd>
                </button>

                <NotificationCenter />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen((v) => !v);
                      setProfileMenuOpen(false);
                    }}
                    className="rounded-md border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
                    aria-label="Help"
                    title="Help"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                  {helpOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-64 rounded-lg border border-slate-200 bg-white p-4 shadow-lg z-40">
                      <p className="text-xs font-semibold text-slate-900">Need assistance?</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        For account access, role updates, or department assignment changes, contact
                        your campus administrator.
                      </p>
                      <button
                        type="button"
                        onClick={() => setHelpOpen(false)}
                        className="mt-3 text-xs font-semibold text-campus-800 hover:underline"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen((v) => !v);
                      setHelpOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-md border border-slate-200 bg-white py-1 pl-1.5 pr-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-campus-800 text-[10px] font-bold text-white">
                      {initials}
                    </span>
                    <span className="hidden sm:inline max-w-[120px] truncate">{user?.name}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  {profileMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-lg z-40">
                      <div className="border-b border-slate-100 px-3 py-2">
                        <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {normalizeDepartment(user?.department) || user?.email}
                        </p>
                      </div>
                      <Link
                        to={isTeacher ? '/teacher' : '/profile'}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <UserCircle className="h-3.5 w-3.5 text-slate-400" />
                        {isTeacher ? 'Faculty Overview' : 'Profile & Settings'}
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>
          )}

          <main
            className={`flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto ${
              isStudent
                ? 'student-portal-main'
                : isTeacher
                ? 'teacher-portal-main'
                : 'admin-portal-main'
            }`}
          >
            {children}
          </main>
        </div>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        navLinks={navLinks}
      />
      </div>
    </div>
  );
}
