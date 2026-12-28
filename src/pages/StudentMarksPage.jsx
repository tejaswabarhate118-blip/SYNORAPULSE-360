import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getStudentMarks } from '../services/campusStore';
import { normalizeDepartment } from '../utils/departments';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

const TABS = [
  { id: 'all', label: 'All Marks' },
  { id: 'mse', label: 'MSE' },
  { id: 'ct', label: 'Class Test' },
  { id: 'internal', label: 'Internal Marks' },
];

function getStatusBadge(total, maxTotal) {
  const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
  if (pct >= 75) {
    return { label: 'Excellent', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
  }
  if (pct >= 50) {
    return { label: 'Pass', className: 'border-sky-200 bg-sky-50 text-sky-700' };
  }
  if (pct >= 40) {
    return { label: 'Average', className: 'border-amber-200 bg-amber-50 text-amber-700' };
  }
  return { label: 'Needs Improvement', className: 'border-red-200 bg-red-50 text-red-700' };
}

function getScoreValues(m) {
  const mse = Number(m.midSemMarks ?? m.midSem ?? 0);
  const mseMax = 20;
  const ct = Number(m.classTestMarks ?? m.classTest1 ?? 0);
  const ctMax = 20;
  const internal = Number(((mse + ct) / 2).toFixed(2));
  const internalMax = 20;
  const total = Number((mse + ct).toFixed(2));
  const maxTotal = 40;
  return { mse, mseMax, ct, ctMax, internal, internalMax, total, maxTotal };
}

function deriveAcademicYear(m) {
  if (m.academicYear) return m.academicYear;
  const dt = m.updatedAt || m.createdAt;
  if (!dt) return '—';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const start = d.getMonth() + 1 >= 6 ? y : y - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

export default function StudentMarksPage() {
  const { user } = useAuth();
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    async function load() {
      if (!user?.rollNumber) {
        setMarks([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const roll = String(user.rollNumber).trim().toUpperCase();
        const rows = await getStudentMarks({ studentRollNumber: roll });
        // Defensive client filter ensuring students only ever see their own roll number
        setMarks(
          (rows || []).filter(
            (m) => String(m.studentRollNumber || '').trim().toUpperCase() === roll
          )
        );
      } catch (err) {
        const msg = err?.message || '';
        setError(
          /provisioning/i.test(msg)
            ? 'Unable to load marks. Please try again.'
            : msg || 'Unable to load marks. Please try again.'
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user?.rollNumber]);

  const summary = useMemo(() => {
    if (marks.length === 0) {
      return { avgMse: 0, avgCt: 0, avgInternal: 0, avgTotal: 0, count: 0 };
    }
    let mseSum = 0;
    let ctSum = 0;
    let intSum = 0;
    let totSum = 0;
    for (const m of marks) {
      const v = getScoreValues(m);
      mseSum += v.mse;
      ctSum += v.ct;
      intSum += v.internal;
      totSum += v.total;
    }
    return {
      avgMse: (mseSum / marks.length).toFixed(1),
      avgCt: (ctSum / marks.length).toFixed(1),
      avgInternal: (intSum / marks.length).toFixed(1),
      avgTotal: (totSum / marks.length).toFixed(1),
      count: marks.length,
    };
  }, [marks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
            Student Academics
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
            My Marks
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Roll Number:{' '}
            <span className="font-mono font-semibold text-campus-900">
              {user?.rollNumber || 'Not set'}
            </span>
            {user?.department ? ` · ${normalizeDepartment(user.department)}` : ''}
            {user?.division ? ` · Div ${user.division}` : ''}
          </p>
        </div>
        {marks.length > 0 && (
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary text-xs print:hidden"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Marks
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState message="Loading your marks..." />
      ) : !user?.rollNumber ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Roll number required"
          description="Add your Roll Number in Profile & Settings so your subject marks can be displayed."
        />
      ) : marks.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No marks published yet"
          description="Your MSE, Class Test, Internal Marks, and Total Marks will appear here once uploaded by your faculty."
        />
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg MSE / 20
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">
                {summary.avgMse}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Class Test / 20
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-tealaccent-700">
                {summary.avgCt}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Internal / 20
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">
                {summary.avgInternal}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Total / 40
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#102A4C]">
                {summary.avgTotal}
              </p>
            </div>
          </div>

          {/* Assessment Tabs */}
          <div
            role="tablist"
            aria-label="Filter assessment marks"
            className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white/80 p-1 w-fit print:hidden"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#102A4C] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#102A4C]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Marks Table */}
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Subject</th>
                  <th className="px-4 py-3">Class / Semester</th>
                  <th className="px-4 py-3">Academic Year</th>
                  {(activeTab === 'all' || activeTab === 'mse') && (
                    <th className="px-4 py-3">MSE / 20</th>
                  )}
                  {(activeTab === 'all' || activeTab === 'ct') && (
                    <th className="px-4 py-3">Class Test / 20</th>
                  )}
                  {(activeTab === 'all' || activeTab === 'internal') && (
                    <th className="px-4 py-3">Internal Marks / 20</th>
                  )}
                  {activeTab === 'all' && <th className="px-4 py-3">Total / 40</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {marks.map((m) => {
                  const v = getScoreValues(m);
                  const badge = getStatusBadge(v.total, v.maxTotal);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-campus-900">
                        {m.subject}
                        <p className="text-[11px] font-normal text-slate-500">
                          {m.teacherName || 'Faculty'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <p className="font-medium text-slate-900">
                          {normalizeDepartment(m.department)}
                        </p>
                        <p className="text-slate-500">
                          {m.semester || '—'} · Div {m.division || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                        {deriveAcademicYear(m)}
                      </td>
                      {(activeTab === 'all' || activeTab === 'mse') && (
                        <td className="px-4 py-3.5 tabular-nums font-semibold text-slate-900">
                          {v.mse} / {v.mseMax}
                        </td>
                      )}
                      {(activeTab === 'all' || activeTab === 'ct') && (
                        <td className="px-4 py-3.5 tabular-nums font-semibold text-tealaccent-800">
                          {v.ct} / 20
                        </td>
                      )}
                      {(activeTab === 'all' || activeTab === 'internal') && (
                        <td className="px-4 py-3.5 tabular-nums font-semibold text-campus-900">
                          {v.internal} / 20
                        </td>
                      )}
                      {activeTab === 'all' && (
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tabular-nums text-sm font-bold text-[#102A4C]">
                              {v.total} / {v.maxTotal}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
