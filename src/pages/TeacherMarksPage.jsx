import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Loader2,
  Printer,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteStudentMark, getStudentMarks, saveStudentMark } from '../services/campusStore';
import { fetchMyAssignedClass } from '../services/classTeacherApi';
import { normalizeDepartment } from '../utils/departments';
import { isCurrentlySuspended } from '../utils/suspension';
import AccountStatusBanner from '../components/AccountStatusBanner';
import LoadingState from '../components/LoadingState';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';

const ALL_DIVISIONS = ['A', 'B', 'C', 'D'];

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function normDept(val) {
  return normalizeDepartment(val) || String(val || '').trim();
}

function normDiv(val) {
  return String(val || '').trim().toUpperCase();
}

function normRoll(val) {
  return String(val || '').trim().toUpperCase();
}

function getStudentKey(student) {
  return student.uid || normRoll(student.rollNumber) || student.email;
}

export default function TeacherMarksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const suspended = isCurrentlySuspended(user);

  const assignedSubjects = useMemo(
    () => (Array.isArray(user?.subjects) ? unique(user.subjects.map((s) => String(s).trim())) : []),
    [user?.subjects]
  );

  // Authorized class-teacher assignments & students from backend
  const [assignments, setAssignments] = useState([]);
  const [assignedStudents, setAssignedStudents] = useState([]);
  const [savedMarks, setSavedMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');

  // Cascading filters
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [midSemMax, setMidSemMax] = useState('20');
  const [search, setSearch] = useState('');

  // Row-level marks draft & save state: { [studentKey]: { midSemMarks, classTestMarks, error, status, saving } }
  const [drafts, setDrafts] = useState({});
  const [savingAll, setSavingAll] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadErr('');
    try {
      const [classData, marksData] = await Promise.all([
        fetchMyAssignedClass(),
        getStudentMarks({ teacherId: user.uid }),
      ]);
      const activeAssignments = (classData?.assignments || []).filter(
        (a) => (a.status || 'active').toLowerCase() === 'active'
      );
      setAssignments(activeAssignments);
      setAssignedStudents(Array.isArray(classData?.students) ? classData.students : []);
      setSavedMarks(Array.isArray(marksData) ? marksData : []);
    } catch (err) {
      setLoadErr(err?.message || 'Unable to load your assigned classes and marks.');
    } finally {
      setLoading(false);
    }
  }, [user.uid]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Derived filter options strictly from the teacher's active assignments
  const departmentOptions = useMemo(
    () => unique(assignments.map((a) => normDept(a.department))),
    [assignments]
  );

  const yearOptions = useMemo(
    () =>
      unique(
        assignments
          .filter((a) => !selectedDept || normDept(a.department) === selectedDept)
          .map((a) => String(a.engineeringYear || '').trim())
      ),
    [assignments, selectedDept]
  );

  const semesterOptions = useMemo(
    () =>
      unique(
        assignments
          .filter(
            (a) =>
              (!selectedDept || normDept(a.department) === selectedDept) &&
              (!selectedYear || String(a.engineeringYear || '').trim() === selectedYear)
          )
          .map((a) => String(a.semester || '').trim())
      ),
    [assignments, selectedDept, selectedYear]
  );

  const assignedDivisionOptions = useMemo(
    () =>
      unique(
        assignments
          .filter(
            (a) =>
              (!selectedDept || normDept(a.department) === selectedDept) &&
              (!selectedYear || String(a.engineeringYear || '').trim() === selectedYear) &&
              (!selectedSemester || String(a.semester || '').trim() === selectedSemester)
          )
          .map((a) => normDiv(a.division))
      ),
    [assignments, selectedDept, selectedYear, selectedSemester]
  );

  // Auto-select single/first valid options so teacher lands on a ready view
  useEffect(() => {
    if (!departmentOptions.length) {
      if (selectedDept) setSelectedDept('');
      return;
    }
    if (!selectedDept || !departmentOptions.includes(selectedDept)) {
      setSelectedDept(departmentOptions[0]);
    }
  }, [departmentOptions, selectedDept]);

  useEffect(() => {
    if (!yearOptions.length) {
      if (selectedYear) setSelectedYear('');
      return;
    }
    if (!selectedYear || !yearOptions.includes(selectedYear)) {
      setSelectedYear(yearOptions[0]);
    }
  }, [yearOptions, selectedYear]);

  useEffect(() => {
    if (!semesterOptions.length) {
      if (selectedSemester) setSelectedSemester('');
      return;
    }
    if (!selectedSemester || !semesterOptions.includes(selectedSemester)) {
      setSelectedSemester(semesterOptions[0]);
    }
  }, [semesterOptions, selectedSemester]);

  useEffect(() => {
    if (!selectedDivision || !ALL_DIVISIONS.includes(selectedDivision)) {
      setSelectedDivision(assignedDivisionOptions[0] || ALL_DIVISIONS[0]);
    }
  }, [assignedDivisionOptions, selectedDivision]);

  useEffect(() => {
    if (!assignedSubjects.length) {
      if (selectedSubject) setSelectedSubject('');
      return;
    }
    if (!selectedSubject || !assignedSubjects.includes(selectedSubject)) {
      setSelectedSubject(assignedSubjects[0]);
    }
  }, [assignedSubjects, selectedSubject]);

  const isDivisionAssigned = Boolean(
    selectedDivision && assignedDivisionOptions.includes(selectedDivision)
  );

  const selectionComplete = Boolean(
    selectedDept &&
      selectedYear &&
      selectedSemester &&
      selectedDivision &&
      selectedSubject &&
      assignedSubjects.includes(selectedSubject) &&
      isDivisionAssigned
  );

  // Students belonging strictly to selected department, year, semester, division
  const matchingStudents = useMemo(() => {
    if (!selectionComplete) return [];
    const list = assignedStudents.filter(
      (s) =>
        normDept(s.department) === selectedDept &&
        String(s.engineeringYear || '').trim() === selectedYear &&
        String(s.semester || '').trim() === selectedSemester &&
        normDiv(s.division) === selectedDivision
    );
    return list.sort((a, b) =>
      (a.rollNumber || '').localeCompare(b.rollNumber || '') ||
      (a.name || '').localeCompare(b.name || '')
    );
  }, [assignedStudents, selectionComplete, selectedDept, selectedYear, selectedSemester, selectedDivision]);

  // Existing marks map for the active filter combination
  const existingMarksByRoll = useMemo(() => {
    const map = {};
    if (!selectionComplete) return map;
    for (const m of savedMarks) {
      if (
        normDept(m.department) === selectedDept &&
        String(m.engineeringYear || '').trim() === selectedYear &&
        String(m.semester || '').trim() === selectedSemester &&
        normDiv(m.division) === selectedDivision &&
        String(m.subject || '').trim() === selectedSubject
      ) {
        const roll = normRoll(m.studentRollNumber);
        if (roll && !map[roll]) {
          map[roll] = m;
        }
      }
    }
    return map;
  }, [savedMarks, selectionComplete, selectedDept, selectedYear, selectedSemester, selectedDivision, selectedSubject]);

  // Sync drafts whenever the selection or saved marks change
  useEffect(() => {
    if (!selectionComplete) {
      setDrafts({});
      return;
    }
    const next = {};
    let detectedMax = null;
    for (const student of matchingStudents) {
      const key = getStudentKey(student);
      const roll = normRoll(student.rollNumber);
      const existing = roll ? existingMarksByRoll[roll] : null;
      if (existing && detectedMax === null && Number(existing.midSemMax) > 0) {
        detectedMax = String(existing.midSemMax);
      }
      next[key] = {
        midSemMarks:
          existing && (existing.midSemMarks ?? existing.midSem) !== undefined
            ? String(existing.midSemMarks ?? existing.midSem)
            : '',
        classTestMarks:
          existing && (existing.classTestMarks ?? existing.classTest1) !== undefined
            ? String(existing.classTestMarks ?? existing.classTest1)
            : '',
        error: '',
        status: existing ? 'saved' : 'empty', // 'empty' | 'dirty' | 'saved' | 'error'
        saving: false,
      };
    }
    setDrafts(next);
    if (detectedMax) {
      setMidSemMax(detectedMax);
    }
  }, [selectionComplete, matchingStudents, existingMarksByRoll]);

  const visibleStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return matchingStudents;
    return matchingStudents.filter((s) =>
      [s.name, s.rollNumber, s.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [matchingStudents, search]);

  const parsedMidSemMax = Number(midSemMax);
  const validMidSemMax =
    !Number.isNaN(parsedMidSemMax) && parsedMidSemMax > 0 && parsedMidSemMax <= 20;

  function updateDraftField(studentKey, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [studentKey]: {
        ...(prev[studentKey] || { midSemMarks: '', classTestMarks: '' }),
        [field]: value,
        error: '',
        status: 'dirty',
        saving: false,
      },
    }));
  }

  function validateRow(student, draft) {
    if (!assignedSubjects.includes(selectedSubject)) {
      return 'Selected subject is not assigned to your account.';
    }
    if (!assignedDivisionOptions.includes(selectedDivision)) {
      return 'You are not assigned to this division.';
    }
    if (!normRoll(student.rollNumber)) {
      return 'Student has no roll number assigned.';
    }
    const rawMid = String(draft?.midSemMarks ?? '').trim();
    const rawCt = String(draft?.classTestMarks ?? '').trim();
    if (rawMid === '') {
      return 'Enter MSE marks (0–20).';
    }
    const mid = Number(rawMid);
    if (Number.isNaN(mid) || mid < 0 || mid > 20) {
      return 'MSE marks must be between 0 and 20.';
    }
    if (rawCt === '') {
      return 'Enter Class Test marks (0–20).';
    }
    const ct = Number(rawCt);
    if (Number.isNaN(ct) || ct < 0 || ct > 20) {
      return 'Class Test must be between 0 and 20.';
    }
    return '';
  }

  async function saveSingleRow(student) {
    const key = getStudentKey(student);
    const draft = drafts[key] || { midSemMarks: '', classTestMarks: '' };
    const err = validateRow(student, draft);
    if (err) {
      setDrafts((prev) => ({
        ...prev,
        [key]: { ...draft, error: err, status: 'error', saving: false },
      }));
      return false;
    }

    const roll = normRoll(student.rollNumber);
    const existing = existingMarksByRoll[roll];

    setDrafts((prev) => ({
      ...prev,
      [key]: { ...draft, error: '', saving: true },
    }));

    try {
      const saved = await saveStudentMark(
        {
          department: selectedDept,
          engineeringYear: selectedYear,
          semester: selectedSemester,
          division: selectedDivision,
          subject: selectedSubject,
          studentRollNumber: roll,
          studentName: student.name || roll,
          midSemMarks: draft.midSemMarks,
          midSemMax: 20,
          classTestMarks: draft.classTestMarks,
        },
        user,
        existing?.id || null
      );

      setSavedMarks((prev) => {
        if (existing?.id) {
          return prev.map((m) => (m.id === existing.id ? { ...m, ...saved } : m));
        }
        return [saved, ...prev];
      });

      setDrafts((prev) => ({
        ...prev,
        [key]: {
          midSemMarks: String(saved.midSemMarks ?? draft.midSemMarks),
          classTestMarks: String(saved.classTestMarks ?? draft.classTestMarks),
          error: '',
          status: 'saved',
          saving: false,
        },
      }));
      showToast(`${existing ? 'Updated' : 'Saved'} marks for ${student.name || roll}.`);
      return true;
    } catch (e) {
      const msg = e?.message || 'Could not save marks.';
      setDrafts((prev) => ({
        ...prev,
        [key]: { ...draft, error: msg, status: 'error', saving: false },
      }));
      showToast(msg, 'error');
      return false;
    }
  }

  async function handleSaveAll() {
    const dirtyStudents = matchingStudents.filter((s) => {
      const d = drafts[getStudentKey(s)];
      return d && (d.status === 'dirty' || d.status === 'error');
    });
    if (dirtyStudents.length === 0) {
      showToast('No unsaved changes to save.', 'info');
      return;
    }
    setSavingAll(true);
    let savedCount = 0;
    for (const s of dirtyStudents) {
      const ok = await saveSingleRow(s);
      if (ok) savedCount += 1;
    }
    setSavingAll(false);
    if (savedCount === dirtyStudents.length) {
      showToast(`Saved marks for ${savedCount} student${savedCount === 1 ? '' : 's'}.`);
    } else if (savedCount > 0) {
      showToast(
        `Saved ${savedCount} of ${dirtyStudents.length} students. Fix highlighted errors and try again.`,
        'error'
      );
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudentMark(deleteTarget.id);
      setSavedMarks((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      showToast('Mark record deleted.');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err?.message || 'Failed to delete mark record.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function exportCsv() {
    const header = [
      'Student Name',
      'Roll Number',
      'Department',
      'Year',
      'Semester',
      'Division',
      'Subject',
      'MSE Marks (/20)',
      'Class Test Marks (/20)',
      'Internal Marks (/20)',
      'Total Marks (/40)',
    ];
    const rows = visibleStudents.map((s) => {
      const d = drafts[getStudentKey(s)] || {};
      const mVal = d.midSemMarks === '' || d.midSemMarks === undefined ? NaN : Number(d.midSemMarks);
      const cVal = d.classTestMarks === '' || d.classTestMarks === undefined ? NaN : Number(d.classTestMarks);
      const validPair = !Number.isNaN(mVal) && !Number.isNaN(cVal);
      const avg = validPair ? Number(((mVal + cVal) / 2).toFixed(2)) : '';
      const total = validPair ? Number((mVal + cVal).toFixed(2)) : '';
      return [
        s.name || '',
        s.rollNumber || '',
        selectedDept,
        selectedYear,
        selectedSemester,
        selectedDivision,
        selectedSubject,
        d.midSemMarks ?? '',
        d.classTestMarks ?? '',
        avg,
        total,
      ];
    });
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Marks_${selectedSubject.replace(/\s+/g, '_')}_Div_${selectedDivision}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const dirtyCount = matchingStudents.filter(
    (s) => drafts[getStudentKey(s)]?.status === 'dirty'
  ).length;
  const savedCount = matchingStudents.filter(
    (s) => Boolean(existingMarksByRoll[normRoll(s.rollNumber)])
  ).length;

  const missingAssignments = !loading && !loadErr && assignments.length === 0;
  const missingSubjects = !loading && !loadErr && assignedSubjects.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-tealaccent-700">
            Teacher Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-campus-900 sm:text-3xl">
            Student Marks Entry
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Enter MSE and Class Test marks (each out of 20) for your assigned class. Internal
            Marks (average / 20) and Total (/ 40) are calculated automatically.
          </p>
        </div>

        {selectionComplete && visibleStudents.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="btn-secondary text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={savingAll || suspended || dirtyCount === 0}
              className="btn-primary text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save All Changes{dirtyCount > 0 ? ` (${dirtyCount})` : ''}
            </button>
          </div>
        )}
      </div>

      {suspended && <AccountStatusBanner user={user} />}

      {loading ? (
        <div className="card p-8">
          <LoadingState message="Loading your assigned classes, subjects, and saved marks..." />
        </div>
      ) : loadErr ? (
        <ErrorBanner message={loadErr} onRetry={loadData} />
      ) : (
        <>
          {(missingSubjects || missingAssignments) && (
            <div className="space-y-3 print:hidden">
              {missingSubjects && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">No subjects assigned</p>
                    <p className="mt-0.5 text-amber-800">
                      Your teacher account does not have any subjects assigned yet. Contact an
                      administrator to assign subjects before entering marks.
                    </p>
                  </div>
                </div>
              )}
              {missingAssignments && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-semibold">No class or division assigned</p>
                    <p className="mt-0.5 text-amber-800">
                      Your account has no active class-teacher division assignment. Contact an
                      administrator to assign your department, year, semester, and division.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Class & Subject Filters */}
          <section className="card p-5 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-campus-900">
                Select Assigned Class &amp; Subject
              </h2>
              {selectionComplete && (
                <p className="text-xs font-medium text-slate-500">
                  {matchingStudents.length} student{matchingStudents.length === 1 ? '' : 's'} loaded
                  {' · '}
                  <span className="text-tealaccent-700">{savedCount} saved</span>
                  {dirtyCount > 0 && (
                    <>
                      {' · '}
                      <span className="text-amber-700">{dirtyCount} unsaved</span>
                    </>
                  )}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <div>
                <label className="label-text" htmlFor="marks-dept">
                  Department / Branch
                </label>
                <select
                  id="marks-dept"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  disabled={departmentOptions.length === 0}
                  className="input-field disabled:bg-slate-50 disabled:text-slate-400"
                >
                  {departmentOptions.length === 0 ? (
                    <option value="">Not assigned</option>
                  ) : (
                    departmentOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="marks-year">
                  Engineering Year
                </label>
                <select
                  id="marks-year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  disabled={yearOptions.length === 0}
                  className="input-field disabled:bg-slate-50 disabled:text-slate-400"
                >
                  {yearOptions.length === 0 ? (
                    <option value="">Not assigned</option>
                  ) : (
                    yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="marks-sem">
                  Semester
                </label>
                <select
                  id="marks-sem"
                  value={selectedSemester}
                  onChange={(e) => setSelectedSemester(e.target.value)}
                  disabled={semesterOptions.length === 0}
                  className="input-field disabled:bg-slate-50 disabled:text-slate-400"
                >
                  {semesterOptions.length === 0 ? (
                    <option value="">Not assigned</option>
                  ) : (
                    semesterOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="marks-div">
                  Division
                </label>
                <select
                  id="marks-div"
                  value={selectedDivision}
                  onChange={(e) => setSelectedDivision(e.target.value)}
                  className="input-field"
                >
                  {ALL_DIVISIONS.map((div) => (
                    <option key={div} value={div}>
                      Division {div}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="marks-subject">
                  Subject
                </label>
                <select
                  id="marks-subject"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  disabled={assignedSubjects.length === 0}
                  className="input-field disabled:bg-slate-50 disabled:text-slate-400"
                >
                  {assignedSubjects.length === 0 ? (
                    <option value="">Not assigned</option>
                  ) : (
                    assignedSubjects.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="label-text" htmlFor="marks-midmax">
                  MSE Max Marks (1–20)
                </label>
                <input
                  id="marks-midmax"
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={midSemMax}
                  onChange={(e) => setMidSemMax(e.target.value)}
                  className={`input-field ${!validMidSemMax ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : ''}`}
                />
                {!validMidSemMax && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">Must be 1–20</p>
                )}
              </div>
            </div>
          </section>

          {/* Marks Entry Table */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 print:block">
              <div>
                <h2 className="font-display text-base font-bold text-campus-900">
                  {selectionComplete
                    ? `${selectedSubject} — Division ${selectedDivision}`
                    : 'Student Marks Sheet'}
                </h2>
                {selectionComplete && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedDept} · {selectedYear} · {selectedSemester}
                  </p>
                )}
              </div>

              {selectionComplete && matchingStudents.length > 0 && (
                <div className="relative w-full sm:w-64 print:hidden">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by student name or roll no..."
                    className="input-field py-1.5 pl-8 text-xs"
                  />
                </div>
              )}
            </div>

            {selectedDivision && !isDivisionAssigned ? (
              <div className="p-8">
                <EmptyState
                  icon={AlertTriangle}
                  title="You are not assigned to this division."
                  description={`Select one of your assigned divisions${
                    assignedDivisionOptions.length > 0
                      ? ` (${assignedDivisionOptions.map((d) => `Division ${d}`).join(', ')})`
                      : ''
                  } to view students and enter marks.`}
                />
              </div>
            ) : !selectionComplete ? (
              <div className="p-8">
                <EmptyState
                  icon={ClipboardCheck}
                  title="Select an assigned division and subject"
                  description="Choose your Department, Engineering Year, Semester, Division, and Subject above to load the matching students."
                />
              </div>
            ) : visibleStudents.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={ClipboardCheck}
                  title={
                    search.trim()
                      ? 'No students match your search'
                      : `No students found in Division ${selectedDivision}`
                  }
                  description={
                    search.trim()
                      ? 'Clear the search box to see all students in this division.'
                      : `No enrolled students currently match ${selectedDept}, ${selectedYear}, ${selectedSemester}, Division ${selectedDivision}.`
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="table-header">
                    <tr>
                      <th className="table-cell font-semibold text-slate-600">Student Name</th>
                      <th className="table-cell font-semibold text-slate-600">
                        Roll Number / Student ID
                      </th>
                      <th className="table-cell font-semibold text-slate-600">
                        MSE Marks (/ 20)
                      </th>
                      <th className="table-cell font-semibold text-slate-600">
                        Class Test (/ 20)
                      </th>
                      <th className="table-cell font-semibold text-slate-600">
                        Internal (Auto / 20)
                      </th>
                      <th className="table-cell font-semibold text-slate-600">
                        Total (/ 40)
                      </th>
                      <th className="table-cell text-right font-semibold text-slate-600 print:hidden">
                        Save / Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {visibleStudents.map((student) => {
                      const key = getStudentKey(student);
                      const roll = normRoll(student.rollNumber);
                      const existing = roll ? existingMarksByRoll[roll] : null;
                      const draft = drafts[key] || {
                        midSemMarks: '',
                        classTestMarks: '',
                        error: '',
                        status: 'empty',
                        saving: false,
                      };

                      const midVal = draft.midSemMarks === '' ? NaN : Number(draft.midSemMarks);
                      const midInvalid =
                        draft.midSemMarks !== '' &&
                        (Number.isNaN(midVal) || midVal < 0 || midVal > 20);

                      const ctVal =
                        draft.classTestMarks === '' ? NaN : Number(draft.classTestMarks);
                      const ctInvalid =
                        draft.classTestMarks !== '' &&
                        (Number.isNaN(ctVal) || ctVal < 0 || ctVal > 20);

                      const hasValidPair =
                        !Number.isNaN(midVal) &&
                        !Number.isNaN(ctVal) &&
                        !midInvalid &&
                        !ctInvalid;
                      const autoInternal = hasValidPair
                        ? Number(((midVal + ctVal) / 2).toFixed(2))
                        : null;
                      const autoTotal = hasValidPair
                        ? Number((midVal + ctVal).toFixed(2))
                        : null;

                      return (
                        <tr key={key} className="align-top transition-colors hover:bg-slate-50/70">
                          <td className="table-cell">
                            <p className="font-semibold text-slate-900">
                              {student.name || 'Unnamed Student'}
                            </p>
                            {draft.error && (
                              <p className="mt-1 text-xs font-medium text-red-600">{draft.error}</p>
                            )}
                          </td>

                          <td className="table-cell">
                            <span className="font-mono text-xs font-semibold text-campus-900">
                              {roll || 'Not assigned'}
                            </span>
                          </td>

                          <td className="table-cell">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                max={validMidSemMax ? parsedMidSemMax : undefined}
                                step="0.5"
                                value={draft.midSemMarks}
                                onChange={(e) =>
                                  updateDraftField(key, 'midSemMarks', e.target.value)
                                }
                                disabled={suspended || draft.saving || !roll}
                                placeholder="0"
                                aria-label={`Mid-Sem marks for ${student.name || roll}`}
                                className={`input-field w-28 py-1.5 tabular-nums ${
                                  midInvalid
                                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                    : ''
                                }`}
                              />
                              <span className="text-xs text-slate-400">
                                / {validMidSemMax ? parsedMidSemMax : '—'}
                              </span>
                            </div>
                          </td>

                          <td className="table-cell">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="0"
                                max="20"
                                step="0.5"
                                value={draft.classTestMarks}
                                onChange={(e) =>
                                  updateDraftField(key, 'classTestMarks', e.target.value)
                                }
                                disabled={suspended || draft.saving || !roll}
                                placeholder="0 – 20"
                                aria-label={`Class Test marks out of 20 for ${student.name || roll}`}
                                className={`input-field w-24 py-1.5 tabular-nums ${
                                  ctInvalid
                                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                                    : ''
                                }`}
                              />
                              <span className="text-xs text-slate-400">/ 20</span>
                            </div>
                          </td>

                          <td className="table-cell">
                            <span
                              className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold tabular-nums text-campus-900"
                              title="Auto-calculated as (MSE + Class Test) / 2"
                            >
                              {autoInternal !== null ? `${autoInternal} / 20` : '—'}
                            </span>
                          </td>

                          <td className="table-cell">
                            <span
                              className="inline-flex items-center rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-bold tabular-nums text-teal-800"
                              title="Auto-calculated as MSE + Class Test"
                            >
                              {autoTotal !== null ? `${autoTotal} / 40` : '—'}
                            </span>
                          </td>

                          <td className="table-cell text-right print:hidden">
                            <div className="flex items-center justify-end gap-2">
                              {draft.status === 'saved' && existing && (
                                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Saved
                                </span>
                              )}
                              {draft.status === 'dirty' && (
                                <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                                  Unsaved
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => saveSingleRow(student)}
                                disabled={suspended || draft.saving || !roll}
                                className="btn-primary px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {draft.saving ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Save className="h-3.5 w-3.5" />
                                )}
                                {existing ? 'Update' : 'Save'}
                              </button>

                              {existing && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(existing)}
                                  disabled={suspended || draft.saving}
                                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                                  aria-label={`Delete marks for ${student.name || roll}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Mark Record?"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.subject} marks for ${deleteTarget.studentName} (${deleteTarget.studentRollNumber})?`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  );
}
