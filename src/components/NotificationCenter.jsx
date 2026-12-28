import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getEvents,
  getLeaveApplications,
  getNotices,
  getTeacherLeaveApplications,
} from '../services/campusStore';
import { isCurrentlySuspended } from '../utils/suspension';
import { SkeletonList } from './Skeleton';

function readIds(key) {
  try {
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeIds(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(new Set(ids)).slice(-100)));
  } catch {
    // ignore storage errors
  }
}

export default function NotificationCenter() {
  const { user, isAdmin, isTeacher } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rawItems, setRawItems] = useState([]);

  const readKey = `sp360_notif_read_${user?.uid || 'anon'}`;
  const clearedKey = `sp360_notif_cleared_${user?.uid || 'anon'}`;
  const [readIdsSet, setReadIdsSet] = useState(() => new Set(readIds(readKey)));
  const [clearedIdsSet, setClearedIdsSet] = useState(() => new Set(readIds(clearedKey)));

  useEffect(() => {
    setReadIdsSet(new Set(readIds(readKey)));
    setClearedIdsSet(new Set(readIds(clearedKey)));
  }, [readKey, clearedKey]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const items = [];

    // Suspension notification (if currently suspended)
    if (isCurrentlySuspended(user)) {
      items.push({
        id: `susp-${user.uid}-${user.suspendedAt || 'active'}`,
        type: 'suspension',
        title: 'Account suspended',
        body: user.suspensionReason || 'Your account access is currently restricted.',
        date: user.suspensionStartDate || '',
        to: isTeacher ? '/teacher' : '/dashboard',
        icon: AlertTriangle,
      });
    }

    try {
      const requests = [getNotices(), getEvents()];
      if (isAdmin) {
        requests.push(getTeacherLeaveApplications());
      } else if (isTeacher) {
        requests.push(getTeacherLeaveApplications({ teacherId: user.uid }));
      } else {
        requests.push(getLeaveApplications({ studentId: user.uid }));
      }

      const [noticesRes, eventsRes, leavesRes] = await Promise.allSettled(requests);

      if (leavesRes.status === 'fulfilled') {
        for (const lv of (leavesRes.value || []).slice(0, 6)) {
          const st = String(lv.status || '').toLowerCase();
          if (isAdmin && st === 'pending') {
            items.push({
              id: `lv-admin-${lv.id}-${lv.status}`,
              type: 'leave',
              title: `Pending faculty leave: ${lv.teacherName || 'Teacher'}`,
              body: lv.reason || 'Awaiting review',
              date: lv.startDate || '',
              to: '/admin/teacher-leave',
              icon: CalendarCheck,
            });
          } else if (!isAdmin && (st === 'approved' || st === 'rejected')) {
            items.push({
              id: `lv-${lv.id}-${lv.status}`,
              type: 'leave',
              title: `Leave request ${lv.status}`,
              body: lv.reviewerRemark || lv.adminRemark || lv.reason || 'Tap to view details.',
              date: lv.reviewedAt || lv.startDate || '',
              to: isTeacher ? '/teacher/leave' : '/leave',
              icon: CalendarCheck,
            });
          }
        }
      }

      if (noticesRes.status === 'fulfilled') {
        for (const n of (noticesRes.value || []).slice(0, 3)) {
          items.push({
            id: `notice-${n.id}`,
            type: 'notice',
            title: n.title || 'Campus Notice',
            body: n.category || 'Published notice',
            date: n.date || '',
            to: `/notices/${n.id}`,
            icon: Bell,
          });
        }
      }

      if (eventsRes.status === 'fulfilled') {
        for (const ev of (eventsRes.value || []).slice(0, 3)) {
          items.push({
            id: `event-${ev.id}`,
            type: 'event',
            title: ev.title || 'Campus Event',
            body: ev.venue || 'Upcoming event',
            date: ev.date || '',
            to: `/events/${ev.id}`,
            icon: CalendarDays,
          });
        }
      }
    } finally {
      setRawItems(items);
      setLoading(false);
    }
  }, [user, isAdmin, isTeacher]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Close on outside click
  useEffect(() => {
    if (!open) return undefined;
    function onOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const notifications = useMemo(
    () => rawItems.filter((item) => !clearedIdsSet.has(item.id)),
    [rawItems, clearedIdsSet]
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !readIdsSet.has(item.id)).length,
    [notifications, readIdsSet]
  );

  function markAsRead(id) {
    const next = new Set(readIdsSet);
    next.add(id);
    setReadIdsSet(next);
    writeIds(readKey, Array.from(next));
  }

  function markAllRead() {
    const next = new Set(readIdsSet);
    notifications.forEach((n) => next.add(n.id));
    setReadIdsSet(next);
    writeIds(readKey, Array.from(next));
    showToast('All notifications marked as read.');
  }

  function clearAll() {
    const next = new Set(clearedIdsSet);
    notifications.forEach((n) => next.add(n.id));
    setClearedIdsSet(next);
    writeIds(clearedKey, Array.from(next));
    showToast('Notifications cleared.');
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) loadNotifications();
        }}
        className="relative rounded-md border border-[#DCE3EC] bg-white p-2 text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#102A4C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        title="Notifications"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F766E] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-full z-40 mt-1.5 w-80 max-w-[90vw] overflow-hidden rounded-lg border border-[#DCE3EC] bg-white shadow-xl"
          role="region"
          aria-label="Notifications panel"
        >
          <div className="flex items-center justify-between border-b border-[#DCE3EC] px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-[#102A4C]">Notifications</p>
              <p className="text-[11px] text-[#64748B]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#102A4C] hover:bg-slate-100"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Read all
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded p-1 text-[#64748B] hover:bg-red-50 hover:text-red-700"
                  aria-label="Clear notifications"
                  title="Clear notifications"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-2">
                <SkeletonList rows={3} />
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#172033]">No notifications</p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Leave updates, notices, and events will appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const Icon = n.icon || Bell;
                const isRead = readIdsSet.has(n.id);
                const isAlert = n.type === 'suspension';
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markAsRead(n.id);
                      setOpen(false);
                      navigate(n.to);
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                      !isRead ? 'bg-[#F7F9FC]' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                        isAlert
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : 'border-[#DCE3EC] bg-white text-[#102A4C]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`truncate text-xs ${!isRead ? 'font-semibold text-[#102A4C]' : 'font-medium text-[#172033]'}`}>
                          {n.title}
                        </p>
                        {!isRead && (
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-[#64748B]">{n.body}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
