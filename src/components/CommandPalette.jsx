import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Compass,
  FileSearch,
  GraduationCap,
  Search,
  ShieldBan,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getEvents,
  getLeaveApplications,
  getNotices,
  getStudentMarks,
  getTeacherLeaveApplications,
} from '../services/campusStore';
import { fetchAllStudents, fetchTeacherStudents } from '../services/studentApi';
import { fetchTeacherAccounts } from '../services/teacherAdminApi';
import { normalizeDepartment } from '../utils/departments';
import { SkeletonList } from './Skeleton';

const RECENT_KEY_PREFIX = 'sp360_recent_pages_';

export function recordRecentPage(uid, path, label) {
  if (!uid || !path || !label) return;
  try {
    const key = `${RECENT_KEY_PREFIX}${uid}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const filtered = existing.filter((item) => item.to !== path);
    const next = [{ to: path, label, visitedAt: Date.now() }, ...filtered].slice(0, 5);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function readRecentPages(uid) {
  if (!uid) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(`${RECENT_KEY_PREFIX}${uid}`) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const QUICK_ACTIONS = {
  student: [
    { id: 'qa-pyq', label: 'Analyze Question Papers', meta: 'Smart PYQ Analyzer', to: '/pyq-analyzer', icon: FileSearch },
    { id: 'qa-career', label: 'Explore Career Paths', meta: 'Career Guidance', to: '/career-guidance', icon: Compass },
    { id: 'qa-leave', label: 'Apply for Leave', meta: 'Leave Application', to: '/leave', icon: CalendarCheck },
    { id: 'qa-marks', label: 'View My Marks', meta: 'Mid-Sem & Class Test', to: '/my-marks', icon: ClipboardCheck },
  ],
  teacher: [
    { id: 'qa-marks', label: 'Enter Student Marks', meta: 'Assigned Divisions', to: '/teacher/marks', icon: ClipboardCheck },
    { id: 'qa-sleave', label: 'Review Student Leave', meta: 'Student Leave Manager', to: '/teacher/student-leave', icon: CalendarCheck },
    { id: 'qa-notice', label: 'Post Subject Notice', meta: 'Subject Notices', to: '/teacher/notices', icon: BookOpen },
    { id: 'qa-class', label: 'Open My Assigned Class', meta: 'Class Roster', to: '/teacher/my-class', icon: GraduationCap },
  ],
  admin: [
    { id: 'qa-teacher', label: 'Create Teacher Account', meta: 'Faculty Provisioning', to: '/admin/teachers', icon: UserPlus },
    { id: 'qa-students', label: 'Manage Students', meta: 'Student Directory', to: '/admin/students', icon: Users },
    { id: 'qa-ct', label: 'Class Teacher Management', meta: 'Division Assignments', to: '/admin/class-teachers', icon: GraduationCap },
    { id: 'qa-susp', label: 'Suspension Management', meta: 'Account Controls', to: '/admin/suspensions', icon: ShieldBan },
  ],
};

export default function CommandPalette({ open, onClose, navLinks = [] }) {
  const { user, isAdmin, isTeacher } = useAuth();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [records, setRecords] = useState([]);
  const [recentPages, setRecentPages] = useState([]);

  const role = isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student';

  // Focus input & load role-authorized data each time the palette opens
  useEffect(() => {
    if (!open || !user) return undefined;

    setQuery('');
    setActiveIndex(0);
    setRecentPages(readRecentPages(user.uid));
    setTimeout(() => inputRef.current?.focus(), 10);

    let cancelled = false;
    async function loadAuthorizedData() {
      setLoading(true);
      const nextRecords = [];

      try {
        if (isAdmin) {
          const [studentsRes, teachersRes, noticesRes, eventsRes, leavesRes, tLeavesRes, marksRes] =
            await Promise.allSettled([
              fetchAllStudents(),
              fetchTeacherAccounts(),
              getNotices(),
              getEvents(),
              getLeaveApplications(),
              getTeacherLeaveApplications(),
              getStudentMarks(),
            ]);

          if (studentsRes.status === 'fulfilled') {
            for (const s of studentsRes.value || []) {
              nextRecords.push({
                id: `student-${s.uid}`,
                group: 'Students',
                label: s.name || s.email || 'Student',
                meta: [s.rollNumber, normalizeDepartment(s.department), s.division ? `Div ${s.division}` : '']
                  .filter(Boolean)
                  .join(' · '),
                to: '/admin/students',
                icon: Users,
              });
            }
          }
          if (teachersRes.status === 'fulfilled') {
            const list = Array.isArray(teachersRes.value)
              ? teachersRes.value
              : teachersRes.value?.teachers || [];
            for (const t of list) {
              nextRecords.push({
                id: `teacher-${t.uid || t.id}`,
                group: 'Teachers',
                label: t.name || t.email || 'Teacher',
                meta: [t.employeeId, normalizeDepartment(t.department), t.designation]
                  .filter(Boolean)
                  .join(' · '),
                to: '/admin/teachers',
                icon: GraduationCap,
              });
            }
          }
          if (noticesRes.status === 'fulfilled') {
            for (const n of noticesRes.value || []) {
              nextRecords.push({
                id: `notice-${n.id}`,
                group: 'Notices',
                label: n.title || 'Notice',
                meta: [n.category, n.date].filter(Boolean).join(' · '),
                to: `/notices/${n.id}`,
                icon: Bell,
              });
            }
          }
          if (eventsRes.status === 'fulfilled') {
            for (const ev of eventsRes.value || []) {
              nextRecords.push({
                id: `event-${ev.id}`,
                group: 'Events',
                label: ev.title || 'Event',
                meta: [ev.date, ev.venue].filter(Boolean).join(' · '),
                to: `/events/${ev.id}`,
                icon: CalendarDays,
              });
            }
          }
          if (leavesRes.status === 'fulfilled') {
            for (const lv of leavesRes.value || []) {
              nextRecords.push({
                id: `leave-${lv.id}`,
                group: 'Leave Applications',
                label: `${lv.studentName || 'Student'} — ${lv.reason || 'Leave'}`,
                meta: [lv.status, lv.startDate].filter(Boolean).join(' · '),
                to: '/admin/students',
                icon: CalendarCheck,
              });
            }
          }
          if (tLeavesRes.status === 'fulfilled') {
            for (const lv of tLeavesRes.value || []) {
              nextRecords.push({
                id: `tleave-${lv.id}`,
                group: 'Leave Applications',
                label: `${lv.teacherName || 'Faculty'} — ${lv.reason || 'Leave'}`,
                meta: [lv.status, lv.startDate].filter(Boolean).join(' · '),
                to: '/admin/teacher-leave',
                icon: CalendarCheck,
              });
            }
          }
          if (marksRes.status === 'fulfilled') {
            for (const m of marksRes.value || []) {
              nextRecords.push({
                id: `mark-${m.id}`,
                group: 'Marks',
                label: `${m.studentName || m.studentRollNumber} — ${m.subject || 'Subject'}`,
                meta: [`Mid-Sem ${m.midSemMarks ?? m.midSem ?? 0}/${m.midSemMax ?? 20}`, `CT ${m.classTestMarks ?? m.classTest1 ?? 0}/20`].join(' · '),
                to: '/admin/students',
                icon: ClipboardCheck,
              });
            }
          }
        } else if (isTeacher) {
          const [studentsRes, noticesRes, eventsRes, leavesRes, marksRes] =
            await Promise.allSettled([
              fetchTeacherStudents(),
              getNotices(),
              getEvents(),
              getLeaveApplications(),
              getStudentMarks({ teacherId: user.uid }),
            ]);

          if (studentsRes.status === 'fulfilled') {
            const students = studentsRes.value?.students || [];
            for (const s of students) {
              nextRecords.push({
                id: `student-${s.uid}`,
                group: 'Students',
                label: s.name || s.email || 'Student',
                meta: [s.rollNumber, s.division ? `Div ${s.division}` : ''].filter(Boolean).join(' · '),
                to: '/teacher/students',
                icon: Users,
              });
            }
          }
          if (noticesRes.status === 'fulfilled') {
            for (const n of noticesRes.value || []) {
              nextRecords.push({
                id: `notice-${n.id}`,
                group: 'Notices',
                label: n.title || 'Notice',
                meta: [n.category, n.date].filter(Boolean).join(' · '),
                to: `/notices/${n.id}`,
                icon: Bell,
              });
            }
          }
          if (eventsRes.status === 'fulfilled') {
            for (const ev of eventsRes.value || []) {
              nextRecords.push({
                id: `event-${ev.id}`,
                group: 'Events',
                label: ev.title || 'Event',
                meta: [ev.date, ev.venue].filter(Boolean).join(' · '),
                to: `/events/${ev.id}`,
                icon: CalendarDays,
              });
            }
          }
          if (leavesRes.status === 'fulfilled') {
            const teacherDept = normalizeDepartment(user.department);
            for (const lv of leavesRes.value || []) {
              if (teacherDept && normalizeDepartment(lv.department) !== teacherDept) continue;
              nextRecords.push({
                id: `leave-${lv.id}`,
                group: 'Leave Applications',
                label: `${lv.studentName || 'Student'} — ${lv.reason || 'Leave'}`,
                meta: [lv.status, lv.startDate].filter(Boolean).join(' · '),
                to: '/teacher/student-leave',
                icon: CalendarCheck,
              });
            }
          }
          if (marksRes.status === 'fulfilled') {
            for (const m of marksRes.value || []) {
              nextRecords.push({
                id: `mark-${m.id}`,
                group: 'Marks',
                label: `${m.studentName || m.studentRollNumber} — ${m.subject || 'Subject'}`,
                meta: [`Mid-Sem ${m.midSemMarks ?? m.midSem ?? 0}/${m.midSemMax ?? 20}`, `CT ${m.classTestMarks ?? m.classTest1 ?? 0}/20`].join(' · '),
                to: '/teacher/marks',
                icon: ClipboardCheck,
              });
            }
          }
        } else {
          const [noticesRes, eventsRes, leavesRes, marksRes] = await Promise.allSettled([
            getNotices(),
            getEvents(),
            getLeaveApplications({ studentId: user.uid }),
            user.rollNumber
              ? getStudentMarks({ studentRollNumber: user.rollNumber.trim().toUpperCase() })
              : Promise.resolve([]),
          ]);

          if (noticesRes.status === 'fulfilled') {
            for (const n of noticesRes.value || []) {
              nextRecords.push({
                id: `notice-${n.id}`,
                group: 'Notices',
                label: n.title || 'Notice',
                meta: [n.category, n.date].filter(Boolean).join(' · '),
                to: `/notices/${n.id}`,
                icon: Bell,
              });
            }
          }
          if (eventsRes.status === 'fulfilled') {
            for (const ev of eventsRes.value || []) {
              nextRecords.push({
                id: `event-${ev.id}`,
                group: 'Events',
                label: ev.title || 'Event',
                meta: [ev.date, ev.venue].filter(Boolean).join(' · '),
                to: `/events/${ev.id}`,
                icon: CalendarDays,
              });
            }
          }
          if (leavesRes.status === 'fulfilled') {
            for (const lv of leavesRes.value || []) {
              nextRecords.push({
                id: `leave-${lv.id}`,
                group: 'Leave Applications',
                label: lv.reason || 'Leave Application',
                meta: [lv.status, lv.startDate].filter(Boolean).join(' · '),
                to: '/leave',
                icon: CalendarCheck,
              });
            }
          }
          if (marksRes.status === 'fulfilled') {
            for (const m of marksRes.value || []) {
              nextRecords.push({
                id: `mark-${m.id}`,
                group: 'Marks',
                label: m.subject || 'Subject Marks',
                meta: [`Mid-Sem ${m.midSemMarks ?? m.midSem ?? 0}/${m.midSemMax ?? 20}`, `CT ${m.classTestMarks ?? m.classTest1 ?? 0}/20`].join(' · '),
                to: '/my-marks',
                icon: ClipboardCheck,
              });
            }
          }
        }
      } finally {
        if (!cancelled) {
          setRecords(nextRecords);
          setLoading(false);
        }
      }
    }

    loadAuthorizedData();
    return () => {
      cancelled = true;
    };
  }, [open, user, isAdmin, isTeacher]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const quickItems = (QUICK_ACTIONS[role] || []).map((qa) => ({
        ...qa,
        group: 'Quick Actions',
      }));
      const recentItems = recentPages.map((rp) => ({
        id: `recent-${rp.to}`,
        group: 'Recent Pages',
        label: rp.label,
        meta: rp.to,
        to: rp.to,
        icon: Clock,
      }));
      const pageItems = navLinks.slice(0, 6).map((nl) => ({
        id: `nav-${nl.to}`,
        group: 'Pages',
        label: nl.label,
        meta: nl.to,
        to: nl.to,
        icon: nl.icon,
      }));
      return [...quickItems, ...recentItems, ...pageItems];
    }

    const matchedPages = navLinks
      .filter((l) => l.label.toLowerCase().includes(q) || l.to.toLowerCase().includes(q))
      .map((l) => ({
        id: `nav-${l.to}`,
        group: 'Pages',
        label: l.label,
        meta: l.to,
        to: l.to,
        icon: l.icon,
      }));

    const matchedRecords = records
      .filter(
        (r) =>
          r.label.toLowerCase().includes(q) ||
          (r.meta || '').toLowerCase().includes(q) ||
          r.group.toLowerCase().includes(q)
      )
      .slice(0, 24);

    return [...matchedPages, ...matchedRecords];
  }, [query, role, recentPages, navLinks, records]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keep active row scrolled into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-idx="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  function selectItem(item) {
    if (!item) return;
    recordRecentPage(user?.uid, item.to, item.label);
    onClose();
    navigate(item.to);
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      selectItem(items[activeIndex]);
    }
  }

  if (!open) return null;

  // Group items while preserving flat index for keyboard nav
  const grouped = [];
  let flatIdx = 0;
  for (const item of items) {
    let grp = grouped.find((g) => g.title === item.group);
    if (!grp) {
      grp = { title: item.group, rows: [] };
      grouped.push(grp);
    }
    grp.rows.push({ ...item, flatIdx });
    flatIdx += 1;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/45 px-4 pt-[10vh] backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Center"
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-lg border border-[#DCE3EC] bg-white shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-[#DCE3EC] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAdmin
                ? 'Search students, teachers, notices, events, leaves, marks...'
                : isTeacher
                ? 'Search assigned students, notices, events, leaves, marks...'
                : 'Search notices, events, your leaves, marks, or pages...'
            }
            className="w-full bg-transparent text-sm text-[#172033] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command center"
            className="rounded p-1 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#102A4C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div
          ref={listRef}
          role="listbox"
          className="max-h-[58vh] overflow-y-auto px-2 py-2"
        >
          {loading && query.trim() ? (
            <SkeletonList rows={5} />
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#172033]">No permitted results found</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Try a different keyword or search for a page in your portal.
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.title} className="mb-2 last:mb-0">
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.title}
                </p>
                {group.rows.map((row) => {
                  const Icon = row.icon || ArrowRight;
                  const isActive = row.flatIdx === activeIndex;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-idx={row.flatIdx}
                      onMouseEnter={() => setActiveIndex(row.flatIdx)}
                      onClick={() => selectItem(row)}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors ${
                        isActive
                          ? 'bg-[#102A4C] text-white'
                          : 'text-[#172033] hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded border ${
                          isActive
                            ? 'border-white/15 bg-white/10 text-[#14B8A6]'
                            : 'border-[#DCE3EC] bg-[#F7F9FC] text-[#102A4C]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{row.label}</p>
                        {row.meta && (
                          <p
                            className={`truncate text-[11px] ${
                              isActive ? 'text-slate-300' : 'text-[#64748B]'
                            }`}
                          >
                            {row.meta}
                          </p>
                        )}
                      </div>
                      <ArrowRight
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-white' : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE3EC] bg-[#F7F9FC] px-4 py-2 text-[11px] text-[#64748B]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-[#DCE3EC] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="rounded border border-[#DCE3EC] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                Enter
              </kbd>{' '}
              Open
            </span>
            <span>
              <kbd className="rounded border border-[#DCE3EC] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>{' '}
              Close
            </span>
          </div>
          <span className="font-medium text-[#102A4C]">Global Command Center</span>
        </div>
      </div>
    </div>
  );
}
