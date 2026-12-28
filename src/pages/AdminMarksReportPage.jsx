import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  RefreshCw,
  Search,
} from 'lucide-react';
import { getStudentMarks } from '../services/campusStore';
import { normalizeDepartment } from '../utils/departments';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

const TABS = [
  { id: 'all', label: 'Overview' },
  { id: 'mse', label: 'MSE' },
  { id: 'ct', label: 'Class Test' },
  { id: 'internal', label: 'Internal Marks' },
];

const PAGE_SIZE = 15;

function deriveAcademicYear(m) {
  if (m.academicYear) return m.academicYear;
  const dt = m.updatedAt || m.createdAt;
  if (!dt) return 'Unknown';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const y = d.getFullYear();
  const start = d.getMonth() + 1 >= 6 ? y : y - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

function getScores(m) {
  const mse = Number(m.midSemMarks ?? m.midSem ?? 0);
  const mseMax = 20;
  const ct = Number(m.classTestMarks ?? m.classTest1 ?? 0);
  const ctMax = 20;
  const internal = Number(((mse + ct) / 2).toFixed(2));
  const internalMax = 20;
  const total = Number((mse + ct).toFixed(2));
  const maxTotal = 40;
  return { mse, mseMax, ct, ctMax, internal, internalMax, hasInternal: true, total, maxTotal };
}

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
  return { label: 'Low', className: 'border-red-200 bg-red-50 text-red-700' };
}

