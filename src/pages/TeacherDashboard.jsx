import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Mail,
  SearchCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AccountStatusBanner from '../components/AccountStatusBanner';
import { normalizeDepartment } from '../utils/departments';

const FACULTY_MODULES = [
  { to: '/teacher/my-class', label: 'My Assigned Class', desc: 'View scoped class roster & activity', icon: GraduationCap },
  { to: '/teacher/students', label: 'Student Information', desc: 'Edit permitted contact & guardian details', icon: Users },
  { to: '/teacher/marks', label: 'Student Marks', desc: 'Mid-Sem & Class Test Marks (Out of 20)', icon: ClipboardCheck },
  { to: '/teacher/student-leave', label: 'Student Leave Manager', desc: 'Review & approve student leave', icon: ClipboardList },
  { to: '/teacher/leave', label: 'Leave Management', desc: 'Apply & track your own leave', icon: CalendarCheck },
  { to: '/teacher/events', label: 'Event Manager', desc: 'Create & manage your events', icon: CalendarDays },
  { to: '/teacher/lost-found', label: 'Review Lost & Found', desc: 'Inspect campus reports', icon: SearchCheck },
  { to: '/teacher/notices', label: 'Subject Notices', desc: 'Post subject-specific notices', icon: BookOpen },
];

export default function TeacherDashboard() {
  const { user } = useAuth();
  const subjects = Array.isArray(user?.subjects) ? user.subjects : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-tealaccent-700">
            Faculty Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-campus-900">
            Welcome, {user?.name || 'Teacher'}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
            {user?.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {user.email}
              </span>
            )}
            {user?.designation && <span className="text-slate-500">· {user.designation}</span>}
          </div>
        </div>
        <Link to="/teacher/marks" className="btn-primary">
          <ClipboardCheck className="h-4 w-4" />
          Enter Student Marks
        </Link>
      </div>

      <AccountStatusBanner user={user} />

      {/* Assignment Overview */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4 border-t-2 border-t-campus-800">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Department / Branch
          </div>
          <p className="mt-2 text-sm font-semibold text-campus-900">
            {normalizeDepartment(user?.department) || 'Not assigned'}
          </p>
        </div>

        <div className="card p-4 border-t-2 border-t-tealaccent-600">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Engineering Year
          </div>
          <p className="mt-2 text-sm font-semibold text-campus-900">
            {user?.engineeringYear || 'Not assigned'}
          </p>
        </div>

        <div className="card p-4 border-t-2 border-t-slate-400">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Semester
          </div>
          <p className="mt-2 text-sm font-semibold text-campus-900">
            {user?.semester || 'Not assigned'}
          </p>
        </div>
      </section>

      {/* Assigned Subjects Card */}
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-campus-800" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Assigned Subjects</h2>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {subjects.length} {subjects.length === 1 ? 'Subject' : 'Subjects'}
          </span>
        </div>

        {subjects.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No subjects have been assigned to your account yet. Please contact your campus
            administrator.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => (
              <div
                key={subject}
                className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-3.5"
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-teal-200 bg-tealaccent-50 text-tealaccent-700">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 leading-snug">{subject}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {[user?.engineeringYear, user?.semester].filter(Boolean).join(' · ') ||
                      normalizeDepartment(user?.department)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Faculty Modules */}
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Faculty Modules
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FACULTY_MODULES.map(({ to, label, desc, icon: Icon }) => (
            <Link key={to} to={to} className="card-hover group flex items-start gap-3 p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-campus-800">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 group-hover:text-campus-800">
                  {label}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{desc}</p>
              </div>
              <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-campus-700" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
