const STYLES = {
  // Notices / general
  Academic: 'bg-slate-50 text-campus-800 border-slate-200',
  Campus: 'bg-slate-50 text-slate-700 border-slate-200',
  Scholarship: 'bg-tealaccent-50 text-tealaccent-800 border-teal-200',
  Events: 'bg-blue-50 text-blue-800 border-blue-200',
  'IT & Infrastructure': 'bg-amber-50 text-amber-800 border-amber-200',
  // Event categories
  Hackathon: 'bg-blue-50 text-blue-800 border-blue-200',
  Workshop: 'bg-tealaccent-50 text-tealaccent-800 border-teal-200',
  Sports: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Career: 'bg-amber-50 text-amber-800 border-amber-200',
  // Lost & Found
  lost: 'bg-red-50 text-red-700 border-red-200',
  found: 'bg-tealaccent-50 text-tealaccent-800 border-teal-200',
  open: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  // Leave Application statuses
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  // Roles & Notice Types
  admin: 'bg-campus-800 text-white border-campus-800',
  teacher: 'bg-tealaccent-700 text-white border-tealaccent-700',
  student: 'bg-slate-100 text-slate-700 border-slate-200',
  'Subject-Specific': 'bg-blue-50 text-blue-800 border-blue-200',
  General: 'bg-slate-50 text-slate-700 border-slate-200',
};

export default function StatusBadge({ value, label }) {
  const cls = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize leading-tight ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-65" aria-hidden="true" />
      {label || value}
    </span>
  );
}