export default function AdminMarksReportPage() {
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('all');
  const [deptFilter, setDeptFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [semFilter, setSemFilter] = useState('All');
  const [divFilter, setDivFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [acadYearFilter, setAcadYearFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('updatedAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await getStudentMarks();
      setMarks(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err?.message || 'Unable to load internal marks records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const enriched = useMemo(
    () =>
      marks.map((m) => ({
        ...m,
        _dept: normalizeDepartment(m.department || 'Unassigned'),
        _acadYear: deriveAcademicYear(m),
        _scores: getScores(m),
      })),
    [marks]
  );

  const filterOptions = useMemo(() => {
    const uniq = (arr) => Array.from(new Set(arr.filter(Boolean))).sort();
    return {
      depts: uniq(enriched.map((m) => m._dept)),
      years: uniq(enriched.map((m) => m.engineeringYear)),
      sems: uniq(enriched.map((m) => m.semester)),
      divs: uniq(enriched.map((m) => m.division)),
      subjects: uniq(enriched.map((m) => m.subject)),
      acadYears: uniq(enriched.map((m) => m._acadYear)),
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((m) => {
      if (deptFilter !== 'All' && m._dept !== deptFilter) return false;
      if (yearFilter !== 'All' && m.engineeringYear !== yearFilter) return false;
      if (semFilter !== 'All' && m.semester !== semFilter) return false;
      if (divFilter !== 'All' && m.division !== divFilter) return false;
      if (subjectFilter !== 'All' && m.subject !== subjectFilter) return false;
      if (acadYearFilter !== 'All' && m._acadYear !== acadYearFilter) return false;
      if (!q) return true;
      return [
        m.studentName,
        m.studentRollNumber,
        m.subject,
        m.teacherName,
        m._dept,
        m.division,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [
    enriched,
    deptFilter,
    yearFilter,
    semFilter,
    divFilter,
    subjectFilter,
    acadYearFilter,
    search,
  ]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let av;
      let bv;
      if (sortBy === 'studentName') {
        av = (a.studentName || '').toLowerCase();
        bv = (b.studentName || '').toLowerCase();
      } else if (sortBy === 'rollNumber') {
        av = (a.studentRollNumber || '').toLowerCase();
        bv = (b.studentRollNumber || '').toLowerCase();
      } else if (sortBy === 'mse') {
        av = a._scores.mse;
        bv = b._scores.mse;
      } else if (sortBy === 'ct') {
        av = a._scores.ct;
        bv = b._scores.ct;
      } else if (sortBy === 'internal') {
        av = a._scores.internal ?? -1;
        bv = b._scores.internal ?? -1;
      } else if (sortBy === 'total') {
        av = a._scores.total;
        bv = b._scores.total;
      } else {
        av = a.updatedAt || '';
        bv = b.updatedAt || '';
      }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [filtered, sortBy, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [deptFilter, yearFilter, semFilter, divFilter, subjectFilter, acadYearFilter, search, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const paged = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const summary = useMemo(() => {
    if (filtered.length === 0) {
      return { count: 0, avgMse: '0.0', avgCt: '0.0', avgInternal: '—', subjectsCount: 0 };
    }
    let mseSum = 0;
    let ctSum = 0;
    let intSum = 0;
    let intCount = 0;
    const subjects = new Set();
    for (const m of filtered) {
      mseSum += m._scores.mse;
      ctSum += m._scores.ct;
      if (m._scores.hasInternal) {
        intSum += m._scores.internal;
        intCount += 1;
      }
      if (m.subject) subjects.add(m.subject);
    }
    return {
      count: filtered.length,
      avgMse: (mseSum / filtered.length).toFixed(1),
      avgCt: (ctSum / filtered.length).toFixed(1),
      avgInternal: intCount > 0 ? (intSum / intCount).toFixed(1) : '—',
      subjectsCount: subjects.size,
    };
  }, [filtered]);

  function toggleSort(column) {
    if (sortBy === column) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  }

  function resetFilters() {
    setDeptFilter('All');
    setYearFilter('All');
    setSemFilter('All');
    setDivFilter('All');
    setSubjectFilter('All');
    setAcadYearFilter('All');
    setSearch('');
  }

  function exportCsv() {
    const header = [
      'Student Name',
      'Roll Number',
      'Department',
      'Engineering Year',
      'Semester',
      'Division',
      'Academic Year',
      'Subject',
      'MSE Marks (/20)',
      'Class Test Marks (/20)',
      'Internal Marks (/20)',
      'Total Marks (/40)',
      'Faculty',
    ];
    const rows = sorted.map((m) => [
      m.studentName || '',
      m.studentRollNumber || '',
      m._dept,
      m.engineeringYear || '',
      m.semester || '',
      m.division || '',
      m._acadYear,
      m.subject || '',
      `${m._scores.mse}/20`,
      `${m._scores.ct}/20`,
      `${m._scores.internal}/20`,
      `${m._scores.total}/40`,
      m.teacherName || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Internal_Marks_Report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
            Admin Portal
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
            <ClipboardCheck className="h-7 w-7 text-campus-800" aria-hidden="true" />
            Internal Marks Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review MSE, Class Test, and Internal Marks across departments, years, semesters, divisions, and subjects.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} className="btn-secondary text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {sorted.length > 0 && (
            <button type="button" onClick={exportCsv} className="btn-primary text-xs">
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Records
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">{summary.count}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Subjects
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">
            {summary.subjectsCount}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Avg MSE / 20
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">{summary.avgMse}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Avg Class Test / 20
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-tealaccent-700">
            {summary.avgCt}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Avg Internal / 20
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-campus-900">
            {summary.avgInternal}
          </p>
        </div>
      </div>

      {/* Filters */}
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-campus-900">Filter Marks</h2>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-tealaccent-700 hover:underline"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div>
            <label htmlFor="mr-dept" className="label-text">Department</label>
            <select
              id="mr-dept"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Departments</option>
              {filterOptions.depts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mr-year" className="label-text">Engineering Year</label>
            <select
              id="mr-year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Years</option>
              {filterOptions.years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mr-sem" className="label-text">Semester</label>
            <select
              id="mr-sem"
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Semesters</option>
              {filterOptions.sems.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mr-div" className="label-text">Division</label>
            <select
              id="mr-div"
              value={divFilter}
              onChange={(e) => setDivFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Divisions</option>
              {filterOptions.divs.map((d) => (
                <option key={d} value={d}>Division {d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mr-subject" className="label-text">Subject</label>
            <select
              id="mr-subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Subjects</option>
              {filterOptions.subjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mr-acad" className="label-text">Academic Year</label>
            <select
              id="mr-acad"
              value={acadYearFilter}
              onChange={(e) => setAcadYearFilter(e.target.value)}
              className="input-field text-xs"
            >
              <option value="All">All Academic Years</option>
              {filterOptions.acadYears.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Assessment view"
          className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white/80 p-1"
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

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, roll no, subject..."
            className="input-field py-1.5 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Marks Table */}
      <section className="card overflow-hidden">
        {loading ? (
          <div className="p-8">
            <LoadingState message="Loading marks report..." />
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={ClipboardCheck}
              title="No marks records found"
              description="Adjust your filters or wait for faculty to publish student assessment marks."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('studentName')}
                        className="inline-flex items-center gap-1 hover:text-campus-900"
                      >
                        Student <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('rollNumber')}
                        className="inline-flex items-center gap-1 hover:text-campus-900"
                      >
                        Roll No. <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Class / Semester</th>
                    <th className="px-4 py-3">Subject</th>
                    {(activeTab === 'all' || activeTab === 'mse') && (
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('mse')}
                          className="inline-flex items-center gap-1 hover:text-campus-900"
                        >
                          MSE / 20 <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    )}
                    {(activeTab === 'all' || activeTab === 'ct') && (
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('ct')}
                          className="inline-flex items-center gap-1 hover:text-campus-900"
                        >
                          Class Test / 20 <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    )}
                    {(activeTab === 'all' || activeTab === 'internal') && (
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('internal')}
                          className="inline-flex items-center gap-1 hover:text-campus-900"
                        >
                          Internal / 20 <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    )}
                    {activeTab === 'all' && (
                      <th className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('total')}
                          className="inline-flex items-center gap-1 hover:text-campus-900"
                        >
                          Total / Status <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paged.map((m) => {
                    const badge = getStatusBadge(m._scores.total, m._scores.maxTotal);
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{m.studentName || '—'}</p>
                          <p className="text-[11px] text-slate-500">{m.teacherName || 'Faculty'}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-campus-900">
                          {m.studentRollNumber || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <p className="font-medium text-slate-900">{m._dept}</p>
                          <p className="text-slate-500">
                            {m.engineeringYear || '—'} · {m.semester || '—'} · Div {m.division || '—'} ·{' '}
                            {m._acadYear}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-campus-900">
                          {m.subject || '—'}
                        </td>
                        {(activeTab === 'all' || activeTab === 'mse') && (
                          <td className="px-4 py-3 tabular-nums font-semibold text-slate-900">
                            {m._scores.mse} / {m._scores.mseMax}
                          </td>
                        )}
                        {(activeTab === 'all' || activeTab === 'ct') && (
                          <td className="px-4 py-3 tabular-nums font-semibold text-tealaccent-800">
                            {m._scores.ct} / {m._scores.ctMax}
                          </td>
                        )}
                        {(activeTab === 'all' || activeTab === 'internal') && (
                          <td className="px-4 py-3 tabular-nums font-semibold text-campus-900">
                            {m._scores.hasInternal
                              ? `${m._scores.internal} / ${m._scores.internalMax}`
                              : 'Pending'}
                          </td>
                        )}
                        {activeTab === 'all' && (
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="tabular-nums text-xs font-bold text-[#102A4C]">
                                {m._scores.total} / {m._scores.maxTotal}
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

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <span>
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, sorted.length)} of{' '}
                  {sorted.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page === 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium hover:bg-slate-100 disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-semibold text-campus-900">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium hover:bg-slate-100 disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
